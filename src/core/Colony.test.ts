import { describe, expect, it } from 'vitest';
import {
  DAILY_BIRTH_PROBABILITY,
  dailyBirths,
  isJobShortage,
  isMassUnemployment,
  jobsPercent,
  isOvercrowded,
  isOverpopulated,
  isPowerShortage,
  overpopulationThreshold,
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

describe('overpopulationThreshold', () => {
  it('is the first number of colonists that ends the game', () => {
    for (const capacity of [0, 1, 7, 20, 100, 120, 1120]) {
      const t = overpopulationThreshold(capacity);
      expect(isOverpopulated(t, capacity)).toBe(true);
      expect(isOverpopulated(t - 1, capacity)).toBe(false);
    }
    expect(overpopulationThreshold(100)).toBe(130);
  });
});

describe('power and jobs', () => {
  it('is a power shortage when consumption exceeds generation', () => {
    expect(isPowerShortage(100, 100)).toBe(false);
    expect(isPowerShortage(101, 100)).toBe(true);
    expect(isPowerShortage(0, 0)).toBe(false);
  });

  it('warns when jobs are fewer than 60% of the colonists', () => {
    expect(isJobShortage(60, 100)).toBe(false);
    expect(isJobShortage(59, 100)).toBe(true);
    expect(isJobShortage(12, 21)).toBe(true); // 57%
    expect(isJobShortage(0, 0)).toBe(false);
  });

  it('is game over when jobs are fewer than half of the colonists', () => {
    expect(isMassUnemployment(50, 100)).toBe(false);
    expect(isMassUnemployment(49, 100)).toBe(true);
    expect(isMassUnemployment(10, 21)).toBe(true);
    expect(isMassUnemployment(0, 0)).toBe(false);
    expect(isMassUnemployment(0, 1)).toBe(true);
  });

  it('computes the jobs percentage, rounded down', () => {
    expect(jobsPercent(100, 104)).toBe(96);
    expect(jobsPercent(100, 200)).toBe(50);
    expect(jobsPercent(5, 0)).toBe(100);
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
