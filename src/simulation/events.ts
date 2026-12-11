import type { GrowthStage, HealthStatus, SimulationEvent } from '../types/index.js';

/**
 * Collects lifecycle and health transition events cleanly without overlapping branches.
 * Shared by both stepSimulation() and applyCareAction().
 */
export function collectTransitionEvents(
  prevGrowthStage: GrowthStage,
  nextGrowthStage: GrowthStage,
  prevHealthStatus: HealthStatus,
  nextHealthStatus: HealthStatus,
  timestamp: number,
): SimulationEvent[] {
  const events: SimulationEvent[] = [];

  if (prevGrowthStage === 'seed' && nextGrowthStage === 'sprout') {
    events.push({ type: 'germinated', timestamp });
  }
  if (prevGrowthStage !== 'flowering' && nextGrowthStage === 'flowering') {
    events.push({ type: 'flowered', timestamp });
  }
  if (nextGrowthStage !== prevGrowthStage) {
    events.push({
      type: 'growth_stage_changed',
      timestamp,
      details: { from: prevGrowthStage, to: nextGrowthStage },
    });
  }

  if (nextHealthStatus !== prevHealthStatus) {
    events.push({
      type: 'health_changed',
      timestamp,
      details: { from: prevHealthStatus, to: nextHealthStatus },
    });

    if (nextHealthStatus === 'dead') {
      events.push({ type: 'died', timestamp });
    } else if (nextHealthStatus === 'wilting') {
      events.push({ type: 'wilting_started', timestamp });
    } else if (prevHealthStatus === 'wilting') {
      // Exiting wilting to stressed/normal/healthy is always a recovery
      events.push({ type: 'recovered', timestamp });
    } else if (nextHealthStatus === 'stressed') {
      events.push({ type: 'stress_started', timestamp });
    } else if (
      prevHealthStatus === 'stressed' &&
      (nextHealthStatus === 'normal' || nextHealthStatus === 'healthy')
    ) {
      events.push({ type: 'stress_ended', timestamp });
    }
  }

  return events;
}
