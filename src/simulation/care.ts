import { CARE_EFFECTS, PHYSIOLOGY_CONFIG } from '../core/constants.js';
import { clamp } from '../core/math.js';
import type { CareAction, PlantState, SimulationEvent } from '../types/index.js';
import { collectTransitionEvents } from './events.js';
import { resolveGrowthStage, resolveHealthStatus } from './fsm.js';

export interface CareResult {
  state: PlantState;
  events: SimulationEvent[];
}

/**
 * Pure function for optional human care actions (watering, fertilizing, super-fertilizing).
 */
export function applyCareAction(
  plant: PlantState,
  careType: CareAction,
  timestamp: number,
): CareResult {
  if (plant.healthStatus === 'dead') {
    return { state: plant, events: [] };
  }

  let nextEnergy = plant.internalEnergy;
  let nextHealth = plant.health;
  let nextFatigue = plant.fatigue;
  let nextGrowth = plant.growthProgress;
  let nextNutrients = plant.smoothedEnv.nutrients;

  if (careType === 'water') {
    nextEnergy = clamp(nextEnergy + CARE_EFFECTS.water.energy, 0, 100);
    nextHealth = clamp(nextHealth + CARE_EFFECTS.water.health, 0, 100);
    nextFatigue = clamp(nextFatigue + CARE_EFFECTS.water.fatigue, 0, 100);
  } else if (careType === 'fertilize') {
    nextEnergy = clamp(nextEnergy + CARE_EFFECTS.fertilize.energy, 0, 100);
    nextHealth = clamp(nextHealth + CARE_EFFECTS.fertilize.health, 0, 100);
    nextNutrients = CARE_EFFECTS.fertilize.nutrients;
  } else if (careType === 'super_fertilize') {
    nextEnergy = clamp(nextEnergy + CARE_EFFECTS.super_fertilize.energy, 0, 100);
    nextHealth = clamp(nextHealth + CARE_EFFECTS.super_fertilize.health, 0, 100);
    nextGrowth = clamp(nextGrowth + CARE_EFFECTS.super_fertilize.growth, 0, 100);
    nextNutrients = CARE_EFFECTS.super_fertilize.nutrients;
  }

  const nextHealthStatus = resolveHealthStatus(plant.healthStatus, nextHealth);
  const nextGrowthStage = resolveGrowthStage(plant.growthStage, nextGrowth, plant.accumulatedGdd);
  const events = collectTransitionEvents(
    plant.growthStage,
    nextGrowthStage,
    plant.healthStatus,
    nextHealthStatus,
    timestamp,
  );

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
      turgor: clamp(
        nextHealth * PHYSIOLOGY_CONFIG.turgorHealthWeight +
          nextEnergy * PHYSIOLOGY_CONFIG.turgorEnergyWeight,
        0,
        100,
      ),
      smoothedEnv: { ...plant.smoothedEnv, nutrients: nextNutrients },
    },
    events,
  };
}
