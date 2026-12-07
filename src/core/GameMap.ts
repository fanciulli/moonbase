import { BUILDINGS, type BuildingId, type BuildingType } from './buildings';

/** Pure logic: map state, no PixiJS, no DOM. */

export type Terrain = 'regolith';

/** Building placed on the map. (x, y) is the origin tile (minimum x and y of the footprint). */
export interface PlacedBuilding {
  id: number;
  type: BuildingId;
  x: number;
  y: number;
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
  /** Running totals of the buildings' figures, kept up to date by `place`. */
  private readonly sums: MapTotals = { housing: 0, powerGeneration: 0, powerConsumption: 0, jobs: 0 };

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.tiles = Array.from({ length: width * height }, () => ({
      terrain: 'regolith' as const,
      building: null,
    }));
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
   * O(1): running totals updated by `place`, which is the only way buildings are
   * added (in game, in a new game and when a save is loaded).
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
    const b: PlacedBuilding = { id: this.nextId++, type, x, y };
    const { w, h } = buildingType(type).footprint;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.tiles[(y + dy) * this.width + (x + dx)].building = b;
      }
    }
    this.placed.push(b);
    const t = buildingType(type);
    for (const k of TOTAL_KEYS) this.sums[k] += t[k];
    return b;
  }
}
