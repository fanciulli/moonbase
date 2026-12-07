import { Container, Sprite } from 'pixi.js';
import { HALF_W, tileToWorld } from '../core/iso';
import type { TileTextures } from './pixelTiles';

/** Hash intero deterministico per scegliere la variante di regolite di un tile. */
function tileHash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Griglia isometrica vuota: uno sprite per tile, ordinati per profondità
 * (x + y crescente) così che in futuro edifici e oggetti si sovrappongano bene.
 */
export class IsoGrid extends Container {
  readonly tilesLayer = new Container();
  readonly overlayLayer = new Container();
  private readonly highlight: Sprite;

  constructor(
    readonly mapWidth: number,
    readonly mapHeight: number,
    textures: TileTextures,
  ) {
    super();
    this.addChild(this.tilesLayer, this.overlayLayer);

    for (let d = 0; d < mapWidth + mapHeight - 1; d++) {
      for (let x = 0; x < mapWidth; x++) {
        const y = d - x;
        if (y < 0 || y >= mapHeight) continue;
        const variants = textures.regolith;
        const tile = new Sprite(variants[tileHash(x, y) % variants.length]);
        const p = tileToWorld(x, y);
        tile.position.set(p.x - HALF_W, p.y);
        this.tilesLayer.addChild(tile);

        if (x === mapWidth - 1) this.addEdge(textures.edgeSE, x, y);
        if (y === mapHeight - 1) this.addEdge(textures.edgeSW, x, y);
      }
    }

    this.highlight = new Sprite(textures.highlight);
    this.highlight.visible = false;
    this.overlayLayer.addChild(this.highlight);
  }

  private addEdge(texture: TileTextures['edgeSE'], x: number, y: number) {
    const edge = new Sprite(texture);
    const p = tileToWorld(x, y);
    edge.position.set(p.x - HALF_W, p.y);
    this.tilesLayer.addChild(edge);
  }

  isInside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.mapWidth && y < this.mapHeight;
  }

  /** Evidenzia il tile indicato, oppure nasconde l'evidenziazione se null. */
  setHighlight(tile: { x: number; y: number } | null) {
    if (!tile || !this.isInside(tile.x, tile.y)) {
      this.highlight.visible = false;
      return;
    }
    const p = tileToWorld(tile.x, tile.y);
    this.highlight.position.set(p.x - HALF_W, p.y);
    this.highlight.visible = true;
  }
}
