import { describe, expect, it } from 'vitest';
import { newGame } from './newGame';
import { Simulation } from './Simulation';
import { Wallet } from './Wallet';

const never = () => 1; // no births
const always = () => 0; // every colonist generates a new one (within the housing)

function sim(rng = never, colonists = 100) {
  const { map } = newGame(16, 16); // starting buildings at the center, row y = 0 free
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

  it('reports a power shortage when the buildings use more than the generators produce', () => {
    const { s, map } = sim();
    expect(s.powerShortage).toBe(false); // 200 kW used, 1000 kW produced
    map.place('large-residential', 0, 0); // x 0..3
    expect(s.powerConsumption).toBe(1200);
    expect(s.powerShortage).toBe(true);
    map.place('small-solar', 4, 0);
    expect(s.powerGeneration).toBe(1020);
    expect(s.powerShortage).toBe(true);
    map.place('medium-solar', 5, 0); // x 5..6
    expect(s.powerGeneration).toBe(1120);
    map.place('small-commercial', 7, 0); // commercial units use power too
    expect(s.powerConsumption).toBe(1220);
    expect(s.powerShortage).toBe(true);
    map.place('large-solar', 8, 0); // x 8..11
    expect(s.powerShortage).toBe(false);
  });

  it('warns when jobs drop below 60% of the colonists, and ends the game below 50%', () => {
    const { s, map } = sim(never, 166);
    map.place('large-residential', 0, 0); // room for everyone: only jobs matter here
    expect(s.jobShortage).toBe(false); // 100 jobs for 166 colonists: 60%
    s.colonists = 167;
    expect(s.jobShortage).toBe(true);
    expect(s.gameOver).toBe(false);
    s.colonists = 200; // exactly 50%: still playing
    expect(s.gameOver).toBe(false);
    s.colonists = 201;
    expect(s.gameOverReason).toBe('unemployment');
    const day = s.day;
    s.advanceDay();
    expect(s.day).toBe(day); // the simulation stops
    map.place('small-commercial', 4, 0);
    expect(s.jobs).toBe(120);
    expect(s.gameOver).toBe(false);
    expect(s.jobShortage).toBe(true); // 120 / 201 = 59%
  });

  it('ends the game at 30% above the capacity, then stops', () => {
    const { s, map } = sim(never, 129);
    expect(s.gameOver).toBe(false);
    s.colonists = 130;
    expect(s.gameOverReason).toBe('overpopulation');
    const day = s.day;
    expect(s.advanceDay()).toMatchObject({ births: 0, tax: 0 });
    expect(s.day).toBe(day);
    map.place('small-residential', 0, 0); // 120 places: 130 is no longer past the limit
    expect(s.gameOver).toBe(false);
  });
});

describe('newGame', () => {
  it('starts with 1000 credits, 100 colonists, a Medium Residential and Commercial and a Large Solar Generator', () => {
    const g = newGame();
    expect(g).toMatchObject({ credits: 1000, colonists: 100, day: 0 });
    expect(g.map.buildings.map(({ type, x, y }) => ({ type, x, y }))).toEqual([
      { type: 'medium-residential', x: 32, y: 32 },
      { type: 'medium-commercial', x: 32, y: 34 },
      { type: 'large-solar', x: 27, y: 32 },
    ]);
    expect(g.map.totals).toEqual({ housing: 100, powerGeneration: 1000, powerConsumption: 200, jobs: 100 });
  });

  it('starts with no alarm and no warning', () => {
    const g = newGame();
    const s = new Simulation(g.map, new Wallet(g.credits), g.day, g.colonists);
    expect(s.overcrowded).toBe(false);
    expect(s.powerShortage).toBe(false);
    expect(s.jobShortage).toBe(false);
  });
});
