import { HALF_H, HALF_W, TILE_H, TILE_W } from '../core/iso';
import type { BuildingId } from '../core/buildings';
import { PALETTE } from './palette';
import { blastSite, damageLayer, ruinLayer, seededRandom, seedOf } from './wreckage';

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

/**
 * Lighting frames: frame 0 is the base lighting (map, Build icons, tile info);
 * the others switch a few windows on or off, for the window animation.
 */
export const LIGHT_FRAMES = 4;
/** Out of 256: share of the windows that differ from the base lighting in frames 1+. */
const FLIP_SHARE = 30;

/** Frame being painted, and whether the sprite has any window that can change. */
let paintFrame = 0;
let paintedWindows = false;
/**
 * Look being painted: lit (normal, with the lighting frames), unpowered (every
 * light off, shaded), damaged (unpowered plus cracks, scorch marks and holes) or
 * destroyed (ruins: a charred stump on a blasted, debris-strewn pad).
 */
export type BuildingLook = 'lit' | 'unpowered' | 'damaged' | 'destroyed';
let paintLook: BuildingLook = 'lit';
/** Seed of the damage effects, from the building type: every type has its own wreck. */
let paintSeed = 0;

/** Deterministic pseudo-random choice, for varied but stable window lighting. */
function lit(x: number, y: number): boolean {
  const h = Math.imul((x * 73856093) ^ (y * 19349663), 0x45d9f3b);
  return flicker(h, ((h >>> 16) & 0xff) < 150, FLIP_SHARE);
}

/**
 * A light that is `base` in frame 0 and, in the other frames, flipped for
 * `share` (out of 256) of the lights, chosen from the hash `h`.
 */
function flicker(h: number, base: boolean, share: number): boolean {
  paintedWindows = true;
  if (paintLook !== 'lit') return false;
  if (paintFrame === 0) return base;
  const f = Math.imul(h ^ (paintFrame * 0x27d4eb2d), 0x165667b1);
  return ((f >>> 24) & 0xff) < share ? !base : base;
}

/** Beacon color: red, or switched off (dark) when the building is unpowered. */
function beacon(): string {
  return paintLook !== 'lit' ? PALETTE.windowDark : PALETTE.beacon;
}

/** Out of 256: share of the sign lights that are off in frames 1+ (all lit in frame 0). */
const SIGN_OFF_SHARE = 90;

/**
 * Creates a canvas for a building with an n x n tile footprint and room for
 * `above` pixels above it, and paints it. `groundTop` is the canvas y of the top
 * vertex of the footprint; its vertical axis is at x = n * HALF_W.
 */
function sprite(
  above: number,
  paint: (ctx: Ctx, groundTop: number) => void,
  n = 1,
): BuildingSprite {
  const canvas = document.createElement('canvas');
  canvas.width = n * TILE_W;
  canvas.height = above + n * TILE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  foundationPad(ctx, above, n);
  if (paintLook === 'lit') {
    paint(ctx, above);
  } else {
    // The building on its own layer, so the effects only touch the building,
    // then over the pad.
    const layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    const lctx = layer.getContext('2d')!;
    lctx.imageSmoothingEnabled = false;
    paint(lctx, above);
    const rand = seededRandom(paintSeed);
    if (paintLook === 'damaged') damageLayer(lctx, rand);
    if (paintLook === 'destroyed') {
      ruinLayer(lctx, rand);
      blastSite(ctx, n, above, rand);
    }
    shade(lctx, PALETTE.unpoweredShade);
    ctx.drawImage(layer, 0, 0);
  }
  return { canvas, anchor: { x: n * HALF_W, y: above } };
}

/** Multiplies every pixel of the canvas by `color` (#rrggbb), keeping alpha. */
function shade(ctx: Ctx, color: string) {
  const m = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255);
  const img = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.round(d[i] * m[0]);
    d[i + 1] = Math.round(d[i + 1] * m[1]);
    d[i + 2] = Math.round(d[i + 2] * m[2]);
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Worked ground under a building: a dark pad covering its whole n x n footprint,
 * so the building looks like it stands on prepared, compacted ground. Inset by
 * 1 px from the footprint edges (2 px horizontally, with the 2:1 lines), so
 * neighbouring pads still show a thin line of regolith between them. Darker
 * outline, a few lighter specks for texture.
 */
