import { ADAPTATION_CONFIG } from '../core/constants.js';
import { clamp } from '../core/math.js';
import type {
  EnvironmentSnapshot,
  HealthStatus,
  PlantAdaptation,
  PlantMemory,
  SeedSpecies,
} from '../types/index.js';

export interface AdaptationUpdate {
  memory: PlantMemory;
  adaptation: PlantAdaptation;
}

/**
 * Updates PlantMemory stress counters and Phenotypic Plasticity offsets.
 * Daytime plants resting at night do not accumulate dark stress or adapt toward darkness.
 */
export function updateMemoryAndAdaptation(
  memory: PlantMemory,
  adaptation: PlantAdaptation,
  smoothedEnv: EnvironmentSnapshot,
  species: SeedSpecies,
  nextHealthStatus: HealthStatus,
  dtHours: number,
): AdaptationUpdate {
  const { memoryStressToleranceRatio, maxOffset, adaptationSpeedScale } = ADAPTATION_CONFIG;
  const stressMargin = species.tolerance * memoryStressToleranceRatio;
  const isDaytimeResting = smoothedEnv.isRestingCycle && !species.isNocturnal;

  const nextMemory: PlantMemory = { ...memory };
  if (smoothedEnv.tempLevel > species.idealTemp + stressMargin) {
    nextMemory.heatStressHours += dtHours;
  } else if (smoothedEnv.tempLevel < species.idealTemp - stressMargin) {
    nextMemory.coldStressHours += dtHours;
  }
  if (!isDaytimeResting && smoothedEnv.lightLevel < species.idealLight - stressMargin) {
    nextMemory.darkStressHours += dtHours;
  }
  nextMemory.thrivingStreakHours =
    nextHealthStatus === 'healthy' ? nextMemory.thrivingStreakHours + dtHours : 0;

  const adaptStep = species.adaptationRate * dtHours * adaptationSpeedScale;
  const targetTempOffset = clamp(smoothedEnv.tempLevel - species.idealTemp, -maxOffset, maxOffset);
  const targetLightOffset = isDaytimeResting
    ? adaptation.adaptedLightOffset
    : clamp(smoothedEnv.lightLevel - species.idealLight, -maxOffset, maxOffset);

  const nextAdaptation: PlantAdaptation = {
    adaptedTempOffset: clamp(
      adaptation.adaptedTempOffset + (targetTempOffset - adaptation.adaptedTempOffset) * adaptStep,
      -maxOffset,
      maxOffset,
    ),
    adaptedLightOffset: clamp(
      adaptation.adaptedLightOffset +
        (targetLightOffset - adaptation.adaptedLightOffset) * adaptStep,
      -maxOffset,
      maxOffset,
    ),
  };

  return { memory: nextMemory, adaptation: nextAdaptation };
}
