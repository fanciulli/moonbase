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
import type { BuildingId } from './buildings';
import { buildingType, type GameMap, type PlacedBuilding } from './GameMap';
import { shedLoad } from './PowerGrid';
import { daysBeforeExplosion, explosionDeaths, rollDamage } from './Damage';
import { isShipAnnouncementDay, scheduleShip, type ScheduledShip } from './ColonyShip';
import { meteorCount, meteorDeaths, meteorTarget, rollMeteor } from './Meteor';
import type { Wallet } from './Wallet';

export type GameOverReason = 'overpopulation' | 'unemployment';

/** What happened in one simulated day. */
export interface DayReport {
  /** Date after the day has passed. */
  date: GameDate;
  births: number;
  /** Credits collected in taxes: non-zero only when a month has ended. */
  tax: number;
  /** Buildings damaged today by the lack of power. */
  damaged: PlacedBuilding[];
  /** Damaged buildings that exploded today (now ruins), with the colonists killed. */
  exploded: { building: PlacedBuilding; deaths: number }[];
  /** Damaged buildings repaired today, because explosions or a meteorite freed power for them. */
  repaired: PlacedBuilding[];
  /** Meteorites that fell today, in order: none, one, or 5 to 20 in a meteor shower. */
  meteors: MeteorStrike[];
  /** The meteorites came as a meteor shower. */
  meteorShower: boolean;
  /** Colony ship announced today (1 January), if any. */
  shipAnnounced: ScheduledShip | null;
  /** Colony ship landed today, if any: its colonists have joined the colony. */
  shipArrived: ScheduledShip | null;
}

/** A meteorite strike on tile (x, y). */
export interface MeteorStrike {
  x: number;
  y: number;
  /** Building on the tile (null: free ground). */
  building: PlacedBuilding | null;
  /** The building was destroyed (false for free ground or ruins already there). */
  destroyed: boolean;
  /** Colonists killed (only a residence or a commercial unit). */
  deaths: number;
}

