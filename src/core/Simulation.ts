import { dateFromDays, isFirstOfMonth, type GameDate } from './calendar';
import {
  dailyBirths,
  isOvercrowded,
  isOverpopulated,
  monthlyTax,
  type Rng,
} from './Colony';
import type { GameMap } from './GameMap';
import type { Wallet } from './Wallet';

/** What happened in one simulated day. */
export interface DayReport {
  /** Date after the day has passed. */
  date: GameDate;
  births: number;
  /** Credits collected in taxes: non-zero only when a month has ended. */
  tax: number;
}

/**
 * Game simulation, advanced one whole day at a time (fixed time step, independent
 * from rendering). Pure logic: no PixiJS, no DOM.
 */
export class Simulation {
  constructor(
    public map: GameMap,
    public wallet: Wallet,
    /** Days elapsed since 1 January 2050. */
    public day = 0,
    public colonists = 0,
    private readonly rng: Rng = Math.random,
  ) {}

  get date(): GameDate {
    return dateFromDays(this.day);
  }

  get capacity(): number {
    return this.map.housingCapacity;
  }

  /** More colonists than housing places. */
  get overcrowded(): boolean {
    return isOvercrowded(this.colonists, this.capacity);
  }

  /** Colonists 30% or more above the housing places: the game is lost. */
  get gameOver(): boolean {
    return isOverpopulated(this.colonists, this.capacity);
  }

  /**
   * Simulates one day: births during the day, taxes when the month ends.
   * Does nothing once the game is over.
   */
  advanceDay(): DayReport {
    if (this.gameOver) return { date: this.date, births: 0, tax: 0 };
    const births = dailyBirths(this.colonists, this.rng);
    this.colonists += births;
    this.day++;
    let tax = 0;
    if (isFirstOfMonth(this.day)) {
      tax = monthlyTax(this.colonists);
      if (tax > 0) this.wallet.earn(tax);
    }
    return { date: this.date, births, tax };
  }
}
