import { describe, expect, it } from 'vitest';
import { DAILY_DAMAGE_PROBABILITY, daysBeforeExplosion, explosionDeaths, rollDamage } from './Damage';

describe('Damage', () => {
  it('1 in 10 per month, spread over 30 days', () => {
    expect(DAILY_DAMAGE_PROBABILITY).toBeCloseTo(0.1 / 30);
    expect(rollDamage(() => DAILY_DAMAGE_PROBABILITY - 1e-9)).toBe(true);
    expect(rollDamage(() => DAILY_DAMAGE_PROBABILITY)).toBe(false);
  });

  it('explodes 90 days after the damage', () => {
    expect(daysBeforeExplosion(10, 10)).toBe(90);
    expect(daysBeforeExplosion(10, 99)).toBe(1);
    expect(daysBeforeExplosion(10, 100)).toBe(0);
    expect(daysBeforeExplosion(10, 200)).toBe(0);
  });

  it('kills 0 to 100 colonists, never more than there are', () => {
    expect(explosionDeaths(500, () => 0)).toBe(0);
    expect(explosionDeaths(500, () => 0.999999)).toBe(100);
    expect(explosionDeaths(30, () => 0.999999)).toBe(30);
  });
});