function foundationPad(ctx: Ctx, ground: number, n: number) {
  const cx = n * HALF_W;
  const h = n * TILE_H - 2;
  diamond(ctx, ground + 1, h, cx, (x, row) => {
    const [l, r] = footSpan(row, h, cx);
    if (row === 0 || row === h - 1 || x <= l + 1 || x >= r - 1) return PALETTE.padEdge;
    const hash = Math.imul((x * 73856093) ^ (row * 19349663), 0x45d9f3b) >>> 24;
    return hash < 20 ? PALETTE.padSpeck : PALETTE.pad;
  });
}

/**
 * Block standing on the whole n x n footprint, inset by the usual gap (2 px from
 * the footprint vertices vertically, 4 px horizontally).
 */
function footBlock(n: number, ground: number, wallH: number): Block {
  return { by: ground + 2, fh: n * TILE_H - 4, wallH, cx: n * HALF_W };
}

/**
 * Window columns spread along both visible faces of a block, one every `step`
 * pixels, kept clear of the outer edges and of the front corner. The right face
 * mirrors the left one.
 */
function faceColumns(b: Block, step: number): number[] {
  const cx = b.cx ?? HALF_W;
  const minX = cx - b.fh;
  const left: number[] = [];
  for (let x = minX + 3; x + WIN_W - 1 <= cx - 3; x += step) left.push(x);
  return [...left, ...left.map((x) => 2 * cx - 2 - x)];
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
    px(ctx, HALF_W, t - 5, beacon());
  });
}

/** Medium Residential (2x2): a four-storey block on the whole footprint, flat roof. */
function mediumResidential(): BuildingSprite {
  const n = 2;
  return sprite(24, (ctx, ground) => {
    const b = footBlock(n, ground, 2 + 4 * FLOOR_H);
    walls(ctx, b, HULL);
    band(ctx, b, 1, PALETTE.hullTrim);
    windowGrid(ctx, b, faceColumns(b, 4), 2, 4, PALETTE.windowDark);
    flatRoof(ctx, b, HULL);
  }, n);
}

/**
 * Large Residential (4x4): a sixteen-storey glass tower, the same section from
 * the ground to the roof, centered on the footprint, with a spire. Kept under
 * 160 px tall so its icon fits the Build frame at 1x.
 */
function largeResidential(): BuildingSprite {
  const n = 4;
  return sprite(80, (ctx, ground) => {
    const cx = n * HALF_W;
    const tower: Colors = {
      top: PALETTE.towerTop,
      left: PALETTE.towerLeft,
      right: PALETTE.towerRight,
      outline: PALETTE.towerOutline,
    };
    const fh = 28;
    const footCenter = ground + n * HALF_H;
    const main: Block = { by: footCenter - fh / 2, fh, wallH: 2 + 16 * FLOOR_H, cx };
    walls(ctx, main, tower);
    band(ctx, main, 0, PALETTE.towerFrame);
    windowGrid(ctx, main, faceColumns(main, 3), 2, 16, PALETTE.towerFrame);
    flatRoof(ctx, main, tower);

    // Spire with beacon.
    const t = roofTop(main) + fh / 2 - 4;
    for (let y = t - 9; y <= t + 4; y++) px(ctx, cx - 1, y, PALETTE.antenna);
    px(ctx, cx - 1, t - 10, beacon());
  }, n);
}

// ---------------------------------------------------------------------------
// Solar generators: rows of photovoltaic panels on short supports, like a real
// solar farm. Each row faces the viewer, so its face is a crisp rectangle with
// a silver frame, a grid of blue cells and a few reflections. Rows run across
// the footprint diamond from the back to the front, as wide as the diamond
// allows at their depth. Cells, panel height and supports are the same for
// every generator: bigger generators have more and wider rows, not bigger cells.

/** Panel face: frame, two rows of 2 px cells with a grid line between them, frame. */
const PANEL_FACE_H = 7;
/** Cell width plus the grid line. */
const CELL_PITCH = 4;
/** Supports under the panel, in px. */
const PANEL_LEGS = 2;

