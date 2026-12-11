import { AGENCY_CONFIG } from '../core/constants.js';
import type {
  EnvironmentSnapshot,
  PlantAction,
  PlantState,
  SeedSpecies,
} from '../types/index.js';

/**
 * Selects the plant's current action based on strict priority:
 * survival > rest > conserve > reproduce > grow
 */
export function selectPlantAction(
  plant: PlantState,
  species: SeedSpecies,
  env: EnvironmentSnapshot,
  suitabilityOverall: number,
): PlantAction {
  const cfg = AGENCY_CONFIG;

  // 1. Survival: critical health or wilting
  if (plant.healthStatus === 'wilting' || plant.health < cfg.survivalHealthThreshold) {
    return 'survival';
  }

  // 2. Rest: high fatigue or resting cycle (adjusted by laziness)
  const fatigueThreshold =
    cfg.fatigueBaseThreshold - plant.personality.laziness * cfg.fatigueLazinessScale;
  if (
    plant.fatigue >= fatigueThreshold ||
    (env.isRestingCycle && plant.fatigue >= cfg.restingFatigueThreshold)
  ) {
    return 'rest';
  }

  // 3. Conserve: low internal energy or poor environment
  if (
    plant.internalEnergy < cfg.conserveMinEnergy ||
    suitabilityOverall < cfg.conserveMinSuitability
  ) {
    return 'conserve';
  }

  // 4. Reproduce: mature, healthy, and enough energy
  if (
    plant.growthStage === 'mature' &&
    plant.healthStatus === 'healthy' &&
    plant.internalEnergy >= cfg.reproduceMinEnergy &&
    plant.seedsProduced < species.seedYield
  ) {
    return 'reproduce';
  }

  // 5. Grow: default productive state
  return 'grow';
}
