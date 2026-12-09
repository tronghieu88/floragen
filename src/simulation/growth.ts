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
  biologicalVariance = 1.0,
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

  // Logistic Growth (S-curve): dG/dt peaks at 50% and tapers near 0% and 100%
  const effectiveG = clamp(Math.max(plant.growthProgress, 8), 8, 98);
  const logisticFactor = 4 * (effectiveG / 100) * (1 - effectiveG / 100);

  return species.baseGrowthRate * efficiency * logisticFactor * biologicalVariance * dtHours;
}

/**
 * Computes Growing Degree Days (GDD) thermal time accumulation for seed germination.
 */
export function computeGddDelta(
  tempLevel: number,
  species: SeedSpecies,
  dtHours: number,
): number {
  const maxDeviation = species.tolerance * 1.5;
  const thermalEfficiency = clamp(1 - Math.abs(tempLevel - species.idealTemp) / maxDeviation, 0, 1);
  return thermalEfficiency * dtHours * 10;
}