/**
 * One row of panels whose supports stand on the screen line `groundY`, centered
 * on column cx, `width` px wide (rounded down to whole cells).
 */
function panelRow(ctx: Ctx, cx: number, groundY: number, width: number) {
  const cells = Math.floor((width - 1) / CELL_PITCH);
  if (cells < 2) return;
  const w = cells * CELL_PITCH + 1;
  const x0 = cx - Math.floor(w / 2);
  const x1 = x0 + w - 1;
  const bottom = groundY - PANEL_LEGS - 1; // dark edge under the face
  const top = bottom - PANEL_FACE_H;
  // Supports at both ends and every few cells.
  const legs: number[] = [];
  for (let x = x0 + 1; x < x1 - CELL_PITCH; x += CELL_PITCH * 3) legs.push(x);
  legs.push(x1 - 1);
  for (const x of legs) {
    for (let y = bottom + 1; y <= groundY; y++) px(ctx, x, y, PALETTE.antenna);
  }
  for (let y = top; y < bottom; y++) {
    const row = y - top;
    for (let x = x0; x <= x1; x++) {
      let color: string;
      if (row === 0 || row === PANEL_FACE_H - 1 || x === x0 || x === x1) color = PALETTE.solarFrame;
      else if (row === 3 || (x - x0) % CELL_PITCH === 0) color = PALETTE.solarCellLight; // grid
      else if ((x + 2 * y) % 17 < 2) color = PALETTE.solarGlint; // diagonal reflection
      else color = PALETTE.solarCell;
      px(ctx, x, y, color);
    }
  }
  for (let x = x0; x <= x1; x++) px(ctx, x, bottom, PALETTE.solarEdge);
}

/**
 * Distance between rows, in tiles of depth (x + y): 9 px on screen, so every row
 * shows its whole face, its dark edge and its supports in front of the next one.
 */
const ROW_PITCH = 9 / HALF_H;

/**
 * A solar farm on an n x n footprint: `rows` rows of panels centered on the
 * footprint, drawn from the back to the front, each as wide as the footprint
 * diamond at its depth minus the usual gap.
 */
function solarFarm(ctx: Ctx, ground: number, n: number, rows: number) {
  const cx = n * HALF_W;
  const depth = 2 * n; // depth of the front vertex, in tiles along x + y
  for (let i = 0; i < rows; i++) {
    const d = n + (i - (rows - 1) / 2) * ROW_PITCH;
    // Width of the diamond on the line where the supports stand, minus the gap.
    const width = Math.floor(2 * HALF_W * Math.min(d, depth - d)) - 8;
    panelRow(ctx, cx, Math.round(ground + d * HALF_H), width);
  }
}

/** Small Solar Generator: one row of panels across the tile. */
function smallSolar(): BuildingSprite {
  return sprite(6, (ctx, ground) => solarFarm(ctx, ground, 1, 1));
}

/** Medium Solar Generator (2x2): three rows of panels. */
function mediumSolar(): BuildingSprite {
  const n = 2;
  return sprite(6, (ctx, ground) => solarFarm(ctx, ground, n, 3), n);
}

/** Large Solar Generator (4x4): a solar farm of seven rows of panels. */
function largeSolar(): BuildingSprite {
  const n = 4;
  return sprite(6, (ctx, ground) => solarFarm(ctx, ground, n, 7), n);
}

// ---------------------------------------------------------------------------
// Commercial units: hull blocks with a teal sign band, lit shop windows and
// rooftop signs. Shop windows are the shared 2x3 px windows, set closer together.

/**
 * A row of lit shop windows on every column in `columns`, `k` rows below the top
 * of the wall. All lit in the base frame; in the animation frames a few go dark.
 */
function shopWindows(ctx: Ctx, b: Block, columns: number[], k: number) {
  for (const x of columns) {
    const h = Math.imul((x * 19349663) ^ ((k + b.by) * 83492791), 0x45d9f3b);
    const on = flicker(h, true, FLIP_SHARE);
    onWall(ctx, b, x, WIN_W, k, k + WIN_H - 1, on ? PALETTE.shopGlass : PALETTE.windowDark);
  }
}

