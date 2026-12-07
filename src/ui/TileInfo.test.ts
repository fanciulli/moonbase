import { describe, expect, it } from 'vitest';
import { buildingType } from '../core/GameMap';
import { buildingFacts } from './TileInfo';

describe('buildingFacts', () => {
  it('lists housing and power use for residences', () => {
    expect(buildingFacts(buildingType('medium-residential'))).toEqual([
      'Houses 100 colonists',
      'Uses 100 kW',
    ]);
  });

  it('lists jobs and power use for commercial units', () => {
    expect(buildingFacts(buildingType('large-commercial'))).toEqual(['Jobs: 1,000', 'Uses 1,000 kW']);
  });

  it('lists the power produced by solar generators', () => {
    expect(buildingFacts(buildingType('small-solar'))).toEqual(['Produces 20 kW']);
  });
});
