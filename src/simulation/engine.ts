import { clamp } from '../core/math.js';
import { createSeededRng, nextRngFloat, nextRngNormal } from '../core/rng.js';
import type {
  CareAction,
  EnvironmentSnapshot,
  PlantAdaptation,
  PlantState,
  SeedSpecies,
  SimulationEvent,
} from '../types/index.js';
import { selectPlantAction } from './agency.js';
import { evaluateEnvironmentSuitability, smoothEnvironment } from './environment.js';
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
    turgor: 93,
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
  const events: SimulationEvent[] = [];

  if (plant.healthStatus === 'dead' || dtMinutes <= 0) {
    return { state: plant, events };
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

  // Phase 2: Biological variance (0.9x - 1.1x) from persistent rngState
  const varRng = nextRngFloat(smoothedResult.nextRngState);
  const biologicalVariance = 0.9 + varRng.value * 0.2;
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

  // Events
  if (plant.growthStage === 'seed' && nextGrowthStage === 'sprout') {
    events.push({ type: 'germinated', timestamp: env.timestamp });
  }
  if (plant.growthStage !== 'flowering' && nextGrowthStage === 'flowering') {
    events.push({ type: 'flowered', timestamp: env.timestamp });
  }
  if (nextGrowthStage !== plant.growthStage) {
    events.push({
      type: 'growth_stage_changed',
      timestamp: env.timestamp,
      details: { from: plant.growthStage, to: nextGrowthStage },
    });
  }
  if (nextHealthStatus !== plant.healthStatus) {
    events.push({
      type: 'health_changed',
      timestamp: env.timestamp,
      details: { from: plant.healthStatus, to: nextHealthStatus },
    });
    if (nextHealthStatus === 'wilting') {
      events.push({ type: 'wilting_started', timestamp: env.timestamp });
    } else if (nextHealthStatus === 'stressed' && plant.healthStatus !== 'stressed') {
      events.push({ type: 'stress_started', timestamp: env.timestamp });
    } else if (
      plant.healthStatus === 'stressed' &&
      (nextHealthStatus === 'normal' || nextHealthStatus === 'healthy')
    ) {
      events.push({ type: 'stress_ended', timestamp: env.timestamp });
    } else if (plant.healthStatus === 'wilting' && nextHealthStatus !== 'dead') {
      events.push({ type: 'recovered', timestamp: env.timestamp });
    } else if (nextHealthStatus === 'dead') {
      events.push({ type: 'died', timestamp: env.timestamp });
    }
  }

  // Phase 3A: Memory & Phenotypic Plasticity
  const nextMemory = { ...plant.memory };
  if (smoothedEnv.tempLevel > species.idealTemp + species.tolerance * 0.6) {
    nextMemory.heatStressHours += dtHours;
  } else if (smoothedEnv.tempLevel < species.idealTemp - species.tolerance * 0.6) {
    nextMemory.coldStressHours += dtHours;
  }
  if (smoothedEnv.lightLevel < species.idealLight - species.tolerance * 0.6) {
    nextMemory.darkStressHours += dtHours;
  }
  nextMemory.thrivingStreakHours =
    nextHealthStatus === 'healthy' ? nextMemory.thrivingStreakHours + dtHours : 0;

  const adaptStep = species.adaptationRate * dtHours * 0.25;
  const targetTempOffset = clamp(smoothedEnv.tempLevel - species.idealTemp, -15, 15);
  const targetLightOffset = clamp(smoothedEnv.lightLevel - species.idealLight, -15, 15);
  const nextAdaptation = {
    adaptedTempOffset: clamp(
      plant.adaptation.adaptedTempOffset +
        (targetTempOffset - plant.adaptation.adaptedTempOffset) * adaptStep,
      -15,
      15,
    ),
    adaptedLightOffset: clamp(
      plant.adaptation.adaptedLightOffset +
        (targetLightOffset - plant.adaptation.adaptedLightOffset) * adaptStep,
      -15,
      15,
    ),
  };

  // Phase 3B: Reproduction & Genetic Mutation
  let nextSeedsProduced = plant.seedsProduced;
  const nextSurvival = { ...plant.survival };

function mutateSpecies(
  parent: SeedSpecies,
  adaptation: PlantAdaptation,
  rngState: number,
  seedIndex: number,
): { offspring: SeedSpecies; nextRngState: number } {
  const nTemp = nextRngNormal(rngState);
  const nLight = nextRngNormal(nTemp.nextState);
  const nTol = nextRngNormal(nLight.nextState);
  const nGrowth = nextRngNormal(nTol.nextState);
  const nRest = nextRngNormal(nGrowth.nextState);
  const fFlip = nextRngFloat(nRest.nextState);

  const nextTolerance = clamp(parent.tolerance + nTol.value * 2, 10, 50);
  const tolDelta = nextTolerance - parent.tolerance;

  const rawGrowth = parent.baseGrowthRate + nGrowth.value * 0.25 - tolDelta * 0.05;
  const nextGrowthRate = clamp(rawGrowth, 1.5, 8.0);
  const growthDelta = nextGrowthRate - parent.baseGrowthRate;

  const nextNutrientDemand = clamp(parent.nutrientDemand + growthDelta * 2.5, 5, 60);
  const nextIsNocturnal = fFlip.value < 0.02 ? !parent.isNocturnal : parent.isNocturnal;

  const nextMorphology = parent.morphology
    ? {
        ...parent.morphology,
        leafHue: (parent.morphology.leafHue + nTemp.value * 8 + 360) % 360,
        flowerHue: (parent.morphology.flowerHue + nLight.value * 12 + 360) % 360,
        branchingFactor: clamp(parent.morphology.branchingFactor + nTol.value * 0.05, 0.1, 1),
        stemThickness: clamp(parent.morphology.stemThickness + nGrowth.value * 0.08, 0.5, 2.0),
      }
    : undefined;

  return {
    offspring: {
      ...parent,
      id: `${parent.id}-gen-${seedIndex}`,
      idealTemp: clamp(parent.idealTemp + adaptation.adaptedTempOffset * 0.25 + nTemp.value * 3, 5, 95),
      idealLight: clamp(parent.idealLight + adaptation.adaptedLightOffset * 0.25 + nLight.value * 3, 5, 95),
      tolerance: nextTolerance,
      baseGrowthRate: nextGrowthRate,
      nutrientDemand: nextNutrientDemand,
      restNeed: clamp(parent.restNeed + nRest.value * 3, 10, 80),
      isNocturnal: nextIsNocturnal,
      morphology: nextMorphology,
    },
    nextRngState: fFlip.nextState,
  };
}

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
    turgor: clamp(phys.health * 0.65 + phys.internalEnergy * 0.35, 0, 100),
    seedsProduced: nextSeedsProduced,
    lastAction: action,
    smoothedEnv,
    survival: nextSurvival,
  };

  return { state: nextState, events };
}

