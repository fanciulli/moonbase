/** Catalog of buildable buildings. Pure logic: no PixiJS, no DOM. */

export type BuildingId = 'small-residential' | 'medium-residential' | 'large-residential';

export interface BuildingType {
  id: BuildingId;
  /** Name shown in the UI. */
  name: string;
  /** Footprint on the map, in tiles. */
  footprint: { w: number; h: number };
  /** Construction cost, in credits. */
  cost: number;
  /** Colonists it can house. */
  capacity: number;
}

export const BUILDINGS: readonly BuildingType[] = [
  { id: 'small-residential', name: 'Small Residential', footprint: { w: 1, h: 1 }, cost: 10, capacity: 20 },
  { id: 'medium-residential', name: 'Medium Residential', footprint: { w: 1, h: 1 }, cost: 100, capacity: 100 },
  { id: 'large-residential', name: 'Large Residential', footprint: { w: 1, h: 1 }, cost: 500, capacity: 1000 },
];
