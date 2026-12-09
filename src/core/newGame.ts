import { STARTING_COLONISTS } from './Colony';
import { GameMap } from './GameMap';
import type { GameState } from './saveGame';
import { STARTING_CREDITS } from './Wallet';

/** Starting state. Pure logic: no PixiJS, no DOM. */

export const MAP_WIDTH = 64;
export const MAP_HEIGHT = 64;

/**
 * A new game on 1 January 2050: 5000 credits and 100 colonists. At the center of
 * the map: a Medium Residential (2x2, 100 places, uses 100 kW), a Medium Commercial
 * in front of it (2x2, 100 jobs, uses 100 kW) and a Large Solar Generator (4x4,
 * 1000 kW) one free tile away from the residence.
 */
export function newGame(width = MAP_WIDTH, height = MAP_HEIGHT): GameState {
  const map = new GameMap(width, height);
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  map.place('medium-residential', cx, cy); // x cx..cx+1, y cy..cy+1
  map.place('medium-commercial', cx, cy + 2); // right in front: y cy+2..cy+3
  map.place('large-solar', cx - 5, cy); // x cx-5..cx-2: one free column (cx-1) in between
  // The first colony ship is announced by the simulation when the game starts (1 January 2050).
  return { map, credits: STARTING_CREDITS, day: 0, colonists: STARTING_COLONISTS, ship: null };
}
