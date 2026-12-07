import { DAYS_PER_MONTH } from './calendar';

/** Colonists: housing, growth and taxes. Pure logic: no PixiJS, no DOM. */

/** Random number generator in [0, 1), injectable for tests. */
export type Rng = () => number;

export const STARTING_COLONISTS = 100;
/** Each colonist has this probability of generating a new colonist every month. */
export const MONTHLY_BIRTH_RATE = 0.01;
/** The monthly probability, spread evenly over the days of the month. */
export const DAILY_BIRTH_PROBABILITY = MONTHLY_BIRTH_RATE / DAYS_PER_MONTH;
/**
 * Monthly tax per colonist, in tenths of a credit (1 = 0.1 credits). Kept as an
 * integer so the floor of the total is exact, without floating point error.
 */
export const TAX_TENTHS_PER_COLONIST = 1;

/** Credits paid in taxes at the end of a month: 0.1 per colonist, rounded down. */
export function monthlyTax(colonists: number): number {
  return Math.floor((colonists * TAX_TENTHS_PER_COLONIST) / 10);
}

/**
 * The game is lost when the colonists reach this many percent above the housing
 * capacity (30%: 130 colonists with 100 places). Integer, for exact comparisons.
 */
export const OVERCROWDING_LIMIT_PERCENT = 30;

/** More colonists than places: the player must build new residences. */
export function isOvercrowded(colonists: number, capacity: number): boolean {
  return colonists > capacity;
}

/** The buildings use more power than the generators produce. */
export function isPowerShortage(consumption: number, generation: number): boolean {
  return consumption > generation;
}

/** Game over: jobs for fewer than this percentage of the colonists (mass unemployment). */
export const MIN_JOBS_PERCENT = 50;
/** Warning: jobs for fewer than this percentage of the colonists, before the game over. */
export const JOBS_WARNING_PERCENT = 60;

/** Jobs as a whole percentage of the colonists, rounded down (100 with no colonists). */
export function jobsPercent(jobs: number, colonists: number): number {
  return colonists > 0 ? Math.floor((jobs * 100) / colonists) : 100;
}

/** Warning: jobs for fewer than 60% of the colonists. */
export function isJobShortage(jobs: number, colonists: number): boolean {
  return jobs * 100 < colonists * JOBS_WARNING_PERCENT;
}

/** Game over: jobs for fewer than half of the colonists. */
export function isMassUnemployment(jobs: number, colonists: number): boolean {
  return jobs * 100 < colonists * MIN_JOBS_PERCENT;
}

/** Smallest number of colonists that ends the game with `capacity` places. */
export function overpopulationThreshold(capacity: number): number {
  return Math.max(capacity + 1, Math.ceil((capacity * (100 + OVERCROWDING_LIMIT_PERCENT)) / 100));
}

/** Overcrowding has reached the limit: the game is over. */
export function isOverpopulated(colonists: number, capacity: number): boolean {
  return (
    isOvercrowded(colonists, capacity) &&
    colonists * 100 >= capacity * (100 + OVERCROWDING_LIMIT_PERCENT)
  );
}

/** New colonists born in one day. Not limited by housing: the colony can become overcrowded. */
export function dailyBirths(colonists: number, rng: Rng = Math.random): number {
  return sampleBinomial(colonists, DAILY_BIRTH_PROBABILITY, rng);
}

/**
 * Successes in `n` trials with probability `p`. Exact for small n; for large n
 * uses the Poisson (small mean) or normal (large mean) approximation, so the
 * cost stays constant whatever the population.
 */
export function sampleBinomial(n: number, p: number, rng: Rng = Math.random): number {
  if (n <= 0 || p <= 0) return 0;
  if (n <= 1000) {
    let k = 0;
    for (let i = 0; i < n; i++) if (rng() < p) k++;
    return k;
  }
  const mean = n * p;
  if (mean < 30) {
    // Poisson, Knuth's method.
    const limit = Math.exp(-mean);
    let k = 0;
    let prod = rng();
    while (prod > limit) {
      k++;
      prod *= rng();
    }
    return Math.min(k, n);
  }
  // Normal approximation (Box-Muller).
  const z = Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const k = Math.round(mean + z * Math.sqrt(mean * (1 - p)));
  return Math.max(0, Math.min(n, k));
}
