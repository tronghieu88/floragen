import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  type EnvironmentSnapshot,
  type SeedSpecies,
} from '../src/index.js';

const START_TS = 1_700_000_000_000;

// 1. Adaptation & Mutation scenario (warm environment: tempLevel = 72)
console.log('=== 1. Adaptation & Mutation (Warm Environment: tempLevel = 72) ===');
let warmPlant = createPlant(SUN_MOSS, {
  id: 'warm-moss',
  seed: 42,
  plantedAt: START_TS,
});

for (let hour = 1; hour <= 60; hour++) {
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
    const res = stepSimulation(warmPlant, SUN_MOSS, env, 10);
    warmPlant = res.state;

    for (const ev of res.events) {
      if (ev.type === 'seed_produced' && ev.details?.offspringSpecies) {
        const child = ev.details.offspringSpecies as SeedSpecies;
        console.log(
          `  [Hour ${hour}] Seed produced! Parent idealTemp=${SUN_MOSS.idealTemp} -> Offspring idealTemp=${child.idealTemp.toFixed(1)}`,
        );
      }
    }
  }
}
console.log(
  `After 60h: stage=${warmPlant.growthStage}, adaptedTempOffset=+${warmPlant.adaptation.adaptedTempOffset.toFixed(2)}, seeds=${warmPlant.seedsProduced}`,
);

// 2. Extreme Stress -> Wilting -> Emergency Seed -> Death
console.log('\n=== 2. Extreme Neglect -> Wilting -> Emergency Seed -> Death ===');
let doomedPlant = createPlant(SUN_MOSS, {
  id: 'doomed-moss',
  seed: 77,
  plantedAt: START_TS,
});

// First let it sprout in good conditions for 12h
for (let i = 1; i <= 72; i++) {
  const ts = START_TS + i * 10 * 60 * 1000;
  doomedPlant = stepSimulation(
    doomedPlant,
    SUN_MOSS,
    {
      timestamp: ts,
      source: 'observed',
      lightLevel: 75,
      tempLevel: 45,
      activityLevel: 60,
      audioLevel: 35,
      nutrients: 80,
      isRestingCycle: false,
    },
    10,
  ).state;
}
console.log(`Hour 12 (Healthy Sprout): stage=${doomedPlant.growthStage}, health=${doomedPlant.health.toFixed(1)}`);

// Now subject to extreme neglect
for (let hour = 13; hour <= 40; hour++) {
  for (let step = 0; step < 6; step++) {
    const ts = START_TS + ((hour - 1) * 60 + (step + 1) * 10) * 60 * 1000;
    const res = stepSimulation(
      doomedPlant,
      SUN_MOSS,
      {
        timestamp: ts,
        source: 'observed',
        lightLevel: 5,
        tempLevel: 98,
        activityLevel: 0,
        audioLevel: 95,
        nutrients: 0,
        isRestingCycle: false,
      },
      10,
    );
    doomedPlant = res.state;
    for (const ev of res.events) {
      console.log(`  [Hour ${hour}] Event: ${ev.type}`);
    }
    if (doomedPlant.healthStatus === 'dead') break;
  }

  console.log(
    `Hour ${hour} | health=${doomedPlant.health.toFixed(1).padStart(5)} (${doomedPlant.healthStatus.padEnd(7)}) | ` +
      `energy=${doomedPlant.internalEnergy.toFixed(1).padStart(5)} | action=${doomedPlant.lastAction}`,
  );
  if (doomedPlant.healthStatus === 'dead') break;
}
