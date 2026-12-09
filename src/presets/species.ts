import type { SeedSpecies } from '../types/index.js';

export const SUN_MOSS: SeedSpecies = {
  id: 'sun-moss',
  name: 'Sun Moss',
  description: 'A resilient daytime moss that thrives on bright screens and steady keyboard activity.',
  idealLight: 75,
  idealTemp: 45,
  idealActivity: 60,
  idealAudio: 35,
  nutrientDemand: 30,
  tolerance: 25,
  recoveryRate: 4,
  restNeed: 40,
  isNocturnal: false,
  baseGrowthRate: 4.5,
  maxLifespanHours: 720,
  seedYield: 2,
  adaptationRate: 0.03,
  supportsEmergencySeed: true,
  morphology: {
    stemStyle: 'moss',
    leafShape: 'round',
    leafHue: 120,
    flowerHue: 50,
    branchingFactor: 0.4,
    stemThickness: 0.8,
  },
};

export const NIGHT_FERN: SeedSpecies = {
  id: 'night-fern',
  name: 'Night Fern',
  description: 'A nocturnal fern that prefers dim environments, quiet audio, and handles higher CPU heat.',
  idealLight: 25,
  idealTemp: 60,
  idealActivity: 40,
  idealAudio: 20,
  nutrientDemand: 25,
  tolerance: 30,
  recoveryRate: 3.5,
  restNeed: 55,
  isNocturnal: true,
  baseGrowthRate: 3.8,
  maxLifespanHours: 960,
  seedYield: 2,
  adaptationRate: 0.04,
  supportsEmergencySeed: true,
  morphology: {
    stemStyle: 'fern',
    leafShape: 'frond',
    leafHue: 155,
    flowerHue: 280,
    branchingFactor: 0.7,
    stemThickness: 1.0,
  },
};

export const BUILTIN_SPECIES: Record<string, SeedSpecies> = {
  [SUN_MOSS.id]: SUN_MOSS,
  [NIGHT_FERN.id]: NIGHT_FERN,
};
