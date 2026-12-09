export type GrowthStage = 'seed' | 'sprout' | 'growing' | 'mature';

export type HealthStatus = 'healthy' | 'normal' | 'stressed' | 'wilting' | 'dead';

export type PlantAction = 'survival' | 'rest' | 'conserve' | 'grow' | 'reproduce';

export type EnvironmentSource = 'observed' | 'estimated' | 'default';

export interface SeedSpecies {
  id: string;
  name: string;
  description: string;

  // Ideal environmental conditions (0 - 100)
  idealLight: number;
  idealTemp: number;
  idealActivity: number;
  idealAudio: number;
  nutrientDemand: number;

  // Resilience & circadian rhythm
  tolerance: number;
  recoveryRate: number;
  restNeed: number;
  isNocturnal: boolean;

  // Lifecycle & reproduction
  baseGrowthRate: number;
  maxLifespanHours: number;
  seedYield: number;
  adaptationRate: number;
  supportsEmergencySeed: boolean;
}

export interface EnvironmentSnapshot {
  timestamp: number;
  source: EnvironmentSource;
  lightLevel: number;
  tempLevel: number;
  activityLevel: number;
  audioLevel: number;
  nutrients: number;
  isRestingCycle: boolean;
}

export interface PlantPersonality {
  seed: number;
  stubbornness: number;
  sensitivity: number;
  laziness: number;
}

export interface PlantMemory {
  heatStressHours: number;
  coldStressHours: number;
  darkStressHours: number;
  thrivingStreakHours: number;
}

export interface PlantAdaptation {
  adaptedTempOffset: number;
  adaptedLightOffset: number;
}

export interface SurvivalState {
  emergencyReproductionTriggered: boolean;
  emergencySeedProduced: boolean;
}

export interface PlantState {
  id: string;
  speciesId: string;
  personality: PlantPersonality;
  memory: PlantMemory;
  adaptation: PlantAdaptation;
  survival: SurvivalState;

  plantedAt: number;
  lastUpdatedAt: number;
  ageHours: number;
  rngState: number;
  accumulatedGdd: number;

  growthStage: GrowthStage;
  healthStatus: HealthStatus;
  growthProgress: number;
  health: number;
  internalEnergy: number;
  fatigue: number;

  seedsProduced: number;
  lastAction: PlantAction;
  smoothedEnv: EnvironmentSnapshot;
}

export type SimulationEventType =
  | 'germinated'
  | 'growth_stage_changed'
  | 'health_changed'
  | 'wilting_started'
  | 'recovered'
  | 'seed_produced'
  | 'emergency_seed_produced'
  | 'died';

export interface SimulationEvent {
  type: SimulationEventType;
  timestamp: number;
  details?: Record<string, unknown>;
}
