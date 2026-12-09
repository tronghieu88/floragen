import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  type EnvironmentSnapshot,
  type SeedSpecies,
} from '../src/index.js';

const START_TS = 1_700_000_000_000;
const VARIANTS = [
  { label: 'Variant A', idealTemp: 40 },
  { label: 'Variant B', idealTemp: 50 },
  { label: 'Variant C', idealTemp: 65 },
  { label: 'Variant D', idealTemp: 75 },
];

console.log('=== Floragen Selection Pressure Test (72h at tempLevel = 72) ===');

for (const v of VARIANTS) {
  const species: SeedSpecies = {
    ...SUN_MOSS,
    id: `sun-moss-t${v.idealTemp}`,
    idealTemp: v.idealTemp,
  };

  let plant = createPlant(species, {
    id: v.label,
    seed: 100,
    plantedAt: START_TS,
  });

  let survivedHours = 0;
  for (let hour = 1; hour <= 72; hour++) {
    for (let step = 0; step < 6; step++) {
      const ts = START_TS + ((hour - 1) * 60 + (step + 1) * 10) * 60 * 1000;
      const env: EnvironmentSnapshot = {
        timestamp: ts,
        source: 'observed',
        lightLevel: 75,
        tempLevel: 72,
        activityLevel: 60,
        audioLevel: 35,
        nutrients: 80,
        isRestingCycle: false,
      };
      plant = stepSimulation(plant, species, env, 10).state;
      if (plant.healthStatus === 'dead') break;
    }
    survivedHours = hour;
    if (plant.healthStatus === 'dead') break;
  }

  console.log(
    `${v.label} (idealTemp=${v.idealTemp}) | stage=${plant.growthStage.padEnd(7)} | ` +
      `growth=${plant.growthProgress.toFixed(1).padStart(5)}% | ` +
      `health=${plant.health.toFixed(1).padStart(5)} (${plant.healthStatus.padEnd(8)}) | ` +
      `energy=${plant.internalEnergy.toFixed(1).padStart(5)} | ` +
      `seeds=${plant.seedsProduced} | survived=${survivedHours}h`,
  );
}
