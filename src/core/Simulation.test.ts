import { describe, expect, it } from 'vitest';
import { GameMap } from './GameMap';
import { newGame } from './newGame';
import { Simulation } from './Simulation';
import { Wallet } from './Wallet';

const never = () => 1; // no births
const noMeteors = () => 1;
const always = () => 0; // every colonist generates a new one (within the housing)

function sim(rng = never, colonists = 100) {
  const { map } = newGame(16, 16); // starting buildings at the center, row y = 0 free
  const wallet = new Wallet(1000);
  return { s: new Simulation(map, wallet, 0, colonists, rng, noMeteors), wallet, map };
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
  it('starts with 5000 credits, 100 colonists, a Medium Residential and Commercial and a Large Solar Generator', () => {
    const g = newGame();
    expect(g).toMatchObject({ credits: 5000, colonists: 100, day: 0 });
    expect(g.map.buildings.map(({ type, x, y }) => ({ type, x, y }))).toEqual([
      { type: 'medium-residential', x: 32, y: 32 },
      { type: 'medium-commercial', x: 32, y: 34 },
      { type: 'large-solar', x: 27, y: 32 },
    ]);
    expect(g.map.totals).toEqual({ housing: 100, powerGeneration: 1000, powerConsumption: 200, jobs: 100 });
  });

  it('starts with no alarm and no warning', () => {
    const g = newGame();
    const s = new Simulation(g.map, new Wallet(g.credits), g.day, g.colonists, Math.random, noMeteors);
    expect(s.overcrowded).toBe(false);
    expect(s.powerShortage).toBe(false);
    expect(s.jobShortage).toBe(false);
  });
});

describe('Simulation power grid', () => {
  it('disconnects buildings when consumption exceeds generation, and reconnects them', () => {
    const { s, map } = sim();
    expect(s.unpowered.size).toBe(0);
    // 1000 kW produced, 200 used: add 1000 kW of consumers.
    map.place('large-residential', 0, 0);
    expect(s.updatePower().changed).toBe(true);
    expect(s.unpowered.size).toBeGreaterThan(0);
    expect(s.poweredConsumption).toBeLessThanOrEqual(s.powerGeneration);
    expect(s.updatePower().changed).toBe(false);
    map.place('large-solar', 0, 12);
    s.updatePower();
    expect(s.unpowered.size).toBe(0);
  });
});

describe('Simulation.demolish', () => {
  it('removes the building and rebalances the power grid', () => {
    const { s, map } = sim();
    const solar = map.buildings.find((b) => b.type === 'large-solar')!;
    expect(s.unpowered.size).toBe(0);
    expect(s.demolish(solar.x + 3, solar.y + 3)?.building).toBe(solar);
    expect(s.powerGeneration).toBe(0);
    // Nothing left to power the residence and the commercial unit.
    expect(s.unpowered.size).toBe(2);
    expect(s.demolish(0, 0)).toBeNull();
  });

  it('releases the housing places', () => {
    const { s, map } = sim();
    const home = map.buildings.find((b) => b.type === 'medium-residential')!;
    s.demolish(home.x + 1, home.y);
    expect(s.capacity).toBe(0);
    expect(s.overcrowded).toBe(true);
  });
});

