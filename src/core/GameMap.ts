import { BUILDINGS, type BuildingId, type BuildingType } from './buildings';

/** Pure logic: map state, no PixiJS, no DOM. */

/** Ground of a tile: plain regolith, or regolith hit by a meteorite (a crater, still buildable). */
export type Terrain = 'regolith' | 'crater';

/**
 * State of a building: working, damaged (by a long power cut: it explodes if not
 * repaired in time) or destroyed (ruins: no housing, jobs or power, but the tiles
 * stay taken until the ruins are demolished).
 */
export type BuildingCondition = 'ok' | 'damaged' | 'destroyed';

/** Building placed on the map. (x, y) is the origin tile (minimum x and y of the footprint). */
export interface PlacedBuilding {
  id: number;
  type: BuildingId;
  x: number;
  y: number;
  condition: BuildingCondition;
  /** Day the building was damaged (while `condition` is 'damaged'), null otherwise. */
  damagedOn: number | null;
}

/** What sits on a map tile. */
export interface Tile {
  terrain: Terrain;
  /** Building occupying the tile, or null if free. */
  building: PlacedBuilding | null;
}

/** Figures summed over all the buildings of a map. */
export type MapTotals = Pick<BuildingType, 'housing' | 'powerGeneration' | 'powerConsumption' | 'jobs'>;
const TOTAL_KEYS: readonly (keyof MapTotals)[] = ['housing', 'powerGeneration', 'powerConsumption', 'jobs'];

/**
 * What a building adds to the map totals in each condition: everything when
 * working; only power (used, or produced) when damaged, since nobody can live or
 * work in it; nothing as ruins.
 */
export function countedFigures(type: BuildingType, condition: BuildingCondition): MapTotals {
  if (condition === 'destroyed') return { housing: 0, powerGeneration: 0, powerConsumption: 0, jobs: 0 };
  const { housing, powerGeneration, powerConsumption, jobs } = type;
  return condition === 'damaged'
    ? { housing: 0, powerGeneration, powerConsumption, jobs: 0 }
    : { housing, powerGeneration, powerConsumption, jobs };
}

export function buildingType(id: BuildingId): BuildingType {
  const t = BUILDINGS.find((b) => b.id === id);
  if (!t) throw new Error(`Unknown building type: ${id}`);
  return t;
}

/**
 * Drawing order of a building with origin (x, y) and footprint w x h: twice the
 * x+y of its center. Buildings are drawn from the lowest key to the highest.
 * For non-overlapping footprints whose sprites stay within the horizontal span
 * of their footprint (true for every building), this never draws a building
 * over one in front of it, whatever their sizes; the front corner (x+w-1 + y+h-1),
 * enough for 1x1 buildings, would draw a small building in front of a large one
 * before it.
 */
export function depthKey(x: number, y: number, w: number, h: number): number {
  return 2 * (x + y) + w + h;
}

/**
 * Origin (minimum x and y) of a w x h footprint centered as closely as possible
 * on the fractional tile position (fx, fy), e.g. the pointer: the building
 * being placed sits around the pointer instead of hanging from it.
 */
export function footprintOrigin(fx: number, fy: number, w: number, h: number): { x: number; y: number } {
  return { x: Math.round(fx - w / 2), y: Math.round(fy - h / 2) };
}

