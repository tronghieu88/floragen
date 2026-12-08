import { clamp } from '../core/math.js';
import type { PlantAction, PlantState, SeedSpecies } from '../types/index.js';

/**
 * Computes growthProgress increment for dtHours.
 * Design decision:
 * - 'wilting' or 'dead': 0% growth (focus on survival/recovery).
 * - 'stressed': ~30% growth efficiency.
 * - 'normal' / 'healthy': scales with suitabilityOverall and action.
 */
export function computeGrowthDelta(
  plant: PlantState,
  species: SeedSpecies,
  suitabilityOverall: number,
  action: PlantAction,
  dtHours: number,
): number {
  if (plant.healthStatus === 'dead' || plant.healthStatus === 'wilting') {
    return 0;
  }

  if (action === 'rest' || action === 'survival') {
    return 0;
  }

  let efficiency = clamp(suitabilityOverall, 0.1, 1.2);

  if (plant.healthStatus === 'stressed') {
    efficiency *= 0.3;
  }

  if (action === 'conserve') {
    efficiency *= 0.25;
  }

  return species.baseGrowthRate * efficiency * dtHours;
}