describe('power cut damage', () => {
  /** Map with the starting buildings and no generator: residence and commercial unit unpowered. */
  function blackout(rng: () => number) {
    const { s, map } = sim(rng);
    const solar = map.buildings.find((b) => b.type === 'large-solar')!;
    s.demolish(solar.x, solar.y);
    return { s, map };
  }

  it('damages unpowered buildings with a daily chance of 1/10 spread over the month', () => {
    // Below the daily probability (0.1 / 30): damage. Births need rng < 0.01 / 30 too.
    const { s, map } = blackout(() => 0.002);
    const report = s.advanceDay();
    expect(report.damaged).toHaveLength(2);
    expect(map.buildings.every((b) => b.condition === 'damaged' && b.damagedOn === 1)).toBe(true);
    expect(s.damagedBuildings).toHaveLength(2);
    expect(s.daysBeforeExplosion(s.damagedBuildings[0])).toBe(90);
  });

  it('never damages powered buildings', () => {
    const { s, map } = sim(() => 0.002);
    for (let i = 0; i < 30; i++) expect(s.advanceDay().damaged).toEqual([]);
    expect(map.buildings.every((b) => b.condition === 'ok')).toBe(true);
  });

  it('a damaged building is out of use: damaging the only residence ends the game', () => {
    const { s } = blackout(() => 0.002);
    s.advanceDay();
    expect(s.capacity).toBe(0);
    expect(s.jobs).toBe(0);
    expect(s.gameOverReason).toBe('overpopulation');
  });

  it('a damaged building explodes after 3 months: ruins, figures released, colonists killed', () => {
    const map = new GameMap(16, 16);
    map.place('large-residential', 0, 0); // 1000 places
    map.place('large-commercial', 4, 0); // 1000 jobs
    for (const [x, y] of [[8, 0], [12, 0], [0, 4]]) map.place('large-solar', x, y); // 3000 kW
    const target = map.place('medium-residential', 4, 4)!;
    let value = 0.002;
    const s = new Simulation(map, new Wallet(0), 0, 500, () => value, noMeteors);
    s.unpowered = new Set([target.id]); // as if disconnected
    s.advanceDay();
    expect(target.condition).toBe('damaged');
    expect(s.capacity).toBe(1000);
    value = 0.5; // no more damage or births; deaths: floor(0.5 * 101) = 50
    for (let i = 0; i < 89; i++) expect(s.advanceDay().exploded).toEqual([]);
    const report = s.advanceDay(); // day 91
    expect(report.exploded).toEqual([{ building: target, deaths: 50 }]);
    expect(s.colonists).toBe(450);
    expect(target.condition).toBe('destroyed');
    expect(map.totals).toEqual({ housing: 1000, powerGeneration: 3000, powerConsumption: 2000, jobs: 1000 });
    expect(s.unpowered.size).toBe(0);
    // Ruins keep their tiles until demolished.
    expect(map.tileAt(5, 5)?.building).toBe(target);
    expect(s.demolish(5, 5)?.building).toBe(target);
    expect(map.totals.powerConsumption).toBe(2000);
  });

  it('a damaged building is repaired when it gets power back', () => {
    let value = 0.002;
    const { s, map } = blackout(() => value);
    s.advanceDay();
    value = 0.5;
    map.place('large-solar', 0, 0);
    const update = s.updatePower();
    expect(update.repaired).toHaveLength(2);
    expect(map.buildings.every((b) => b.condition === 'ok' && b.damagedOn === null)).toBe(true);
    expect(s.unpowered.size).toBe(0);
  });
});

describe('Simulation.build', () => {
  it('a new consumer causing a shortage is the first to be disconnected', () => {
    const { s } = sim();
    // 1000 kW produced, 200 used: a Large Residential (1000 kW) makes it short by 200 kW.
    for (let i = 0; i < 5; i++) {
      const { s: fresh } = sim(() => i / 5);
      const built = fresh.build('large-residential', 0, 0)!;
      expect(fresh.unpowered).toEqual(new Set([built.building.id]));
    }
    expect(s.build('small-residential', 0, 0)?.building.type).toBe('small-residential');
    expect(s.unpowered.size).toBe(0);
    expect(s.build('small-residential', 0, 0)).toBeNull(); // tile taken
  });
});

