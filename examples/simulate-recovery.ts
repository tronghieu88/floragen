import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  type EnvironmentSnapshot,
} from '../src/index.js';

const START_TS = 1_700_000_000_000;
let plant = createPlant(SUN_MOSS, {
  id: 'recovery-moss',
  seed: 2026,
  plantedAt: START_TS,
});

console.log(`=== Floragen 48h Recovery Simulation (${SUN_MOSS.name}) ===`);
console.log('--- Phase 1: Hour 01-24 Heat Stress (tempLevel = 90) ---');

for (let hour = 1; hour <= 48; hour++) {
  if (hour === 25) {
    console.log('--- Phase 2: Hour 25-48 Optimal Environment (tempLevel = 45) ---');
  }

  const isNight = hour % 24 >= 22 || hour % 24 < 7;
  const tempLevel = hour <= 24 ? 90 : 45;

  for (let step = 0; step < 6; step++) {
    const ts = START_TS + ((hour - 1) * 60 + (step + 1) * 10) * 60 * 1000;
    const env: EnvironmentSnapshot = {
      timestamp: ts,
      source: 'observed',
      lightLevel: isNight ? 15 : 75,
      tempLevel,
      activityLevel: isNight ? 5 : 65,
      audioLevel: isNight ? 10 : 35,
      nutrients: 80,
      isRestingCycle: isNight,
    };

    const res = stepSimulation(plant, SUN_MOSS, env, 10);
    plant = res.state;

    for (const ev of res.events) {
      console.log(`  [Hour ${hour.toString().padStart(2, '0')}] Event: ${ev.type}`);
    }
  }

  // Print every 2 hours, plus boundary hours 24 and 25
  if (hour === 1 || hour === 24 || hour === 25 || hour % 2 === 0) {
    console.log(
      `Hour ${hour.toString().padStart(2, '0')} | stage=${plant.growthStage.padEnd(7)} | ` +
        `growth=${plant.growthProgress.toFixed(1).padStart(5)}% | ` +
        `health=${plant.health.toFixed(1).padStart(5)} (${plant.healthStatus}) | ` +
        `energy=${plant.internalEnergy.toFixed(1).padStart(5)} | ` +
        `action=${plant.lastAction}`,
    );
  }
}
