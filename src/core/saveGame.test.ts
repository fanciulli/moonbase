import { describe, expect, it } from 'vitest';
import { GameMap } from './GameMap';
import type { GameState } from './saveGame';
import { parseSave, saveFileName, saveToJson, serializeGame, SAVE_FORMAT, SAVE_VERSION } from './saveGame';

function sampleMap(): GameMap {
  const map = new GameMap(8, 10);
  map.place('small-residential', 0, 0); // 1x1
  map.place('large-residential', 4, 2); // 4x4: x 4..7, y 2..5
  map.place('medium-residential', 1, 2); // 2x2: x 1..2, y 2..3
  map.place('large-commercial', 0, 6); // 4x4: x 0..3, y 6..9; 1000 jobs
  return map;
}

/** 2 Mar 2051: one year, one month and one day after the start. */
const DAY = 360 + 30 + 1;

function sampleState(): GameState {
  return { map: sampleMap(), credits: 250, day: DAY, colonists: 300 };
}

/** Valid save as a plain object, to be tampered with by the rejection tests. */
function validSave(): any {
  return JSON.parse(saveToJson(sampleState()));
}

describe('serializeGame', () => {
  it('captures dimensions, terrain, buildings, credits, date and colonists', () => {
    const now = new Date('2026-12-07T10:20:30Z');
    const data = serializeGame(sampleState(), now);
    expect(data.format).toBe(SAVE_FORMAT);
    expect(data.version).toBe(SAVE_VERSION);
    expect(data.savedAt).toBe('2026-12-07T10:20:30.000Z');
    expect(data.credits).toBe(250);
    expect(data.date).toEqual({ year: 2051, month: 2, day: 2 });
    expect(data.colonists).toBe(300);
    expect(data.map.width).toBe(8);
    expect(data.map.height).toBe(10);
    expect(data.map.terrain).toHaveLength(80);
    expect(data.map.terrain.every((t) => t === 'regolith')).toBe(true);
    expect(data.map.buildings).toEqual([
      { type: 'small-residential', x: 0, y: 0 },
      { type: 'large-residential', x: 4, y: 2 },
      { type: 'medium-residential', x: 1, y: 2 },
      { type: 'large-commercial', x: 0, y: 6 },
    ]);
  });
});

