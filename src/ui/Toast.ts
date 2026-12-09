import { applyUiColors } from './theme';
import './money.css';

export type ToastKind = 'info' | 'error';

/**
 * Transient message at the top center of the screen. A new message replaces
 * the current one and restarts the timer. Does not block pointer events.
 */
export class Toast {
  readonly element: HTMLDivElement;
  private timer?: ReturnType<typeof setTimeout>;
  /** Called for every message shown (e.g. to keep a log). */
  onShow?: (text: string, kind: ToastKind) => void;

  constructor(root: HTMLElement = document.body) {
    applyUiColors();

    this.element = document.createElement('div');
    this.element.id = 'toast';
    this.element.hidden = true;
    this.element.setAttribute('role', 'status');
    this.element.setAttribute('aria-live', 'polite');
    root.append(this.element);
  }

  show(text: string, kind: ToastKind = 'info', durationMs = 2500) {
    clearTimeout(this.timer);
    this.onShow?.(text, kind);
    const el = this.element;
    el.textContent = text;
    el.classList.toggle('error', kind === 'error');
    el.hidden = false;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    this.timer = setTimeout(() => this.hide(), durationMs);
  }

  hide() {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.element.hidden = true;
  }
}
