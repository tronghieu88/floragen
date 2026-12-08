import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  type EnvironmentSnapshot,
} from '../src/index.js';

const START_TS = 1_700_000_000_000;
let plant = createPlant(SUN_MOSS, {
  id: 'heat-stress-moss',
  seed: 2026,
  plantedAt: START_TS,
});

console.log(`=== Floragen 24h Heat Stress Simulation (${SUN_MOSS.name}, tempLevel=90 vs ideal=${SUN_MOSS.idealTemp}) ===`);

for (let hour = 1; hour <= 24; hour++) {
  const isNight = hour >= 22 || hour < 7;

  for (let step = 0; step < 6; step++) {
    const ts = START_TS + ((hour - 1) * 60 + (step + 1) * 10) * 60 * 1000;
    const env: EnvironmentSnapshot = {
      timestamp: ts,
      source: 'observed',
      lightLevel: isNight ? 15 : 75,
      tempLevel: 90, // Significantly higher than idealTemp (45)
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

  console.log(
    `Hour ${hour.toString().padStart(2, '0')} | stage=${plant.growthStage.padEnd(7)} | ` +
      `growth=${plant.growthProgress.toFixed(1).padStart(5)}% | ` +
      `health=${plant.health.toFixed(1).padStart(5)} (${plant.healthStatus}) | ` +
      `energy=${plant.internalEnergy.toFixed(1).padStart(5)} | ` +
      `action=${plant.lastAction}`,
  );
}