/** Two-row sign band at the top of the walls. */
function signBand(ctx: Ctx, b: Block) {
  band(ctx, b, 0, PALETTE.commerceSign);
  band(ctx, b, 1, PALETTE.commerceSignDark);
}

/** Rectangular sign board (inclusive bounds), with a frame and a few lit dots. */
function signBoard(ctx: Ctx, x0: number, x1: number, y0: number, y1: number) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      const dot =
        !edge &&
        (x - x0) % 2 === 1 &&
        (y - y0) % 2 === 1 &&
        flicker(Math.imul((x * 83492791) ^ (y * 2971215073), 0x45d9f3b), true, SIGN_OFF_SHARE);
      px(ctx, x, y, edge ? PALETTE.commerceSignDark : dot ? PALETTE.windowLit : PALETTE.commerceSign);
    }
  }
}

/** Small Commercial: a one-storey shop with a sign band and a rooftop sign. */
function smallCommercial(): BuildingSprite {
  return sprite(7, (ctx, ground) => {
    const b: Block = { by: ground + 4, fh: 8, wallH: 2 + FLOOR_H };
    walls(ctx, b, HULL);
    signBand(ctx, b);
    shopWindows(ctx, b, [10, 13, 17, 20], 3);
    flatRoof(ctx, b, HULL);
    const t = roofTop(b);
    for (const x of [13, 18]) px(ctx, x, t + 3, PALETTE.antenna); // sign legs
    signBoard(ctx, 13, 18, t - 2, t + 2);
  });
}

// Facade billboards: small fake ads painted on the walls like decals, so they
// follow the 2:1 wall slope. Drawn into a pixel image first, then sheared onto
// the wall by `decal`.

/** A pixel image: one color per pixel, null where the wall shows through. */
type Img = (string | null)[][];

function image(w: number, h: number, fill: string | null): Img {
  return Array.from({ length: h }, () => Array<string | null>(w).fill(fill));
}

function rect(img: Img, x0: number, y0: number, w: number, h: number, color: string) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) if (img[y]?.[x] !== undefined) img[y][x] = color;
  }
}

/** Paints `img` on a wall of `b`: its column i on canvas column x0 + i, its row j `k0 + j` rows below the wall top. */
function decal(ctx: Ctx, b: Block, x0: number, k0: number, img: Img) {
  img.forEach((row, j) =>
    row.forEach((color, i) => {
      if (color) px(ctx, x0 + i, wallTop(b, x0 + i) + k0 + j, color);
    }),
  );
}

/** "Text" on an ad: dashes of ink, words of varied length, one line every other row. */
function adText(img: Img, x0: number, y0: number, w: number, lines: number, color: string = PALETTE.adInk) {
  const words = [3, 2, 4, 1, 3, 5, 2];
  for (let l = 0; l < lines; l++) {
    let x = x0;
    for (let n = l; x < x0 + w; n++) {
      const len = Math.min(words[n % words.length], x0 + w - x);
      rect(img, x, y0 + 2 * l, len, 1, color);
      x += len + 1;
    }
  }
}

/** Billboard `w` x `h` (frame included) with `paint` drawing the ad inside the frame. */
function billboard(w: number, h: number, paint: (img: Img, w: number, h: number) => void): Img {
  const img = image(w, h, PALETTE.commerceSignDark);
  rect(img, 1, 1, w - 2, h - 2, PALETTE.adBack);
  paint(img, w, h);
  return img;
}

