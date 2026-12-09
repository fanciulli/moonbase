import { describe, expect, it } from 'vitest';
import { dateFromDays } from './calendar';
import { isShipAnnouncementDay, scheduleShip, shipColonists } from './ColonyShip';

describe('ColonyShip', () => {
  it('passengers by the size of the colony', () => {
    expect(shipColonists(100)).toBe(500);
    expect(shipColonists(499)).toBe(500);
    expect(shipColonists(500)).toBe(1000);
    expect(shipColonists(4999)).toBe(1000);
    expect(shipColonists(5000)).toBe(5000);
    expect(shipColonists(10000)).toBe(5000);
    expect(shipColonists(10001)).toBe(10000);
  });

  it('arrives between 1 March and 30 December of its year', () => {
    const year = 360 * 3; // 1 Jan 2053
    expect(dateFromDays(scheduleShip(year, 0, () => 0).arrivalDay)).toEqual({ year: 2053, month: 3, day: 1 });
    expect(dateFromDays(scheduleShip(year, 0, () => 0.999999).arrivalDay)).toEqual({ year: 2053, month: 12, day: 30 });
  });

  it('is announced on 1 January, for the first 100 years', () => {
    expect(isShipAnnouncementDay(0)).toBe(true);
    expect(isShipAnnouncementDay(360)).toBe(true);
    expect(isShipAnnouncementDay(361)).toBe(false);
    expect(isShipAnnouncementDay(360 * 99)).toBe(true); // 2149
    expect(isShipAnnouncementDay(360 * 100)).toBe(false); // 2150
  });
});
