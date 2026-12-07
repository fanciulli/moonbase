import { Container, Sprite, Texture } from 'pixi.js';
import { BUILDINGS, type BuildingId } from '../core/buildings';
import { buildingType, type PlacedBuilding } from '../core/GameMap';
import { tileToWorld } from '../core/iso';
import { createBuildingSprite, type BuildingSprite } from './buildingSprites';
import { PALETTE } from './palette';

const GHOST_ALPHA = 0.5;

/**
 * Building layer: depth-sorted sprites plus a semi-transparent preview
 * ("ghost") of the building being placed, drawn on top of everything.
 */
export class BuildingLayer extends Container {
  private readonly buildings = new Container();
  private readonly ghostLayer = new Container();
  private readonly ghost = new Sprite();
  private readonly art = new Map<BuildingId, { texture: Texture; sprite: BuildingSprite }>();

  constructor() {
    super();
    this.buildings.sortableChildren = true;
    this.ghost.alpha = GHOST_ALPHA;
    this.ghost.visible = false;
    this.ghostLayer.addChild(this.ghost);
    this.addChild(this.buildings, this.ghostLayer);

    for (const b of BUILDINGS) {
      const sprite = createBuildingSprite(b.id);
      this.art.set(b.id, { texture: Texture.from(sprite.canvas), sprite });
    }
  }

  addBuilding(b: PlacedBuilding) {
    const s = new Sprite(this.art.get(b.type)!.texture);
    this.placeSprite(s, b.type, b.x, b.y);
    // Depth: the footprint corner closest to the viewer.
    const { w, h } = buildingType(b.type).footprint;
    s.zIndex = b.x + w - 1 + (b.y + h - 1);
    this.buildings.addChild(s);
  }

  /** Removes every building sprite and hides the ghost (e.g. before loading a saved game). */
  clear() {
    for (const s of this.buildings.removeChildren()) s.destroy();
    this.ghost.visible = false;
  }

  /** Shows the building preview on the given tile (red if it can't be placed), or hides it if null. */
  setGhost(ghost: { type: BuildingId; x: number; y: number; valid: boolean } | null) {
    if (!ghost) {
      this.ghost.visible = false;
      return;
    }
    this.ghost.texture = this.art.get(ghost.type)!.texture;
    this.ghost.tint = ghost.valid ? 0xffffff : PALETTE.ghostInvalid;
    this.placeSprite(this.ghost, ghost.type, ghost.x, ghost.y);
    this.ghost.visible = true;
  }

  private placeSprite(s: Sprite, type: BuildingId, x: number, y: number) {
    const { anchor } = this.art.get(type)!.sprite;
    const p = tileToWorld(x, y);
    s.position.set(p.x - anchor.x, p.y - anchor.y);
  }
}
