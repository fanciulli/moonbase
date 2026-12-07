import { describe, expect, it } from 'vitest';
import {
  DAILY_BIRTH_PROBABILITY,
  dailyBirths,
  isOvercrowded,
  isOverpopulated,
  monthlyTax,
  sampleBinomial,
  type Rng,
} from './Colony';

/** Deterministic RNG (mulberry32). */
function seeded(seed: number): Rng {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('monthlyTax', () => {
  it('pays 0.1 credits per colonist, rounded down', () => {
    expect(monthlyTax(0)).toBe(0);
    expect(monthlyTax(9)).toBe(0);
    expect(monthlyTax(10)).toBe(1);
    expect(monthlyTax(100)).toBe(10);
    expect(monthlyTax(1239)).toBe(123);
  });
});

describe('overcrowding', () => {
  it('is overcrowded with more colonists than places', () => {
    expect(isOvercrowded(100, 100)).toBe(false);
    expect(isOvercrowded(101, 100)).toBe(true);
    expect(isOvercrowded(1, 0)).toBe(true);
  });

  it('is game over from 30% above the places', () => {
    expect(isOverpopulated(129, 100)).toBe(false);
    expect(isOverpopulated(130, 100)).toBe(true);
    expect(isOverpopulated(25, 20)).toBe(false);
    expect(isOverpopulated(26, 20)).toBe(true);
    expect(isOverpopulated(1, 0)).toBe(true);
    expect(isOverpopulated(0, 0)).toBe(false);
  });
});

describe('dailyBirths', () => {
  it('is not limited by housing', () => {
    const always: Rng = () => 0;
    expect(dailyBirths(100, always)).toBe(100);
    expect(dailyBirths(0, always)).toBe(0);
  });

  it('averages 1% of the colonists over a month', () => {
    const rng = seeded(42);
    let births = 0;
    const months = 200;
    for (let d = 0; d < months * 30; d++) births += dailyBirths(1000, rng);
    expect(births / months).toBeGreaterThan(9);
    expect(births / months).toBeLessThan(11);
  });
});

describe('sampleBinomial', () => {
  it('returns 0 without trials or probability', () => {
    expect(sampleBinomial(0, 0.5, Math.random)).toBe(0);
    expect(sampleBinomial(10, 0, Math.random)).toBe(0);
  });

  for (const n of [500, 20_000, 2_000_000]) {
    it(`has mean n*p and stays within [0, n] (n = ${n})`, () => {
      const rng = seeded(n);
      const samples = 2000;
      let sum = 0;
      for (let i = 0; i < samples; i++) {
        const k = sampleBinomial(n, DAILY_BIRTH_PROBABILITY, rng);
        expect(k).toBeGreaterThanOrEqual(0);
        expect(k).toBeLessThanOrEqual(n);
        expect(Number.isInteger(k)).toBe(true);
        sum += k;
      }
      const mean = n * DAILY_BIRTH_PROBABILITY;
      expect(Math.abs(sum / samples - mean)).toBeLessThan(Math.max(0.1, mean * 0.05));
    });
  }
});
