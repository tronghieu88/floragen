import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  type EnvironmentSnapshot,
  type SeedSpecies,
} from '../src/index.js';

const START_TS = 1_700_000_000_000;
const GENERATIONS = 4;

let currentSpecies: SeedSpecies = SUN_MOSS;
let ts = START_TS;

console.log(`=== Floragen ${GENERATIONS}-Generation Simulation (Warm Env: tempLevel = 72) ===`);

for (let gen = 1; gen <= GENERATIONS; gen++) {
  let plant = createPlant(currentSpecies, {
    id: `gen-${gen}`,
    seed: 100 + gen * 37,
    plantedAt: ts,
  });

  let nextGenSpecies: SeedSpecies | null = null;
  let survivedHours = 0;

  for (let hour = 1; hour <= 72; hour++) {
    for (let step = 0; step < 6; step++) {
      ts += 10 * 60 * 1000;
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

      const res = stepSimulation(plant, currentSpecies, env, 10);
      plant = res.state;

      if (!nextGenSpecies) {
        const seedEvent = res.events.find(
          (e) => e.type === 'seed_produced' && e.details?.offspringSpecies,
        );
        if (seedEvent?.details?.offspringSpecies) {
          nextGenSpecies = seedEvent.details.offspringSpecies as SeedSpecies;
        }
      }

      if (plant.healthStatus === 'dead') break;
    }

    survivedHours = hour;
    if (plant.healthStatus === 'dead') break;
  }

  console.log(
    `Gen ${gen} | species=${currentSpecies.id.padEnd(18)} | idealTemp=${currentSpecies.idealTemp.toFixed(1)} | ` +
      `adaptedOffset=+${plant.adaptation.adaptedTempOffset.toFixed(2)} | ` +
      `health=${plant.health.toFixed(1)} (${plant.healthStatus}) | ` +
      `stage=${plant.growthStage} | survived=${survivedHours}h | seeds=${plant.seedsProduced}`,
  );

  if (!nextGenSpecies) {
    console.log(`-> Lineage ended at Generation ${gen} (no offspring produced).`);
    break;
  }
  currentSpecies = nextGenSpecies;
}
