import { HALF_H, HALF_W } from '../core/iso';
import { PALETTE } from './palette';

/**
 * Damage and destruction effects for the building sprites, applied to the pixels
 * of an already painted building layer (a canvas holding only the building, no
 * foundation pad): cracks, scorch marks and holes for a damaged building; a
 * jagged stump, charred edges and scattered debris for a destroyed one.
 * Deterministic: the same seed always gives the same picture.
 */

type Ctx = CanvasRenderingContext2D;
type Rand = () => number;

/** Small seeded PRNG (mulberry32), values in [0, 1). */
export function seededRandom(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seed from a string (FNV-1a), e.g. a building type id. */
export function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

/** Read/write access to the pixels of a canvas, written back by `commit`. */
class Pixels {
  readonly w: number;
  readonly h: number;
  private readonly img: ImageData;

  constructor(private readonly ctx: Ctx) {
    this.w = ctx.canvas.width;
    this.h = ctx.canvas.height;
    this.img = ctx.getImageData(0, 0, this.w, this.h);
  }

  private i(x: number, y: number) {
    return (y * this.w + x) * 4;
  }

  inside(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  opaque(x: number, y: number) {
    return this.inside(x, y) && this.img.data[this.i(x, y) + 3] > 0;
  }

  set(x: number, y: number, color: string) {
    if (!this.inside(x, y)) return;
    const [r, g, b] = rgb(color);
    const i = this.i(x, y);
    const d = this.img.data;
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = 255;
  }

  clear(x: number, y: number) {
    if (this.inside(x, y)) this.img.data[this.i(x, y) + 3] = 0;
  }

  /** Darkens an opaque pixel: multiplies it by `f` (0..1). */
  darken(x: number, y: number, f: number) {
    if (!this.opaque(x, y)) return;
    const i = this.i(x, y);
    const d = this.img.data;
    for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] * f);
  }

  /** Topmost and bottommost opaque rows of column x, or null if it is empty. */
  column(x: number): { top: number; bottom: number } | null {
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < this.h; y++) {
      if (!this.opaque(x, y)) continue;
      if (top < 0) top = y;
      bottom = y;
    }
    return top < 0 ? null : { top, bottom };
  }

  commit() {
    this.ctx.putImageData(this.img, 0, 0);
  }
}

/** Opaque columns of the layer, with their extent. */
function columns(p: Pixels) {
  const cols: { x: number; top: number; bottom: number }[] = [];
  for (let x = 0; x < p.w; x++) {
    const c = p.column(x);
    if (c) cols.push({ x, ...c });
  }
  return cols;
}

/** Cracks: short random walks downwards, drawn only over the building. */
function cracks(p: Pixels, rand: Rand, count: number, maxLen: number) {
  const cols = columns(p);
  if (cols.length === 0) return;
  for (let n = 0; n < count; n++) {
    const c = cols[Math.floor(rand() * cols.length)];
    let x = c.x;
    let y = c.top + Math.floor(rand() * Math.max(1, (c.bottom - c.top) * 0.6));
    const len = 3 + Math.floor(rand() * maxLen);
    for (let s = 0; s < len; s++) {
      if (p.opaque(x, y)) p.set(x, y, PALETTE.crack);
      y++;
      const r = rand();
      if (r < 0.3) x--;
      else if (r > 0.7) x++;
    }
  }
}

/** Scorch marks: round blobs darkening the building. */
function scorches(p: Pixels, rand: Rand, count: number, maxRadius: number) {
  const cols = columns(p);
  if (cols.length === 0) return;
  for (let n = 0; n < count; n++) {
    const c = cols[Math.floor(rand() * cols.length)];
    const cy = c.top + Math.floor(rand() * (c.bottom - c.top + 1));
    const r = 1.5 + rand() * (maxRadius - 1.5);
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(c.x - r); x <= c.x + r; x++) {
        const d = Math.hypot(x - c.x, y - cy) / r;
        if (d <= 1) p.darken(x, y, 0.35 + 0.4 * d);
      }
    }
  }
}

