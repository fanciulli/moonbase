import { describe, expect, it } from 'vitest';
import { HALF_H, HALF_W, tileCenter, tileToWorld, worldToTile, mapBounds } from './iso';

describe('isometric projection', () => {
  it('tile (0,0) has its top vertex at the origin', () => {
    expect(tileToWorld(0, 0)).toEqual({ x: 0, y: 0 });
  });

  it('x moves bottom-right, y moves bottom-left', () => {
    expect(tileToWorld(1, 0)).toEqual({ x: HALF_W, y: HALF_H });
    expect(tileToWorld(0, 1)).toEqual({ x: -HALF_W, y: HALF_H });
  });

  it('the center of every tile maps back to the same tile', () => {
    for (let x = 0; x < 20; x++) {
      for (let y = 0; y < 20; y++) {
        const c = tileCenter(x, y);
        expect(worldToTile(c.x, c.y)).toEqual({ x, y });
      }
    }
  });

  it('points just inside the diamond vertices belong to the tile', () => {
    const c = tileCenter(3, 5);
    const e = 0.01;
    expect(worldToTile(c.x, c.y - HALF_H + e)).toEqual({ x: 3, y: 5 }); // top vertex
    expect(worldToTile(c.x, c.y + HALF_H - e)).toEqual({ x: 3, y: 5 }); // bottom vertex
    expect(worldToTile(c.x - HALF_W + e, c.y)).toEqual({ x: 3, y: 5 }); // left vertex
    expect(worldToTile(c.x + HALF_W - e, c.y)).toEqual({ x: 3, y: 5 }); // right vertex
  });

  it('the map bounding box contains all vertices', () => {
    const b = mapBounds(10, 6);
    expect(b).toEqual({ minX: -6 * HALF_W, maxX: 10 * HALF_W, minY: 0, maxY: 16 * HALF_H });
  });
});