describe('parseSave', () => {
  it('round-trips a map with buildings, credits, date and colonists', () => {
    const original = sampleMap();
    const { map, credits, day, colonists } = parseSave(saveToJson({ ...sampleState(), map: original }));
    expect(credits).toBe(250);
    expect(day).toBe(DAY);
    expect(colonists).toBe(300);
    expect(map.width).toBe(8);
    expect(map.height).toBe(10);
    expect(map.buildings.map(({ type, x, y }) => ({ type, x, y }))).toEqual(
      original.buildings.map(({ type, x, y }) => ({ type, x, y })),
    );
    expect(map.tileAt(7, 5)!.building?.type).toBe('large-residential'); // far corner of the 4x4
    expect(map.tileAt(2, 3)!.building?.type).toBe('medium-residential'); // far corner of the 2x2
    expect(map.tileAt(1, 1)!.building).toBeNull();
    expect(map.housingCapacity).toBe(20 + 1000 + 100); // rebuilt from the building types
  });

  it('round-trips an empty map with zero credits', () => {
    const { map, credits, day, colonists } = parseSave(
      saveToJson({ map: new GameMap(2, 5), credits: 0, day: 0, colonists: 0 }),
    );
    expect(credits).toBe(0);
    expect(day).toBe(0);
    expect(colonists).toBe(0);
    expect(map.width).toBe(2);
    expect(map.height).toBe(5);
    expect(map.buildings).toHaveLength(0);
  });

  const reject = (mutate: (s: any) => void, message: RegExp) => {
    const s = validSave();
    mutate(s);
    expect(() => parseSave(JSON.stringify(s))).toThrow(message);
  };

  it('round-trips damaged buildings and ruins', () => {
    const map = sampleMap();
    const [small, large] = map.buildings;
    map.damage(small, DAY - 10);
    map.destroy(large);
    const json = saveToJson({ ...sampleState(), map, colonists: 100 });
    const saved = JSON.parse(json).map.buildings;
    expect(saved[0]).toEqual({ type: 'small-residential', x: 0, y: 0, condition: 'damaged', damagedOn: { year: 2051, month: 1, day: 22 } });
    expect(saved[1]).toEqual({ type: 'large-residential', x: 4, y: 2, condition: 'destroyed' });
    const loaded = parseSave(json).map;
    expect(loaded.buildings[0]).toMatchObject({ condition: 'damaged', damagedOn: DAY - 10 });
    expect(loaded.buildings[1]).toMatchObject({ condition: 'destroyed', damagedOn: null });
    expect(loaded.housingCapacity).toBe(100); // damaged buildings and ruins house nobody
  });

  it('loads a version 2 save: every building in working order', () => {
    const v2 = validSave();
    v2.version = 2;
    const { map } = parseSave(JSON.stringify(v2));
    expect(map.buildings.every((b) => b.condition === 'ok')).toBe(true);
  });

  it('rejects an unknown building condition', () => {
    reject((s) => (s.map.buildings[0].condition = 'burning'), /unknown condition/);
  });

  it('rejects a damaged building without a valid damage date, or damaged too long ago', () => {
    reject((s) => (s.map.buildings[0].condition = 'damaged'), /valid damage date/);
    reject((s) => {
      s.map.buildings[0].condition = 'damaged';
      s.map.buildings[0].damagedOn = { year: 2050, month: 1, day: 1 };
    }, /within the last 3 months/);
  });

  it('round-trips meteorite craters', () => {
    const map = sampleMap();
    map.setTerrain(2, 0, 'crater');
    const loaded = parseSave(saveToJson({ ...sampleState(), map })).map;
    expect(loaded.tileAt(2, 0)?.terrain).toBe('crater');
    expect(loaded.tileAt(3, 0)?.terrain).toBe('regolith');
  });

  it('round-trips the colony ship', () => {
    const json = saveToJson({ ...sampleState(), ship: { arrivalDay: DAY + 100, colonists: 1000 } });
    expect(JSON.parse(json).ship).toEqual({ arrival: { year: 2051, month: 5, day: 12 }, colonists: 1000 });
    expect(parseSave(json).ship).toEqual({ arrivalDay: DAY + 100, colonists: 1000 });
    expect(parseSave(saveToJson(sampleState())).ship).toBeNull();
  });

  it('rejects a colony ship landing in the past or without passengers', () => {
    reject((s) => (s.ship = { arrival: { year: 2050, month: 5, day: 1 }, colonists: 1000 }), /not in the future/);
    reject((s) => (s.ship = { arrival: { year: 2051, month: 6, day: 1 }, colonists: 0 }), /positive integer/);
    reject((s) => (s.ship = { colonists: 1000 }), /valid arrival date/);
  });

  it('loads a version 3 save without a colony ship', () => {
    const v3 = validSave();
    v3.version = 3;
    v3.ship = { arrival: { year: 2051, month: 6, day: 1 }, colonists: 1000 }; // ignored
    expect(parseSave(JSON.stringify(v3)).ship).toBeNull();
  });

  it('rejects invalid JSON', () => {
    expect(() => parseSave('{not json')).toThrow(/not valid JSON/);
  });

  it('rejects non-object JSON', () => {
    expect(() => parseSave('[1, 2]')).toThrow(/expected a JSON object/);
  });

  it('rejects a wrong format', () => {
    reject((s) => (s.format = 'other-game'), /not a Moonbase save/);
  });

  it('rejects an unsupported version', () => {
    reject((s) => (s.version = 99), /Unsupported save version/);
  });

  it('loads a version 1 save: start date, starting colonists up to the housing capacity', () => {
    const v1 = validSave();
    v1.version = 1;
    delete v1.date;
    delete v1.colonists;
    expect(parseSave(JSON.stringify(v1))).toMatchObject({ credits: 250, day: 0, colonists: 100 });
    v1.map.buildings = [
      { type: 'small-residential', x: 0, y: 0 },
      { type: 'small-commercial', x: 1, y: 0 },
    ];
    expect(parseSave(JSON.stringify(v1)).colonists).toBe(20);
  });

  it('rejects an invalid date', () => {
    reject((s) => delete s.date, /date must be a valid game date/);
    reject((s) => (s.date.day = 31), /date must be a valid game date/);
    reject((s) => (s.date.month = 13), /date must be a valid game date/);
    reject((s) => (s.date.year = 2049), /date must be a valid game date/);
  });

  it('rejects invalid colonists', () => {
    reject((s) => (s.colonists = -1), /colonists must be a non-negative integer/);
    reject((s) => (s.colonists = 2.5), /colonists must be a non-negative integer/);
    reject((s) => (s.colonists = 1456), /past the overcrowding limit/); // 130% of 1120
  });

  it('rejects a save already lost to unemployment', () => {
    reject((s) => (s.map.buildings = s.map.buildings.slice(0, 3)), /below the employment limit/); // no jobs
    const s = validSave();
    s.colonists = 1000;
    s.map.buildings[3] = { type: 'medium-commercial', x: 0, y: 6 }; // 100 jobs for 1000 colonists
    expect(() => parseSave(JSON.stringify(s))).toThrow(/below the employment limit/);
  });

  it('loads an overcrowded colony below the limit', () => {
    const s = validSave();
    s.colonists = 1455;
    expect(parseSave(JSON.stringify(s)).colonists).toBe(1455);
  });

  it('rejects an unknown building type', () => {
    reject((s) => (s.map.buildings[0].type = 'castle'), /unknown type "castle"/);
  });

  it('rejects overlapping buildings', () => {
    reject((s) => s.map.buildings.push({ type: 'small-residential', x: 0, y: 0 }), /overlaps/);
    // On a tile covered by the 4x4 building, away from its origin.
    reject((s) => s.map.buildings.push({ type: 'small-residential', x: 6, y: 4 }), /overlaps/);
  });

  it('rejects buildings outside the map', () => {
    reject((s) => (s.map.buildings[0].x = 8), /outside the map/);
    // The origin is inside, but the 2x2 footprint is not.
    reject((s) => (s.map.buildings[2] = { type: 'medium-residential', x: 0, y: 5 }), /outside the map/);
  });

  it('rejects non-integer building coordinates', () => {
    reject((s) => (s.map.buildings[0].y = 0.5), /invalid coordinates/);
  });

  it('rejects negative credits', () => {
    reject((s) => (s.credits = -1), /credits must be a non-negative integer/);
  });

  it('rejects non-integer credits', () => {
    reject((s) => (s.credits = 1.5), /credits must be a non-negative integer/);
  });

  it('rejects a terrain length mismatch', () => {
    reject((s) => s.map.terrain.pop(), /terrain must list exactly 80 tiles/);
  });

  it('rejects an unknown terrain', () => {
    reject((s) => (s.map.terrain[5] = 'lava'), /unknown terrain "lava" at tile 5/);
  });

  it('rejects invalid map dimensions', () => {
    reject((s) => (s.map.width = 0), /map size/);
    reject((s) => (s.map.height = 2.5), /map size/);
    reject((s) => (s.map.width = 100000), /map size/);
  });

  it('rejects a missing map', () => {
    reject((s) => delete s.map, /missing map/);
  });
});

describe('saveFileName', () => {
  it('uses the local date and time', () => {
    expect(saveFileName(new Date(2026, 0, 5, 7, 8, 9))).toBe('moonbase-save-20260105-070809.json');
  });
});
