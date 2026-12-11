import { ENV_CONFIG } from '../core/constants.js';
import { clamp, ema, gaussianSuitability, ornsteinUhlenbeckStep } from '../core/math.js';
import { nextRngNormal } from '../core/rng.js';
import type {
  EnvironmentSnapshot,
  PlantAdaptation,
  PlantPersonality,
  RawSystemMetrics,
  SeedSpecies,
} from '../types/index.js';

/**
 * Pure mapper converting raw OS/hardware metrics into a normalized EnvironmentSnapshot (0 - 100).
 */
export function mapSystemMetricsToEnvironment(
  raw: RawSystemMetrics,
  timestamp: number,
): EnvironmentSnapshot {
  const tempLevel =
    raw.cpuTempC !== undefined
      ? clamp(((raw.cpuTempC - 30) / 65) * 100, 0, 100)
      : clamp(raw.cpuUsage, 0, 100);

  const nutrients = clamp(
    (100 - raw.memoryUsage) * 0.5 + raw.freeDiskPercent * 0.5,
    0,
    100,
  );

  return {
    timestamp,
    source: 'observed',
    lightLevel: clamp(raw.screenBrightness ?? 60, 0, 100),
    tempLevel,
    activityLevel: clamp(raw.inputActivityRate ?? 50, 0, 100),
    audioLevel: clamp(raw.audioOutputLevel ?? 20, 0, 100),
    nutrients,
    isRestingCycle: raw.isIdle ?? false,
  };
}

export interface EnvironmentSuitability {
  light: number;
  temp: number;
  activity: number;
  audio: number;
  nutrients: number;
  overall: number;
}

export interface SmoothedEnvironmentResult {
  env: EnvironmentSnapshot;
  nextRngState: number;
}

/**
 * Applies Ornstein-Uhlenbeck micro-climate fluctuations to light/temp
 * and smooths raw environment input using Exponential Moving Average (EMA).
 */
export function smoothEnvironment(
  previous: EnvironmentSnapshot,
  incoming: EnvironmentSnapshot,
  personality: PlantPersonality,
  rngState: number,
  dtHours: number,
): SmoothedEnvironmentResult {
  const alpha = clamp(
    ENV_CONFIG.emaAlphaBase + personality.sensitivity * ENV_CONFIG.emaAlphaSensitivityScale,
    ENV_CONFIG.emaAlphaBase,
    ENV_CONFIG.emaAlphaMax,
  );

  const n1 = nextRngNormal(rngState);
  const n2 = nextRngNormal(n1.nextState);

  const ouLight = ornsteinUhlenbeckStep(
    previous.lightLevel,
    clamp(incoming.lightLevel, 0, 100),
    ENV_CONFIG.ouTheta,
    ENV_CONFIG.ouSigma,
    dtHours,
    n1.value,
  );
  const ouTemp = ornsteinUhlenbeckStep(
    previous.tempLevel,
    clamp(incoming.tempLevel, 0, 100),
    ENV_CONFIG.ouTheta,
    ENV_CONFIG.ouSigma,
    dtHours,
    n2.value,
  );

  return {
    env: {
      timestamp: incoming.timestamp,
      source: incoming.source,
      lightLevel: ema(previous.lightLevel, ouLight, alpha),
      tempLevel: ema(previous.tempLevel, ouTemp, alpha),
      activityLevel: ema(previous.activityLevel, clamp(incoming.activityLevel, 0, 100), alpha),
      audioLevel: ema(previous.audioLevel, clamp(incoming.audioLevel, 0, 100), alpha),
      nutrients: ema(previous.nutrients, clamp(incoming.nutrients, 0, 100), alpha),
      isRestingCycle: incoming.isRestingCycle,
    },
    nextRngState: n2.nextState,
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

  const rawLight = gaussianSuitability(env.lightLevel, effectiveIdealLight, species.tolerance);
  const adjustedLight = species.morphology
    ? clamp(rawLight * (0.95 + species.morphology.branchingFactor * 0.1), 0, 1)
    : rawLight;
  // Daytime plants resting at night should not be penalized for low light
  const light = env.isRestingCycle && !species.isNocturnal
    ? Math.max(adjustedLight, ENV_CONFIG.restingMinLightSuitability)
    : adjustedLight;
  const temp = gaussianSuitability(env.tempLevel, effectiveIdealTemp, species.tolerance);
  const activity = gaussianSuitability(env.activityLevel, species.idealActivity, species.tolerance + 10);
  const audio = gaussianSuitability(env.audioLevel, species.idealAudio, species.tolerance + 15);

  // Nutrients: 1.0 when >= nutrientDemand, scales down linearly below demand
  const nutrients =
    species.nutrientDemand <= 0
      ? 1
      : clamp(env.nutrients / species.nutrientDemand, 0, 1);

  const { weights } = ENV_CONFIG;
  const weightedAvg =
    light * weights.light +
    temp * weights.temp +
    activity * weights.activity +
    audio * weights.audio +
    nutrients * weights.nutrients;

  // Limiting factor (Liebig's law): a bottleneck in light, temp, or nutrients
  // pulls overall suitability down rather than being masked by other ideal factors.
  const minCoreFactor = Math.min(light, temp, nutrients);
  const overall =
    minCoreFactor < ENV_CONFIG.limitingFactorThreshold
      ? Math.min(weightedAvg, minCoreFactor * ENV_CONFIG.limitingFactorMultiplier)
      : weightedAvg;

  return { light, temp, activity, audio, nutrients, overall };
}