describe('meteorites', () => {
  /** Meteorite rng: the strike roll, no shower, then the target x and y, then the deaths. */
  function meteor(tileX: number, tileY: number, deathsRoll = 0.5, side = 16) {
    const values = [0, 0.99, (tileX + 0.5) / side, (tileY + 0.5) / side, deathsRoll];
    let i = 0;
    return () => (i < values.length ? values[i++] : 1);
  }

  function world(meteorRng: () => number, colonists = 100) {
    const { map } = newGame(16, 16); // residence (8,8), commercial (8,10), large solar (3..6, 8..11)
    map.place('large-residential', 0, 0); // spare housing so the game goes on
    map.place('large-commercial', 12, 0); // spare jobs
    map.place('large-solar', 12, 12); // 2000 kW for 2200 kW of consumers: one building already dark
    const s = new Simulation(map, new Wallet(0), 0, colonists, never, meteorRng);
    return { s, map };
  }

  it('falls on a random tile with a 1% daily chance', () => {
    const { s } = world(() => 0.01);
    for (let i = 0; i < 10; i++) expect(s.advanceDay().meteors).toEqual([]);
  });

  it('on free ground: no damage', () => {
    const { s, map } = world(meteor(0, 15));
    const report = s.advanceDay();
    expect(report.meteorShower).toBe(false);
    expect(report.meteors).toEqual([{ x: 0, y: 15, building: null, destroyed: false, deaths: 0 }]);
    expect(map.tileAt(0, 15)?.terrain).toBe('crater');
    expect(map.buildings.every((b) => b.condition === 'ok')).toBe(true);
  });

  it('on any tile of a residence: destroys it whole, frees its housing and power, kills up to 50', () => {
    const { s, map } = world(meteor(9, 9, 0.999999), 1000);
    const home = map.tileAt(8, 8)!.building!;
    const before = { ...map.totals };
    const report = s.advanceDay();
    expect(report.meteorShower).toBe(false);
    expect(report.meteors).toEqual([{ x: 9, y: 9, building: home, destroyed: true, deaths: 50 }]);
    expect(home.condition).toBe('destroyed');
    expect(map.tileAt(8, 8)!.building).toBe(home); // ruins keep all its tiles
    expect(map.tileAt(9, 9)!.terrain).toBe('crater'); // under the ruins, on the tile hit
    expect(map.tileAt(8, 8)!.terrain).toBe('regolith');
    expect(s.colonists).toBe(950);
    expect(map.totals.housing).toBe(before.housing - 100);
    expect(map.totals.powerConsumption).toBe(before.powerConsumption - 100);
  });

  it('on a solar generator: no deaths, power lost and grid rebalanced', () => {
    const { s, map } = world(meteor(4, 9));
    const solar = map.tileAt(4, 9)!.building!;
    expect(solar.type).toBe('large-solar');
    const report = s.advanceDay();
    expect(report.meteorShower).toBe(false);
    expect(report.meteors).toMatchObject([{ building: solar, destroyed: true, deaths: 0 }]);
    expect(s.powerGeneration).toBe(1000);
    expect(s.unpowered.size).toBeGreaterThan(0);
    expect(s.poweredConsumption).toBeLessThanOrEqual(s.powerGeneration);
  });

  it('on ruins: nothing more to destroy', () => {
    const { s, map } = world(meteor(8, 10));
    const shop = map.tileAt(8, 10)!.building!;
    map.destroy(shop);
    const report = s.advanceDay();
    expect(report.meteorShower).toBe(false);
    expect(report.meteors).toEqual([{ x: 8, y: 10, building: shop, destroyed: false, deaths: 0 }]);
  });
});

describe('meteor showers', () => {
  it('1 meteorite day in 20 brings 5 to 20 meteorites, each on its own random tile', () => {
    const { map } = newGame(16, 16);
    // Strike, shower, count roll 0.999999 -> 20 meteorites, then x/y pairs on free row y = 0.
    const values = [0, 0.01, 0.999999];
    for (let i = 0; i < 20; i++) values.push(((i % 16) + 0.5) / 16, 0.5 / 16);
    let i = 0;
    const s = new Simulation(map, new Wallet(0), 0, 100, never, () => (i < values.length ? values[i++] : 1));
    const report = s.advanceDay();
    expect(report.meteorShower).toBe(true);
    expect(report.meteors).toHaveLength(20);
    expect(report.meteors.every((m) => m.y === 0 && m.building === null)).toBe(true);
    expect(map.tileAt(15, 0)?.terrain).toBe('crater');
  });
});

describe('colony ships', () => {
  it('announced on 1 January with passengers from the colony size, landing on the arrival date', () => {
    const { s } = sim(never, 100);
    const ship = s.announceShip()!;
    // rng 1 (never): last possible day, 30 Dec 2050.
    expect(ship).toEqual({ arrivalDay: 359, colonists: 500 });
    expect(s.announceShip()).toBeNull(); // already scheduled
    for (let d = 1; d < 359; d++) expect(s.advanceDay().shipArrived).toBeNull();
    const report = s.advanceDay();
    expect(report.shipArrived).toEqual(ship);
    expect(s.colonists).toBe(600);
    expect(s.ship).toBeNull();
  });

  it('a new ship every 1 January, sized on the colonists at that moment', () => {
    const map = new GameMap(16, 16);
    for (let x = 0; x < 16; x += 4) {
      map.place('large-residential', x, 0); // 4000 places
      map.place('large-commercial', x, 4); // 4000 jobs
      map.place('large-solar', x, 8);
      map.place('large-solar', x, 12);
    }
    // rng 0.5: a few births (Poisson), arrival on day 60 + 150 of the year.
    const s = new Simulation(map, new Wallet(0), 359, 5000, () => 0.5, noMeteors); // overcrowded, not lost
    const report = s.advanceDay(); // 1 Jan 2051
    expect(report.shipAnnounced).toEqual({ arrivalDay: 360 + 210, colonists: 5000 });
  });

  it('no ships after the first 100 years', () => {
    const { s } = sim(never, 100);
    s.day = 360 * 100 - 1;
    expect(s.advanceDay().shipAnnounced).toBeNull();
  });
});
