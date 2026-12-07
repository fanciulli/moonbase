import { Container, Sprite, Texture } from 'pixi.js';
import { BUILDINGS, type BuildingId } from '../core/buildings';
import { buildingType, depthKey, type PlacedBuilding } from '../core/GameMap';
import { tileToWorld } from '../core/iso';
import { createBuildingFrames, type BuildingSprite } from './buildingSprites';
import { PALETTE } from './palette';

const GHOST_ALPHA = 0.5;

/**
 * Window animation: every step, this share of the buildings with windows gets a
 * new lighting frame (at least one building, at most ANIMATION_MAX). A texture
 * swap is just a pointer change on a sprite (textures are shared per building
 * type), so the cost is the handful of swaps, not the number of buildings.
 */
const ANIMATION_SHARE = 0.15;
const ANIMATION_MAX = 64;

/** Number of buildings to animate per step, out of `animatable`. */
export function animationBatch(animatable: number): number {
  if (animatable <= 0) return 0;
  return Math.min(ANIMATION_MAX, Math.max(1, Math.round(animatable * ANIMATION_SHARE)));
}

interface Art {
  /** Lighting frames: [0] is the base look, also used by the ghost. */
  textures: Texture[];
  sprite: BuildingSprite;
}

/**
 * Building layer: depth-sorted sprites plus a semi-transparent preview
 * ("ghost") of the building being placed, drawn on top of everything.
 */
export class BuildingLayer extends Container {
  private readonly buildings = new Container();
  private readonly ghostLayer = new Container();
  private readonly ghost = new Sprite();
  private readonly art = new Map<BuildingId, Art>();
  /** Building sprites with more than one lighting frame, and their frames. */
  private animated: { sprite: Sprite; textures: Texture[]; frame: number }[] = [];

  constructor() {
    super();
    this.buildings.sortableChildren = true;
    this.ghost.alpha = GHOST_ALPHA;
    this.ghost.visible = false;
    this.ghostLayer.addChild(this.ghost);
    this.addChild(this.buildings, this.ghostLayer);

    for (const b of BUILDINGS) {
      const frames = createBuildingFrames(b.id);
      this.art.set(b.id, { textures: frames.map((f) => Texture.from(f.canvas)), sprite: frames[0] });
    }
  }

  addBuilding(b: PlacedBuilding) {
    const { textures } = this.art.get(b.type)!;
    const s = new Sprite(textures[0]);
    if (textures.length > 1) this.animated.push({ sprite: s, textures, frame: 0 });
    this.placeSprite(s, b.type, b.x, b.y);
    // Depth: the footprint corner closest to the viewer.
    const { w, h } = buildingType(b.type).footprint;
    s.zIndex = depthKey(b.x, b.y, w, h);
    this.buildings.addChild(s);
  }

  /** Removes every building sprite and hides the ghost (e.g. before loading a saved game). */
  clear() {
    for (const s of this.buildings.removeChildren()) s.destroy();
    this.animated = [];
    this.ghost.visible = false;
  }

  /**
   * One step of the window animation: a few random buildings switch to another
   * lighting frame. `random` returns values in [0, 1).
   */
  animateWindows(random: () => number = Math.random) {
    const n = this.animated.length;
    for (let i = animationBatch(n); i > 0; i--) {
      const a = this.animated[Math.floor(random() * n)];
      // Any frame but the current one.
      a.frame = (a.frame + 1 + Math.floor(random() * (a.textures.length - 1))) % a.textures.length;
      a.sprite.texture = a.textures[a.frame];
    }
  }

  /** Shows the building preview on the given tile (red if it can't be placed), or hides it if null. */
  setGhost(ghost: { type: BuildingId; x: number; y: number; valid: boolean } | null) {
    if (!ghost) {
      this.ghost.visible = false;
      return;
    }
    this.ghost.texture = this.art.get(ghost.type)!.textures[0];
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
