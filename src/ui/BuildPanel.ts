import { BUILDINGS, type BuildingId, type BuildingType } from '../core/buildings';
import { createBuildingSprite } from '../render/buildingSprites';
import { formatCredits } from './CreditsHud';
import { formatNumber } from './format';
import { applyUiColors } from './theme';
import './money.css';
import './time.css';

/** Side of the square icon frame, in CSS pixels: every building icon gets the same frame. */
const ICON_BOX = 192;
/**
 * Fraction of the frame (per axis) an icon may fill; default 1. Smaller
 * buildings use less of the frame, so the catalog still hints at their size.
 */
const ICON_FILL: Partial<Record<BuildingId, number>> = {
  'small-residential': 0.5,
};

/**
 * Always-visible "Build" button (top-right bar) and building catalog
 * panel that opens/closes on click (Esc closes it).
 * DOM UI on top of the canvas: panel events never reach the camera.
 */
export class BuildPanel {
  readonly button: HTMLButtonElement;
  readonly panel: HTMLDivElement;
  /** Called when a building is chosen, with the pointer position (client coordinates). */
  onSelect?: (id: BuildingId, pointer: { x: number; y: number }) => void;
  private readonly cards: { card: HTMLButtonElement; cost: number }[] = [];

  constructor(root: HTMLElement = document.body) {
    applyUiColors();

    this.button = document.createElement('button');
    this.button.id = 'build-button';
    this.button.type = 'button';
    this.button.textContent = 'Build';
    this.button.setAttribute('aria-expanded', 'false');
    this.button.setAttribute('aria-controls', 'build-panel');
    this.button.addEventListener('click', () => this.toggle());

    this.panel = document.createElement('div');
    this.panel.id = 'build-panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Build');

    const grid = document.createElement('div');
    grid.className = 'build-grid';
    for (const b of BUILDINGS) grid.appendChild(this.card(b));
    this.panel.appendChild(grid);

    root.append(this.panel, this.button);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) this.close();
    });
  }

  get isOpen(): boolean {
    return !this.panel.hidden;
  }

  open() {
    this.panel.hidden = false;
    this.button.setAttribute('aria-expanded', 'true');
  }

  close() {
    this.panel.hidden = true;
    this.button.setAttribute('aria-expanded', 'false');
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  /**
   * Marks the cards the player can't afford (dimmed, cost in the error color).
   * They stay clickable: the placement flow reports the missing credits.
   */
  setCredits(credits: number) {
    for (const { card, cost } of this.cards) {
      const unaffordable = cost > credits;
      card.classList.toggle('unaffordable', unaffordable);
      card.title = unaffordable ? 'Not enough credits' : '';
    }
  }

  private card({ id, name, cost, capacity }: BuildingType): HTMLButtonElement {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'build-card';
    card.dataset.building = id;

    const frame = document.createElement('div');
    frame.className = 'build-icon-frame';
    frame.style.width = frame.style.height = `${ICON_BOX}px`;
    const canvas = cropToContent(createBuildingSprite(id).canvas);
    // Largest integer scale that fits the frame: pixels stay crisp and square.
    const fit = ICON_BOX * (ICON_FILL[id] ?? 1);
    const scale = Math.max(1, Math.floor(fit / Math.max(canvas.width, canvas.height)));
    canvas.className = 'build-icon';
    canvas.style.width = `${canvas.width * scale}px`;
    canvas.style.height = `${canvas.height * scale}px`;
    // Housing capacity, as a badge inside the icon frame.
    const housing = document.createElement('span');
    housing.className = 'build-capacity';
    housing.textContent = `Houses ${formatNumber(capacity)}`;
    housing.title = `Houses ${formatNumber(capacity)} colonists`;
    frame.append(canvas, housing);

    const label = document.createElement('span');
    label.className = 'build-label';
    label.textContent = name;

    const price = document.createElement('span');
    price.className = 'build-cost';
    price.textContent = `${formatCredits(cost)} credits`;

    card.append(frame, label, price);
    this.cards.push({ card, cost });
    card.addEventListener('click', (e) => {
      this.close();
      this.onSelect?.(id, { x: e.clientX, y: e.clientY });
    });
    return card;
  }
}

/** Copy of the canvas cropped to the bounding box of its non-transparent pixels. */
function cropToContent(src: HTMLCanvasElement): HTMLCanvasElement {
  const { data } = src.getContext('2d')!.getImageData(0, 0, src.width, src.height);
  let minX = src.width, minY = src.height, maxX = -1, maxY = -1;
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      if (data[(y * src.width + x) * 4 + 3] === 0) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < 0) return src;
  const out = document.createElement('canvas');
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext('2d')!.drawImage(src, -minX, -minY);
  return out;
}
