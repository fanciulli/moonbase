import { formatDate } from '../core/calendar';
import type { MessageLog } from './MessageLog';
import { applyUiColors } from './theme';
import './messages.css';

/** Real time of a message, HH:MM:SS (local time). */
export function formatClock(at: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(at.getHours())}:${p(at.getMinutes())}:${p(at.getSeconds())}`;
}

/**
 * "Messages" button (top-left bar, next to the credits) and panel listing the
 * last messages shown to the player, newest first, each with the game date and
 * the real time. The button counts the messages not seen yet. Esc closes it.
 */
export class MessagesPanel {
  readonly button: HTMLButtonElement;
  readonly panel: HTMLDivElement;
  private readonly badge: HTMLSpanElement;
  private readonly list: HTMLOListElement;
  private unread = 0;

  constructor(private readonly log: MessageLog, root: HTMLElement = document.body) {
    applyUiColors();

    this.button = document.createElement('button');
    this.button.id = 'messages-button';
    this.button.type = 'button';
    this.button.setAttribute('aria-expanded', 'false');
    this.button.setAttribute('aria-controls', 'messages-panel');
    this.badge = document.createElement('span');
    this.badge.className = 'messages-badge';
    this.badge.hidden = true;
    this.button.append('Messages', this.badge);
    this.button.addEventListener('click', () => this.toggle());

    this.panel = document.createElement('div');
    this.panel.id = 'messages-panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Messages');
    const title = document.createElement('h1');
    title.textContent = `Messages (last ${log.size}, newest first)`;
    this.list = document.createElement('ol');
    this.list.className = 'messages-list';
    this.panel.append(title, this.list);
    root.append(this.panel);

    log.onChange = () => {
      if (this.isOpen) this.render();
      else this.setUnread(Math.min(this.unread + 1, log.size));
    };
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
    this.setUnread(0);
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

  private setUnread(n: number) {
    this.unread = n;
    this.badge.hidden = n === 0;
    this.badge.textContent = String(n);
    this.button.setAttribute('aria-label', n ? `Messages, ${n} new` : 'Messages');
  }

  private render() {
    const entries = this.log.entries;
    if (entries.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'messages-empty';
      empty.textContent = 'No messages yet.';
      this.list.replaceChildren(empty);
      return;
    }
    this.list.replaceChildren(
      ...entries.map((m) => {
        const item = document.createElement('li');
        item.className = `messages-item ${m.kind}`;
        const when = document.createElement('span');
        when.className = 'messages-when';
        when.textContent = `${formatDate(m.date)} · ${formatClock(m.at)}`;
        const text = document.createElement('span');
        text.className = 'messages-text';
        text.textContent = m.text;
        item.append(when, text);
        return item;
      }),
    );
  }
}