/** Holes: small dark gaps torn in the walls and roof edges. */
function holes(p: Pixels, rand: Rand, count: number) {
  const cols = columns(p);
  if (cols.length === 0) return;
  for (let n = 0; n < count; n++) {
    const c = cols[Math.floor(rand() * cols.length)];
    const y0 = c.top + Math.floor(rand() * Math.max(1, (c.bottom - c.top) * 0.7));
    const w = 2 + Math.floor(rand() * 3);
    const h = 2 + Math.floor(rand() * 2);
    for (let y = y0; y < y0 + h; y++) {
      for (let x = c.x; x < c.x + w; x++) {
        // Ragged outline: skip a few corner pixels.
        const corner = (y === y0 || y === y0 + h - 1) && (x === c.x || x === c.x + w - 1);
        if (!corner && p.opaque(x, y)) p.set(x, y, PALETTE.wreckHole);
      }
    }
  }
}

/** Scale of the effects from the size of the building layer. */
function scale(p: Pixels): number {
  return Math.max(1, Math.round(p.w / 32));
}

/** A damaged building: cracks, scorch marks and a few holes. */
export function damageLayer(ctx: Ctx, rand: Rand) {
  const p = new Pixels(ctx);
  const k = scale(p);
  scorches(p, rand, 2 + 2 * k, 2 + k);
  holes(p, rand, 2 + 2 * k);
  cracks(p, rand, 3 + 3 * k, 4 + 3 * k);
  p.commit();
}

/**
 * A destroyed building: only a jagged stump of its walls is left, charred at the
 * top, heavily scorched and cracked.
 */
export function ruinLayer(ctx: Ctx, rand: Rand) {
  const p = new Pixels(ctx);
  const k = scale(p);
  const cols = columns(p);
  // Stump height: a share of the building, at least a few pixels.
  const tallest = Math.max(...cols.map((c) => c.bottom - c.top + 1));
  const base = Math.max(3, Math.min(14, Math.round(tallest * 0.25)));
  let jag = 0;
  for (const c of cols) {
    jag = Math.max(-2, Math.min(3, jag + Math.floor(rand() * 3) - 1));
    const keep = Math.max(2, base + jag + (rand() < 0.15 ? 2 : 0));
    const cut = c.bottom - keep; // rows above this are gone
    for (let y = c.top; y <= cut; y++) p.clear(c.x, y);
    // Charred broken edge.
    if (cut + 1 >= c.top) p.set(c.x, cut + 1, PALETTE.wreckHole);
    if (rand() < 0.5) p.darken(c.x, cut + 2, 0.4);
  }
  scorches(p, rand, 2 + 2 * k, 2 + k);
  cracks(p, rand, 2 + k, 3);
  p.commit();
}

/**
 * Blast mark and debris on the foundation pad of an n x n footprint whose top
 * vertex is at canvas y `ground` (axis at x = n * HALF_W): the pad is scorched
 * and strewn with chunks of hull and rubble. Drawn before the stump.
 */
export function blastSite(ctx: Ctx, n: number, ground: number, rand: Rand) {
  const p = new Pixels(ctx);
  const cx = n * HALF_W;
  const cy = ground + n * HALF_H;
  const rx = n * HALF_W - 3;
  const ry = n * HALF_H - 2;
  /** Inside the footprint diamond, shrunk by `f`. */
  const inFoot = (x: number, y: number, f = 1) => Math.abs(x - cx) / (rx * f) + Math.abs(y - cy) / (ry * f) <= 1;
  // Scorch: darker towards the center.
  for (let y = cy - ry; y <= cy + ry; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      if (!inFoot(x, y)) continue;
      const d = Math.abs(x - cx) / rx + Math.abs(y - cy) / ry;
      if (rand() < 1.1 - d) p.darken(x, y, 0.55 + 0.35 * d);
    }
  }
  // Debris: small chunks of hull, rubble and soot.
  const colors = [PALETTE.hullLeft, PALETTE.hullRight, PALETTE.hullOutline, PALETTE.wreckHole, PALETTE.rubble];
  const chunks = 6 * n * n;
  for (let i = 0; i < chunks; i++) {
    const x = Math.round(cx + (rand() * 2 - 1) * rx);
    const y = Math.round(cy + (rand() * 2 - 1) * ry);
    if (!inFoot(x, y, 0.92)) continue;
    const color = colors[Math.floor(rand() * colors.length)];
    const w = 1 + Math.floor(rand() * 3);
    for (let dx = 0; dx < w; dx++) p.set(x + dx, y, color);
    if (w > 1 && rand() < 0.5) p.set(x + 1, y - 1, color);
  }
  p.commit();
}
