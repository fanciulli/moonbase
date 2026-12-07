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
  jobs: number;
  jobShortage: boolean;
  /** Jobs as a percentage of the colonists, rounded down. */
  jobsPercent: number;
  /** Below this percentage of the colonists with a job: warning. */
  jobsWarningPercent: number;
  /** Below this percentage of the colonists with a job: game over (unemployment). */
  minJobsPercent: number;
}

/** Overall level: alarms (red) win over warnings (yellow). */
export function statusLevel(s: ColonyStatus): 'ok' | 'warning' | 'alarm' {
  if (s.overcrowded || s.powerShortage) return 'alarm';
  if (s.jobShortage) return 'warning';
  return 'ok';
}
