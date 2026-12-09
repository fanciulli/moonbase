import { describe, expect, it } from 'vitest';
import { MESSAGE_LOG_SIZE, MessageLog } from './MessageLog';

const date = { year: 2050, month: 1, day: 1 };

describe('MessageLog', () => {
  it('keeps the last 50 messages, newest first', () => {
    const log = new MessageLog();
    for (let i = 1; i <= 60; i++) log.add({ text: `m${i}`, kind: 'info', date, at: new Date(i * 1000) });
    expect(log.entries).toHaveLength(MESSAGE_LOG_SIZE);
    expect(log.entries[0].text).toBe('m60');
    expect(log.entries[49].text).toBe('m11');
  });

  it('notifies every change', () => {
    const log = new MessageLog(2);
    let changes = 0;
    log.onChange = () => changes++;
    log.add({ text: 'a', kind: 'error', date, at: new Date() });
    log.clear();
    expect(changes).toBe(2);
    expect(log.entries).toEqual([]);
  });
});
