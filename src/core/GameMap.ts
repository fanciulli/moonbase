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

export function buildingType(id: BuildingId): BuildingType {
  const t = BUILDINGS.find((b) => b.id === id);
  if (!t) throw new Error(`Unknown building type: ${id}`);
  return t;
}

export class GameMap {
  private readonly tiles: Tile[];
  private readonly placed: PlacedBuilding[] = [];
  private nextId = 1;
  /** Running total of the housing places, kept up to date by `place`. */
  private capacity = 0;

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
   * Colonists the buildings on the map can house. O(1): a running total updated
   * by `place`, which is the only way buildings are added (in game, in a new
   * game and when a save is loaded).
   */
  get housingCapacity(): number {
    return this.capacity;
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
    this.capacity += buildingType(type).capacity;
    return b;
  }
}
