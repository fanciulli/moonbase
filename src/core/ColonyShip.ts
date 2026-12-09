import { DAYS_PER_MONTH, DAYS_PER_YEAR } from './calendar';
import type { Rng } from './Colony';

/**
 * Colony ships. Pure logic: no PixiJS, no DOM.
 *
 * During the first 100 years of the base, a ship with new colonists arrives
 * every year. On 1 January its arrival date (any day from 1 March to 30
 * December) and its passengers are announced; the passengers depend on the size
 * of the colony at that moment: 500 below 500 colonists, 1,000 below 5,000,
 * 5,000 from 5,000 to 10,000, 10,000 above 10,000.
 */

/** Years (from 2050) with a colony ship. */
export const SHIP_YEARS = 100;
/** Months at the start of the year when no ship arrives. */
export const SHIP_FIRST_MONTHS_EXCLUDED = 2;

/** A ship announced for this year. */
export interface ScheduledShip {
  /** Day of arrival (days since 1 January 2050). */
  arrivalDay: number;
  colonists: number;
}

/** Passengers of a ship announced when the colony has `colonists` colonists. */
export function shipColonists(colonists: number): number {
  if (colonists < 500) return 500;
  if (colonists < 5000) return 1000;
  if (colonists <= 10000) return 5000;
  return 10000;
}

/** Whether `day` is 1 January of a year that still gets a colony ship. */
export function isShipAnnouncementDay(day: number): boolean {
  return day % DAYS_PER_YEAR === 0 && day / DAYS_PER_YEAR < SHIP_YEARS;
}

/**
 * The ship of the year starting on `yearStart` (a 1 January), carrying
 * passengers for a colony of `colonists`: arrival on a random day from 1 March
 * to 30 December.
 */
export function scheduleShip(yearStart: number, colonists: number, rng: Rng): ScheduledShip {
  const first = SHIP_FIRST_MONTHS_EXCLUDED * DAYS_PER_MONTH;
  const span = DAYS_PER_YEAR - first;
  const offset = first + Math.min(span - 1, Math.floor(rng() * span));
  return { arrivalDay: yearStart + offset, colonists: shipColonists(colonists) };
}
