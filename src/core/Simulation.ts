import { dateFromDays, isFirstOfMonth, type GameDate } from './calendar';
import {
  dailyBirths,
  isJobShortage,
  isMassUnemployment,
  isOvercrowded,
  isOverpopulated,
  isPowerShortage,
  monthlyTax,
  type Rng,
} from './Colony';
import type { GameMap } from './GameMap';
import type { Wallet } from './Wallet';

export type GameOverReason = 'overpopulation' | 'unemployment';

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

  /** Power produced by the generators, in kW. */
  get powerGeneration(): number {
    return this.map.totals.powerGeneration;
  }

  /** Power used by the buildings, in kW. */
  get powerConsumption(): number {
    return this.map.totals.powerConsumption;
  }

  get jobs(): number {
    return this.map.totals.jobs;
  }

  /** Alarm: the buildings use more power than the generators produce. */
  get powerShortage(): boolean {
    return isPowerShortage(this.powerConsumption, this.powerGeneration);
  }

  /** Warning: jobs for fewer than 60% of the colonists. */
  get jobShortage(): boolean {
    return isJobShortage(this.jobs, this.colonists);
  }

  /** More colonists than housing places. */
  get overcrowded(): boolean {
    return isOvercrowded(this.colonists, this.capacity);
  }

  /** The game is lost (see `gameOverReason`). */
  get gameOver(): boolean {
    return this.gameOverReason !== null;
  }

  /**
   * Why the game is lost, or null: overpopulation (colonists 30% or more over
   * the housing places) or unemployment (jobs for fewer than half of the colonists).
   */
  get gameOverReason(): GameOverReason | null {
    if (isOverpopulated(this.colonists, this.capacity)) return 'overpopulation';
    if (isMassUnemployment(this.jobs, this.colonists)) return 'unemployment';
    return null;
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
