import { DAYS_PER_MONTH } from './calendar';
import type { Rng } from './Colony';

/**
 * Damage from power cuts. Pure logic: no PixiJS, no DOM.
 *
 * Every building without power has a 1 in 10 chance per month of being damaged,
 * spread evenly over the days of the month. A damaged building that is not
 * repaired (by getting power back) within 3 months explodes: it becomes ruins,
 * its housing, jobs and power are lost, and 0 to 100 colonists die.
 */

/** Monthly probability that a building without power gets damaged. */
export const MONTHLY_DAMAGE_PROBABILITY = 0.1;
export const DAILY_DAMAGE_PROBABILITY = MONTHLY_DAMAGE_PROBABILITY / DAYS_PER_MONTH;
/** Months a damaged building lasts before exploding. */
export const DAMAGE_DEADLINE_MONTHS = 3;
export const DAMAGE_DEADLINE_DAYS = DAMAGE_DEADLINE_MONTHS * DAYS_PER_MONTH;
/** Most colonists killed by an explosion (uniform from 0 to this, inclusive). */
export const MAX_EXPLOSION_DEATHS = 100;

/** Whether a building without power gets damaged today. */
export function rollDamage(rng: Rng): boolean {
  return rng() < DAILY_DAMAGE_PROBABILITY;
}

/** Days left before a building damaged on `damagedOn` explodes (0: it explodes today). */
export function daysBeforeExplosion(damagedOn: number, today: number): number {
  return Math.max(0, damagedOn + DAMAGE_DEADLINE_DAYS - today);
}

/** Colonists killed by an explosion: 0 to 100, never more than there are. */
export function explosionDeaths(colonists: number, rng: Rng): number {
  const deaths = Math.min(MAX_EXPLOSION_DEATHS, Math.floor(rng() * (MAX_EXPLOSION_DEATHS + 1)));
  return Math.min(colonists, deaths);
}
