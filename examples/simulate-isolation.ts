import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  type EnvironmentSnapshot,
} from '../src/index.js';

const START_TS = 1_700_000_000_000;

function runScenario(
  label: string,
  activityLevel: number,
  isRestingCycle: boolean,
  initialFatigue = 0,
) {
  let plant = createPlant(SUN_MOSS, {
    id: label,
    seed: 10,
    plantedAt: START_TS,
  });
  plant = { ...plant, fatigue: initialFatigue };

  console.log(`\n=== ${label} (activity=${activityLevel}, isRestingCycle=${isRestingCycle}) ===`);
  for (let hour = 1; hour <= 6; hour++) {
    for (let step = 0; step < 6; step++) {
      const ts = START_TS + ((hour - 1) * 60 + (step + 1) * 10) * 60 * 1000;
      const env: EnvironmentSnapshot = {
        timestamp: ts,
        source: 'observed',
        lightLevel: 75,
        tempLevel: 45,
        activityLevel,
        audioLevel: 35,
        nutrients: 80,
        isRestingCycle,
      };
      plant = stepSimulation(plant, SUN_MOSS, env, 10).state;
    }

    console.log(
      `Hour ${hour.toString().padStart(2, '0')} | growth=${plant.growthProgress.toFixed(1).padStart(5)}% | ` +
        `energy=${plant.internalEnergy.toFixed(1).padStart(5)} | ` +
        `fatigue=${plant.fatigue.toFixed(1).padStart(5)} | ` +
        `action=${plant.lastAction}`,
    );
  }
}

runScenario('1. Day Simulation', 65, false, 0);
runScenario('2. Night Simulation', 5, true, 60);
runScenario('3. Rest Isolation', 65, true, 50);
