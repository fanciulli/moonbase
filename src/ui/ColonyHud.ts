import { type ColonyStatus, statusLevel } from './colonyStatus';
import { formatNumber, formatPower } from './format';
import { isoTriangle } from './shapes';
import { applyUiColors } from './theme';
import './colonyHud.css';

/** Height of the triangle, in CSS pixels (it is twice as wide). */
const HEIGHT = 200;

/**
 * Colony triangle in the bottom-right corner: colonists, power consumption, a
 * damaged buildings alarm and a jobs warning. Its outline turns red on an alarm
 * (overcrowding, power shortage, damaged buildings) and yellow on a warning (few jobs). A click anywhere on it opens the
 * colony status panel (wired by StatusPanel); outside the triangle, clicks reach
 * the map.
 */
export class ColonyHud {
  readonly element: HTMLDivElement;
  private readonly colonists: HTMLSpanElement;
  private readonly power: HTMLSpanElement;
  private readonly jobs: HTMLDivElement;
  private readonly damage: HTMLDivElement;

  constructor(root: HTMLElement = document.body) {
    applyUiColors();
    this.element = document.createElement('div');
    this.element.id = 'colony-hud';
    this.element.setAttribute('role', 'button');
    this.element.tabIndex = 0;
    this.element.setAttribute('aria-expanded', 'false');
    this.element.setAttribute('aria-controls', 'status-panel');
    this.element.style.width = `${2 * HEIGHT}px`;
    this.element.style.height = `${HEIGHT}px`;
    // Keyboard: Enter and Space act like a click.
    this.element.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.element.click();
      }
    });

    const body = document.createElement('div');
    body.className = 'colony-hud-body';
    body.style.clipPath = isoTriangle(HEIGHT, 'right');

    const line = (className: string, label: string, value: HTMLSpanElement) => {
      const l = document.createElement('div');
      l.className = className;
      l.append(label, value);
      return l;
    };
    this.colonists = document.createElement('span');
    this.colonists.className = 'colony-value';
    this.power = document.createElement('span');
    this.power.className = 'colony-value';
    this.jobs = document.createElement('div');
    this.jobs.className = 'colony-jobs';
    this.jobs.hidden = true;
    this.damage = document.createElement('div');
    this.damage.className = 'colony-damage';
    this.damage.hidden = true;
    const hint = document.createElement('div');
    hint.className = 'colony-hint';
    hint.textContent = 'Click for colony status';
    body.append(
      this.damage,
      line('colony-colonists', 'Colonists: ', this.colonists),
      line('colony-power', 'Power consumption: ', this.power),
      this.jobs,
      hint,
    );
    this.element.append(body);
    root.append(this.element);
  }

  set(s: ColonyStatus) {
    this.colonists.textContent = formatNumber(s.colonists);
    this.power.textContent = formatPower(s.powerConsumption);
    this.colonists.classList.toggle('bad', s.overcrowded);
    this.power.classList.toggle('bad', s.powerShortage);
    this.jobs.hidden = !s.jobShortage;
    this.jobs.textContent = `⚠ Jobs below ${s.jobsWarningPercent}%`;
    const damaged = s.damaged.length;
    this.damage.hidden = damaged === 0;
    this.damage.textContent = `⚠ ${damaged} damaged`;
    const level = statusLevel(s);
    this.element.classList.toggle('alarm', level === 'alarm');
    this.element.classList.toggle('warning', level === 'warning');
    const problems = [
      s.overcrowded && 'not enough housing',
      s.powerShortage && 'power shortage',
      s.jobShortage && 'few jobs',
      s.damaged.length > 0 && `${s.damaged.length} damaged buildings`,
    ].filter(Boolean);
    this.element.setAttribute(
      'aria-label',
      `Colony status. Colonists: ${formatNumber(s.colonists)}, power consumption: ${formatPower(s.powerConsumption)}` +
        (problems.length ? `. Problems: ${problems.join(', ')}` : ''),
    );
  }
}
