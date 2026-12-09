/** Snapshot of the colony shown by the Colonists button and the status panel. */
export interface ColonyStatus {
  colonists: number;
  /** Housing places. */
  housing: number;
  overcrowded: boolean;
  /** Colonists that end the game (overpopulation). */
  overpopulationAt: number;
  /** kW */
  powerGeneration: number;
  /** kW */
  powerConsumption: number;
  powerShortage: boolean;
  /** Buildings disconnected from the power grid because of the shortage. */
  unpoweredBuildings: number;
  /** Buildings damaged by the power cut, oldest damage first. */
  damaged: DamagedBuilding[];
  /** Ruins of exploded buildings still on the map. */
  ruins: number;
  /** Months a damaged building lasts before exploding. */
  damageDeadlineMonths: number;
  jobs: number;
  jobShortage: boolean;
  /** Jobs as a percentage of the colonists, rounded down. */
  jobsPercent: number;
  /** Below this percentage of the colonists with a job: warning. */
  jobsWarningPercent: number;
  /** Below this percentage of the colonists with a job: game over (unemployment). */
  minJobsPercent: number;
  /** Colony ship announced for this year, if any: passengers and arrival date. */
  nextShip: { colonists: number; date: string } | null;
}

/** A building damaged by the power cut. */
export interface DamagedBuilding {
  name: string;
  /** Origin tile. */
  x: number;
  y: number;
  /** Days left before it explodes. */
  daysLeft: number;
}

/** Overall level: alarms (red) win over warnings (yellow). */
export function statusLevel(s: ColonyStatus): 'ok' | 'warning' | 'alarm' {
  if (s.overcrowded || s.powerShortage || s.damaged.length > 0) return 'alarm';
  if (s.jobShortage) return 'warning';
  return 'ok';
}
