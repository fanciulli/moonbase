import type { BuildingId, BuildingType } from '../core/buildings';
import { createBuildingSprite, createLookSprite, type BuildingLook } from '../render/buildingSprites';
import type { Terrain } from '../core/GameMap';
import { craterCanvas, regolithCanvas } from '../render/pixelTiles';
import { formatNumber, formatPower } from './format';
import { pixelIcon } from './icons';
import { isoTriangle } from './shapes';
import { applyUiColors } from './theme';
import './tileInfo.css';

/**
 * Size of the triangle, in CSS pixels. Its hypotenuse has the same 2:1 slope as
 * the edges of the map tiles, so the width is twice the height.
 */
const HEIGHT = 260;
const WIDTH = 2 * HEIGHT;
/** Box the icon is fitted into. */
const ICON_BOX = 112;

/** Main figures of a building, one line each (zero values left out). */
export function buildingFacts(t: Pick<BuildingType, 'housing' | 'jobs' | 'powerGeneration' | 'powerConsumption'>): string[] {
  const facts: string[] = [];
  if (t.housing) facts.push(`Houses ${formatNumber(t.housing)} colonists`);
  if (t.jobs) facts.push(`Jobs: ${formatNumber(t.jobs)}`);
  if (t.powerGeneration) facts.push(`Produces ${formatPower(t.powerGeneration)}`);
  if (t.powerConsumption) facts.push(`Uses ${formatPower(t.powerConsumption)}`);
  return facts;
}

/**
 * Triangular panel in the bottom-left corner: what is on the tile under the
 * pointer. The building's icon, name and main figures, or the bare regolith
 * tile when the tile is free. Non-interactive: pointer events pass through.
 */
export class TileInfo {
  readonly element: HTMLDivElement;
  private readonly icon: HTMLDivElement;
  private readonly name: HTMLDivElement;
  private readonly facts: HTMLDivElement;
  private readonly coords: HTMLDivElement;
  private readonly buildingIcons = new Map<`${BuildingId}:${BuildingLook}`, HTMLCanvasElement>();
  private readonly tileIcons = new Map<`${Terrain}:${number}`, HTMLCanvasElement>();
  /** What is shown now, to skip redundant updates on every pointer move. */
  private shown = '';

  constructor(root: HTMLElement = document.body) {
    applyUiColors();
    this.element = document.createElement('div');
    this.element.id = 'tile-info';
    this.element.setAttribute('role', 'status');
    this.element.setAttribute('aria-label', 'Tile under the pointer');
    this.element.style.width = `${WIDTH}px`;
    this.element.style.height = `${HEIGHT}px`;

    const body = document.createElement('div');
    body.className = 'tile-info-body';
    body.style.clipPath = isoTriangle(HEIGHT, 'left');

    this.icon = document.createElement('div');
    this.icon.className = 'tile-info-icon';
    this.icon.style.width = this.icon.style.height = `${ICON_BOX}px`;
    this.name = document.createElement('div');
    this.name.className = 'tile-info-name';
    this.facts = document.createElement('div');
    this.facts.className = 'tile-info-facts';
    this.coords = document.createElement('div');
    this.coords.className = 'tile-info-coords';
    body.append(this.icon, this.name, this.facts, this.coords);
    this.element.append(body);
    root.append(this.element);
    this.showNothing();
  }

  /**
   * A building on tile (x, y), drawn with its `look`. `note` is a line about its
   * state (no power, damaged, ruins), shown first. Ruins show no figures.
   */
  showBuilding(type: BuildingType, x: number, y: number, look: BuildingLook = 'lit', note?: string) {
    if (!this.changed(`b:${type.id}:${x},${y}:${look}:${note ?? ''}`)) return;
    const key = `${type.id}:${look}` as const;
    let icon = this.buildingIcons.get(key);
    if (!icon) {
      const sprite = look === 'lit' ? createBuildingSprite(type.id) : createLookSprite(type.id, look);
      icon = pixelIcon(sprite.canvas, ICON_BOX, 'tile-info-canvas', true);
      this.buildingIcons.set(key, icon);
    }
    const name = look === 'destroyed' ? `Ruins of ${type.name}` : type.name;
    // A damaged building houses nobody and gives no jobs: only its power use is left.
    const facts =
      look === 'destroyed'
        ? []
        : look === 'damaged'
          ? buildingFacts({ ...type, housing: 0, jobs: 0 })
          : buildingFacts(type);
    this.render(icon, name, note ? [note, ...facts] : facts, `Tile ${x}, ${y}`);
  }

  /** A free tile (x, y), drawn with its own terrain variant (regolith or crater). */
  showEmpty(terrain: Terrain, variant: number, x: number, y: number) {
    if (!this.changed(`e:${terrain}:${x},${y}`)) return;
    const key = `${terrain}:${variant}` as const;
    let icon = this.tileIcons.get(key);
    if (!icon) {
      const canvas = terrain === 'crater' ? craterCanvas(variant) : regolithCanvas(variant);
      icon = pixelIcon(canvas, ICON_BOX, 'tile-info-canvas');
      this.tileIcons.set(key, icon);
    }
    const name = terrain === 'crater' ? 'Meteorite crater' : 'Regolith';
    this.render(icon, name, ['Free tile: you can build here'], `Tile ${x}, ${y}`);
  }

  /** The pointer is not over the map. */
  showNothing() {
    if (!this.changed('none')) return;
    this.render(null, 'No tile', ['Point at the map to see', 'what is on a tile'], '');
  }

  private changed(key: string): boolean {
    if (key === this.shown) return false;
    this.shown = key;
    return true;
  }

  private render(icon: HTMLCanvasElement | null, name: string, facts: string[], coords: string) {
    this.icon.replaceChildren(...(icon ? [icon] : []));
    this.name.textContent = name;
    this.facts.replaceChildren(
      ...facts.map((f) => {
        const line = document.createElement('div');
        line.textContent = f;
        return line;
      }),
    );
    this.coords.textContent = coords;
  }
}
