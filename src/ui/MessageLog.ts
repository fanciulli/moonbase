import type { GameDate } from '../core/calendar';
import type { ToastKind } from './Toast';

/** A message shown to the player, as kept in the log. */
export interface LoggedMessage {
  text: string;
  kind: ToastKind;
  /** Game date when it was shown. */
  date: GameDate;
  /** Real time when it was shown. */
  at: Date;
}

/** Messages kept in the log: older ones are dropped. */
export const MESSAGE_LOG_SIZE = 50;

/**
 * The last messages shown to the player (the toasts), newest first. No DOM:
 * the Messages panel renders it.
 */
export class MessageLog {
  private readonly list: LoggedMessage[] = [];
  /** Called after every new message. */
  onChange?: () => void;

  constructor(readonly size = MESSAGE_LOG_SIZE) {}

  add(message: LoggedMessage) {
    this.list.unshift(message);
    if (this.list.length > this.size) this.list.length = this.size;
    this.onChange?.();
  }

  /** Newest first. */
  get entries(): readonly LoggedMessage[] {
    return this.list;
  }

  clear() {
    this.list.length = 0;
    this.onChange?.();
  }
}
