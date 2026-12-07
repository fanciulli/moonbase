import { formatNumber } from './format';
import { applyUiColors } from './theme';
import './layout.css';
import './money.css';

/** Formats a credit amount for the UI, with thousands separators (e.g. "1,000"). */
export const formatCredits = formatNumber;

/**
 * Always-visible credits display (top-left bar). Non-interactive:
 * pointer events pass through to the map.
 */
export class CreditsHud {
  readonly element: HTMLDivElement;
  private readonly value: HTMLSpanElement;
  private current?: number;

  constructor(root?: HTMLElement) {
    applyUiColors();

    this.element = document.createElement('div');
    this.element.id = 'credits-hud';
    this.element.className = 'stat-hud';
    this.element.setAttribute('role', 'status');
    this.element.setAttribute('aria-label', 'Credits');

    this.value = document.createElement('span');
    this.value.className = 'credits-value';
    this.element.append('Credits: ', this.value);
    root?.append(this.element);
  }

  /** Shows the new balance; flashes briefly when it changes. */
  set(credits: number) {
    this.value.textContent = formatCredits(credits);
    if (this.current !== undefined && this.current !== credits) {
      // Restart the animation even if it is still running.
      this.element.classList.remove('flash');
      void this.element.offsetWidth;
      this.element.classList.add('flash');
    }
    this.current = credits;
  }
}
