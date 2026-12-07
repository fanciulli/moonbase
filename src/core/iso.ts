/**
 * Matematica della proiezione isometrica 2:1 (dimetrica "pixel art").
 *
 * Convenzioni:
 * - Coordinate di mappa (tile): x cresce verso destra-basso, y verso sinistra-basso.
 * - Coordinate mondo (pixel, prima dello zoom): l'origine è il vertice superiore
 *   del tile (0,0). Il rombo del tile (x,y) occupa il rettangolo
 *   [sx - TILE_W/2, sx + TILE_W/2] x [sy, sy + TILE_H], con (sx, sy) = tileToWorld(x, y).
 */

export const TILE_W = 32;
export const TILE_H = 16;
export const HALF_W = TILE_W / 2;
export const HALF_H = TILE_H / 2;

export interface Point {
  x: number;
  y: number;
}

/** Vertice superiore del rombo del tile (x, y) in coordinate mondo. */
export function tileToWorld(x: number, y: number): Point {
  return { x: (x - y) * HALF_W, y: (x + y) * HALF_H };
}

/** Coordinate di tile frazionarie corrispondenti a un punto mondo. */
export function worldToTileFloat(wx: number, wy: number): Point {
  const a = wx / HALF_W;
  const b = wy / HALF_H;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Tile (intero) che contiene il punto mondo. */
export function worldToTile(wx: number, wy: number): Point {
  const f = worldToTileFloat(wx, wy);
  return { x: Math.floor(f.x), y: Math.floor(f.y) };
}

/** Centro del rombo del tile (x, y) in coordinate mondo. */
export function tileCenter(x: number, y: number): Point {
  const p = tileToWorld(x, y);
  return { x: p.x, y: p.y + HALF_H };
}

/** Dimensioni (bounding box) dell'intera mappa in coordinate mondo. */
export function mapBounds(width: number, height: number) {
  return {
    minX: -height * HALF_W,
    maxX: width * HALF_W,
    minY: 0,
    maxY: (width + height) * HALF_H,
  };
}
