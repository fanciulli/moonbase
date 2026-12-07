import { formatNumber } from './format';
import { applyUiColors } from './theme';
import './layout.css';
import './time.css';

/**
 * Always-visible colonists button (top-left bar) showing the population.
 * Red border when the colony is overcrowded; clicking it reports the housing state.
 */
export class ColonistsHud {
  readonly element: HTMLButtonElement;
  /** Called when the player clicks the button. */
  onClick?: () => void;
  private readonly value: HTMLSpanElement;

  constructor() {
    applyUiColors();
    this.element = document.createElement('button');
    this.element.type = 'button';
    this.element.id = 'colonists-hud';
    this.element.className = 'stat-hud';
    this.element.setAttribute('aria-live', 'polite');
    this.value = document.createElement('span');
    this.value.className = 'colonists-value';
    this.element.append('Colonists: ', this.value);
    this.element.addEventListener('click', () => this.onClick?.());
  }

  set(colonists: number, overcrowded: boolean) {
    this.value.textContent = formatNumber(colonists);
    this.element.classList.toggle('overcrowded', overcrowded);
    this.element.setAttribute(
      'aria-label',
      `Colonists: ${formatNumber(colonists)}${overcrowded ? ', not enough housing' : ''}`,
    );
  }
}
