import type {
  EnvironmentSnapshot,
  PlantAction,
  PlantState,
  SeedSpecies,
} from '../types/index.js';

/**
 * Selects the plant's current action based on strict priority:
 * survival > rest > conserve > grow > reproduce
 */
export function selectPlantAction(
  plant: PlantState,
  species: SeedSpecies,
  env: EnvironmentSnapshot,
  suitabilityOverall: number,
): PlantAction {
  // 1. Survival: critical health or wilting
  if (plant.healthStatus === 'wilting' || plant.health < 25) {
    return 'survival';
  }

  // 2. Rest: high fatigue or resting cycle (adjusted by laziness)
  const fatigueThreshold = 75 - plant.personality.laziness * 20;
  if (plant.fatigue >= fatigueThreshold || (env.isRestingCycle && plant.fatigue >= 35)) {
    return 'rest';
  }

  // 3. Conserve: low internal energy or poor environment
  if (plant.internalEnergy < 25 || suitabilityOverall < 0.45) {
    return 'conserve';
  }

  // 4. Reproduce: mature, healthy, and enough energy
  if (
    plant.growthStage === 'mature' &&
    plant.healthStatus === 'healthy' &&
    plant.internalEnergy >= 70 &&
    plant.seedsProduced < species.seedYield
  ) {
    return 'reproduce';
  }

  // 5. Grow: default productive state
  return 'grow';
}
