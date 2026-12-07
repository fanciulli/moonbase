import { describe, expect, it } from 'vitest';
import { dateFromDays, daysFromDate, formatDate, isFirstOfMonth } from './calendar';

describe('calendar', () => {
  it('starts on 1 January 2050', () => {
    expect(dateFromDays(0)).toEqual({ year: 2050, month: 1, day: 1 });
    expect(formatDate(dateFromDays(0))).toBe('1 Jan 2050');
  });

  it('has 30-day months and 12-month years', () => {
    expect(dateFromDays(29)).toEqual({ year: 2050, month: 1, day: 30 });
    expect(dateFromDays(30)).toEqual({ year: 2050, month: 2, day: 1 });
    expect(dateFromDays(359)).toEqual({ year: 2050, month: 12, day: 30 });
    expect(dateFromDays(360)).toEqual({ year: 2051, month: 1, day: 1 });
    expect(formatDate(dateFromDays(359))).toBe('30 Dec 2050');
  });

  it('converts dates back to days', () => {
    for (const d of [0, 1, 29, 30, 359, 360, 12345]) expect(daysFromDate(dateFromDays(d))).toBe(d);
  });

  it('rejects dates outside the game calendar', () => {
    expect(() => daysFromDate({ year: 2050, month: 2, day: 31 })).toThrow();
    expect(() => daysFromDate({ year: 2050, month: 0, day: 1 })).toThrow();
    expect(() => daysFromDate({ year: 2049, month: 12, day: 30 })).toThrow();
    expect(() => daysFromDate({ year: 2050.5, month: 1, day: 1 })).toThrow();
    expect(() => dateFromDays(-1)).toThrow();
  });

  it('detects the first day of a month', () => {
    expect(isFirstOfMonth(30)).toBe(true);
    expect(isFirstOfMonth(360)).toBe(true);
    expect(isFirstOfMonth(31)).toBe(false);
  });
});
