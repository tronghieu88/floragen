import { clamp, ema, gaussianSuitability } from '../core/math.js';
import type {
  EnvironmentSnapshot,
  PlantAdaptation,
  PlantPersonality,
  SeedSpecies,
} from '../types/index.js';

export interface EnvironmentSuitability {
  light: number;
  temp: number;
  activity: number;
  audio: number;
  nutrients: number;
  overall: number;
}

/**
 * Smooths raw environment input using Exponential Moving Average (EMA).
 * Alpha is scaled by personality.sensitivity (0.1 to 0.45).
 */
export function smoothEnvironment(
  previous: EnvironmentSnapshot,
  incoming: EnvironmentSnapshot,
  personality: PlantPersonality,
): EnvironmentSnapshot {
  const alpha = clamp(0.1 + personality.sensitivity * 0.35, 0.1, 0.45);

  return {
    timestamp: incoming.timestamp,
    source: incoming.source,
    lightLevel: ema(previous.lightLevel, clamp(incoming.lightLevel, 0, 100), alpha),
    tempLevel: ema(previous.tempLevel, clamp(incoming.tempLevel, 0, 100), alpha),
    activityLevel: ema(previous.activityLevel, clamp(incoming.activityLevel, 0, 100), alpha),
    audioLevel: ema(previous.audioLevel, clamp(incoming.audioLevel, 0, 100), alpha),
    nutrients: ema(previous.nutrients, clamp(incoming.nutrients, 0, 100), alpha),
    isRestingCycle: incoming.isRestingCycle,
  };
}

/**
 * Evaluates how suitable the smoothed environment is for a given species and adaptation.
 */
export function evaluateEnvironmentSuitability(
  env: EnvironmentSnapshot,
  species: SeedSpecies,
  adaptation: PlantAdaptation,
): EnvironmentSuitability {
  const effectiveIdealLight = clamp(species.idealLight + adaptation.adaptedLightOffset, 0, 100);
  const effectiveIdealTemp = clamp(species.idealTemp + adaptation.adaptedTempOffset, 0, 100);

  const light = gaussianSuitability(env.lightLevel, effectiveIdealLight, species.tolerance);
  const temp = gaussianSuitability(env.tempLevel, effectiveIdealTemp, species.tolerance);
  const activity = gaussianSuitability(env.activityLevel, species.idealActivity, species.tolerance + 10);
  const audio = gaussianSuitability(env.audioLevel, species.idealAudio, species.tolerance + 15);

  // Nutrients: 1.0 when >= nutrientDemand, scales down linearly below demand
  const nutrients =
    species.nutrientDemand <= 0
      ? 1
      : clamp(env.nutrients / species.nutrientDemand, 0, 1);

  const weightedAvg =
    light * 0.25 +
    temp * 0.25 +
    activity * 0.2 +
    audio * 0.1 +
    nutrients * 0.2;

  // Limiting factor (Liebig's law): an extreme bottleneck in light, temp, or nutrients
  // pulls overall suitability down rather than being masked by other ideal factors.
  const minCoreFactor = Math.min(light, temp, nutrients);
  const overall =
    minCoreFactor < 0.4
      ? Math.min(weightedAvg, minCoreFactor * 1.2)
      : weightedAvg;

  return { light, temp, activity, audio, nutrients, overall };
}