/** Soft drink ad: a red can with a highlight and a white wave, bubbles, the brand and a slogan. */
function drinkAd(img: Img, w: number, h: number) {
  const big = h >= 14;
  const ch = h - 4; // can height
  const cw = big ? 9 : 4;
  const x0 = big ? 4 : 2;
  const y0 = 2;
  rect(img, x0, y0, cw, ch, PALETTE.adRed);
  rect(img, x0 + (big ? 1 : 0), y0, 1, ch, PALETTE.adRedLight); // highlight
  rect(img, x0 + cw - 1, y0, 1, ch, PALETTE.adRedDark); // shaded side
  rect(img, x0, y0, cw, 1, PALETTE.adSilver); // lid
  rect(img, x0, y0 + ch - 1, cw, 1, PALETTE.adSilver); // bottom rim
  if (big) {
    rect(img, x0 + 1, y0 + 1, cw - 2, 1, PALETTE.adSilverDark); // neck
    rect(img, x0 + 1, y0 + ch - 2, cw - 2, 1, PALETTE.adRedDark);
  }
  // White wave across the can.
  const mid = y0 + Math.floor(ch / 2) - 1;
  for (let x = 0; x < cw - 1; x++) {
    const dy = [0, 1, 1, 0][x % 4];
    rect(img, x0 + x, mid + dy, 1, big ? 2 : 1, PALETTE.adWhite);
  }
  // Brand on a red bar, then the slogan.
  const tx = x0 + cw + (big ? 5 : 2);
  const tw = w - 2 - tx - (big ? 1 : 0);
  if (big) {
    for (const [bx, by] of [[x0 + cw + 2, 4], [x0 + cw + 1, 8], [x0 + cw + 3, 11], [x0 + cw + 2, 16]]) {
      rect(img, bx, by, 1, 1, PALETTE.adSilver); // bubbles
    }
    rect(img, tx, 4, tw, 7, PALETTE.adRed);
    adText(img, tx + 2, 7, tw - 4, 1, PALETTE.adWhite);
    adText(img, tx, 14, tw, 2);
  } else {
    rect(img, tx, 2, tw, 2, PALETTE.adRed);
    adText(img, tx, 5, tw, 2);
  }
}

/** Burger ad: bun with seeds, lettuce, cheese, patty; a price tag and a slogan on the right. */
function burgerAd(img: Img, w: number, h: number) {
  const big = h >= 14;
  const bw = big ? 20 : 9; // burger width
  const x0 = big ? 4 : 2;
  const layers = big ? 15 : 6;
  let y = 1 + Math.floor((h - 2 - layers) / 2);
  const row = (inset: number, color: string, rows = 1) => {
    rect(img, x0 + inset, y, bw - 2 * inset, rows, color);
    y += rows;
  };
  // Top bun: a dome.
  const dome = big ? [5, 3, 2, 1, 1, 0] : [2, 0];
  dome.forEach((inset, r) => {
    row(inset, PALETTE.adBun);
    if (r === 0) rect(img, x0 + inset + 1, y - 1, bw - 2 * inset - 3, 1, PALETTE.adBunLight);
    if (big && (r === 2 || r === 4)) {
      for (let x = x0 + inset + 2 + (r === 4 ? 2 : 0); x < x0 + bw - inset - 2; x += 4) rect(img, x, y - 1, 1, 1, PALETTE.adSeed);
    }
  });
  if (big) row(0, PALETTE.adBunDark);
  // Lettuce, wavy.
  for (let x = 0; x < bw; x++) rect(img, x0 + x, y, 1, 1, x % 3 ? PALETTE.adLettuce : PALETTE.adLettuceDark);
  if (big) for (let x = -1; x < bw + 1; x += 3) rect(img, x0 + x, y + 1, 1, 1, PALETTE.adLettuce);
  y += big ? 2 : 1;
  row(big ? -1 : 0, PALETTE.adCheese);
  if (big) {
    row(0, PALETTE.adPatty, 3);
    for (let x = x0 + 2; x < x0 + bw - 2; x += 5) rect(img, x, y - 3, 1, 1, PALETTE.adCheese); // drips
    row(1, PALETTE.adBun);
    row(2, PALETTE.adBunDark);
  } else {
    row(0, PALETTE.adPatty);
    row(1, PALETTE.adBun);
  }
  // Price tag and slogan.
  const tx = x0 + bw + (big ? 4 : 2);
  const tw = w - 2 - tx - (big ? 1 : 0);
  if (big) {
    rect(img, tx, 4, tw, 8, PALETTE.adCheese);
    rect(img, tx, 11, tw, 1, PALETTE.adBunDark);
    adText(img, tx + 2, 6, tw - 4, 2, PALETTE.adRed);
    adText(img, tx, 15, tw, 2);
  } else {
    rect(img, tx, 2, tw, 3, PALETTE.adCheese);
    adText(img, tx + 1, 3, tw - 2, 1, PALETTE.adRed);
    adText(img, tx, 6, tw, 1);
  }
}

