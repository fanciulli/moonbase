import { HALF_W, TILE_H, TILE_W } from '../core/iso';
import type { BuildingId } from '../core/buildings';
import { PALETTE } from './palette';

/**
 * Pixel art building sprites, generated procedurally on canvas with the same
 * 2:1 geometry as the tiles. A building is made of "blocks": a diamond
 * footprint extruded upwards into walls, topped by a roof.
 *
 * Grid assets never fill their tile: the footprint is inset from the tile
 * edges, so neighbouring buildings always show some ground between them.
 */

export interface BuildingSprite {
  canvas: HTMLCanvasElement;
  /**
   * Canvas point matching the top vertex of the ground tile: to place the
   * sprite on tile (x, y), align it with tileToWorld(x, y).
   */
  anchor: { x: number; y: number };
}

interface Colors {
  top: string;
  left: string;
  right: string;
  outline: string;
}

/** An extruded diamond. `by` is the canvas y of the top vertex of its base diamond. */
interface Block {
  by: number;
  /** Height of the base diamond (even; width is twice as much). */
  fh: number;
  wallH: number;
  /** Canvas x of the block's vertical axis (default: tile center, HALF_W). */
  cx?: number;
}

type Ctx = CanvasRenderingContext2D;

function px(ctx: Ctx, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

/**
 * Bounds [left, right] (inclusive) of row `row` of a diamond `h` pixels tall,
 * centered on column `cx` (the tile center by default), with the same 2:1 lines
 * as `rowSpan` in pixelTiles.
 */
function footSpan(row: number, h: number, cx = HALF_W): [number, number] {
  const r = row < h / 2 ? row : h - 1 - row;
  return [cx - 2 - 2 * r, cx + 1 + 2 * r];
}

/** Lowest row of a diamond `h` pixels tall in column x, or -1 if the column is outside it. */
function bottomRow(x: number, h: number, cx = HALF_W): number {
  for (let y = h - 1; y >= 0; y--) {
    const [l, r] = footSpan(y, h, cx);
    if (x >= l && x <= r) return y;
  }
  return -1;
}

const roofTop = (b: Block) => b.by - b.wallH;
/** Canvas y of the top of the wall in column x (just below the roof edge). */
const wallTop = (b: Block, x: number) => roofTop(b) + bottomRow(x, b.fh, b.cx);

/** Draws a diamond `h` tall with its top vertex at canvas y `top`; `color` picks the color per pixel. */
function diamond(ctx: Ctx, top: number, h: number, cx: number, color: (x: number, row: number) => string) {
  for (let row = 0; row < h; row++) {
    const [l, r] = footSpan(row, h, cx);
    for (let x = l; x <= r; x++) px(ctx, x, top + row, color(x, row));
  }
}

/** Walls of a block, plus outline at the base and on the outer vertical edges. */
function walls(ctx: Ctx, b: Block, c: Omit<Colors, 'top'>) {
  const cx = b.cx ?? HALF_W;
  const [minX, maxX] = footSpan(b.fh / 2, b.fh, cx);
  for (let x = minX; x <= maxX; x++) {
    const t = wallTop(b, x);
    for (let y = t; y < t + b.wallH; y++) px(ctx, x, y, x < cx ? c.left : c.right);
    px(ctx, x, t + b.wallH, c.outline);
  }
  for (let y = roofTop(b) + b.fh / 2 - 1; y <= roofTop(b) + b.fh / 2 + b.wallH; y++) {
    px(ctx, minX, y, c.outline);
    px(ctx, maxX, y, c.outline);
  }
}

/** Flat roof with a 2 px outline like the map tiles (1 px on small blocks). */
function flatRoof(ctx: Ctx, b: Block, c: Colors) {
  const cx = b.cx ?? HALF_W;
  const o = b.fh >= 8 ? 1 : 0;
  diamond(ctx, roofTop(b), b.fh, cx, (x, row) => {
    const [l, r] = footSpan(row, b.fh, cx);
    return x <= l + o || x >= r - o ? c.outline : c.top;
  });
}

/**
 * Paints a feature on a wall: columns x0..x0+w-1, rows k0..k1 below the top of
 * the wall. Following the wall slope, it comes out as a parallelogram.
 */
function onWall(ctx: Ctx, b: Block, x0: number, w: number, k0: number, k1: number, color: string) {
  for (let x = x0; x < x0 + w; x++) {
    const t = wallTop(b, x);
    for (let k = k0; k <= k1; k++) px(ctx, x, t + k, color);
  }
}

/** A colored band running around the visible walls, k rows below the roof edge. */
function band(ctx: Ctx, b: Block, k: number, color: string) {
  const [minX, maxX] = footSpan(b.fh / 2, b.fh, b.cx);
  onWall(ctx, b, minX + 1, maxX - minX - 1, k, k, color);
}

/**
 * Shared scale, so that buildings stay in proportion with each other: every
 * window is WIN_W x WIN_H pixels and every storey is FLOOR_H pixels tall.
 */
const FLOOR_H = 6;
const WIN_W = 2;
const WIN_H = 3;

/**
 * One window per column in `columns` on each of `floors` storeys, starting
 * `k0` rows below the top of the wall. Lighting varies but is deterministic.
 */
function windowGrid(ctx: Ctx, b: Block, columns: number[], k0: number, floors: number, dark: string) {
  for (let f = 0; f < floors; f++) {
    const k = k0 + f * FLOOR_H + 1;
    for (const x of columns) {
      onWall(ctx, b, x, WIN_W, k, k + WIN_H - 1, lit(x, k + b.by) ? PALETTE.windowLit : dark);
    }
  }
}

/** Deterministic pseudo-random choice, for varied but stable window lighting. */
function lit(x: number, y: number): boolean {
  const h = Math.imul((x * 73856093) ^ (y * 19349663), 0x45d9f3b);
  return ((h >>> 16) & 0xff) < 150;
}

/** Creates a canvas with room for `above` pixels above the tile, and paints it. */
function sprite(above: number, paint: (ctx: Ctx, groundTop: number) => void): BuildingSprite {
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W;
  canvas.height = above + TILE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  paint(ctx, above);
  return { canvas, anchor: { x: HALF_W, y: above } };
}

const HULL: Colors = {
  top: PALETTE.hullTop,
  left: PALETTE.hullLeft,
  right: PALETTE.hullRight,
  outline: PALETTE.hullOutline,
};

/**
 * Small Residential: a cluster of three small housing modules (miniature
 * Medium Residential blocks) arranged in a triangle: a two-storey module at the
 * back, two single-storey modules at the front left and front right. Each module
 * has a 8x4 px footprint, so the cluster keeps the gap from the tile edges and
 * between the modules themselves.
 */
function smallResidential(): BuildingSprite {
  return sprite(16, (ctx, ground) => {
    const fh = 4;
    const modules: { cx: number; dy: number; floors: number }[] = [
      { cx: HALF_W, dy: 4, floors: 2 }, // back, drawn first
      { cx: HALF_W - 6, dy: 8, floors: 1 }, // front left
      { cx: HALF_W + 6, dy: 8, floors: 1 }, // front right
    ];
    for (const m of modules) {
      const b: Block = { by: ground + m.dy, fh, wallH: 2 + m.floors * FLOOR_H, cx: m.cx };
      walls(ctx, b, HULL);
      band(ctx, b, 1, PALETTE.hullTrim);
      // One window per face and storey.
      windowGrid(ctx, b, [m.cx - 3, m.cx + 1], 2, m.floors, PALETTE.windowDark);
      flatRoof(ctx, b, HULL);
    }
    // Antenna with beacon on the back module.
    const t = ground + modules[0].dy - (2 + 2 * FLOOR_H);
    for (let y = t - 4; y <= t + 1; y++) px(ctx, HALF_W, y, PALETTE.antenna);
    px(ctx, HALF_W, t - 5, PALETTE.beacon);
  });
}

/** Medium Residential: a three-storey block with a flat roof and a rooftop antenna. */
function mediumResidential(): BuildingSprite {
  return sprite(29, (ctx, ground) => {
    const floors = 3;
    const b: Block = { by: ground + 2, fh: 12, wallH: 2 + floors * FLOOR_H };
    walls(ctx, b, HULL);
    band(ctx, b, 1, PALETTE.hullTrim);
    windowGrid(ctx, b, [7, 11, 19, 23], 2, floors, PALETTE.windowDark);
    flatRoof(ctx, b, HULL);
    // Rooftop unit and antenna.
    const t = roofTop(b);
    ctx.fillStyle = PALETTE.roofHatch;
    ctx.fillRect(12, t + 4, 6, 3);
    for (let y = t - 6; y <= t + 4; y++) px(ctx, 22, y, PALETTE.antenna);
    px(ctx, 22, t - 7, PALETTE.beacon);
  });
}

/** Large Residential: a glass tower with a setback upper section and a spire. */
function largeResidential(): BuildingSprite {
  return sprite(78, (ctx, ground) => {
    const tower: Colors = {
      top: PALETTE.towerTop,
      left: PALETTE.towerLeft,
      right: PALETTE.towerRight,
      outline: PALETTE.towerOutline,
    };
    const lowerFloors = 7;
    const upperFloors = 4;
    const lower: Block = { by: ground + 2, fh: 12, wallH: 2 + lowerFloors * FLOOR_H };
    const upper: Block = { by: roofTop(lower) + 2, fh: 8, wallH: 1 + upperFloors * FLOOR_H };

    walls(ctx, lower, tower);
    band(ctx, lower, 0, PALETTE.towerFrame);
    windowGrid(ctx, lower, [6, 9, 12, 18, 21, 24], 2, lowerFloors, PALETTE.towerFrame);
    flatRoof(ctx, lower, tower);

    walls(ctx, upper, tower);
    band(ctx, upper, 0, PALETTE.towerFrame);
    windowGrid(ctx, upper, [10, 13, 17, 20], 1, upperFloors, PALETTE.towerFrame);
    flatRoof(ctx, upper, tower);

    // Spire with beacon.
    const t = roofTop(upper);
    for (let y = t - 9; y <= t + 3; y++) px(ctx, HALF_W - 1, y, PALETTE.antenna);
    px(ctx, HALF_W - 1, t - 10, PALETTE.beacon);
  });
}

const FACTORIES: Record<BuildingId, () => BuildingSprite> = {
  'small-residential': smallResidential,
  'medium-residential': mediumResidential,
  'large-residential': largeResidential,
};

export function createBuildingSprite(id: BuildingId): BuildingSprite {
  return FACTORIES[id]();
}
