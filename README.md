# Floragen

**Floragen** is a headless, deterministic Digital Terrarium simulation engine written in pure TypeScript with zero runtime dependencies.

It models virtual plant lifecycles driven by environmental snapshots (mapped from system metrics and activity habits).

---

## 1. Design Philosophy

- **Headless & Platform-Agnostic:** Pure TypeScript; no DOM (`window`, `document`), Node `fs`, or UI framework dependencies in `src/`.
- **Pure & Deterministic:** `stepSimulation()`, `simulateOffline()`, and `applyCareAction()` are pure functions. Randomness uses a persistent `SeededRng` (`rngState` stored in `PlantState`) instead of `Math.random()` or `Date.now()`.
- **Clean Data Layering:**
  ```text
  RawSystemMetrics (CPU, RAM, Disk, Brightness...)
        │  mapSystemMetricsToEnvironment()
        ▼
  EnvironmentSnapshot (light, temp, activity, audio, nutrients, isRestingCycle)
        │  stepSimulation(plant, species, env, dtMinutes)
        ▼
  { state: PlantState, events: SimulationEvent[] }
  ```

---

## 2. Core Biological & Algorithmic Mechanics

All tuning thresholds and balance constants are centralized in [src/core/constants.ts](src/core/constants.ts).

| Domain | Mechanism / Algorithm | Role in Simulation |
|---|---|---|
| **Environment** | **Ornstein-Uhlenbeck (OU)** | Generates natural micro-climate fluctuations around measured light and temperature. |
| **Environment** | **EMA Smoothing** | Smooths short-term spikes (e.g. brief CPU bursts). |
| **Environment** | **Gaussian + Liebig's Law** | Scores suitability per factor; bottlenecks overall score when `light`, `temp`, or `nutrients` falls below `0.65`. |
| **Lifecycle** | **FSM + GDD + Logistic Growth** | `seed` → `sprout` (progress + **GDD** thermal time) → `growing` → `flowering` (`70%`) → `mature` (`85%`). S-curve growth with `suitability^1.5` response. |
| **Health** | **Hysteresis + Turgor** | `healthy` (`>=75`), `normal` (`>=50`), `stressed` (`25–49`, 30% growth), `wilting` (enters `<25`, exits `>=40`, 0% growth), `dead` (`0`). `turgor` (`0–100`) drives stem/leaf rigidity for UI. |
| **Energy** | **Source-Sink Allocation** | Separates `energySource`, `maintenanceSink`, and `actionSink` (`grow`/`reproduce`). Energy acts as a buffer before `health` drains. |
| **Agency** | **Rule-based Priority** | Selects behavior in strict order: `survival` > `rest` > `conserve` > `reproduce` > `grow`. |
| **Adaptation** | **Memory & Phenotypic Plasticity** | Tracks stress hours and gradually shifts `adaptedTempOffset` and `adaptedLightOffset` (`±15`) to match the host environment. |
| **Genetics** | **Gaussian Mutation + Trade-offs** | On `seed_produced` / `emergency_seed_produced`, mutates physiological and `PlantMorphology` traits with biological trade-offs (`tolerance` vs `baseGrowthRate` vs `nutrientDemand`). |
| **Morphology** | **Morphology ↔ Physiology** | Wider canopy (`branchingFactor`) boosts light capture at a small maintenance cost; thicker stems (`stemThickness`) mitigate stress drain. |

---

## 3. Quick Start

```typescript
import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  applyCareAction,
  mapSystemMetricsToEnvironment,
} from 'floragen';

const now = Date.now();
let plant = createPlant(SUN_MOSS, {
  id: 'my-moss-01',
  seed: 42,
  plantedAt: now,
});

const env = mapSystemMetricsToEnvironment(
  {
    cpuUsage: 45,
    memoryUsage: 50,
    freeDiskPercent: 60,
    screenBrightness: 75,
    inputActivityRate: 65,
    audioOutputLevel: 25,
    isIdle: false,
  },
  now + 10 * 60 * 1000,
);

const { state, events } = stepSimulation(plant, SUN_MOSS, env, 10);
plant = state;

// Optional human care
const cared = applyCareAction(plant, 'water', now + 10 * 60 * 1000);
plant = cared.state;
```

---

## 4. Development & Scripts

```bash
npm install
npm run typecheck   # TypeScript strict type checking
npm run build       # Compile to dist/
npm test            # Run Vitest unit tests
npm run example     # Run 24h CLI simulation
```

Additional CLI scenario scripts in `examples/`:
- `npx tsx examples/simulate-heat-stress.ts` — 24h heat stress response
- `npx tsx examples/simulate-recovery.ts` — Mild / Moderate / Severe recovery matrix
- `npx tsx examples/simulate-isolation.ts` — Isolated Day / Night / Rest scenarios
- `npx tsx examples/simulate-extreme.ts` — Adaptation, mutation, wilting & death
- `npx tsx examples/simulate-generations.ts` — 4-generation lineage simulation
- `npx tsx examples/simulate-selection.ts` — Multi-variant selection pressure test

---

## 5. Documentation
- [Technical Specification](docs/SPEC.md)
- [AI Agent Guide](AGENTS.md)
- [Vietnamese README](README.vi.md)
