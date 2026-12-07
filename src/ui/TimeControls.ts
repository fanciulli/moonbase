import { formatDate, type GameDate } from '../core/calendar';
import { GAME_SPEEDS, SECONDS_PER_DAY, type GameSpeed } from '../core/GameClock';
import { applyUiColors } from './theme';
import './layout.css';
import './time.css';

const SPEED_LABELS: Record<GameSpeed, { text: string; title: string }> = {
  paused: { text: '❚❚', title: 'Pause' },
  normal: { text: '▶', title: `Normal speed (1 day every ${SECONDS_PER_DAY.normal} s)` },
  fast: { text: '▶▶', title: `Fast speed (1 day every ${SECONDS_PER_DAY.fast} s)` },
  max: { text: '▶▶▶', title: `Maximum speed (1 day every ${SECONDS_PER_DAY.max} s)` },
};

/** Current game date and the game speed selector (pause, normal, fast, max). */
export class TimeControls {
  readonly element: HTMLDivElement;
  /** Called when the player picks a speed. */
  onSpeedChange?: (speed: GameSpeed) => void;
  private readonly dateEl: HTMLDivElement;
  private readonly buttons = new Map<GameSpeed, HTMLButtonElement>();

  constructor() {
    applyUiColors();
    this.element = document.createElement('div');
    this.element.id = 'time-controls';

    this.dateEl = document.createElement('div');
    this.dateEl.id = 'game-date';
    this.dateEl.className = 'stat-hud';
    this.dateEl.setAttribute('role', 'status');
    this.dateEl.setAttribute('aria-label', 'Date');

    const selector = document.createElement('div');
    selector.id = 'speed-selector';
    selector.setAttribute('role', 'radiogroup');
    selector.setAttribute('aria-label', 'Game speed');
    for (const speed of GAME_SPEEDS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'speed-button';
      btn.textContent = SPEED_LABELS[speed].text;
      btn.title = SPEED_LABELS[speed].title;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-label', SPEED_LABELS[speed].title);
      btn.addEventListener('click', () => {
        this.setSpeed(speed);
        this.onSpeedChange?.(speed);
      });
      this.buttons.set(speed, btn);
      selector.append(btn);
    }

    this.element.append(this.dateEl, selector);
  }

  setDate(date: GameDate) {
    this.dateEl.textContent = formatDate(date);
  }

  /** Highlights the selected speed. */
  setSpeed(speed: GameSpeed) {
    for (const [s, btn] of this.buttons) btn.setAttribute('aria-checked', String(s === speed));
    this.dateEl.classList.toggle('paused', speed === 'paused');
  }
}
