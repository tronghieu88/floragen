export type GrowthStage = 'seed' | 'sprout' | 'growing' | 'flowering' | 'mature';

export type HealthStatus = 'healthy' | 'normal' | 'stressed' | 'wilting' | 'dead';

export type PlantAction = 'survival' | 'rest' | 'conserve' | 'grow' | 'reproduce';

export type CareAction = 'water' | 'fertilize' | 'super_fertilize';

export type EnvironmentSource = 'observed' | 'estimated' | 'default';

export type StemStyle = 'moss' | 'fern' | 'woody' | 'vine' | 'succulent';
export type LeafShape = 'round' | 'pointed' | 'needle' | 'broad' | 'frond';

export interface PlantMorphology {
  stemStyle: StemStyle;
  leafShape: LeafShape;
  leafHue: number;         // 0 - 360 (HSL hue)
  flowerHue: number;       // 0 - 360 (HSL hue)
  branchingFactor: number; // 0 - 1
  stemThickness: number;   // 0.5 - 2.0
}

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
  morphology?: PlantMorphology;
}

export interface RawSystemMetrics {
  cpuUsage: number;         // 0 - 100 (%)
  cpuTempC?: number;        // Optional Celsius
  memoryUsage: number;      // 0 - 100 (%)
  freeDiskPercent: number;  // 0 - 100 (%)
  screenBrightness?: number;// 0 - 100 (%)
  inputActivityRate?: number; // 0 - 100 (normalized)
  audioOutputLevel?: number;  // 0 - 100 (%)
  isIdle?: boolean;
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
  turgor: number;

  seedsProduced: number;
  lastAction: PlantAction;
  smoothedEnv: EnvironmentSnapshot;
}

export type SimulationEventType =
  | 'germinated'
  | 'flowered'
  | 'growth_stage_changed'
  | 'health_changed'
  | 'stress_started'
  | 'stress_ended'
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
