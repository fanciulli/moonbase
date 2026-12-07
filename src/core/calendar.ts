/**
 * Game calendar: 12 months of 30 days, starting on 1 January 2050.
 * Time is counted in whole days since the start. Pure logic: no PixiJS, no DOM.
 */

export const START_YEAR = 2050;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = MONTHS_PER_YEAR * DAYS_PER_MONTH;

export const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export interface GameDate {
  year: number;
  /** 1..12 */
  month: number;
  /** 1..30 */
  day: number;
}

/** Date `days` days after 1 January 2050. */
export function dateFromDays(days: number): GameDate {
  if (!Number.isInteger(days) || days < 0) throw new Error(`Invalid day count: ${days}`);
  return {
    year: START_YEAR + Math.floor(days / DAYS_PER_YEAR),
    month: Math.floor((days % DAYS_PER_YEAR) / DAYS_PER_MONTH) + 1,
    day: (days % DAYS_PER_MONTH) + 1,
  };
}

/** Days elapsed from 1 January 2050 to `date`; throws if the date is not valid in the game calendar. */
export function daysFromDate({ year, month, day }: GameDate): number {
  const valid =
    Number.isInteger(year) && year >= START_YEAR &&
    Number.isInteger(month) && month >= 1 && month <= MONTHS_PER_YEAR &&
    Number.isInteger(day) && day >= 1 && day <= DAYS_PER_MONTH;
  if (!valid) throw new Error(`Invalid game date: ${day}/${month}/${year}`);
  return (year - START_YEAR) * DAYS_PER_YEAR + (month - 1) * DAYS_PER_MONTH + (day - 1);
}

/** True if `days` is the first day of a month (i.e. a month has just ended). */
export function isFirstOfMonth(days: number): boolean {
  return days % DAYS_PER_MONTH === 0;
}

/** E.g. "1 Jan 2050". */
export function formatDate({ year, month, day }: GameDate): string {
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}
