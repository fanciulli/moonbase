import { Texture } from 'pixi.js';
import { TILE_H, TILE_W } from '../core/iso';
import { PALETTE } from './palette';

/**
 * Generazione procedurale delle texture pixel art dei tile.
 *
 * Il rombo 32x16 segue la classica linea isometrica 2:1 (2 pixel orizzontali
 * per ogni pixel verticale). Riga r (0..7): colonne da 14-2r a 17+2r;
 * le righe 8..15 sono speculari.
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

/** Estremi [left, right] (inclusi) della riga `row` del rombo. */
export function rowSpan(row: number): [number, number] {
  const r = row < TILE_H / 2 ? row : TILE_H - 1 - row;
  return [TILE_W / 2 - 2 - 2 * r, TILE_W / 2 + 1 + 2 * r];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

/** PRNG deterministico (mulberry32) per avere variazioni ripetibili. */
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
 * Tile di regolite. Disegna il riempimento, qualche granello chiaro/scuro e
 * solo i due bordi superiori: i bordi inferiori sono disegnati dai tile vicini,
 * così le linee della griglia non risultano raddoppiate.
 */
function regolithTile(variant: number): Texture {
  const rand = rng(1000 + variant);
  const fill = PALETTE.regolith[variant % PALETTE.regolith.length];
  const canvas = makeCanvas((ctx) => {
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
        // bordo alto-sinistro e alto-destro
        px(ctx, l, y, PALETTE.gridLine);
        px(ctx, l + 1, y, PALETTE.gridLine);
        px(ctx, r - 1, y, PALETTE.gridLine);
        px(ctx, r, y, PALETTE.gridLine);
      }
    }
  });
  return Texture.from(canvas);
}

/** Contorno completo del rombo, usato per evidenziare il tile sotto il cursore. */
function outlineTile(color: string): Texture {
  const canvas = makeCanvas((ctx) => {
    for (let y = 0; y < TILE_H; y++) {
      const [l, r] = rowSpan(y);
      px(ctx, l, y, color);
      px(ctx, l + 1, y, color);
      px(ctx, r - 1, y, color);
      px(ctx, r, y, color);
    }
    // riempimento leggero
    ctx.globalAlpha = 0.18;
    for (let y = 1; y < TILE_H - 1; y++) {
      const [l, r] = rowSpan(y);
      ctx.fillStyle = color;
      ctx.fillRect(l + 2, y, r - l - 3, 1);
    }
  });
  return Texture.from(canvas);
}

/** Bordo basso-destro (side = 'se') o basso-sinistro ('sw'), per chiudere il perimetro della mappa. */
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
  highlight: Texture;
  edgeSE: Texture;
  edgeSW: Texture;
}

export function createTileTextures(): TileTextures {
  return {
    regolith: [0, 1, 2, 3, 4, 5].map(regolithTile),
    highlight: outlineTile(PALETTE.highlight),
    edgeSE: edgeTile('se', PALETTE.mapEdge),
    edgeSW: edgeTile('sw', PALETTE.mapEdge),
  };
}
