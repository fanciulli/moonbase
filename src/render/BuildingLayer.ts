import { Container, Sprite, Texture } from 'pixi.js';
import { BUILDINGS, type BuildingId } from '../core/buildings';
import { buildingType, depthKey, type BuildingCondition, type PlacedBuilding } from '../core/GameMap';
import { tileToWorld } from '../core/iso';
import { createBuildingFrames, createLookSprite, type BuildingSprite } from './buildingSprites';
import { PALETTE } from './palette';
import { createBulldozerSprite } from './toolSprites';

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
  /** Looks without power: disconnected (all lights off, shaded), damaged, destroyed (ruins). */
  unpowered: Texture;
  damaged: Texture;
  destroyed: Texture;
  sprite: BuildingSprite;
}

/** A building on the map: its sprite and lighting state. */
interface Placed {
  sprite: Sprite;
  art: Art;
  frame: number;
  /** Lit and animated: connected to the grid and in working order. */
  powered: boolean;
}

/**
 * Building layer: depth-sorted sprites plus a semi-transparent preview
 * ("ghost") of the building being placed, drawn on top of everything.
 */
export class BuildingLayer extends Container {
  private readonly buildings = new Container();
  private readonly ghostLayer = new Container();
  private readonly ghost = new Sprite();
  /** Demolish tool cursor: the lunar bulldozer on the hovered tile. */
  private readonly dozer: Sprite;
  private readonly dozerAnchor: { x: number; y: number };
  /** Building tinted as the demolition target, if any. */
  private target: Placed | null = null;
  private readonly art = new Map<BuildingId, Art>();
  /** Buildings on the map, by building id. */
  private placed = new Map<number, Placed>();
  /** Buildings with more than one lighting frame. */
  private animated: Placed[] = [];

  constructor() {
    super();
    this.buildings.sortableChildren = true;
    this.ghost.alpha = GHOST_ALPHA;
    this.ghost.visible = false;
    const dozer = createBulldozerSprite();
    this.dozer = new Sprite(Texture.from(dozer.canvas));
    this.dozerAnchor = dozer.anchor;
    this.dozer.visible = false;
    this.ghostLayer.addChild(this.ghost, this.dozer);
    this.addChild(this.buildings, this.ghostLayer);

    for (const b of BUILDINGS) {
      const frames = createBuildingFrames(b.id);
      this.art.set(b.id, {
        textures: frames.map((f) => Texture.from(f.canvas)),
        unpowered: Texture.from(createLookSprite(b.id, 'unpowered').canvas),
        damaged: Texture.from(createLookSprite(b.id, 'damaged').canvas),
        destroyed: Texture.from(createLookSprite(b.id, 'destroyed').canvas),
        sprite: frames[0],
      });
    }
  }

  addBuilding(b: PlacedBuilding) {
    const art = this.art.get(b.type)!;
    const s = new Sprite(art.textures[0]);
    const p: Placed = { sprite: s, art, frame: 0, powered: true };
    this.placed.set(b.id, p);
    if (art.textures.length > 1) this.animated.push(p);
    this.placeSprite(s, b.type, b.x, b.y);
    // Depth: the footprint corner closest to the viewer.
    const { w, h } = buildingType(b.type).footprint;
    s.zIndex = depthKey(b.x, b.y, w, h);
    this.buildings.addChild(s);
  }

  /** Removes the sprite of a demolished building. */
  removeBuilding(id: number) {
    const p = this.placed.get(id);
    if (!p) return;
    if (this.target === p) this.target = null;
    this.placed.delete(id);
    this.animated = this.animated.filter((a) => a !== p);
    p.sprite.destroy();
  }

  /**
   * Demolish tool feedback: the bulldozer on tile `tile` (hidden if null) and the
   * building `targetId` (the one that would be demolished) tinted red.
   */
  setDemolish(tile: { x: number; y: number } | null, targetId: number | null) {
    if (this.target) this.target.sprite.tint = 0xffffff;
    this.target = targetId === null ? null : (this.placed.get(targetId) ?? null);
    if (this.target) this.target.sprite.tint = PALETTE.demolishTarget;
    this.dozer.visible = tile !== null;
    if (tile) {
      const p = tileToWorld(tile.x, tile.y);
      this.dozer.position.set(p.x - this.dozerAnchor.x, p.y - this.dozerAnchor.y);
    }
  }

  /** Removes every building sprite and hides the ghost (e.g. before loading a saved game). */
  clear() {
    for (const s of this.buildings.removeChildren()) s.destroy();
    this.animated = [];
    this.placed.clear();
    this.target = null;
    this.ghost.visible = false;
    this.dozer.visible = false;
  }

  /**
   * One step of the window animation: a few random buildings switch to another
   * lighting frame. `random` returns values in [0, 1).
   */
  animateWindows(random: () => number = Math.random) {
    const n = this.animated.length;
    for (let i = animationBatch(n); i > 0; i--) {
      const a = this.animated[Math.floor(random() * n)];
      if (!a.powered) continue; // lights stay off
      // Any frame but the current one.
      const frames = a.art.textures;
      a.frame = (a.frame + 1 + Math.floor(random() * (frames.length - 1))) % frames.length;
      a.sprite.texture = frames[a.frame];
    }
  }

  /**
   * Updates the look of every building from its condition and power: ruins,
   * damaged, disconnected (ids in `unpowered`) or lit (its lighting frame).
   */
  refresh(buildings: readonly PlacedBuilding[], unpowered: ReadonlySet<number>) {
    for (const b of buildings) {
      const p = this.placed.get(b.id);
      if (!p) continue;
      p.powered = b.condition === 'ok' && !unpowered.has(b.id);
      p.sprite.texture = p.powered ? p.art.textures[p.frame] : p.art[look(b.condition)];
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

/** Texture of a building without power, by condition. */
function look(condition: BuildingCondition): 'unpowered' | 'damaged' | 'destroyed' {
  return condition === 'ok' ? 'unpowered' : condition;
}
