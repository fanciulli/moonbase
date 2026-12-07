/**
 * Math for the 2:1 isometric projection ("pixel art" dimetric).
 *
 * Conventions:
 * - Map coordinates (tiles): x grows towards bottom-right, y towards bottom-left.
 * - World coordinates (pixels, before zoom): the origin is the top vertex of
 *   tile (0,0). The diamond of tile (x,y) fills the rectangle
 *   [sx - TILE_W/2, sx + TILE_W/2] x [sy, sy + TILE_H], with (sx, sy) = tileToWorld(x, y).
 */

export const TILE_W = 32;
export const TILE_H = 16;
export const HALF_W = TILE_W / 2;
export const HALF_H = TILE_H / 2;

export interface Point {
  x: number;
  y: number;
}

/** Top vertex of the diamond of tile (x, y), in world coordinates. */
export function tileToWorld(x: number, y: number): Point {
  return { x: (x - y) * HALF_W, y: (x + y) * HALF_H };
}

/** Fractional tile coordinates of a world point. */
export function worldToTileFloat(wx: number, wy: number): Point {
  const a = wx / HALF_W;
  const b = wy / HALF_H;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Tile (integer) containing the world point. */
export function worldToTile(wx: number, wy: number): Point {
  const f = worldToTileFloat(wx, wy);
  return { x: Math.floor(f.x), y: Math.floor(f.y) };
}

/** Center of the diamond of tile (x, y), in world coordinates. */
export function tileCenter(x: number, y: number): Point {
  const p = tileToWorld(x, y);
  return { x: p.x, y: p.y + HALF_H };
}

/** Bounding box of the whole map, in world coordinates. */
export function mapBounds(width: number, height: number) {
  return {
    minX: -height * HALF_W,
    maxX: width * HALF_W,
    minY: 0,
    maxY: (width + height) * HALF_H,
  };
}
