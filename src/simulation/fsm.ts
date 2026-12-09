import { FSM_THRESHOLDS } from '../core/constants.js';
import type { GrowthStage, HealthStatus } from '../types/index.js';

/**
 * Computes GrowthStage from growthProgress and GDD.
 * GrowthStage never regresses when the plant is sick.
 */
export function resolveGrowthStage(
  currentStage: GrowthStage,
  growthProgress: number,
  accumulatedGdd = 0,
): GrowthStage {
  const { growth } = FSM_THRESHOLDS;
  if (currentStage === 'mature' || growthProgress >= growth.matureProgress) {
    return 'mature';
  }
  if (currentStage === 'flowering' || growthProgress >= growth.floweringProgress) {
    return 'flowering';
  }
  if (currentStage === 'growing' || growthProgress >= growth.growingProgress) {
    return 'growing';
  }
  if (
    currentStage === 'sprout' ||
    (growthProgress >= growth.sproutProgress && accumulatedGdd >= growth.sproutGdd)
  ) {
    return 'sprout';
  }
  return 'seed';
}

/**
 * Computes HealthStatus with hysteresis to prevent rapid oscillation.
 */
export function resolveHealthStatus(
  currentStatus: HealthStatus,
  health: number,
): HealthStatus {
  const { health: h } = FSM_THRESHOLDS;
  if (health <= 0) {
    return 'dead';
  }

  if (currentStatus === 'wilting') {
    if (health < h.wiltingExit) {
      return 'wilting';
    }
  } else if (health < h.wiltingEnter) {
    return 'wilting';
  }

  if (health >= h.healthyMin) return 'healthy';
  if (health >= h.normalMin) return 'normal';
  return 'stressed';
}
