import { describe, expect, it } from 'vitest';
import { HALF_H, HALF_W, tileCenter, tileToWorld, worldToTile, mapBounds } from './iso';

describe('proiezione isometrica', () => {
  it('il tile (0,0) ha il vertice superiore nell origine', () => {
    expect(tileToWorld(0, 0)).toEqual({ x: 0, y: 0 });
  });

  it('x sposta verso destra-basso, y verso sinistra-basso', () => {
    expect(tileToWorld(1, 0)).toEqual({ x: HALF_W, y: HALF_H });
    expect(tileToWorld(0, 1)).toEqual({ x: -HALF_W, y: HALF_H });
  });

  it('il centro di ogni tile torna al tile stesso', () => {
    for (let x = 0; x < 20; x++) {
      for (let y = 0; y < 20; y++) {
        const c = tileCenter(x, y);
        expect(worldToTile(c.x, c.y)).toEqual({ x, y });
      }
    }
  });

  it('i punti appena dentro i vertici del rombo appartengono al tile', () => {
    const c = tileCenter(3, 5);
    const e = 0.01;
    expect(worldToTile(c.x, c.y - HALF_H + e)).toEqual({ x: 3, y: 5 }); // vertice alto
    expect(worldToTile(c.x, c.y + HALF_H - e)).toEqual({ x: 3, y: 5 }); // vertice basso
    expect(worldToTile(c.x - HALF_W + e, c.y)).toEqual({ x: 3, y: 5 }); // vertice sinistro
    expect(worldToTile(c.x + HALF_W - e, c.y)).toEqual({ x: 3, y: 5 }); // vertice destro
  });

  it('il bounding box della mappa contiene tutti i vertici', () => {
    const b = mapBounds(10, 6);
    expect(b).toEqual({ minX: -6 * HALF_W, maxX: 10 * HALF_W, minY: 0, maxY: 16 * HALF_H });
  });
});