/**
 * Simulates offline time in fixed 10-minute timesteps.
 */
export function simulateOffline(
  plant: PlantState,
  species: SeedSpecies,
  fromTimestamp: number,
  toTimestamp: number,
  envEstimator: OfflineEnvEstimator,
  stepMinutes = 10,
): StepResult {
  if (toTimestamp <= fromTimestamp || plant.healthStatus === 'dead') {
    return { state: plant, events: [] };
  }

  const stepMs = stepMinutes * 60 * 1000;
  let current = plant;
  const allEvents: SimulationEvent[] = [];

  for (let ts = fromTimestamp + stepMs; ts <= toTimestamp; ts += stepMs) {
    if (current.healthStatus === 'dead') break;
    const rawEnv = envEstimator(ts);
    const estimatedEnv: EnvironmentSnapshot = {
      ...rawEnv,
      timestamp: ts,
      source: 'estimated',
    };
    const res = stepSimulation(current, species, estimatedEnv, stepMinutes);
    current = res.state;
    allEvents.push(...res.events);
  }

  return { state: current, events: allEvents };
}

/**
 * Pure function for optional human care actions (watering, fertilizing, super-fertilizing).
 */
export function applyCareAction(
  plant: PlantState,
  careType: CareAction,
  timestamp: number,
): StepResult {
  if (plant.healthStatus === 'dead') {
    return { state: plant, events: [] };
  }

  let nextEnergy = plant.internalEnergy;
  let nextHealth = plant.health;
  let nextFatigue = plant.fatigue;
  let nextGrowth = plant.growthProgress;
  let nextNutrients = plant.smoothedEnv.nutrients;

  if (careType === 'water') {
    nextEnergy = clamp(nextEnergy + 15, 0, 100);
    nextHealth = clamp(nextHealth + 5, 0, 100);
    nextFatigue = clamp(nextFatigue - 10, 0, 100);
  } else if (careType === 'fertilize') {
    nextEnergy = clamp(nextEnergy + 25, 0, 100);
    nextHealth = clamp(nextHealth + 10, 0, 100);
    nextNutrients = 100;
  } else if (careType === 'super_fertilize') {
    nextEnergy = clamp(nextEnergy + 40, 0, 100);
    nextHealth = clamp(nextHealth + 15, 0, 100);
    nextGrowth = clamp(nextGrowth + 8, 0, 100);
    nextNutrients = 100;
  }

  const nextHealthStatus = resolveHealthStatus(plant.healthStatus, nextHealth);
  const nextGrowthStage = resolveGrowthStage(plant.growthStage, nextGrowth, plant.accumulatedGdd);
  const events: SimulationEvent[] = [];

  if (nextGrowthStage !== plant.growthStage) {
    events.push({
      type: 'growth_stage_changed',
      timestamp,
      details: { from: plant.growthStage, to: nextGrowthStage },
    });
  }
  if (nextHealthStatus !== plant.healthStatus) {
    events.push({
      type: 'health_changed',
      timestamp,
      details: { from: plant.healthStatus, to: nextHealthStatus },
    });
  }

  return {
    state: {
      ...plant,
      lastUpdatedAt: timestamp,
      internalEnergy: nextEnergy,
      health: nextHealth,
      fatigue: nextFatigue,
      growthProgress: nextGrowth,
      healthStatus: nextHealthStatus,
      growthStage: nextGrowthStage,
      turgor: clamp(nextHealth * 0.65 + nextEnergy * 0.35, 0, 100),
      smoothedEnv: { ...plant.smoothedEnv, nutrients: nextNutrients },
    },
    events,
  };
}
