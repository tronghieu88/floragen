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
 * - Adverse environments drain Energy and increase Fatigue first.
 * - Health is only directly damaged when Energy is depleted or conditions are extreme.
 * - Offline ('estimated') environments apply gentler decay.
 */
export function updatePhysiology(
  plant: PlantState,
  species: SeedSpecies,
  env: EnvironmentSnapshot,
  suitabilityOverall: number,
  action: PlantAction,
  dtHours: number,
): PhysiologyUpdate {
  const cfg = PHYSIOLOGY_CONFIG;
  const offlineFactor = env.source === 'estimated' ? cfg.offlineDecayFactor : 1.0;
  const stemMitigation = species.morphology
    ? clamp(1.1 - species.morphology.stemThickness * 0.1, 0.85, 1.05)
    : 1.0;
  const stubbornMitigation =
    (1 - plant.personality.stubbornness * cfg.stubbornMitigationScale) * stemMitigation;
  const canopyCost = species.morphology ? species.morphology.branchingFactor * 0.5 : 0;

  let energyDelta = 0;
  let fatigueDelta = 0;
  let healthDelta = 0;

  // 1. Source-Sink Energy Allocation
  const energySource =
    suitabilityOverall >= cfg.sourceSuitabilityMin
      ? (suitabilityOverall - cfg.sourceSuitabilityBaseline) * cfg.energySourceRate * dtHours
      : 0;

  const maintenanceSink =
    (cfg.baseMetabolicCost + canopyCost) * dtHours +
    (suitabilityOverall < cfg.stressSuitabilityThreshold
      ? (cfg.stressSuitabilityThreshold - suitabilityOverall) *
        cfg.stressEnergyDrainRate *
        stubbornMitigation *
        offlineFactor *
        dtHours
      : 0);

  let actionSink = 0;
  if (action === 'rest' || action === 'conserve') {
    actionSink = -cfg.restEnergySaveRate * dtHours;
  } else if (action === 'grow' && plant.internalEnergy >= cfg.growMinEnergy) {
    actionSink = cfg.growEnergyCost * dtHours;
  } else if (action === 'reproduce' && plant.internalEnergy >= cfg.reproduceMinEnergy) {
    actionSink = cfg.reproduceEnergyCost * dtHours;
  }

  energyDelta += energySource - maintenanceSink - actionSink;

  // 2. Fatigue balance
  if (action === 'rest' || env.isRestingCycle) {
    fatigueDelta -= (cfg.fatigueRecoveryBase + species.restNeed * cfg.fatigueRestNeedScale) * dtHours;
  } else {
    const activityLoad = cfg.fatigueActivityBase + (1 - suitabilityOverall) * cfg.fatigueStressScale;
    fatigueDelta += activityLoad * dtHours;
  }

  const nextEnergy = clamp(plant.internalEnergy + energyDelta, 0, 100);
  const nextFatigue = clamp(plant.fatigue + fatigueDelta, 0, 100);

  // 3. Health balance (Energy acts as buffer)
  if (nextEnergy <= 0) {
    healthDelta -= cfg.starvationHealthDrain * stubbornMitigation * offlineFactor * dtHours;
  } else if (suitabilityOverall < cfg.extremeSuitabilityThreshold) {
    healthDelta -=
      (cfg.extremeSuitabilityThreshold - suitabilityOverall) *
      cfg.extremeHealthDrainRate *
      stubbornMitigation *
      offlineFactor *
      dtHours;
  } else if (
    suitabilityOverall >= cfg.recoverySuitabilityMin &&
    nextEnergy >= cfg.recoveryMinEnergy &&
    nextFatigue < cfg.recoveryMaxFatigue
  ) {
    healthDelta += species.recoveryRate * dtHours;
  }

  if (nextFatigue >= cfg.highFatigueThreshold) {
    healthDelta -= cfg.highFatigueHealthDrain * dtHours;
  }

  const nextHealth = clamp(plant.health + healthDelta, 0, 100);

  return {
    health: nextHealth,
    internalEnergy: nextEnergy,
    fatigue: nextFatigue,
  };
}