export class GameMap {
  private readonly tiles: Tile[];
  private readonly placed: PlacedBuilding[] = [];
  private nextId = 1;
  /** Running totals of the buildings' figures by condition (`countedFigures`), kept up to date on every change. */
  private readonly sums: MapTotals = { housing: 0, powerGeneration: 0, powerConsumption: 0, jobs: 0 };

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.tiles = Array.from({ length: width * height }, (): Tile => ({
      terrain: 'regolith',
      building: null,
    }));
  }

  /** Changes the ground of tile (x, y) (e.g. a meteorite crater). Ignored off the map. */
  setTerrain(x: number, y: number, terrain: Terrain) {
    if (this.isInside(x, y)) this.tiles[y * this.width + x].terrain = terrain;
  }

  isInside(x: number, y: number): boolean {
    return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  /** Contents of tile (x, y), or undefined if outside the map. */
  tileAt(x: number, y: number): Readonly<Tile> | undefined {
    return this.isInside(x, y) ? this.tiles[y * this.width + x] : undefined;
  }

  get buildings(): readonly PlacedBuilding[] {
    return this.placed;
  }

  /**
   * Totals of all buildings: housing places, power produced and used (kW), jobs.
   * O(1): running totals updated by `place`, `remove`, `damage`, `repair` and
   * `destroy`, the only ways buildings are added (in game, in a new game and when a
   * save is loaded), demolished or change condition (see `countedFigures`).
   */
  get totals(): Readonly<MapTotals> {
    return this.sums;
  }

  /** Colonists the buildings on the map can house. */
  get housingCapacity(): number {
    return this.sums.housing;
  }

  /** True if the building can be placed with its origin at (x, y): inside the map and on free tiles. */
  canPlace(type: BuildingId, x: number, y: number): boolean {
    const { w, h } = buildingType(type).footprint;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const t = this.tileAt(x + dx, y + dy);
        if (!t || t.building) return false;
      }
    }
    return true;
  }

  /** Places the building and updates the occupied tiles. Returns null if not possible. */
  place(type: BuildingId, x: number, y: number): PlacedBuilding | null {
    if (!this.canPlace(type, x, y)) return null;
    const b: PlacedBuilding = { id: this.nextId++, type, x, y, condition: 'ok', damagedOn: null };
    const { w, h } = buildingType(type).footprint;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.tiles[(y + dy) * this.width + (x + dx)].building = b;
      }
    }
    this.placed.push(b);
    const t = buildingType(type);
    this.count(t, 'ok', 1);
    return b;
  }

  /**
   * Demolishes the building on tile (x, y), whatever tile of its footprint it is:
   * every tile of the footprint becomes free regolith again and the totals drop
   * by the building's figures. Returns the removed building, or null if the tile
   * is free or off the map.
   */
  remove(x: number, y: number): PlacedBuilding | null {
    const b = this.tileAt(x, y)?.building;
    if (!b) return null;
    const t = buildingType(b.type);
    const { w, h } = t.footprint;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const tile = this.tiles[(b.y + dy) * this.width + (b.x + dx)];
        tile.building = null; // the ground (regolith or crater) shows again
      }
    }
    this.placed.splice(this.placed.indexOf(b), 1);
    this.count(t, b.condition, -1);
    return b;
  }

  /**
   * Marks a working building as damaged on day `day`: its housing places and
   * jobs no longer count; it still counts for power.
   */
  damage(b: PlacedBuilding, day: number) {
    if (b.condition !== 'ok') return;
    this.setCondition(b, 'damaged');
    b.damagedOn = day;
  }

  /** A damaged building back to working order: its housing and jobs count again. */
  repair(b: PlacedBuilding) {
    if (b.condition !== 'damaged') return;
    this.setCondition(b, 'ok');
  }

  /**
   * The building is destroyed: it becomes ruins that keep its tiles taken, and
   * its figures (housing, jobs, power) are released from the totals.
   */
  destroy(b: PlacedBuilding) {
    if (b.condition === 'destroyed') return;
    this.setCondition(b, 'destroyed');
  }

  private setCondition(b: PlacedBuilding, condition: BuildingCondition) {
    const t = buildingType(b.type);
    this.count(t, b.condition, -1);
    b.condition = condition;
    b.damagedOn = null;
    this.count(t, condition, 1);
  }

  /** Adds (sign 1) or removes (sign -1) what a building in `condition` counts for. */
  private count(t: BuildingType, condition: BuildingCondition, sign: 1 | -1) {
    const f = countedFigures(t, condition);
    for (const k of TOTAL_KEYS) this.sums[k] += sign * f[k];
  }
}
