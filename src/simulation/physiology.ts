import { PHYSIOLOGY_CONFIG } from '../core/constants.js';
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
  const stemMitigation = species.morphology
    ? clamp(1.1 - species.morphology.stemThickness * 0.1, 0.85, 1.05)
    : 1.0;
  const stubbornMitigation =
    (1 - plant.personality.stubbornness * 0.25) * stemMitigation;
  const canopyCost = species.morphology ? species.morphology.branchingFactor * 0.5 : 0;

  let energyDelta = 0;
  let fatigueDelta = 0;
  let healthDelta = 0;

  // 1. Source-Sink Energy Allocation
  const energySource =
    suitabilityOverall >= 0.55
      ? (suitabilityOverall - 0.45) * 18 * dtHours
      : 0;

  const maintenanceSink =
    (2 + canopyCost) * dtHours +
    (suitabilityOverall < 0.6
      ? (0.6 - suitabilityOverall) * 20 * stubbornMitigation * offlineFactor * dtHours
      : 0);

  let actionSink = 0;
  if (action === 'rest' || action === 'conserve') {
    actionSink = -2 * dtHours; // Net energy conservation
  } else if (action === 'grow' && plant.internalEnergy >= 25) {
    actionSink = 3 * dtHours;
  } else if (action === 'reproduce' && plant.internalEnergy >= 50) {
    actionSink = 8 * dtHours;
  }

  energyDelta += energySource - maintenanceSink - actionSink;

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
