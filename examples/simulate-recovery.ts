import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  type EnvironmentSnapshot,
} from '../src/index.js';

const START_TS = 1_700_000_000_000;

function runRecoveryCase(label: string, stressHours: number, recoveryHours: number) {
  let plant = createPlant(SUN_MOSS, {
    id: label,
    seed: 2026,
    plantedAt: START_TS,
  });

  let ts = START_TS;
  for (let h = 1; h <= stressHours; h++) {
    for (let s = 0; s < 6; s++) {
      ts += 10 * 60 * 1000;
      const env: EnvironmentSnapshot = {
        timestamp: ts,
        source: 'observed',
        lightLevel: 75,
        tempLevel: 90,
        activityLevel: 60,
        audioLevel: 35,
        nutrients: 80,
        isRestingCycle: false,
      };
      plant = stepSimulation(plant, SUN_MOSS, env, 10).state;
    }
  }

  const afterStress = {
    health: plant.health,
    status: plant.healthStatus,
    energy: plant.internalEnergy,
  };

  for (let h = 1; h <= recoveryHours; h++) {
    for (let s = 0; s < 6; s++) {
      ts += 10 * 60 * 1000;
      const env: EnvironmentSnapshot = {
        timestamp: ts,
        source: 'observed',
        lightLevel: 75,
        tempLevel: 45,
        activityLevel: 60,
        audioLevel: 35,
        nutrients: 80,
        isRestingCycle: false,
      };
      plant = stepSimulation(plant, SUN_MOSS, env, 10).state;
    }
  }

  console.log(
    `${label.padEnd(22)} | After ${stressHours}h stress: health=${afterStress.health.toFixed(1).padStart(5)} (${afterStress.status.padEnd(8)}), energy=${afterStress.energy.toFixed(1).padStart(5)} ` +
      `-> After ${recoveryHours}h recovery: health=${plant.health.toFixed(1).padStart(5)} (${plant.healthStatus.padEnd(8)}), energy=${plant.internalEnergy.toFixed(1).padStart(5)}, growth=${plant.growthProgress.toFixed(1)}%`,
  );
}

console.log('=== Floragen Recovery Matrix (tempLevel=90 -> tempLevel=45) ===');
runRecoveryCase('1. Mild (6h)', 6, 24);
runRecoveryCase('2. Moderate (12h)', 12, 24);
runRecoveryCase('3. Severe (24h)', 24, 24);
