/**
 * Turns real time into game days according to the selected speed.
 * Pure logic: no PixiJS, no DOM.
 */

export type GameSpeed = 'paused' | 'normal' | 'fast' | 'max';

export const GAME_SPEEDS: readonly GameSpeed[] = ['paused', 'normal', 'fast', 'max'];

/** Real seconds per game day at each running speed. */
export const SECONDS_PER_DAY: Record<Exclude<GameSpeed, 'paused'>, number> = {
  normal: 5,
  fast: 2.5,
  max: 1,
};

/**
 * Most days simulated by one update: after a long stall (e.g. a background
 * tab) the game skips ahead a little instead of replaying all the lost time.
 */
export const MAX_DAYS_PER_UPDATE = 3;

export class GameClock {
  speed: GameSpeed;
  /** Fraction of the current day already elapsed, 0..1: kept when the speed changes. */
  private progress = 0;

  constructor(speed: GameSpeed = 'normal') {
    this.speed = speed;
  }

  /** Advances by `dtMs` real milliseconds; returns the number of whole days to simulate. */
  update(dtMs: number): number {
    if (this.speed === 'paused' || !(dtMs > 0)) return 0;
    this.progress += dtMs / (SECONDS_PER_DAY[this.speed] * 1000);
    const days = Math.floor(this.progress);
    this.progress -= days;
    if (days > MAX_DAYS_PER_UPDATE) {
      this.progress = 0;
      return MAX_DAYS_PER_UPDATE;
    }
    return days;
  }
}
