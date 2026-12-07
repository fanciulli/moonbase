import { describe, expect, it } from 'vitest';
import { GameMap } from './GameMap';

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
    const map = new GameMap(4, 4);
    const a = map.place('small-residential', 0, 0)!;
    const b = map.place('large-residential', 1, 0)!;
    expect(a.id).not.toBe(b.id);
  });
});

describe('GameMap.housingCapacity', () => {
  it('keeps a running total of the places of the placed buildings', () => {
    const map = new GameMap(4, 4);
    expect(map.housingCapacity).toBe(0);
    map.place('small-residential', 0, 0);
    expect(map.housingCapacity).toBe(20);
    map.place('medium-residential', 1, 0);
    map.place('large-residential', 2, 0);
    expect(map.housingCapacity).toBe(20 + 100 + 1000);
  });

  it('is unchanged when a placement fails', () => {
    const map = new GameMap(2, 2);
    map.place('large-residential', 0, 0);
    expect(map.place('small-residential', 0, 0)).toBeNull(); // occupied
    expect(map.place('small-residential', 5, 5)).toBeNull(); // outside
    expect(map.housingCapacity).toBe(1000);
  });
});
