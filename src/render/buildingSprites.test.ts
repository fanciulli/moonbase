import { beforeAll, describe, expect, it } from 'vitest';
import { BUILDINGS } from '../core/buildings';
import { PALETTE } from './palette';
let animationBatch: (n: number) => number;

/** Minimal canvas stand-in: records the color of every pixel painted with fillRect. */
function fakeCanvas() {
  const c = { width: 0, height: 0, px: new Map<string, string>(), getContext: () => ctx };
  const ctx = {
    fillStyle: '',
    imageSmoothingEnabled: true,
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

describe('animationBatch', () => {
  it('animates about 15% of the buildings per step, at least one, at most 64', () => {
    expect(animationBatch(0)).toBe(0);
    expect(animationBatch(1)).toBe(1);
    expect(animationBatch(20)).toBe(3);
    expect(animationBatch(100)).toBe(15);
    expect(animationBatch(10000)).toBe(64);
  });
});
