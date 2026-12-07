import { applyUiColors } from './theme';
import './gameOver.css';

/**
 * Full-screen game over message. It blocks the whole UI; a click anywhere
 * (or Enter / Space / Esc) closes it and calls `onRestart`.
 */
export class GameOver {
  readonly element: HTMLDivElement;
  /** Called when the player dismisses the message. */
  onRestart?: () => void;
  private readonly title: HTMLHeadingElement;
  private readonly text: HTMLParagraphElement;

  constructor(root: HTMLElement = document.body) {
    applyUiColors();
    this.element = document.createElement('div');
    this.element.id = 'game-over';
    this.element.hidden = true;
    this.element.setAttribute('role', 'alertdialog');
    this.element.setAttribute('aria-modal', 'true');
    this.element.setAttribute('aria-labelledby', 'game-over-title');
    this.element.tabIndex = -1;

    const box = document.createElement('div');
    box.className = 'game-over-box';
    this.title = document.createElement('h2');
    this.title.id = 'game-over-title';
    this.text = document.createElement('p');
    const hint = document.createElement('p');
    hint.className = 'game-over-hint';
    hint.textContent = 'Click to start a new game';
    box.append(this.title, this.text, hint);
    this.element.append(box);
    root.append(this.element);

    this.element.addEventListener('click', () => this.restart());
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        this.restart();
      }
    });
  }

  get isOpen(): boolean {
    return !this.element.hidden;
  }

  show(title: string, text: string) {
    this.title.textContent = title;
    this.text.textContent = text;
    this.element.hidden = false;
    this.element.focus();
  }

  private restart() {
    if (!this.isOpen) return;
    this.element.hidden = true;
    this.onRestart?.();
  }
}
