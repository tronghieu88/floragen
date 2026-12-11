import { GROWTH_CONFIG, PHYSIOLOGY_CONFIG } from '../core/constants.js';
import { clamp } from '../core/math.js';
import { createSeededRng, nextRngFloat } from '../core/rng.js';
import { mutateSpecies } from '../species/genetics.js';
import type {
  EnvironmentSnapshot,
  PlantState,
  SeedSpecies,
  SimulationEvent,
} from '../types/index.js';
import { updateMemoryAndAdaptation } from './adaptation.js';
import { selectPlantAction } from './agency.js';
import { evaluateEnvironmentSuitability, smoothEnvironment } from './environment.js';
import { collectTransitionEvents } from './events.js';
import { resolveGrowthStage, resolveHealthStatus } from './fsm.js';
import { computeGddDelta, computeGrowthDelta } from './growth.js';
import { updatePhysiology } from './physiology.js';

export interface CreatePlantOptions {
  id: string;
  seed: number;
  plantedAt: number;
  initialEnv?: Partial<EnvironmentSnapshot>;
}

export interface StepResult {
  state: PlantState;
  events: SimulationEvent[];
}

export type OfflineEnvEstimator = (timestamp: number) => EnvironmentSnapshot;

export function createPlant(
  species: SeedSpecies,
  options: CreatePlantOptions,
): PlantState {
  const rng = createSeededRng(options.seed);

  const initialEnv: EnvironmentSnapshot = {
    timestamp: options.plantedAt,
    source: options.initialEnv?.source ?? 'default',
    lightLevel: options.initialEnv?.lightLevel ?? species.idealLight,
    tempLevel: options.initialEnv?.tempLevel ?? species.idealTemp,
    activityLevel: options.initialEnv?.activityLevel ?? species.idealActivity,
    audioLevel: options.initialEnv?.audioLevel ?? species.idealAudio,
    nutrients: options.initialEnv?.nutrients ?? 80,
    isRestingCycle: options.initialEnv?.isRestingCycle ?? false,
  };

  return {
    id: options.id,
    speciesId: species.id,
    personality: {
      seed: options.seed,
      stubbornness: rng.range(0.1, 0.9),
      sensitivity: rng.range(0.1, 0.9),
      laziness: rng.range(0.1, 0.9),
    },
    memory: {
      heatStressHours: 0,
      coldStressHours: 0,
      darkStressHours: 0,
      thrivingStreakHours: 0,
    },
    adaptation: {
      adaptedTempOffset: 0,
      adaptedLightOffset: 0,
    },
    survival: {
      emergencyReproductionTriggered: false,
      emergencySeedProduced: false,
    },
    plantedAt: options.plantedAt,
    lastUpdatedAt: options.plantedAt,
    ageHours: 0,
    rngState: options.seed >>> 0,
    accumulatedGdd: 0,
    growthStage: 'seed',
    healthStatus: 'healthy',
    growthProgress: 0,
    health: 100,
    internalEnergy: 80,
    fatigue: 0,
    turgor: clamp(
      100 * PHYSIOLOGY_CONFIG.turgorHealthWeight + 80 * PHYSIOLOGY_CONFIG.turgorEnergyWeight,
      0,
      100,
    ),
    seedsProduced: 0,
    lastAction: 'grow',
    smoothedEnv: initialEnv,
  };
}

/**
 * Advances the plant simulation by dtMinutes (recommended 5 - 10 minutes).
 */
