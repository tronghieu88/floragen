# Floragen

**Floragen** is a headless, deterministic Digital Terrarium simulation engine written in pure TypeScript with zero runtime dependencies.

It models virtual plant lifecycles driven by environmental snapshots (mapped from a computer's hardware metrics and user activity habits), designed to run anywhere: Node.js, Browser, Electron, or Tauri.

## Key Features
- **Headless & Platform-Agnostic:** Pure TypeScript; no DOM, Node `fs`, or UI framework dependencies.
- **Deterministic Simulation:** Uses a persistent `SeededRng` (`rngState` in `PlantState`) for reproducible runs and testing.
- **Environmental Processing:**
  - `RawSystemMetrics` → `EnvironmentSnapshot` mapper (`mapSystemMetricsToEnvironment`).
  - **Ornstein-Uhlenbeck** micro-climate fluctuations + **EMA** smoothing.
  - **Liebig's Law of the Minimum** (limiting factor bottleneck).
- **Biological Lifecycle & Physiology:**
  - `GrowthStage`: `seed` → `sprout` → `growing` → `flowering` → `mature` (with **Logistic Growth** & **GDD** germination).
  - `HealthStatus`: `healthy` | `normal` | `stressed` | `wilting` | `dead` (with hysteresis).
  - **Source-Sink Energy Allocation**, `fatigue`, and `turgor` pressure.
  - **Memory & Phenotypic Plasticity** (`adaptedTempOffset`, `adaptedLightOffset`) + **Genetic Mutation** on seed production.
  - **Offline Simulation** (`simulateOffline`) in fixed timesteps and optional **Human Care Actions** (`applyCareAction`).

## Quick Start

```typescript
import {
  SUN_MOSS,
  createPlant,
  stepSimulation,
  applyCareAction,
  mapSystemMetricsToEnvironment,
} from 'floragen';

const now = Date.now();
let plant = createPlant(SUN_MOSS, { id: 'my-moss', seed: 42, plantedAt: now });

const env = mapSystemMetricsToEnvironment(
  { cpuUsage: 45, memoryUsage: 50, freeDiskPercent: 60, screenBrightness: 75 },
  now + 600_000,
);

const step = stepSimulation(plant, SUN_MOSS, env, 10);
plant = step.state;

// Optional human care
const cared = applyCareAction(plant, 'water', now + 600_000);
plant = cared.state;
```

## Documentation
- [Technical Specification](docs/SPEC.md)
- [AI Agent Guide](AGENTS.md)

## Development & Scripts
```bash
npm install
npm run typecheck
npm run build
npm test
npm run example
```

Additional CLI scenario scripts:
- `npx tsx examples/simulate-heat-stress.ts` — 24h heat stress response
- `npx tsx examples/simulate-recovery.ts` — 48h stress & recovery cycle
- `npx tsx examples/simulate-isolation.ts` — Isolated Day / Night / Rest scenarios
- `npx tsx examples/simulate-extreme.ts` — Adaptation, mutation, wilting & death
- `npx tsx examples/simulate-generations.ts` — 4-generation lineage simulation
- `npx tsx examples/simulate-selection.ts` — Multi-variant selection pressure test
