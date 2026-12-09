import { describe, expect, it } from 'vitest';
import { buildingType, GameMap } from './GameMap';
import { shedLoad } from './PowerGrid';

/** Deterministic rng cycling through the given values. */
function seq(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

function used(map: GameMap, off: ReadonlySet<number>) {
  return map.buildings
    .filter((b) => !off.has(b.id))
    .reduce((sum, b) => sum + buildingType(b.type).powerConsumption, 0);
}

/** 4 Small Residential (20 kW each) and a Small Solar (20 kW). */
function smallBase() {
  const map = new GameMap(8, 8);
  for (let x = 0; x < 4; x++) map.place('small-residential', x, 0);
  map.place('small-solar', 0, 2);
  return map;
}

describe('shedLoad', () => {
  it('disconnects nothing when the generation is enough', () => {
    const map = smallBase();
    expect(shedLoad(map.buildings, 80).size).toBe(0);
  });

  it('disconnects just enough consumers to fit in the generation', () => {
    const map = smallBase();
    const off = shedLoad(map.buildings, 20, new Set(), seq(0.3, 0.7, 0.1));
    expect(off.size).toBe(3);
    expect(used(map, off)).toBeLessThanOrEqual(20);
  });

  it('never disconnects generators', () => {
    const map = smallBase();
    const solar = map.buildings.find((b) => b.type === 'small-solar')!;
    for (let seed = 0; seed < 10; seed++) {
      expect(shedLoad(map.buildings, 0, new Set(), seq(seed / 10)).has(solar.id)).toBe(false);
    }
  });

  it('keeps the previous choice when nothing changes', () => {
    const map = smallBase();
    const off = shedLoad(map.buildings, 40, new Set(), seq(0.9, 0.2));
    expect(shedLoad(map.buildings, 40, off, seq(0.1, 0.5))).toEqual(off);
  });

  it('reconnects buildings when spare power is available', () => {
    const map = smallBase();
    const off = shedLoad(map.buildings, 20);
    expect(off.size).toBe(3);
    const after = shedLoad(map.buildings, 60, off);
    expect(after.size).toBe(1);
    expect([...after].every((id) => off.has(id))).toBe(true);
  });

  it('picks buildings at random, with mixed sizes still within the generation', () => {
    const map = new GameMap(16, 16);
    map.place('medium-residential', 0, 0); // 100 kW
    map.place('small-commercial', 4, 0); // 20 kW
    map.place('small-residential', 6, 0); // 20 kW
    const chosen = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const off = shedLoad(map.buildings, 100, new Set(), seq(seed / 20, (seed * 7) % 20 / 20));
      expect(used(map, off)).toBeLessThanOrEqual(100);
      chosen.add([...off].sort().join(','));
    }
    expect(chosen.size).toBeGreaterThan(1);
  });

  it('disconnects the buildings in `first` before any other', () => {
    const map = smallBase(); // 4 x 20 kW, generation 20 kW below
    const newest = map.buildings[3];
    for (let seed = 0; seed < 10; seed++) {
      // 20 kW short: the new building alone is enough.
      const off = shedLoad(map.buildings, 60, new Set(), seq(seed / 10), new Set([newest.id]));
      expect(off).toEqual(new Set([newest.id]));
    }
  });

  it('after the buildings in `first`, picks the others at random', () => {
    const map = smallBase();
    const newest = map.buildings[3];
    const others = new Set<string>();
    for (let seed = 0; seed < 10; seed++) {
      // 40 kW short: the new building and one random other.
      const off = shedLoad(map.buildings, 40, new Set(), seq(seed / 10), new Set([newest.id]));
      expect(off.size).toBe(2);
      expect(off.has(newest.id)).toBe(true);
      others.add([...off].filter((id) => id !== newest.id).join());
    }
    expect(others.size).toBeGreaterThan(1);
  });

  it('reconnects the buildings in `first` last', () => {
    const map = new GameMap(16, 16);
    const small = map.place('small-residential', 0, 0)!; // 20 kW, just placed
    const medium = map.place('medium-residential', 2, 0)!; // 100 kW
    // 110 kW short: the new building first, then the medium one; neither fits back in 10 kW.
    let off = shedLoad(map.buildings, 10, new Set(), seq(0.5), new Set([small.id]));
    expect(off).toEqual(new Set([small.id, medium.id]));
    // With 100 kW, either could come back alone: the earlier building wins.
    off = shedLoad(map.buildings, 100, off, seq(0.5), new Set([small.id]));
    expect(off).toEqual(new Set([small.id]));
  });
});
