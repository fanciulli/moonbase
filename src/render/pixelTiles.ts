import { Texture } from 'pixi.js';
import { TILE_H, TILE_W } from '../core/iso';
import { PALETTE } from './palette';

/**
 * Procedural generation of the pixel art tile textures.
 *
 * The 32x16 diamond follows the classic 2:1 isometric line (2 horizontal pixels
 * for every vertical pixel). Row r (0..7): columns 14-2r to 17+2r;
 * rows 8..15 are mirrored.
 */

type Paint = (ctx: CanvasRenderingContext2D) => void;

function makeCanvas(paint: Paint): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W;
  canvas.height = TILE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  paint(ctx);
  return canvas;
}

/** Bounds [left, right] (inclusive) of row `row` of the diamond. */
export function rowSpan(row: number): [number, number] {
  const r = row < TILE_H / 2 ? row : TILE_H - 1 - row;
  return [TILE_W / 2 - 2 - 2 * r, TILE_W / 2 + 1 + 2 * r];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

/** Deterministic PRNG (mulberry32) for repeatable variations. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Regolith tile. Draws the fill, a few light/dark grains and only the two
 * upper edges: the lower edges are drawn by the neighbouring tiles, so grid
 * lines are never doubled.
 */
function regolithTile(variant: number): Texture {
  return Texture.from(regolithCanvas(variant));
}

/** Number of regolith tile variants (different speckles; colors cycle through the palette). */
export const REGOLITH_VARIANTS = 6;

/** Canvas of regolith tile `variant` (also used as the icon of an empty tile). */
export function regolithCanvas(variant: number): HTMLCanvasElement {
  const rand = rng(1000 + variant);
  const fill = PALETTE.regolith[variant % PALETTE.regolith.length];
  return makeCanvas((ctx) => {
    for (let y = 0; y < TILE_H; y++) {
      const [l, r] = rowSpan(y);
      for (let x = l; x <= r; x++) {
        const n = rand();
        let c: string = fill;
        if (n < 0.04) c = PALETTE.regolithDark;
        else if (n > 0.97) c = PALETTE.regolithLight;
        px(ctx, x, y, c);
      }
      if (y < TILE_H / 2) {
        // top-left and top-right edges
        px(ctx, l, y, PALETTE.gridLine);
        px(ctx, l + 1, y, PALETTE.gridLine);
        px(ctx, r - 1, y, PALETTE.gridLine);
        px(ctx, r, y, PALETTE.gridLine);
      }
    }
  });
}

/** Number of crater tile variants (different shapes and ejecta). */
export const CRATER_VARIANTS = 3;

/**
 * Canvas of crater tile `variant`: regolith hit by a meteorite. A 2:1 bowl in
 * the middle of the tile, shaded with the light from the left like the
 * buildings (left inner wall in shadow, right one lit), a raised light rim and
 * light ejecta sprayed around it. The tile's upper grid edges are kept.
 */
export function craterCanvas(variant: number): HTMLCanvasElement {
  const base = regolithCanvas(variant);
  const rand = rng(2000 + variant);
  const ctx = base.getContext('2d')!;
  const cx = TILE_W / 2 + (variant - 1); // slightly off-center per variant
  const cy = TILE_H / 2;
  const rx = 9 + (variant % 2);
  const ry = rx / 2;
  for (let y = 0; y < TILE_H; y++) {
    const [l, r] = rowSpan(y);
    // Keep the grid lines of the upper edges and a margin from the lower ones.
    for (let x = l + 2; x <= r - 2; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = Math.hypot(dx, dy) + (rand() - 0.5) * 0.12; // ragged edges
      let c: string | null = null;
      if (d < 0.78) {
        // Bowl: the left inner wall faces away from the light, the right one faces it.
        const across = dx / 0.78;
        if (d < 0.3) c = PALETTE.craterFloor;
        else c = across < -0.15 ? PALETTE.craterShadow : across > 0.2 ? PALETTE.craterLit : PALETTE.craterFloor;
      } else if (d < 0.98) {
        c = dx < 0.3 || dy > 0.5 ? PALETTE.craterRim : PALETTE.craterEjecta; // raised rim
      } else if (d < 1.6 && rand() < 0.55 * (1.6 - d)) {
        c = rand() < 0.8 ? PALETTE.craterEjecta : PALETTE.regolithDark; // ejecta
      }
      if (c) px(ctx, x, y, c);
    }
  }
  return base;
}

/** Full diamond outline, used to highlight the tile under the cursor. */
function outlineTile(color: string): Texture {
  const canvas = makeCanvas((ctx) => {
    for (let y = 0; y < TILE_H; y++) {
      const [l, r] = rowSpan(y);
      px(ctx, l, y, color);
      px(ctx, l + 1, y, color);
      px(ctx, r - 1, y, color);
      px(ctx, r, y, color);
    }
    // light fill
    ctx.globalAlpha = 0.18;
    for (let y = 1; y < TILE_H - 1; y++) {
      const [l, r] = rowSpan(y);
      ctx.fillStyle = color;
      ctx.fillRect(l + 2, y, r - l - 3, 1);
    }
  });
  return Texture.from(canvas);
}

/** Bottom-right (side = 'se') or bottom-left ('sw') edge, closing the map perimeter. */
function edgeTile(side: 'se' | 'sw', color: string): Texture {
  const canvas = makeCanvas((ctx) => {
    for (let y = TILE_H / 2; y < TILE_H; y++) {
      const [l, r] = rowSpan(y);
      if (side === 'se') {
        px(ctx, r - 1, y, color);
        px(ctx, r, y, color);
      } else {
        px(ctx, l, y, color);
        px(ctx, l + 1, y, color);
      }
    }
  });
  return Texture.from(canvas);
}

export interface TileTextures {
  regolith: Texture[];
  crater: Texture[];
  highlight: Texture;
  edgeSE: Texture;
  edgeSW: Texture;
}

export function createTileTextures(): TileTextures {
  return {
    regolith: Array.from({ length: REGOLITH_VARIANTS }, (_, i) => regolithTile(i)),
    crater: Array.from({ length: CRATER_VARIANTS }, (_, i) => Texture.from(craterCanvas(i))),
    highlight: outlineTile(PALETTE.highlight),
    edgeSE: edgeTile('se', PALETTE.mapEdge),
    edgeSW: edgeTile('sw', PALETTE.mapEdge),
  };
}
