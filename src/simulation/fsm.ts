import type { GrowthStage, HealthStatus } from '../types/index.js';

/**
 * Computes GrowthStage from growthProgress.
 * GrowthStage never regresses when the plant is sick.
 */
export function resolveGrowthStage(
  currentStage: GrowthStage,
  growthProgress: number,
  accumulatedGdd = 0,
): GrowthStage {
  if (currentStage === 'mature' || growthProgress >= 85) {
    return 'mature';
  }
  if (currentStage === 'growing' || growthProgress >= 25) {
    return 'growing';
  }
  if (currentStage === 'sprout' || (growthProgress >= 5 && accumulatedGdd >= 10)) {
    return 'sprout';
  }
  return 'seed';
}

/**
 * Computes HealthStatus with hysteresis to prevent rapid oscillation.
 * - Enters 'wilting' when health < 25
 * - Exits 'wilting' only when health >= 40
 */
export function resolveHealthStatus(
  currentStatus: HealthStatus,
  health: number,
): HealthStatus {
  if (health <= 0) {
    return 'dead';
  }

  if (currentStatus === 'wilting') {
    if (health < 40) {
      return 'wilting';
    }
  } else if (health < 25) {
    return 'wilting';
  }

  if (health >= 75) return 'healthy';
  if (health >= 50) return 'normal';
  return 'stressed';
}
