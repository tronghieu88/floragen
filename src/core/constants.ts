export const FSM_THRESHOLDS = {
  growth: {
    sproutProgress: 5,
    sproutGdd: 10,
    growingProgress: 25,
    floweringProgress: 70,
    matureProgress: 85,
  },
  health: {
    healthyMin: 75,
    normalMin: 50,
    wiltingEnter: 25,
    wiltingExit: 40,
  },
} as const;

export const ENV_CONFIG = {
  emaAlphaBase: 0.1,
  emaAlphaSensitivityScale: 0.35,
  emaAlphaMax: 0.45,
  ouTheta: 1.5,
  ouSigma: 3.5,
  restingMinLightSuitability: 0.75,
  limitingFactorThreshold: 0.65,
  limitingFactorMultiplier: 1.15,
  weights: {
    light: 0.25,
    temp: 0.25,
    activity: 0.2,
    audio: 0.1,
    nutrients: 0.2,
  },
} as const;

export const AGENCY_CONFIG = {
  survivalHealthThreshold: 25,
  fatigueBaseThreshold: 75,
  fatigueLazinessScale: 20,
  restingFatigueThreshold: 35,
  conserveMinEnergy: 25,
  conserveMinSuitability: 0.45,
  reproduceMinEnergy: 70,
} as const;

export const PHYSIOLOGY_CONFIG = {
  offlineDecayFactor: 0.6,
  stubbornMitigationScale: 0.25,
  sourceSuitabilityMin: 0.55,
  sourceSuitabilityBaseline: 0.45,
  energySourceRate: 18,
  baseMetabolicCost: 2,
  stressSuitabilityThreshold: 0.6,
  stressEnergyDrainRate: 20,
  restEnergySaveRate: 2,
  growEnergyCost: 3,
  growMinEnergy: 25,
  reproduceEnergyCost: 8,
  reproduceMinEnergy: 50,
  fatigueRecoveryBase: 12,
  fatigueRestNeedScale: 0.1,
  fatigueActivityBase: 4,
  fatigueStressScale: 8,
  starvationHealthDrain: 8,
  extremeSuitabilityThreshold: 0.25,
  extremeHealthDrainRate: 16,
  recoverySuitabilityMin: 0.65,
  recoveryMinEnergy: 30,
  recoveryMaxFatigue: 80,
  highFatigueThreshold: 95,
  highFatigueHealthDrain: 2,
  turgorHealthWeight: 0.65,
  turgorEnergyWeight: 0.35,
} as const;

export const GROWTH_CONFIG = {
  stressedEfficiency: 0.3,
  conserveEfficiency: 0.25,
  suitabilityExponent: 1.5,
  logisticMinProgress: 8,
  logisticMaxProgress: 98,
  gddToleranceMultiplier: 1.5,
  gddRatePerHour: 10,
  varianceMin: 0.9,
  varianceSpan: 0.2,
} as const;

export const ADAPTATION_CONFIG = {
  memoryStressToleranceRatio: 0.6,
  maxOffset: 15,
  adaptationSpeedScale: 0.25,
} as const;

export const MUTATION_CONFIG = {
  adaptationInheritanceRatio: 0.25,
  tempSigma: 3,
  lightSigma: 3,
  toleranceSigma: 2,
  toleranceMin: 10,
  toleranceMax: 50,
  growthRateSigma: 0.25,
  growthRateMin: 1.5,
  growthRateMax: 8.0,
  toleranceGrowthTradeoff: 0.05,
  growthNutrientTradeoff: 2.5,
  nutrientDemandMin: 5,
  nutrientDemandMax: 60,
  restNeedSigma: 3,
  restNeedMin: 10,
  restNeedMax: 80,
  nocturnalFlipChance: 0.02,
  leafHueSigma: 8,
  flowerHueSigma: 12,
  branchingSigma: 0.05,
  stemThicknessSigma: 0.08,
} as const;

export const CARE_EFFECTS = {
  water: { energy: 15, health: 5, fatigue: -10 },
  fertilize: { energy: 25, health: 10, nutrients: 100 },
  super_fertilize: { energy: 40, health: 15, growth: 8, nutrients: 100 },
} as const;
