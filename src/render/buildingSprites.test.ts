import { beforeAll, describe, expect, it } from 'vitest';
import { BUILDINGS } from '../core/buildings';
import { PALETTE } from './palette';
let animationBatch: (n: number) => number;

/** Minimal canvas stand-in: records the color of every pixel painted with fillRect. */
function fakeCanvas() {
  const c = { width: 0, height: 0, px: new Map<string, string>(), getContext: () => ctx };
  const ctx = {
    canvas: c,
    fillStyle: '',
    imageSmoothingEnabled: true,
    // Pixel access, enough for shading and the damage effects.
    getImageData() {
      const d = new Uint8ClampedArray(c.width * c.height * 4);
      for (const [k, v] of c.px) {
        const [x, y] = k.split(',').map(Number);
        if (x < 0 || y < 0 || x >= c.width || y >= c.height) continue;
        const i = (y * c.width + x) * 4;
        d.set([parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 255], i);
      }
      return { data: d };
    },
    putImageData(img: { data: Uint8ClampedArray }) {
      c.px.clear();
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const p = i / 4;
        const hex = '#' + [d[i], d[i + 1], d[i + 2]].map((n) => n.toString(16).padStart(2, '0')).join('');
        c.px.set(`${p % c.width},${Math.floor(p / c.width)}`, hex);
      }
    },
    drawImage(src: { px: Map<string, string> }) {
      for (const [k, v] of src.px) c.px.set(k, v);
    },
    fillRect(x: number, y: number, w: number, h: number) {
      for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) c.px.set(`${i},${j}`, ctx.fillStyle);
    },
  };
  return c;
}
type Fake = ReturnType<typeof fakeCanvas>;

let sprites: typeof import('./buildingSprites');
beforeAll(async () => {
  (globalThis as any).document = { createElement: fakeCanvas };
  sprites = await import('./buildingSprites');
  ({ animationBatch } = await import('./BuildingLayer'));
});

/** Window and shop glass, lit or dark, and the sign background where a sign light goes off. */
const LIGHT_COLORS = new Set<string>([PALETTE.windowLit, PALETTE.windowDark, PALETTE.towerFrame, PALETTE.commerceSign, PALETTE.shopGlass]);

describe('building lighting frames', () => {
  it('frame 0 is the base sprite, the others only switch lights on or off', () => {
    const changed = new Set<string>();
    for (const { id } of BUILDINGS) {
      const frames = sprites.createBuildingFrames(id);
      const base = sprites.createBuildingSprite(id).canvas as unknown as Fake;
      expect((frames[0].canvas as unknown as Fake).px).toEqual(base.px);
      for (const f of frames.slice(1)) {
        const c = f.canvas as unknown as Fake;
        expect([c.width, c.height]).toEqual([base.width, base.height]);
        expect(f.anchor).toEqual(frames[0].anchor);
        // A frame may match the base on buildings with few windows: counted over all frames.
        for (const [k, color] of c.px) {
          const was = base.px.get(k)!;
          if (color === was) continue;
          changed.add(id);
          expect(LIGHT_COLORS.has(color) && LIGHT_COLORS.has(was)).toBe(true);
        }
      }
      if (frames.length > 1) expect(changed.has(id)).toBe(true);
    }
  });

  it('animates residences and commercial units, not the solar generators', () => {
    const count = (id: (typeof BUILDINGS)[number]['id']) => sprites.createBuildingFrames(id).length;
    expect(count('medium-residential')).toBe(sprites.LIGHT_FRAMES);
    expect(count('large-residential')).toBe(sprites.LIGHT_FRAMES);
    expect(count('small-commercial')).toBe(sprites.LIGHT_FRAMES);
    expect(count('large-commercial')).toBe(sprites.LIGHT_FRAMES);
    expect(count('small-solar')).toBe(1);
    expect(count('large-solar')).toBe(1);
  });
});

describe('unpowered sprites', () => {
  it('same shape as the base sprite, with every light and beacon off', () => {
    const lights = new Set<string>([PALETTE.windowLit, PALETTE.shopGlass, PALETTE.beacon]);
    for (const { id } of BUILDINGS) {
      const base = sprites.createBuildingSprite(id);
      const off = sprites.createUnpoweredSprite(id);
      const b = base.canvas as unknown as Fake;
      const o = off.canvas as unknown as Fake;
      expect([o.width, o.height]).toEqual([b.width, b.height]);
      expect(off.anchor).toEqual(base.anchor);
      expect([...o.px.keys()].sort()).toEqual([...b.px.keys()].sort());
      for (const color of o.px.values()) expect(lights.has(color), `${id}: ${color}`).toBe(false);
    }
    // Painting the unpowered look leaves the normal sprites unchanged.
    for (const { id } of BUILDINGS) {
      expect((sprites.createBuildingSprite(id).canvas as unknown as Fake).px).toEqual(
        (sprites.createBuildingFrames(id)[0].canvas as unknown as Fake).px,
      );
    }
  });
});

describe('damaged and destroyed sprites', () => {
  const consumers = BUILDINGS.filter((b) => b.powerConsumption > 0);
  const fake = (s: { canvas: unknown }) => s.canvas as unknown as Fake;
  const top = (c: Fake) => Math.min(...[...c.px.keys()].map((k) => Number(k.split(',')[1])));

  it('damaged: same shape as the unpowered look, with damage marks, deterministic', () => {
    for (const { id } of consumers) {
      const off = fake(sprites.createLookSprite(id, 'unpowered'));
      const damaged = fake(sprites.createLookSprite(id, 'damaged'));
      expect([...damaged.px.keys()].sort()).toEqual([...off.px.keys()].sort());
      expect(damaged.px).not.toEqual(off.px);
      expect(fake(sprites.createLookSprite(id, 'damaged')).px).toEqual(damaged.px);
    }
  });

  it('destroyed: a much lower stump, same canvas and anchor', () => {
    for (const { id } of consumers) {
      const base = sprites.createBuildingSprite(id);
      const ruin = sprites.createLookSprite(id, 'destroyed');
      expect([fake(ruin).width, fake(ruin).height]).toEqual([fake(base).width, fake(base).height]);
      expect(ruin.anchor).toEqual(base.anchor);
      expect(top(fake(ruin)), id).toBeGreaterThan(top(fake(base)) + 4);
    }
  });
});

describe('animationBatch', () => {
  it('animates about 15% of the buildings per step, at least one, at most 64', () => {
    expect(animationBatch(0)).toBe(0);
    expect(animationBatch(1)).toBe(1);
    expect(animationBatch(20)).toBe(3);
    expect(animationBatch(100)).toBe(15);
    expect(animationBatch(10000)).toBe(64);
  });
});
