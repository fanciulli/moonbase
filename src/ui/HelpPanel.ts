import { marked } from 'marked';
import rulesMarkdown from '../../docs/game-rules.md?raw';
import { applyUiColors } from './theme';
import './help.css';

/**
 * Always-visible "Help" button (top-right bar) and panel showing the game rules
 * (Esc closes it). The text is docs/game-rules.md, rendered from Markdown: the
 * document and the in-game help are the same file.
 */
export class HelpPanel {
  readonly button: HTMLButtonElement;
  readonly panel: HTMLDivElement;

  constructor(root: HTMLElement = document.body) {
    applyUiColors();

    this.button = document.createElement('button');
    this.button.id = 'help-button';
    this.button.type = 'button';
    this.button.textContent = 'Help';
    this.button.setAttribute('aria-expanded', 'false');
    this.button.setAttribute('aria-controls', 'help-panel');
    this.button.addEventListener('click', () => this.toggle());

    this.panel = document.createElement('div');
    this.panel.id = 'help-panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Help');

    const content = document.createElement('article');
    content.className = 'help-content';
    // Trusted content: a Markdown file of the project, bundled at build time.
    content.innerHTML = marked.parse(rulesMarkdown, { async: false });
    this.panel.append(content);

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
    this.panel.scrollTop = 0;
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
}
