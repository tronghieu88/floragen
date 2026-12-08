import { clamp } from '../core/math.js';
import type {
  EnvironmentSnapshot,
  PlantAction,
  PlantState,
  SeedSpecies,
} from '../types/index.js';

export interface PhysiologyUpdate {
  health: number;
  internalEnergy: number;
  fatigue: number;
}

/**
 * Updates internalEnergy, fatigue, and health for a timestep (dtHours).
 * Design decision:
 * - Adverse environments drain Energy and increase Fatigue first.
 * - Health is only directly damaged when Energy is depleted or conditions are extreme.
 * - Offline ('estimated') environments apply gentler decay (0.6x).
 */
export function updatePhysiology(
  plant: PlantState,
  species: SeedSpecies,
  env: EnvironmentSnapshot,
  suitabilityOverall: number,
  action: PlantAction,
  dtHours: number,
): PhysiologyUpdate {
  const offlineFactor = env.source === 'estimated' ? 0.6 : 1.0;
  const stubbornMitigation = 1 - plant.personality.stubbornness * 0.25;

  let energyDelta = 0;
  let fatigueDelta = 0;
  let healthDelta = 0;

  // 1. Energy balance
  if (suitabilityOverall >= 0.6) {
    // Good environment replenishes energy
    energyDelta += (suitabilityOverall - 0.5) * 18 * dtHours;
  } else {
    // Poor environment drains energy
    const deficit = 0.6 - suitabilityOverall;
    energyDelta -= deficit * 22 * stubbornMitigation * offlineFactor * dtHours;
  }

  if (action === 'rest' || action === 'conserve') {
    energyDelta += 4 * dtHours;
  } else if (action === 'grow') {
    energyDelta -= 3 * dtHours;
  } else if (action === 'reproduce') {
    energyDelta -= 8 * dtHours;
  }

  // 2. Fatigue balance
  if (action === 'rest' || env.isRestingCycle) {
    fatigueDelta -= (12 + species.restNeed * 0.1) * dtHours;
  } else {
    const activityLoad = 4 + (1 - suitabilityOverall) * 8;
    fatigueDelta += activityLoad * dtHours;
  }

  const nextEnergy = clamp(plant.internalEnergy + energyDelta, 0, 100);
  const nextFatigue = clamp(plant.fatigue + fatigueDelta, 0, 100);

  // 3. Health balance (Energy acts as buffer)
  if (nextEnergy <= 0) {
    // Energy depleted -> direct health drain
    healthDelta -= 8 * stubbornMitigation * offlineFactor * dtHours;
  } else if (suitabilityOverall < 0.25) {
    // Extreme environment -> direct health drain even with energy
    healthDelta -= (0.25 - suitabilityOverall) * 16 * stubbornMitigation * offlineFactor * dtHours;
  } else if (suitabilityOverall >= 0.65 && nextEnergy >= 30 && nextFatigue < 80) {
    // Favorable conditions -> recover health
    healthDelta += species.recoveryRate * dtHours;
  }

  if (nextFatigue >= 95) {
    healthDelta -= 2 * dtHours;
  }

  const nextHealth = clamp(plant.health + healthDelta, 0, 100);

  return {
    health: nextHealth,
    internalEnergy: nextEnergy,
    fatigue: nextFatigue,
  };
}
