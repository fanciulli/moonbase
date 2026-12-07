import { STARTING_COLONISTS } from './Colony';
import { GameMap } from './GameMap';
import type { GameState } from './saveGame';
import { STARTING_CREDITS } from './Wallet';

/** Starting state. Pure logic: no PixiJS, no DOM. */

export const MAP_WIDTH = 64;
export const MAP_HEIGHT = 64;

/**
 * A new game on 1 January 2050: 1000 credits and 100 colonists living in a
 * Medium Residential at the center of the map.
 */
export function newGame(width = MAP_WIDTH, height = MAP_HEIGHT): GameState {
  const map = new GameMap(width, height);
  map.place('medium-residential', Math.floor(width / 2), Math.floor(height / 2));
  return { map, credits: STARTING_CREDITS, day: 0, colonists: STARTING_COLONISTS };
}
