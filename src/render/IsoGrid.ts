import { Container, Sprite } from 'pixi.js';
import { HALF_W, tileToWorld } from '../core/iso';
import type { Terrain } from '../core/GameMap';
import { CRATER_VARIANTS, REGOLITH_VARIANTS, type TileTextures } from './pixelTiles';

/** Deterministic integer hash used to pick a tile's regolith variant. */
function tileHash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Regolith variant drawn on tile (x, y): the same everywhere it is shown. */
export function regolithVariant(x: number, y: number): number {
  return tileHash(x, y) % REGOLITH_VARIANTS;
}

/** Crater variant drawn on tile (x, y), if it has a crater. */
export function craterVariant(x: number, y: number): number {
  return (tileHash(x, y) >>> 8) % CRATER_VARIANTS;
}

/**
 * Empty isometric grid: one sprite per tile, sorted by depth (increasing x + y)
 * so that buildings and objects overlap correctly.
 */
export class IsoGrid extends Container {
  readonly tilesLayer = new Container();
  readonly overlayLayer = new Container();
  private readonly highlight: Sprite;
  /** Ground sprites, row-major (index = y * mapWidth + x). */
  private readonly ground: Sprite[] = [];

  constructor(
    readonly mapWidth: number,
    readonly mapHeight: number,
    private readonly textures: TileTextures,
  ) {
    super();
    this.addChild(this.tilesLayer, this.overlayLayer);

    for (let d = 0; d < mapWidth + mapHeight - 1; d++) {
      for (let x = 0; x < mapWidth; x++) {
        const y = d - x;
        if (y < 0 || y >= mapHeight) continue;
        const tile = new Sprite(textures.regolith[regolithVariant(x, y)]);
        this.ground[y * mapWidth + x] = tile;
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

  /** Draws tile (x, y) with the texture of its terrain (regolith or a meteorite crater). */
  setTerrain(x: number, y: number, terrain: Terrain) {
    if (!this.isInside(x, y)) return;
    this.ground[y * this.mapWidth + x].texture =
      terrain === 'crater'
        ? this.textures.crater[craterVariant(x, y)]
        : this.textures.regolith[regolithVariant(x, y)];
  }

  /** Highlights the given tile, or hides the highlight if null. */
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
