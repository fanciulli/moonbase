import { BUILDINGS, CATEGORIES, type BuildingId, type BuildingSize, type BuildingType } from '../core/buildings';
import { createBuildingSprite } from '../render/buildingSprites';
import { createBulldozerSprite } from '../render/toolSprites';
import { formatCredits } from './CreditsHud';
import { formatNumber, formatPower } from './format';
import { pixelIcon } from './icons';
import { applyUiColors } from './theme';
import './money.css';
import './time.css';

/** Side of the square icon frame, in CSS pixels: every building icon gets the same frame. */
const ICON_BOX = 160;
/**
 * Fraction of the frame (per axis) an icon may fill, by building size. Small
 * buildings use less of the frame, so the catalog still hints at their size.
 */
const ICON_FILL: Record<BuildingSize, number> = { small: 0.5, medium: 1, large: 1 };

/** Main figure of a building, shown as a badge inside its icon frame. */
function mainFigure(b: BuildingType): { text: string; title: string } {
  if (b.housing) return { text: `Houses ${formatNumber(b.housing)}`, title: `Houses ${formatNumber(b.housing)} colonists` };
  if (b.powerGeneration) return { text: `+${formatPower(b.powerGeneration)}`, title: `Produces ${formatPower(b.powerGeneration)}` };
  return { text: `Jobs ${formatNumber(b.jobs)}`, title: `Gives jobs to ${formatNumber(b.jobs)} colonists` };
}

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
  /** Called when the Demolish tool is chosen, with the pointer position (client coordinates). */
  onDemolish?: (pointer: { x: number; y: number }) => void;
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

    // One section per category, in catalog order.
    for (const category of CATEGORIES) {
      const section = document.createElement('section');
      section.className = 'build-section';
      const heading = document.createElement('h2');
      heading.className = 'build-section-title';
      heading.textContent = category.name;
      const grid = document.createElement('div');
      grid.className = 'build-grid';
      for (const b of BUILDINGS) if (b.category === category.id) grid.appendChild(this.card(b));
      section.append(heading, grid);
      this.panel.appendChild(section);
    }

    this.panel.appendChild(this.toolsSection());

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

  /** Tools section, after the buildings: the Demolish tool (lunar bulldozer). */
  private toolsSection(): HTMLElement {
    const section = document.createElement('section');
    section.className = 'build-section';
    const heading = document.createElement('h2');
    heading.className = 'build-section-title';
    heading.textContent = 'Tools';
    const grid = document.createElement('div');
    grid.className = 'build-grid';

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'build-card';
    card.dataset.tool = 'demolish';
    card.title = 'Demolish a building: click any of its tiles';
    const frame = document.createElement('div');
    frame.className = 'build-icon-frame';
    frame.style.width = frame.style.height = `${ICON_BOX}px`;
    // Same share of the frame as a small building: the bulldozer is one tile too.
    frame.append(pixelIcon(createBulldozerSprite().canvas, ICON_BOX * ICON_FILL.small, 'build-icon'));
    const label = document.createElement('span');
    label.className = 'build-label';
    label.textContent = 'Demolish';
    const price = document.createElement('span');
    price.className = 'build-cost';
    price.textContent = 'Free';
    card.append(frame, label, price);
    card.addEventListener('click', (e) => {
      this.close();
      this.onDemolish?.({ x: e.clientX, y: e.clientY });
    });

    grid.appendChild(card);
    section.append(heading, grid);
    return section;
  }

  private card(type: BuildingType): HTMLButtonElement {
    const { id, name, cost, size } = type;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'build-card';
    card.dataset.building = id;

    const frame = document.createElement('div');
    frame.className = 'build-icon-frame';
    frame.style.width = frame.style.height = `${ICON_BOX}px`;
    // Largest integer scale that fits the frame: pixels stay crisp and square.
    const canvas = pixelIcon(createBuildingSprite(id).canvas, ICON_BOX * ICON_FILL[size], 'build-icon');
    // Main figure (housing, power or jobs) as a badge inside the icon frame.
    const figure = mainFigure(type);
    const badge = document.createElement('span');
    badge.className = 'build-capacity';
    badge.textContent = figure.text;
    badge.title = figure.title;
    frame.append(canvas, badge);

    const label = document.createElement('span');
    label.className = 'build-label';
    label.textContent = name;

    const price = document.createElement('span');
    price.className = 'build-cost';
    price.textContent = `${formatCredits(cost)} credits`;

    card.append(frame, label);
    if (type.powerConsumption) {
      // Power used: under the name, above the cost (not over the icon, where it hid the main figure).
      const use = document.createElement('span');
      use.className = 'build-power-use';
      use.textContent = `Uses ${formatPower(type.powerConsumption)}`;
      card.append(use);
    }
    card.append(price);
    this.cards.push({ card, cost });
    card.addEventListener('click', (e) => {
      this.close();
      this.onSelect?.(id, { x: e.clientX, y: e.clientY });
    });
    return card;
  }
}
