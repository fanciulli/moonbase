import { describe, expect, it } from 'vitest';
import { GameClock, MAX_DAYS_PER_UPDATE } from './GameClock';

describe('GameClock', () => {
  it('takes 5 seconds per day at normal speed', () => {
    const clock = new GameClock('normal');
    expect(clock.update(4999)).toBe(0);
    expect(clock.update(1)).toBe(1);
    expect(clock.update(5000)).toBe(1);
  });

  it('takes 1 second per day at max speed and 2.5 at fast speed', () => {
    const max = new GameClock('max');
    expect(max.update(1000)).toBe(1);
    const fast = new GameClock('fast');
    expect(fast.update(2000)).toBe(0);
    expect(fast.update(500)).toBe(1);
  });

  it('stands still when paused', () => {
    const clock = new GameClock('paused');
    expect(clock.update(60_000)).toBe(0);
  });

  it('keeps the progress through the day when the speed changes', () => {
    const clock = new GameClock('normal');
    clock.update(2500); // half a day
    clock.speed = 'max';
    expect(clock.update(499)).toBe(0);
    expect(clock.update(1)).toBe(1);
  });

  it('caps the days simulated after a long stall', () => {
    const clock = new GameClock('max');
    expect(clock.update(60_000)).toBe(MAX_DAYS_PER_UPDATE);
    expect(clock.update(999)).toBe(0);
  });
});
