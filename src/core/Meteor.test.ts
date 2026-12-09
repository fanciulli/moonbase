import { describe, expect, it } from 'vitest';
import { meteorCount, meteorDeaths, meteorTarget, rollMeteor } from './Meteor';

describe('Meteor', () => {
  it('1% chance per day', () => {
    expect(rollMeteor(() => 0.0099)).toBe(true);
    expect(rollMeteor(() => 0.01)).toBe(false);
  });

  it('targets every tile of the map', () => {
    expect(meteorTarget(64, 32, () => 0)).toEqual({ x: 0, y: 0 });
    expect(meteorTarget(64, 32, () => 0.999999)).toEqual({ x: 63, y: 31 });
  });

  it('kills 0 to 50 colonists, never more than there are', () => {
    expect(meteorDeaths(100, () => 0)).toBe(0);
    expect(meteorDeaths(100, () => 0.999999)).toBe(50);
    expect(meteorDeaths(20, () => 0.999999)).toBe(20);
  });
});

describe('meteorCount', () => {
  it('one meteorite, or a shower of 5 to 20 one time in 20', () => {
    expect(meteorCount(() => 0.05)).toBe(1);
    const shower = (roll: number) => {
      const values = [0.049, roll];
      return meteorCount(() => values.shift()!);
    };
    expect(shower(0)).toBe(5);
    expect(shower(0.999999)).toBe(20);
  });
});
