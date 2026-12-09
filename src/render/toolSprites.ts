import { HALF_W, TILE_H, TILE_W } from '../core/iso';
import type { BuildingSprite } from './buildingSprites';
import { PALETTE } from './palette';

/**
 * Pixel art sprites of the tools (not buildings): the lunar bulldozer of the
 * Demolish tool. Generated procedurally on canvas, one tile in size, with the
 * same anchor convention as the building sprites.
 *
 * Machines are made of boxes in tile space rather than of footprint diamonds:
 * u runs along the map x axis (2 px right, 1 px down per unit), v along the map
 * y axis (2 px left, 1 px down), z upwards (1 px). A tile is 8 x 8 units.
 */

interface Faces {
  top: string;
  /** Face looking to the bottom left (v = v1). */
  left: string;
  /** Face looking to the bottom right (u = u1). */
  right: string;
  /** Outline on the bottom edge and the outer vertical edges, if any. */
  outline?: string;
}

interface Box {
  u: [number, number];
  v: [number, number];
  z: [number, number];
  faces: Faces;
  /** Optional per-pixel override of a face color (e.g. track treads). */
  paint?: (face: 'top' | 'left' | 'right', u: number, v: number, z: number) => string | null;
}

type Ctx = CanvasRenderingContext2D;

function px(ctx: Ctx, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

/**
 * Rasterizes a box with the origin of tile space (u = v = z = 0) at canvas
 * point (ox, oy): every pixel whose center falls on a visible face gets that
 * face's color. Boxes are drawn in the given order (back to front).
 */
function box(ctx: Ctx, ox: number, oy: number, b: Box) {
  const [u0, u1] = b.u;
  const [v0, v1] = b.v;
  const [z0, z1] = b.z;
  // Screen bounds of the box.
  const xMin = Math.floor(ox + 2 * u0 - 2 * v1);
  const xMax = Math.ceil(ox + 2 * u1 - 2 * v0);
  const yMin = Math.floor(oy + u0 + v0 - z1);
  const yMax = Math.ceil(oy + u1 + v1 - z0);
  const inU = (u: number) => u >= u0 && u <= u1;
  const inV = (v: number) => v >= v0 && v <= v1;
  const inZ = (z: number) => z >= z0 && z <= z1;
  const o = b.faces.outline;
  for (let y = yMin; y <= yMax; y++) {
    for (let x = xMin; x <= xMax; x++) {
      const X = x + 0.5 - ox;
      const Y = y + 0.5 - oy;
      let color: string | null = null;
      // Top face (z = z1).
      const tu = (X / 2 + Y + z1) / 2;
      const tv = (Y + z1 - X / 2) / 2;
      if (inU(tu) && inV(tv)) {
        color = b.paint?.('top', tu, tv, z1) ?? b.faces.top;
      } else {
        // Left face (v = v1).
        const lu = X / 2 + v1;
        const lz = lu + v1 - Y;
        if (inU(lu) && inZ(lz)) {
          const edge = o && (lz - z0 < 1 || lu - u0 < 0.5);
          color = edge ? o : (b.paint?.('left', lu, v1, lz) ?? b.faces.left);
        } else {
          // Right face (u = u1).
          const rv = u1 - X / 2;
          const rz = u1 + rv - Y;
          if (inV(rv) && inZ(rz)) {
            const edge = o && (rz - z0 < 1 || rv - v0 < 0.5);
            color = edge ? o : (b.paint?.('right', u1, rv, rz) ?? b.faces.right);
          }
        }
      }
      if (color) px(ctx, x, y, color);
    }
  }
}

const TRACK: Faces = {
  top: PALETTE.dozerTrackTop,
  left: PALETTE.dozerTrack,
  right: PALETTE.dozerTrack,
  outline: PALETTE.dozerTreadDark,
};
const HULL: Faces = { top: PALETTE.hullTop, left: PALETTE.hullLeft, right: PALETTE.hullRight, outline: PALETTE.hullOutline };
const GLASS: Faces = {
  top: PALETTE.towerTop,
  left: PALETTE.dozerGlass,
  right: PALETTE.dozerGlassDark,
  outline: PALETTE.towerOutline,
};
const ARM: Faces = { top: PALETTE.dozerTrackTop, left: PALETTE.dozerTreadDark, right: PALETTE.dozerTreadDark };
const BLADE: Faces = {
  top: PALETTE.dozerBladeLight,
  left: PALETTE.dozerBlade,
  right: PALETTE.dozerBladeDark,
  outline: PALETTE.dozerBladeDark,
};

/** Track treads: darker cleats every 2 units along the track. */
function treads(face: 'top' | 'left' | 'right', _u: number, v: number, z: number): string | null {
  if (face !== 'right') return null;
  if (z < 0.6) return PALETTE.dozerTreadDark;
  return Math.floor(v * 1.2) % 2 ? PALETTE.dozerTreadDark : PALETTE.dozerTrackTop;
}

/**
 * Lunar bulldozer, front (blade) towards the bottom left of the screen: two
 * tracks, a white hull, a pressurized glass cab with a white roof, a big
 * orange blade on two arms, and an antenna with a beacon on the back.
 * One tile, inset from its edges like every grid asset.
 */
export function createBulldozerSprite(): BuildingSprite {
  const above = 14;
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W;
  canvas.height = above + TILE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const ox = HALF_W;
  const oy = above;
  const parts: Box[] = [
    // Tracks, sticking out on both sides of the hull.
    { u: [1.2, 2.7], v: [1, 5.6], z: [0, 3], faces: TRACK, paint: treads },
    { u: [5.3, 6.8], v: [1, 5.6], z: [0, 3], faces: TRACK, paint: treads },
    // Hull on the tracks.
    { u: [2.2, 5.8], v: [1.2, 5.2], z: [2, 5], faces: HULL },
    // Pressurized cab: glass box with a white roof.
    { u: [2.6, 5.2], v: [1.8, 4.2], z: [5, 8.5], faces: GLASS },
    { u: [2.4, 5.4], v: [1.6, 4.4], z: [8.5, 9.5], faces: HULL },
    // Blade arms, then the blade itself in front.
    { u: [2, 2.7], v: [5.2, 6.3], z: [1.5, 3], faces: ARM },
    { u: [5.3, 6], v: [5.2, 6.3], z: [1.5, 3], faces: ARM },
    { u: [0.8, 7.2], v: [6.3, 7.1], z: [0, 4], faces: BLADE },
  ];
  for (const p of parts) box(ctx, ox, oy, p);
  // Antenna with a beacon on the back of the hull (right side).
  const ax = Math.round(ox + 2 * 5.4 - 2 * 1.6);
  const ay = Math.round(oy + 5.4 + 1.6 - 5);
  for (let y = ay - 6; y < ay; y++) px(ctx, ax, y, PALETTE.antenna);
  px(ctx, ax, ay - 7, PALETTE.beacon);
  return { canvas, anchor: { x: ox, y: oy } };
}
