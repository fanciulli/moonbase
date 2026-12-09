import { beforeAll, describe, expect, it } from 'vitest';
import { TILE_H, TILE_W } from '../core/iso';
import { PALETTE } from './palette';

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

let tools: typeof import('./toolSprites');
beforeAll(async () => {
  (globalThis as any).document = { createElement: fakeCanvas };
  tools = await import('./toolSprites');
});

describe('bulldozer sprite', () => {
  it('fits one tile, inside its canvas, anchored on the tile top vertex', () => {
    const { canvas, anchor } = tools.createBulldozerSprite();
    const c = canvas as unknown as ReturnType<typeof fakeCanvas>;
    expect(c.width).toBe(TILE_W);
    expect(anchor.x).toBe(TILE_W / 2);
    expect(c.height).toBe(anchor.y + TILE_H);
    for (const key of c.px.keys()) {
      const [x, y] = key.split(',').map(Number);
      expect(x >= 1 && x < c.width - 1 && y >= 0 && y < c.height, key).toBe(true);
    }
    const colors = new Set(c.px.values());
    for (const color of [PALETTE.dozerBlade, PALETTE.dozerGlass, PALETTE.dozerTrack, PALETTE.beacon]) {
      expect(colors.has(color), color).toBe(true);
    }
  });
});