/** Outcome of a power grid update. */
export interface PowerUpdate {
  /** The set of disconnected buildings changed. */
  changed: boolean;
  /** Damaged buildings that got power back, and so were repaired. */
  repaired: PlacedBuilding[];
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
    /** Random source of the meteorites, separate so tests can switch them off. */
    private readonly meteorRng: Rng = rng,
  ) {
    this.updatePower();
  }

  /**
   * Ids of the buildings disconnected from the power grid because the generators
   * don't produce enough (load shedding, see `shedLoad`). Kept up to date by
   * `updatePower`.
   */
  unpowered: ReadonlySet<number> = new Set();

  /**
   * Recomputes the disconnected buildings after the map has changed (a building
   * placed, demolished or destroyed, a new map). Keeps the current choice as far
   * as possible; `reset` starts again from the damaged buildings only (e.g. for a
   * new map); buildings in `first` are the first to be disconnected if power is
   * short (see `shedLoad`). A damaged building that gets power back is repaired.
   */
  updatePower({ reset = false, first = new Set<number>() }: { reset?: boolean; first?: ReadonlySet<number> } = {}): PowerUpdate {
    const before = reset
      ? new Set(this.map.buildings.filter((b) => b.condition === 'damaged').map((b) => b.id))
      : this.unpowered;
    const after = shedLoad(this.map.buildings, this.powerGeneration, before, this.rng, first);
    const changed = reset || after.size !== this.unpowered.size || [...after].some((id) => !this.unpowered.has(id));
    this.unpowered = after;
    const repaired = this.map.buildings.filter((b) => b.condition === 'damaged' && !after.has(b.id));
    for (const b of repaired) this.map.repair(b);
    return { changed, repaired };
  }

  /** Colony ship announced for this year and not landed yet. */
  ship: ScheduledShip | null = null;

  /**
   * On 1 January of the first 100 years, schedules this year's colony ship
   * (arrival date and passengers from the current colonists) and returns it;
   * otherwise (or if one is already scheduled) returns null. Called by
   * `advanceDay`, and by the game on a new game (day 0).
   */
  announceShip(): ScheduledShip | null {
    if (this.ship || !isShipAnnouncementDay(this.day)) return null;
    this.ship = scheduleShip(this.day, this.colonists, this.rng);
    return this.ship;
  }

  /** Damaged buildings, oldest damage first. */
  get damagedBuildings(): PlacedBuilding[] {
    return this.map.buildings
      .filter((b) => b.condition === 'damaged')
      .sort((a, b) => a.damagedOn! - b.damagedOn!);
  }

  /** Days left before the damaged building `b` explodes. */
  daysBeforeExplosion(b: PlacedBuilding): number {
    return daysBeforeExplosion(b.damagedOn ?? this.day, this.day);
  }

  /**
   * Builds a building with its origin at (x, y) (the caller pays for it) and
   * rebalances the power grid: if power is now short, the new building is the
   * first to be disconnected, then random others if still needed. Returns the
   * building and the damaged buildings repaired (a new generator may power them),
   * or null if it can't be placed there.
   */
  build(type: BuildingId, x: number, y: number): { building: PlacedBuilding; repaired: PlacedBuilding[] } | null {
    const b = this.map.place(type, x, y);
    if (!b) return null;
    return { building: b, repaired: this.updatePower({ first: new Set([b.id]) }).repaired };
  }

  /**
   * Demolishes the building on tile (x, y) (any tile of its footprint): its tiles
   * become free regolith, its housing, jobs and power are released, and the power
   * grid is rebalanced (a demolished generator may disconnect other buildings, a
   * demolished consumer may let disconnected ones reconnect). Free of charge.
   * Returns the removed building and the damaged buildings repaired because
   * the demolition freed power for them, or null if the tile has no building.
   */
  demolish(x: number, y: number): { building: PlacedBuilding; repaired: PlacedBuilding[] } | null {
    const b = this.map.remove(x, y);
    if (!b) return null;
    this.unpowered = new Set([...this.unpowered].filter((id) => id !== b.id));
    return { building: b, repaired: this.updatePower().repaired };
  }

  /** Power used by the buildings still connected to the grid, in kW. */
  get poweredConsumption(): number {
    let off = 0;
    for (const b of this.map.buildings) if (this.unpowered.has(b.id)) off += buildingType(b.type).powerConsumption;
    return this.powerConsumption - off;
  }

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
   * Simulates one day: births during the day, power cut damage and explosions,
   * colony ships (landing, then the yearly announcement), a meteorite (or a
   * meteor shower) now and then, taxes when the month ends. Does nothing once the game is over.
   */
  advanceDay(): DayReport {
    const report: DayReport = {
      date: this.date,
      births: 0,
      tax: 0,
      damaged: [],
      exploded: [],
      repaired: [],
      meteors: [],
      meteorShower: false,
      shipAnnounced: null,
      shipArrived: null,
    };
    if (this.gameOver) return report;
    const births = dailyBirths(this.colonists, this.rng);
    this.colonists += births;
    this.day++;
    if (this.ship && this.ship.arrivalDay === this.day) {
      this.colonists += this.ship.colonists;
      report.shipArrived = this.ship;
      this.ship = null;
    }
    report.shipAnnounced = this.announceShip();
    this.powerCutDamage(report);
    if (rollMeteor(this.meteorRng)) {
      const count = meteorCount(this.meteorRng);
      report.meteorShower = count > 1;
      for (let i = 0; i < count; i++) report.meteors.push(this.meteorStrike(report));
    }
    let tax = 0;
    if (isFirstOfMonth(this.day)) {
      tax = monthlyTax(this.colonists);
      if (tax > 0) this.wallet.earn(tax);
    }
    return { ...report, date: this.date, births, tax };
  }

  /**
   * Buildings without power may get damaged; damaged ones explode after the
   * deadline, killing colonists. Explosions release power, so the grid is then
   * rebalanced (which may repair other damaged buildings).
   */
  private powerCutDamage(report: DayReport) {
    for (const b of this.map.buildings) {
      if (b.condition === 'damaged' && daysBeforeExplosion(b.damagedOn!, this.day) === 0) {
        this.map.destroy(b);
        const deaths = explosionDeaths(this.colonists, this.rng);
        this.colonists -= deaths;
        report.exploded.push({ building: b, deaths });
      } else if (b.condition === 'ok' && this.unpowered.has(b.id) && rollDamage(this.rng)) {
        this.map.damage(b, this.day);
        report.damaged.push(b);
      }
    }
    if (report.exploded.length > 0) {
      const exploded = new Set(report.exploded.map((e) => e.building.id));
      this.unpowered = new Set([...this.unpowered].filter((id) => !exploded.has(id)));
      report.repaired = this.updatePower().repaired;
    }
  }

  /**
   * A meteorite falls on a random tile, leaving a crater in the ground: the
   * building there (all of its tiles) becomes ruins, releasing its housing, jobs
   * and power; on a residence or a commercial unit it kills 0 to 50 colonists.
   * The power grid is rebalanced.
   */
  private meteorStrike(report: DayReport): MeteorStrike {
    const { x, y } = meteorTarget(this.map.width, this.map.height, this.meteorRng);
    this.map.setTerrain(x, y, 'crater');
    const building = this.map.tileAt(x, y)?.building ?? null;
    if (!building || building.condition === 'destroyed') return { x, y, building, destroyed: false, deaths: 0 };
    const category = buildingType(building.type).category;
    const deaths = category === 'residential' || category === 'commercial' ? meteorDeaths(this.colonists, this.meteorRng) : 0;
    this.colonists -= deaths;
    this.map.destroy(building);
    this.unpowered = new Set([...this.unpowered].filter((id) => id !== building.id));
    report.repaired.push(...this.updatePower().repaired);
    return { x, y, building, destroyed: true, deaths };
  }
}
