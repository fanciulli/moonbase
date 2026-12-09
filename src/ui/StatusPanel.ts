import { type ColonyStatus, statusLevel } from './colonyStatus';
import { formatNumber, formatPower } from './format';
import { applyUiColors } from './theme';
import './status.css';

type Level = 'ok' | 'warning' | 'alarm';

/**
 * Full-screen colony status, opened by the colony triangle (bottom right): housing, power and
 * jobs, each with its state and, on an alarm or warning, the reason and what to do.
 * Esc closes it.
 */
export class StatusPanel {
  readonly panel: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private status?: ColonyStatus;

  /** `button` toggles the panel (the colony triangle). */
  constructor(readonly button: HTMLElement, root: HTMLElement = document.body) {
    applyUiColors();
    this.panel = document.createElement('div');
    this.panel.id = 'status-panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Colony status');
    this.body = document.createElement('div');
    this.body.className = 'status-content';
    this.panel.append(this.body);
    root.append(this.panel);

    button.addEventListener('click', () => this.toggle());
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
    this.render();
  }

  close() {
    this.panel.hidden = true;
    this.button.setAttribute('aria-expanded', 'false');
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  /** New figures; the panel is redrawn only while it is open. */
  set(status: ColonyStatus) {
    this.status = status;
    if (this.isOpen) this.render();
  }

  private render() {
    const s = this.status;
    if (!s) return;
    const n = formatNumber;
    const level = statusLevel(s);
    const title = document.createElement('h1');
    title.textContent = 'Colony status';
    const summary = document.createElement('p');
    summary.className = `status-summary ${level}`;
    summary.textContent =
      level === 'alarm'
        ? 'ALARM: the colony needs your attention.'
        : level === 'warning'
          ? 'WARNING: something is not going well.'
          : 'All systems nominal.';

    const housing = section(
      'Housing',
      s.overcrowded ? 'alarm' : 'ok',
      [
        ['Colonists', n(s.colonists)],
        ['Housing places', n(s.housing)],
        ['Overpopulation at', `${n(s.overpopulationAt)} colonists`],
        ['Next colony ship', s.nextShip ? `${n(s.nextShip.colonists)} colonists on ${s.nextShip.date}` : 'none expected'],
      ],
      s.overcrowded
        ? `Not enough housing: ${n(s.colonists - s.housing)} colonists have no home. ` +
            `Build new residences: if the colonists reach ${n(s.overpopulationAt)}, the colony is lost.`
        : `${n(s.housing - s.colonists)} free places.`,
    );
    const power = section(
      'Power',
      s.powerShortage ? 'alarm' : 'ok',
      [
        ['Generation', formatPower(s.powerGeneration)],
        ['Consumption', formatPower(s.powerConsumption)],
        ['Disconnected buildings', n(s.unpoweredBuildings)],
      ],
      s.powerShortage
        ? `Power shortage: the buildings use ${formatPower(s.powerConsumption - s.powerGeneration)} more ` +
            `than the solar generators produce, so ${n(s.unpoweredBuildings)} ` +
            `${s.unpoweredBuildings === 1 ? 'building was' : 'buildings were'} disconnected from the grid. ` +
            `Build new solar generators.`
        : `${formatPower(s.powerGeneration - s.powerConsumption)} available.`,
    );
    const damage = section(
      'Damage',
      s.damaged.length > 0 ? 'alarm' : 'ok',
      [
        ...s.damaged.map(
          (d): [string, string] => [`${d.name} (${d.x}, ${d.y})`, `explodes in ${n(d.daysLeft)} ${d.daysLeft === 1 ? 'day' : 'days'}`],
        ),
        ['Ruins', n(s.ruins)],
      ],
      s.damaged.length > 0
        ? `${n(s.damaged.length)} ${s.damaged.length === 1 ? 'building was' : 'buildings were'} damaged by the ` +
            `power cut: they are out of use, their housing places and jobs are lost until they are repaired. ` +
            `A damaged building is repaired as soon as it gets power back: build solar generators ` +
            `(damaged buildings are reconnected first). If it is not repaired within ${s.damageDeadlineMonths} ` +
            `months it explodes, killing up to 100 colonists. Demolishing it also avoids the explosion.`
        : s.ruins > 0
          ? 'No damaged buildings. Demolish the ruins to free their tiles.'
          : 'No damaged buildings.',
    );
    const jobs = section(
      'Jobs',
      s.jobShortage ? 'warning' : 'ok',
      [
        ['Jobs', n(s.jobs)],
        ['Colonists', n(s.colonists)],
        ['Game over below', `${s.minJobsPercent}%`],
      ],
      s.jobShortage
        ? `Few jobs: there are jobs for only ${s.jobsPercent}% of the colonists (warning below ` +
            `${s.jobsWarningPercent}%). Below ${s.minJobsPercent}% the colony is lost to unemployment: ` +
            `build new commercial units.`
        : `Jobs for ${s.jobsPercent}% of the colonists.`,
    );
    const hint = document.createElement('p');
    hint.className = 'status-hint';
    hint.textContent = 'Click the colony triangle (bottom right) or press Esc to close.';
    this.body.replaceChildren(title, summary, housing, power, damage, jobs, hint);
  }
}

function section(name: string, level: Level, rows: [string, string][], message: string): HTMLElement {
  const el = document.createElement('section');
  el.className = `status-section ${level}`;
  const head = document.createElement('h2');
  const badge = document.createElement('span');
  badge.className = 'status-badge';
  badge.textContent = level === 'ok' ? 'OK' : level.toUpperCase();
  head.append(name, badge);
  const table = document.createElement('dl');
  for (const [k, v] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = k;
    const dd = document.createElement('dd');
    dd.textContent = v;
    table.append(dt, dd);
  }
  const p = document.createElement('p');
  p.className = 'status-message';
  p.textContent = message;
  el.append(head, table, p);
  return el;
}
