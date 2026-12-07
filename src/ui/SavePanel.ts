import { parseSave, saveFileName, saveToJson, type GameState } from '../core/saveGame';
import { applyUiColors } from './theme';
import './savePanel.css';

export interface SavePanelOptions {
  /** Current game state, read when saving. */
  getState: () => GameState;
  /** Called with the validated state of a loaded save. */
  onLoad: (state: GameState) => void;
  /** Container for the button and the panel; defaults to document.body. */
  root?: HTMLElement;
}

/**
 * Always-visible "Save / Load" button (top-right bar, left of "Build") and panel
 * that saves the game to a JSON file or loads it back (Esc closes it).
 */
export class SavePanel {
  readonly button: HTMLButtonElement;
  readonly panel: HTMLDivElement;
  private readonly fileInput: HTMLInputElement;
  private readonly error: HTMLParagraphElement;

  constructor(private readonly options: SavePanelOptions) {
    applyUiColors();

    this.button = document.createElement('button');
    this.button.id = 'save-button';
    this.button.type = 'button';
    this.button.textContent = 'Save / Load';
    this.button.setAttribute('aria-expanded', 'false');
    this.button.setAttribute('aria-controls', 'save-panel');
    this.button.addEventListener('click', () => this.toggle());

    this.panel = document.createElement('div');
    this.panel.id = 'save-panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Save / Load');

    this.fileInput = document.createElement('input');
    this.fileInput.type = 'file';
    this.fileInput.accept = 'application/json,.json';
    this.fileInput.hidden = true;
    this.fileInput.addEventListener('change', () => void this.loadSelectedFile());

    const actions = document.createElement('div');
    actions.className = 'save-actions';
    actions.append(
      this.action('Save game', 'Download the current base as a JSON file.', () => this.save()),
      this.action('Load game', 'Open a previously saved JSON file.', () => this.fileInput.click()),
    );

    this.error = document.createElement('p');
    this.error.className = 'save-error';
    this.error.setAttribute('role', 'alert');
    this.error.hidden = true;

    this.panel.append(actions, this.error, this.fileInput);
    (options.root ?? document.body).append(this.panel, this.button);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) this.close();
    });
  }

  get isOpen(): boolean {
    return !this.panel.hidden;
  }

  open() {
    this.showError(null);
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

  /** Downloads the current state as moonbase-save-YYYYMMDD-HHMMSS.json. */
  save() {
    const now = new Date();
    const blob = new Blob([saveToJson(this.options.getState(), now)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = saveFileName(now);
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Revoke on the next tick: some browsers start the download asynchronously.
    setTimeout(() => URL.revokeObjectURL(url), 0);
    this.showError(null);
  }

  private async loadSelectedFile() {
    const file = this.fileInput.files?.[0];
    // Reset so that picking the same file again still fires "change".
    this.fileInput.value = '';
    if (!file) return;
    try {
      const state = parseSave(await file.text());
      this.options.onLoad(state);
      this.close();
    } catch (e) {
      this.showError(`Could not load "${file.name}": ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  private showError(message: string | null) {
    this.error.textContent = message ?? '';
    this.error.hidden = message === null;
  }

  private action(title: string, hint: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'save-action';
    const t = document.createElement('span');
    t.className = 'save-action-title';
    t.textContent = title;
    const h = document.createElement('span');
    h.className = 'save-action-hint';
    h.textContent = hint;
    btn.append(t, h);
    btn.addEventListener('click', onClick);
    return btn;
  }
}
