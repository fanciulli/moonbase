import type { BuildingId, BuildingType } from '../core/buildings';
import { createBuildingSprite } from '../render/buildingSprites';
import { regolithCanvas } from '../render/pixelTiles';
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
export function buildingFacts(t: BuildingType): string[] {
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
  private readonly buildingIcons = new Map<BuildingId, HTMLCanvasElement>();
  private readonly tileIcons = new Map<number, HTMLCanvasElement>();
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

  /** A building on tile (x, y). */
  showBuilding(type: BuildingType, x: number, y: number) {
    if (!this.changed(`b:${type.id}:${x},${y}`)) return;
    let icon = this.buildingIcons.get(type.id);
    if (!icon) {
      icon = pixelIcon(createBuildingSprite(type.id).canvas, ICON_BOX, 'tile-info-canvas', true);
      this.buildingIcons.set(type.id, icon);
    }
    this.render(icon, type.name, buildingFacts(type), `Tile ${x}, ${y}`);
  }

  /** A free tile (x, y), drawn with its own regolith variant. */
  showEmpty(variant: number, x: number, y: number) {
    if (!this.changed(`e:${x},${y}`)) return;
    let icon = this.tileIcons.get(variant);
    if (!icon) {
      icon = pixelIcon(regolithCanvas(variant), ICON_BOX, 'tile-info-canvas');
      this.tileIcons.set(variant, icon);
    }
    this.render(icon, 'Regolith', ['Free tile: you can build here'], `Tile ${x}, ${y}`);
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