/** Billboards on both visible faces: the drink on the left, the burger on the right. */
function facadeAds(ctx: Ctx, b: Block, w: number, h: number, k0: number) {
  const cx = b.cx ?? HALF_W;
  const margin = Math.floor((b.fh - w) / 2);
  decal(ctx, b, cx - b.fh + margin, k0, billboard(w, h, drinkAd));
  decal(ctx, b, cx + margin, k0, billboard(w, h, burgerAd));
}

/**
 * Medium Commercial (2x2): one row of shop windows on the ground floor and a
 * billboard on each face above them, flat roof.
 */
function mediumCommercial(): BuildingSprite {
  const n = 2;
  return sprite(18, (ctx, ground) => {
    const b = footBlock(n, ground, 2 + 3 * FLOOR_H);
    walls(ctx, b, HULL);
    signBand(ctx, b);
    facadeAds(ctx, b, 20, 10, 3);
    shopWindows(ctx, b, faceColumns(b, 4), 2 + 2 * FLOOR_H + 1);
    flatRoof(ctx, b, HULL);
  }, n);
}

/**
 * Large Commercial (4x4): a shopping center, a cube on the whole footprint (about
 * as tall as it is wide): three rows of shop windows at the bottom, a big
 * billboard on each face above them, flat roof.
 */
function largeCommercial(): BuildingSprite {
  const n = 4;
  const floors = 10;
  return sprite(floors * FLOOR_H, (ctx, ground) => {
    const block = footBlock(n, ground, 2 + floors * FLOOR_H);
    walls(ctx, block, HULL);
    signBand(ctx, block);
    facadeAds(ctx, block, 40, 26, 8);
    for (let f = floors - 3; f < floors; f++) {
      const k = 2 + f * FLOOR_H;
      shopWindows(ctx, block, faceColumns(block, 4), k + 1);
      band(ctx, block, k, PALETTE.commerceSignDark); // floor line
    }
    flatRoof(ctx, block, HULL);
  }, n);
}

const FACTORIES: Record<BuildingId, () => BuildingSprite> = {
  'small-residential': smallResidential,
  'medium-residential': mediumResidential,
  'large-residential': largeResidential,
  'small-solar': smallSolar,
  'medium-solar': mediumSolar,
  'large-solar': largeSolar,
  'small-commercial': smallCommercial,
  'medium-commercial': mediumCommercial,
  'large-commercial': largeCommercial,
};

/** The building's sprite with its base window lighting. */
export function createBuildingSprite(id: BuildingId): BuildingSprite {
  paintFrame = 0;
  return FACTORIES[id]();
}

/**
 * The building in one of its non-lit looks, all with every light off and the
 * building shaded darker, the foundation pad unchanged:
 * - unpowered: disconnected from the power grid (load shedding);
 * - damaged: unpowered, with cracks, scorch marks and holes;
 * - destroyed: ruins, a charred stump of the walls on a blasted pad with debris.
 */
export function createLookSprite(id: BuildingId, look: Exclude<BuildingLook, 'lit'>): BuildingSprite {
  paintFrame = 0;
  paintLook = look;
  paintSeed = seedOf(id);
  try {
    return FACTORIES[id]();
  } finally {
    paintLook = 'lit';
  }
}

/** The building disconnected from the power grid (see `createLookSprite`). */
export function createUnpoweredSprite(id: BuildingId): BuildingSprite {
  return createLookSprite(id, 'unpowered');
}

/**
 * Lighting frames of a building: frame 0 is the base sprite, the others have
 * some windows (and commercial sign lights) switched on or off. Buildings
 * without any (solar generators) have a single frame.
 */
export function createBuildingFrames(id: BuildingId): BuildingSprite[] {
  const frames: BuildingSprite[] = [];
  try {
    for (paintFrame = 0; paintFrame < LIGHT_FRAMES; paintFrame++) {
      paintedWindows = false;
      frames.push(FACTORIES[id]());
      if (!paintedWindows) break;
    }
  } finally {
    paintFrame = 0;
  }
  return frames;
}
