import { describe, expect, it } from 'vitest';
import { buildingType, depthKey, footprintOrigin, GameMap } from './GameMap';

describe('GameMap', () => {
  it('starts with all tiles free regolith', () => {
    const map = new GameMap(4, 3);
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 4; x++) {
        expect(map.tileAt(x, y)).toEqual({ terrain: 'regolith', building: null });
      }
    }
    expect(map.buildings).toHaveLength(0);
  });

  it('there are no tiles outside the map', () => {
    const map = new GameMap(4, 3);
    expect(map.tileAt(-1, 0)).toBeUndefined();
    expect(map.tileAt(4, 0)).toBeUndefined();
    expect(map.tileAt(0, 3)).toBeUndefined();
  });

  it('placing a building updates the tile', () => {
    const map = new GameMap(4, 4);
    const b = map.place('small-residential', 2, 1);
    expect(b).toMatchObject({ type: 'small-residential', x: 2, y: 1 });
    expect(map.tileAt(2, 1)!.building).toBe(b);
    expect(map.tileAt(1, 1)!.building).toBeNull();
    expect(map.buildings).toEqual([b]);
  });

  it('cannot build on an occupied tile or outside the map', () => {
    const map = new GameMap(4, 4);
    expect(map.place('small-residential', 0, 0)).not.toBeNull();
    expect(map.canPlace('small-residential', 0, 0)).toBe(false);
    expect(map.place('small-residential', 0, 0)).toBeNull();
    expect(map.place('small-residential', 4, 0)).toBeNull();
    expect(map.buildings).toHaveLength(1);
  });

  it('assigns a distinct id to each building', () => {
    const map = new GameMap(6, 6);
    const a = map.place('small-residential', 0, 0)!;
    const b = map.place('large-residential', 1, 0)!;
    expect(a.id).not.toBe(b.id);
  });
});

describe('GameMap footprints', () => {
  it('small buildings take 1x1 tiles, medium 2x2, large 4x4', () => {
    const map = new GameMap(8, 8);
    const m = map.place('medium-commercial', 0, 0)!;
    const l = map.place('large-solar', 2, 2)!;
    const covered = (b: typeof m, x0: number, y0: number, side: number) => {
      for (let y = y0; y < y0 + side; y++) {
        for (let x = x0; x < x0 + side; x++) expect(map.tileAt(x, y)!.building).toBe(b);
      }
    };
    covered(m, 0, 0, 2);
    covered(l, 2, 2, 4);
    expect(map.tileAt(2, 0)!.building).toBeNull();
    expect(map.tileAt(6, 6)!.building).toBeNull();
  });

  it('cannot place a building if any tile of its footprint is taken', () => {
    const map = new GameMap(8, 8);
    map.place('small-residential', 3, 3);
    // Every 4x4 origin whose footprint covers (3, 3) is refused...
    for (let y = 0; y <= 3; y++) {
      for (let x = 0; x <= 3; x++) expect(map.canPlace('large-residential', x, y)).toBe(false);
    }
    // ...the others are fine.
    expect(map.canPlace('large-residential', 4, 0)).toBe(true);
    expect(map.canPlace('large-residential', 0, 4)).toBe(true);
    expect(map.canPlace('medium-residential', 2, 2)).toBe(false);
    expect(map.canPlace('medium-residential', 1, 1)).toBe(true);
  });

  it('cannot place a building partly outside the map', () => {
    const map = new GameMap(8, 8);
    expect(map.canPlace('medium-residential', 7, 0)).toBe(false);
    expect(map.canPlace('large-residential', 0, 5)).toBe(false);
    expect(map.canPlace('large-residential', 4, 4)).toBe(true);
    expect(map.canPlace('large-residential', -1, 0)).toBe(false);
  });

  it('a failed placement leaves every tile free', () => {
    const map = new GameMap(8, 8);
    map.place('small-residential', 3, 3);
    expect(map.place('large-residential', 0, 0)).toBeNull();
    expect(map.tileAt(0, 0)!.building).toBeNull();
    expect(map.buildings).toHaveLength(1);
  });
});

describe('footprintOrigin', () => {
  it('is the tile under the pointer for a 1x1 footprint', () => {
    expect(footprintOrigin(3.0, 5.0, 1, 1)).toEqual({ x: 3, y: 5 });
    expect(footprintOrigin(3.99, 5.5, 1, 1)).toEqual({ x: 3, y: 5 });
  });

  it('centers larger footprints on the pointer, which always falls inside them', () => {
    for (const side of [2, 4]) {
      for (let fx = 10; fx < 12; fx += 0.25) {
        const o = footprintOrigin(fx, fx, side, side);
        expect(fx).toBeGreaterThanOrEqual(o.x);
        expect(fx).toBeLessThan(o.x + side);
        // The pointer is at most one tile away from the footprint center.
        expect(Math.abs(o.x + side / 2 - fx)).toBeLessThanOrEqual(0.5);
      }
    }
    expect(footprintOrigin(10.5, 10.5, 4, 4)).toEqual({ x: 9, y: 9 });
  });
});

describe('depthKey', () => {
  it('draws a small building in front of a large one after it', () => {
    const large = depthKey(0, 0, 4, 4);
    // In front of the large building along x or y, even near its back corner.
    expect(depthKey(4, 0, 1, 1)).toBeGreaterThan(large);
    expect(depthKey(0, 4, 1, 1)).toBeGreaterThan(large);
    // Behind it.
    expect(depthKey(-1, 0, 1, 1)).toBeLessThan(large);
    expect(depthKey(3, -1, 1, 1)).toBeLessThan(large);
  });

  it('orders buildings in front of each other, whatever their size', () => {
    const sizes = [1, 2, 4];
    for (const a of sizes) {
      for (const b of sizes) {
        // b right in front of a, along x and along y, at every offset where they touch.
        for (let off = -b + 1; off < a; off++) {
          expect(depthKey(a, off, b, b)).toBeGreaterThan(depthKey(0, 0, a, a));
          expect(depthKey(off, a, b, b)).toBeGreaterThan(depthKey(0, 0, a, a));
        }
      }
    }
  });
});

describe('GameMap.housingCapacity', () => {
  it('keeps a running total of the places of the placed buildings', () => {
    const map = new GameMap(8, 8);
    expect(map.housingCapacity).toBe(0);
    map.place('small-residential', 0, 0);
    expect(map.housingCapacity).toBe(20);
    map.place('medium-residential', 1, 0);
    map.place('large-residential', 3, 0);
    expect(map.housingCapacity).toBe(20 + 100 + 1000);
  });

  it('sums power and jobs of every kind of building', () => {
    const map = new GameMap(21, 4);
    const ids = [
      'small-residential', 'medium-residential', 'large-residential',
      'small-solar', 'medium-solar', 'large-solar',
      'small-commercial', 'medium-commercial', 'large-commercial',
    ] as const;
    let x = 0;
    for (const id of ids) {
      expect(map.place(id, x, 0)).not.toBeNull();
      x += buildingType(id).footprint.w;
    }
    expect(map.totals).toEqual({ housing: 1120, powerGeneration: 1120, powerConsumption: 2240, jobs: 1120 });
  });

  it('is unchanged when a placement fails', () => {
    const map = new GameMap(4, 4);
    map.place('large-residential', 0, 0);
    expect(map.place('small-residential', 0, 0)).toBeNull(); // occupied
    expect(map.place('small-residential', 5, 5)).toBeNull(); // outside
    expect(map.housingCapacity).toBe(1000);
  });
});
