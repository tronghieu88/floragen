import { describe, expect, it } from 'vitest';
import {
  NIGHT_FERN,
  SUN_MOSS,
  applyCareAction,
  createPlant,
  createSpeciesRegistry,
  simulateOffline,
  stepSimulation,
  type EnvironmentSnapshot,
} from '../src/index.js';

const BASE_TIME = 1_700_000_000_000;

function makeEnv(overrides: Partial<EnvironmentSnapshot> = {}): EnvironmentSnapshot {
  return {
    timestamp: BASE_TIME,
    source: 'observed',
    lightLevel: SUN_MOSS.idealLight,
    tempLevel: SUN_MOSS.idealTemp,
    activityLevel: SUN_MOSS.idealActivity,
    audioLevel: SUN_MOSS.idealAudio,
    nutrients: 80,
    isRestingCycle: false,
    ...overrides,
  };
}

describe('Floragen Simulation Engine', () => {
  it('is deterministic with the same seed', () => {
    const plantA = createPlant(SUN_MOSS, { id: 'p1', seed: 42, plantedAt: BASE_TIME });
    const plantB = createPlant(SUN_MOSS, { id: 'p1', seed: 42, plantedAt: BASE_TIME });

    expect(plantA.personality).toEqual(plantB.personality);

    const resA = stepSimulation(plantA, SUN_MOSS, makeEnv({ timestamp: BASE_TIME + 600_000 }), 10);
    const resB = stepSimulation(plantB, SUN_MOSS, makeEnv({ timestamp: BASE_TIME + 600_000 }), 10);

    expect(resA.state).toEqual(resB.state);
  });

  it('grows from seed to sprout under favorable conditions', () => {
    let plant = createPlant(SUN_MOSS, { id: 'p2', seed: 7, plantedAt: BASE_TIME });
    let ts = BASE_TIME;

    // With Logistic Growth + GDD, germination takes ~9-10 hours
    for (let i = 0; i < 60; i++) {
      ts += 10 * 60 * 1000;
      const res = stepSimulation(plant, SUN_MOSS, makeEnv({ timestamp: ts }), 10);
      plant = res.state;
    }

    expect(plant.growthProgress).toBeGreaterThan(5);
    expect(plant.growthStage).toBe('sprout');
    expect(plant.healthStatus).toBe('healthy');
  });

  it('drains internalEnergy before health in poor environments', () => {
    let plant = createPlant(SUN_MOSS, { id: 'p3', seed: 99, plantedAt: BASE_TIME });
    const initialEnergy = plant.internalEnergy;
    const initialHealth = plant.health;

    // Run 36 steps (6 hours) of moderately poor environment (0.25 <= suitability < 0.6)
    for (let i = 1; i <= 36; i++) {
      const poorEnv = makeEnv({
        timestamp: BASE_TIME + i * 10 * 60 * 1000,
        lightLevel: 30,
        tempLevel: 75,
        activityLevel: 25,
        audioLevel: 70,
        nutrients: 25,
      });
      plant = stepSimulation(plant, SUN_MOSS, poorEnv, 10).state;
    }

    expect(plant.internalEnergy).toBeLessThan(initialEnergy);
    expect(plant.health).toBeGreaterThan(95);
  });

  it('supports offline simulation in 10-minute timesteps', () => {
    const plant = createPlant(SUN_MOSS, { id: 'p4', seed: 123, plantedAt: BASE_TIME });
    const twoHoursLater = BASE_TIME + 2 * 60 * 60 * 1000;

    const res = simulateOffline(plant, SUN_MOSS, BASE_TIME, twoHoursLater, (ts) =>
      makeEnv({ timestamp: ts, source: 'estimated' }),
    );

    expect(res.state.ageHours).toBeCloseTo(2, 5);
    expect(res.state.growthProgress).toBeGreaterThan(0);
  });

  it('recovers energy and health when returning from heat stress to optimal', () => {
    let plant = createPlant(SUN_MOSS, { id: 'p5', seed: 2026, plantedAt: BASE_TIME });
    let ts = BASE_TIME;

    // 18h extreme heat stress (drops health without killing during EMA cool-down)
    for (let i = 0; i < 108; i++) {
      ts += 10 * 60 * 1000;
      plant = stepSimulation(plant, SUN_MOSS, makeEnv({ timestamp: ts, tempLevel: 98 }), 10).state;
    }
    const stressedHealth = plant.health;
    expect(stressedHealth).toBeLessThan(100);

    // 24h optimal recovery
    for (let i = 0; i < 144; i++) {
      ts += 10 * 60 * 1000;
      plant = stepSimulation(plant, SUN_MOSS, makeEnv({ timestamp: ts, tempLevel: 45 }), 10).state;
    }
    expect(plant.health).toBeGreaterThan(stressedHealth);
    expect(plant.internalEnergy).toBeGreaterThan(50);
  });

  it('dies under prolonged extreme stress', () => {
    let plant = createPlant(SUN_MOSS, { id: 'p6', seed: 77, plantedAt: BASE_TIME });
    let ts = BASE_TIME;

    for (let i = 0; i < 300; i++) {
      ts += 10 * 60 * 1000;
      plant = stepSimulation(
        plant,
        SUN_MOSS,
        makeEnv({ timestamp: ts, tempLevel: 95, lightLevel: 5, nutrients: 0 }),
        10,
      ).state;
      if (plant.healthStatus === 'dead') break;
    }

    expect(plant.healthStatus).toBe('dead');
    expect(plant.health).toBe(0);
  });

  it('isolates Day simulation (activity=65, isRestingCycle=false)', () => {
    let plant = createPlant(SUN_MOSS, { id: 'p-day', seed: 10, plantedAt: BASE_TIME });
    let ts = BASE_TIME;

    for (let i = 0; i < 36; i++) {
      ts += 10 * 60 * 1000;
      plant = stepSimulation(
        plant,
        SUN_MOSS,
        makeEnv({ timestamp: ts, activityLevel: 65, isRestingCycle: false }),
        10,
      ).state;
    }

    expect(plant.lastAction).toBe('grow');
    expect(plant.fatigue).toBeGreaterThan(0);
  });

  it('isolates Night simulation (activity=5, isRestingCycle=true)', () => {
    let plant = createPlant(SUN_MOSS, { id: 'p-night', seed: 10, plantedAt: BASE_TIME });
    plant = { ...plant, fatigue: 60 };
    let ts = BASE_TIME;

    for (let i = 0; i < 18; i++) {
      ts += 10 * 60 * 1000;
      plant = stepSimulation(
        plant,
        SUN_MOSS,
        makeEnv({ timestamp: ts, activityLevel: 5, isRestingCycle: true }),
        10,
      ).state;
    }

    expect(plant.fatigue).toBeLessThan(60);
  });

  it('isolates Rest cycle impact (activity=65, isRestingCycle=true)', () => {
    let plant = createPlant(SUN_MOSS, { id: 'p-rest-iso', seed: 10, plantedAt: BASE_TIME });
    plant = { ...plant, fatigue: 50 };
    const ts = BASE_TIME + 10 * 60 * 1000;

    const res = stepSimulation(
      plant,
      SUN_MOSS,
      makeEnv({ timestamp: ts, activityLevel: 65, isRestingCycle: true }),
      10,
    );

    expect(res.state.lastAction).toBe('rest');
    expect(res.state.fatigue).toBeLessThan(50);
  });

  it('does not drain health for daytime plants resting in low light at night', () => {
    let plant = createPlant(SUN_MOSS, { id: 'p-night-rest', seed: 10, plantedAt: BASE_TIME });
    let ts = BASE_TIME;

    for (let i = 0; i < 48; i++) {
      ts += 10 * 60 * 1000;
      plant = stepSimulation(
        plant,
        SUN_MOSS,
        makeEnv({ timestamp: ts, lightLevel: 10, isRestingCycle: true }),
        10,
      ).state;
    }

    expect(plant.health).toBeGreaterThan(95);
    expect(plant.healthStatus).toBe('healthy');
    expect(plant.memory.darkStressHours).toBe(0);
    expect(plant.adaptation.adaptedLightOffset).toBe(0);
  });

  it('emits recovered (not stress_started) when exiting wilting to stressed via care', () => {
    const base = createPlant(SUN_MOSS, { id: 'p-wilting', seed: 10, plantedAt: BASE_TIME });
    const wiltingPlant = { ...base, health: 32, healthStatus: 'wilting' as const };

    const res = applyCareAction(wiltingPlant, 'fertilize', BASE_TIME + 1000);
    expect(res.state.healthStatus).toBe('stressed');
    expect(res.events.some((e) => e.type === 'recovered')).toBe(true);
    expect(res.events.some((e) => e.type === 'stress_started')).toBe(false);
  });

  it('handles partial remainder minutes in simulateOffline', () => {
    const plant = createPlant(SUN_MOSS, { id: 'p-partial', seed: 12, plantedAt: BASE_TIME });
    const fifteenMinLater = BASE_TIME + 15 * 60 * 1000;

    const res = simulateOffline(plant, SUN_MOSS, BASE_TIME, fifteenMinLater, (ts) =>
      makeEnv({ timestamp: ts, source: 'estimated' }),
    );

    expect(res.state.ageHours).toBeCloseTo(0.25, 5);
    expect(res.state.lastUpdatedAt).toBe(fifteenMinLater);
  });

  it('supports isolated SpeciesRegistry for managing custom and built-in species', () => {
    const registry = createSpeciesRegistry([SUN_MOSS]);
    expect(registry.has(SUN_MOSS.id)).toBe(true);
    expect(registry.has(NIGHT_FERN.id)).toBe(false);

    registry.register(NIGHT_FERN);
    expect(registry.get(NIGHT_FERN.id)).toEqual(NIGHT_FERN);
    expect(registry.getAll()).toHaveLength(2);
  });
});
