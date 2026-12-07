import { BUILDINGS, type BuildingId } from './buildings';
import { dateFromDays, daysFromDate, type GameDate } from './calendar';
import { isMassUnemployment, isOverpopulated, STARTING_COLONISTS } from './Colony';
import { GameMap, type Terrain } from './GameMap';

/** Save game (de)serialization. Pure logic: no PixiJS, no DOM. */

export const SAVE_FORMAT = 'moonbase-save';
/**
 * Current save version. v1 (no date, no colonists) is still loaded: it starts
 * on 1 January 2050 with as many starting colonists as its housing allows.
 */
export const SAVE_VERSION = 2;
/** Upper bound for each map side accepted when loading, against corrupted or hostile files. */
export const MAX_MAP_SIDE = 1024;

const TERRAINS: readonly Terrain[] = ['regolith'];

export interface SavedBuilding {
  type: BuildingId;
  x: number;
  y: number;
}

export interface SaveData {
  format: typeof SAVE_FORMAT;
  version: typeof SAVE_VERSION;
  /** ISO 8601 timestamp of the save. */
  savedAt: string;
  credits: number;
  /** Current game date. */
  date: GameDate;
  colonists: number;
  map: {
    width: number;
    height: number;
    /** Terrain of every tile, row-major (index = y * width + x). */
    terrain: Terrain[];
    buildings: SavedBuilding[];
  };
}

export interface GameState {
  map: GameMap;
  credits: number;
  /** Days elapsed since 1 January 2050. */
  day: number;
  colonists: number;
}

/** Snapshot of the game state in the save format. */
export function serializeGame(
  { map, credits, day, colonists }: GameState,
  now: Date = new Date(),
): SaveData {
  const terrain: Terrain[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) terrain.push(map.tileAt(x, y)!.terrain);
  }
  return {
    format: SAVE_FORMAT,
    version: SAVE_VERSION,
    savedAt: now.toISOString(),
    credits,
    date: dateFromDays(day),
    colonists,
    map: {
      width: map.width,
      height: map.height,
      terrain,
      buildings: map.buildings.map(({ type, x, y }) => ({ type, x, y })),
    },
  };
}

/** Save as pretty-printed JSON text. */
export function saveToJson(state: GameState, now: Date = new Date()): string {
  return JSON.stringify(serializeGame(state, now), null, 2);
}

/** File name for a save made at `now` (local time): moonbase-save-YYYYMMDD-HHMMSS.json. */
export function saveFileName(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`;
  const time = `${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  return `moonbase-save-${date}-${time}.json`;
}

/**
 * Parses and validates a save, rebuilding the map.
 * Throws an Error with a human-readable message if the save is invalid.
 */
export function parseSave(json: string): GameState {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('Invalid save file: not valid JSON.');
  }
  if (!isObject(data)) throw new Error('Invalid save file: expected a JSON object.');
  if (data.format !== SAVE_FORMAT) throw new Error('Invalid save file: this is not a Moonbase save.');
  const version = data.version;
  if (version !== 1 && version !== SAVE_VERSION) {
    throw new Error(`Unsupported save version: ${String(data.version)} (supported: 1 to ${SAVE_VERSION}).`);
  }

  const credits = data.credits;
  if (typeof credits !== 'number' || !Number.isInteger(credits) || credits < 0) {
    throw new Error('Invalid save file: credits must be a non-negative integer.');
  }

  const m = data.map;
  if (!isObject(m)) throw new Error('Invalid save file: missing map.');
  const { width, height } = m;
  if (!isSide(width) || !isSide(height)) {
    throw new Error(`Invalid save file: map size must be integers between 1 and ${MAX_MAP_SIDE}.`);
  }

  const terrain = m.terrain;
  if (!Array.isArray(terrain) || terrain.length !== width * height) {
    throw new Error(`Invalid save file: terrain must list exactly ${width * height} tiles.`);
  }
  terrain.forEach((t, i) => {
    if (!TERRAINS.includes(t as Terrain)) {
      throw new Error(`Invalid save file: unknown terrain "${String(t)}" at tile ${i}.`);
    }
  });

  const buildings = m.buildings;
  if (!Array.isArray(buildings)) throw new Error('Invalid save file: buildings must be a list.');

  const map = new GameMap(width, height);
  buildings.forEach((b, i) => {
    if (!isObject(b)) throw new Error(`Invalid save file: building #${i + 1} is not an object.`);
    const { type, x, y } = b;
    if (!BUILDINGS.some((t) => t.id === type)) {
      throw new Error(`Invalid save file: building #${i + 1} has unknown type "${String(type)}".`);
    }
    if (!Number.isInteger(x) || !Number.isInteger(y)) {
      throw new Error(`Invalid save file: building #${i + 1} has invalid coordinates.`);
    }
    if (!map.place(type as BuildingId, x as number, y as number)) {
      throw new Error(
        `Invalid save file: building #${i + 1} at (${x}, ${y}) is outside the map or overlaps another building.`,
      );
    }
  });

  let day = 0;
  let colonists: number;
  if (version === 1) {
    colonists = Math.min(STARTING_COLONISTS, map.housingCapacity);
  } else {
    const date = data.date;
    try {
      if (!isObject(date)) throw new Error();
      day = daysFromDate(date as unknown as GameDate);
    } catch {
      throw new Error('Invalid save file: date must be a valid game date (day 1-30, month 1-12, year 2050 or later).');
    }
    const c = data.colonists;
    if (typeof c !== 'number' || !Number.isInteger(c) || c < 0) {
      throw new Error('Invalid save file: colonists must be a non-negative integer.');
    }
    colonists = c;
  }

  // A save that is already lost would end the game as soon as it is loaded.
  const capacity = map.housingCapacity; // summed by GameMap.place while rebuilding the map
  if (isOverpopulated(colonists, capacity)) {
    throw new Error(
      `Invalid save file: ${colonists} colonists for ${capacity} places is past the overcrowding limit (game over).`,
    );
  }
  const jobs = map.totals.jobs;
  if (isMassUnemployment(jobs, colonists)) {
    throw new Error(
      `Invalid save file: ${colonists} colonists for ${jobs} jobs is below the employment limit (game over).`,
    );
  }

  return { map, credits, day, colonists };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isSide(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_MAP_SIDE;
}
