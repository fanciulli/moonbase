import { describe, expect, it } from 'vitest';
import { newGame } from './newGame';
import { Simulation } from './Simulation';
import { Wallet } from './Wallet';

const never = () => 1; // no births
const always = () => 0; // every colonist generates a new one (within the housing)

function sim(rng = never, colonists = 100) {
  const { map } = newGame(8, 8);
  const wallet = new Wallet(1000);
  return { s: new Simulation(map, wallet, 0, colonists, rng), wallet, map };
}

describe('Simulation', () => {
  it('advances the date one day at a time', () => {
    const { s } = sim();
    expect(s.advanceDay().date).toEqual({ year: 2050, month: 1, day: 2 });
    expect(s.day).toBe(1);
  });

  it('collects taxes only when a month ends', () => {
    const { s, wallet } = sim();
    for (let i = 0; i < 29; i++) expect(s.advanceDay().tax).toBe(0);
    expect(wallet.credits).toBe(1000);
    const report = s.advanceDay();
    expect(report.date).toEqual({ year: 2050, month: 2, day: 1 });
    expect(report.tax).toBe(10);
    expect(wallet.credits).toBe(1010);
  });

  it('grows beyond the housing capacity, becoming overcrowded', () => {
    const { s } = sim(always, 60);
    expect(s.capacity).toBe(100); // the starting Medium Residential
    expect(s.overcrowded).toBe(false);
    expect(s.advanceDay().births).toBe(60);
    expect(s.colonists).toBe(120);
    expect(s.overcrowded).toBe(true);
    expect(s.gameOver).toBe(false);
  });

  it('ends the game at 30% above the capacity, then stops', () => {
    const { s, map } = sim(never, 129);
    expect(s.gameOver).toBe(false);
    s.colonists = 130;
    expect(s.gameOver).toBe(true);
    const day = s.day;
    expect(s.advanceDay()).toMatchObject({ births: 0, tax: 0 });
    expect(s.day).toBe(day);
    map.place('small-residential', 0, 0); // 120 places: 130 is no longer past the limit
    expect(s.gameOver).toBe(false);
  });
});

describe('newGame', () => {
  it('starts with 1000 credits, 100 colonists and a Medium Residential at the center', () => {
    const g = newGame();
    expect(g).toMatchObject({ credits: 1000, colonists: 100, day: 0 });
    expect(g.map.buildings.map(({ type, x, y }) => ({ type, x, y }))).toEqual([
      { type: 'medium-residential', x: 32, y: 32 },
    ]);
    expect(g.map.housingCapacity).toBe(100);
  });
});
