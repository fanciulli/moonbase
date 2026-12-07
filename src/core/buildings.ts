/** Catalog of buildable buildings. Pure logic: no PixiJS, no DOM. */

export type BuildingCategory = 'residential' | 'power' | 'commercial';

export type BuildingSize = 'small' | 'medium' | 'large';

export type BuildingId = `${BuildingSize}-${'residential' | 'solar' | 'commercial'}`;

export interface BuildingType {
  id: BuildingId;
  /** Name shown in the UI. */
  name: string;
  category: BuildingCategory;
  size: BuildingSize;
  /** Footprint on the map, in tiles. */
  footprint: { w: number; h: number };
  /** Construction cost, in credits. */
  cost: number;
  /** Colonists it can house. */
  housing: number;
  /** Power it produces, in kW. */
  powerGeneration: number;
  /** Power it uses, in kW. */
  powerConsumption: number;
  /** Jobs it offers. */
  jobs: number;
}

/** Order and names of the categories in the UI. */
export const CATEGORIES: readonly { id: BuildingCategory; name: string }[] = [
  { id: 'residential', name: 'Residential' },
  { id: 'power', name: 'Power' },
  { id: 'commercial', name: 'Commercial' },
];

/** Per-size values shared by all categories: cost and the size of each building's main figure. */
const COST: Record<BuildingSize, number> = { small: 10, medium: 100, large: 500 };
const AMOUNT: Record<BuildingSize, number> = { small: 20, medium: 100, large: 1000 };
/** Side of the square footprint, in tiles: small 1x1, medium 2x2, large 4x4. */
export const FOOTPRINT_SIDE: Record<BuildingSize, number> = { small: 1, medium: 2, large: 4 };
const SIZES: readonly BuildingSize[] = ['small', 'medium', 'large'];
const SIZE_NAMES: Record<BuildingSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' };

function line(
  category: BuildingCategory,
  suffix: 'residential' | 'solar' | 'commercial',
  name: string,
  stats: (amount: number) => Partial<BuildingType>,
): BuildingType[] {
  return SIZES.map((size) => ({
    id: `${size}-${suffix}` as BuildingId,
    name: `${SIZE_NAMES[size]} ${name}`,
    category,
    size,
    footprint: { w: FOOTPRINT_SIDE[size], h: FOOTPRINT_SIDE[size] },
    cost: COST[size],
    housing: 0,
    powerGeneration: 0,
    powerConsumption: 0,
    jobs: 0,
    ...stats(AMOUNT[size]),
  }));
}

export const BUILDINGS: readonly BuildingType[] = [
  // Residences house colonists and use power: 20 / 100 / 1000 places and kW.
  ...line('residential', 'residential', 'Residential', (n) => ({ housing: n, powerConsumption: n })),
  // Solar generators: 20 / 100 / 1000 kW.
  ...line('power', 'solar', 'Solar Generator', (n) => ({ powerGeneration: n })),
  // Commercial units give jobs and use power: 20 / 100 / 1000 jobs and kW.
  ...line('commercial', 'commercial', 'Commercial', (n) => ({ jobs: n, powerConsumption: n })),
];
