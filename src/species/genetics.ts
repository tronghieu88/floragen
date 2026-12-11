import { MUTATION_CONFIG } from '../core/constants.js';
import { clamp } from '../core/math.js';
import { nextRngFloat, nextRngNormal } from '../core/rng.js';
import type { PlantAdaptation, SeedSpecies } from '../types/index.js';

export interface MutationResult {
  offspring: SeedSpecies;
  nextRngState: number;
}

/**
 * Generates a mutated offspring SeedSpecies using Gaussian mutations,
 * biological trade-offs (tolerance vs growth vs nutrient demand),
 * and morphology inheritance.
 */
export function mutateSpecies(
  parent: SeedSpecies,
  adaptation: PlantAdaptation,
  rngState: number,
  seedIndex: number,
): MutationResult {
  const nTemp = nextRngNormal(rngState);
  const nLight = nextRngNormal(nTemp.nextState);
  const nTol = nextRngNormal(nLight.nextState);
  const nGrowth = nextRngNormal(nTol.nextState);
  const nRest = nextRngNormal(nGrowth.nextState);
  const fFlip = nextRngFloat(nRest.nextState);

  const nextTolerance = clamp(
    parent.tolerance + nTol.value * MUTATION_CONFIG.toleranceSigma,
    MUTATION_CONFIG.toleranceMin,
    MUTATION_CONFIG.toleranceMax,
  );
  const tolDelta = nextTolerance - parent.tolerance;

  const rawGrowth =
    parent.baseGrowthRate +
    nGrowth.value * MUTATION_CONFIG.growthRateSigma -
    tolDelta * MUTATION_CONFIG.toleranceGrowthTradeoff;
  const nextGrowthRate = clamp(
    rawGrowth,
    MUTATION_CONFIG.growthRateMin,
    MUTATION_CONFIG.growthRateMax,
  );
  const growthDelta = nextGrowthRate - parent.baseGrowthRate;

  const nextNutrientDemand = clamp(
    parent.nutrientDemand + growthDelta * MUTATION_CONFIG.growthNutrientTradeoff,
    MUTATION_CONFIG.nutrientDemandMin,
    MUTATION_CONFIG.nutrientDemandMax,
  );
  const nextIsNocturnal =
    fFlip.value < MUTATION_CONFIG.nocturnalFlipChance
      ? !parent.isNocturnal
      : parent.isNocturnal;

  const nextMorphology = parent.morphology
    ? {
        ...parent.morphology,
        leafHue: (parent.morphology.leafHue + nTemp.value * MUTATION_CONFIG.leafHueSigma + 360) % 360,
        flowerHue: (parent.morphology.flowerHue + nLight.value * MUTATION_CONFIG.flowerHueSigma + 360) % 360,
        branchingFactor: clamp(
          parent.morphology.branchingFactor + nTol.value * MUTATION_CONFIG.branchingSigma,
          0.1,
          1.0,
        ),
        stemThickness: clamp(
          parent.morphology.stemThickness + nGrowth.value * MUTATION_CONFIG.stemThicknessSigma,
          0.5,
          2.0,
        ),
      }
    : undefined;

  return {
    offspring: {
      ...parent,
      id: `${parent.id}-gen-${seedIndex}`,
      idealTemp: clamp(
        parent.idealTemp +
          adaptation.adaptedTempOffset * MUTATION_CONFIG.adaptationInheritanceRatio +
          nTemp.value * MUTATION_CONFIG.tempSigma,
        5,
        95,
      ),
      idealLight: clamp(
        parent.idealLight +
          adaptation.adaptedLightOffset * MUTATION_CONFIG.adaptationInheritanceRatio +
          nLight.value * MUTATION_CONFIG.lightSigma,
        5,
        95,
      ),
      tolerance: nextTolerance,
      baseGrowthRate: nextGrowthRate,
      nutrientDemand: nextNutrientDemand,
      restNeed: clamp(
        parent.restNeed + nRest.value * MUTATION_CONFIG.restNeedSigma,
        MUTATION_CONFIG.restNeedMin,
        MUTATION_CONFIG.restNeedMax,
      ),
      isNocturnal: nextIsNocturnal,
      morphology: nextMorphology,
    },
    nextRngState: fFlip.nextState,
  };
}
