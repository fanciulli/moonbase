import type { Rng } from './Colony';

/**
 * Meteorite strikes. Pure logic: no PixiJS, no DOM.
 *
 * Every day there is a 1% chance that a meteorite hits the map, on a random
 * tile; 1 time in 20 it is a meteor shower instead, 5 to 20 meteorites each on
 * its own random tile. Whatever building stands there is destroyed whole (every tile of its
 * footprint), and becomes ruins; a hit on a residence or a commercial unit kills
 * 0 to 50 colonists.
 */

export const DAILY_METEOR_PROBABILITY = 0.01;
/** Most colonists killed by a meteorite hitting a residence or a commercial unit. */
export const MAX_METEOR_DEATHS = 50;

/** Share of the meteorite days that bring a meteor shower. */
export const METEOR_SHOWER_PROBABILITY = 1 / 20;
/** Meteorites in a shower: uniform between these, inclusive. */
export const METEOR_SHOWER_MIN = 5;
export const METEOR_SHOWER_MAX = 20;

/**
 * Meteorites falling on a meteorite day: 1, or 5 to 20 for a meteor shower
 * (1 time in 20).
 */
export function meteorCount(rng: Rng): number {
  if (rng() >= METEOR_SHOWER_PROBABILITY) return 1;
  const span = METEOR_SHOWER_MAX - METEOR_SHOWER_MIN + 1;
  return METEOR_SHOWER_MIN + Math.min(span - 1, Math.floor(rng() * span));
}

/** Whether a meteorite falls today. */
export function rollMeteor(rng: Rng): boolean {
  return rng() < DAILY_METEOR_PROBABILITY;
}

/** Random tile of a width x height map, every tile equally likely. */
export function meteorTarget(width: number, height: number, rng: Rng): { x: number; y: number } {
  return {
    x: Math.min(width - 1, Math.floor(rng() * width)),
    y: Math.min(height - 1, Math.floor(rng() * height)),
  };
}

/** Colonists killed by a meteorite on a residence or commercial unit: 0 to 50, never more than there are. */
export function meteorDeaths(colonists: number, rng: Rng): number {
  return Math.min(colonists, MAX_METEOR_DEATHS, Math.floor(rng() * (MAX_METEOR_DEATHS + 1)));
}