export function stepSimulation(
  plant: PlantState,
  species: SeedSpecies,
  env: EnvironmentSnapshot,
  dtMinutes: number,
): StepResult {
  if (plant.healthStatus === 'dead' || dtMinutes <= 0) {
    return { state: plant, events: [] };
  }

  const dtHours = dtMinutes / 60;
  const smoothedResult = smoothEnvironment(
    plant.smoothedEnv,
    env,
    plant.personality,
    plant.rngState,
    dtHours,
  );
  const smoothedEnv = smoothedResult.env;
  const suitability = evaluateEnvironmentSuitability(smoothedEnv, species, plant.adaptation);
  const action = selectPlantAction(plant, species, smoothedEnv, suitability.overall);

  const phys = updatePhysiology(plant, species, smoothedEnv, suitability.overall, action, dtHours);

  const varRng = nextRngFloat(smoothedResult.nextRngState);
  const biologicalVariance = GROWTH_CONFIG.varianceMin + varRng.value * GROWTH_CONFIG.varianceSpan;
  let currentRngState = varRng.nextState;

  const growthDelta = computeGrowthDelta(
    plant,
    species,
    suitability.overall,
    action,
    dtHours,
    biologicalVariance,
  );
  const gddDelta =
    plant.growthStage === 'seed'
      ? computeGddDelta(smoothedEnv.tempLevel, species, dtHours)
      : 0;

  const nextGrowthProgress = clamp(plant.growthProgress + growthDelta, 0, 100);
  const nextAccumulatedGdd = plant.accumulatedGdd + gddDelta;
  const nextAgeHours = plant.ageHours + dtHours;

  const nextGrowthStage = resolveGrowthStage(
    plant.growthStage,
    nextGrowthProgress,
    nextAccumulatedGdd,
  );
  const nextHealthStatus =
    nextAgeHours >= species.maxLifespanHours
      ? 'dead'
      : resolveHealthStatus(plant.healthStatus, phys.health);

  const events = collectTransitionEvents(
    plant.growthStage,
    nextGrowthStage,
    plant.healthStatus,
    nextHealthStatus,
    env.timestamp,
  );

  const { memory: nextMemory, adaptation: nextAdaptation } = updateMemoryAndAdaptation(
    plant.memory,
    plant.adaptation,
    smoothedEnv,
    species,
    nextHealthStatus,
    dtHours,
  );

  let nextSeedsProduced = plant.seedsProduced;
  const nextSurvival = { ...plant.survival };

  if (
    action === 'reproduce' &&
    nextHealthStatus !== 'dead' &&
    nextSeedsProduced < species.seedYield
  ) {
    nextSeedsProduced += 1;
    const mutated = mutateSpecies(species, nextAdaptation, currentRngState, nextSeedsProduced);
    currentRngState = mutated.nextRngState;

    events.push({
      type: 'seed_produced',
      timestamp: env.timestamp,
      details: {
        seedId: `${plant.id}-seed-${nextSeedsProduced}`,
        totalSeeds: nextSeedsProduced,
        offspringSpecies: mutated.offspring,
      },
    });
  } else if (
    species.supportsEmergencySeed &&
    !nextSurvival.emergencySeedProduced &&
    nextHealthStatus === 'wilting' &&
    plant.growthStage !== 'seed'
  ) {
    nextSurvival.emergencyReproductionTriggered = true;
    nextSurvival.emergencySeedProduced = true;
    nextSeedsProduced += 1;
    const mutated = mutateSpecies(species, nextAdaptation, currentRngState, nextSeedsProduced);
    currentRngState = mutated.nextRngState;

    events.push({
      type: 'emergency_seed_produced',
      timestamp: env.timestamp,
      details: {
        seedId: `${plant.id}-emergency-seed`,
        offspringSpecies: mutated.offspring,
      },
    });
  }

  const nextState: PlantState = {
    ...plant,
    lastUpdatedAt: env.timestamp,
    ageHours: nextAgeHours,
    rngState: currentRngState,
    accumulatedGdd: nextAccumulatedGdd,
    memory: nextMemory,
    adaptation: nextAdaptation,
    growthStage: nextGrowthStage,
    healthStatus: nextHealthStatus,
    growthProgress: nextGrowthProgress,
    health: phys.health,
    internalEnergy: phys.internalEnergy,
    fatigue: phys.fatigue,
    turgor: clamp(
      phys.health * PHYSIOLOGY_CONFIG.turgorHealthWeight +
        phys.internalEnergy * PHYSIOLOGY_CONFIG.turgorEnergyWeight,
      0,
      100,
    ),
    seedsProduced: nextSeedsProduced,
    lastAction: action,
    smoothedEnv,
    survival: nextSurvival,
  };

  return { state: nextState, events };
}

/**
 * Simulates offline time in fixed timesteps (default 10 minutes),
 * including any trailing partial remainder so no elapsed time is dropped.
 */
export function simulateOffline(
  plant: PlantState,
  species: SeedSpecies,
  fromTimestamp: number,
  toTimestamp: number,
  envEstimator: OfflineEnvEstimator,
  stepMinutes = 10,
): StepResult {
  if (toTimestamp <= fromTimestamp || stepMinutes <= 0 || plant.healthStatus === 'dead') {
    return { state: plant, events: [] };
  }

  const stepMs = stepMinutes * 60 * 1000;
  let current = plant;
  const allEvents: SimulationEvent[] = [];
  let cursor = fromTimestamp;

  while (cursor < toTimestamp && current.healthStatus !== 'dead') {
    const nextTs = Math.min(cursor + stepMs, toTimestamp);
    const dtMin = (nextTs - cursor) / (60 * 1000);
    const rawEnv = envEstimator(nextTs);
    const estimatedEnv: EnvironmentSnapshot = {
      ...rawEnv,
      timestamp: nextTs,
      source: 'estimated',
    };
    const res = stepSimulation(current, species, estimatedEnv, dtMin);
    current = res.state;
    allEvents.push(...res.events);
    cursor = nextTs;
  }

  return { state: current, events: allEvents };
}
