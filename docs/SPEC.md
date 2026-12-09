# Floragen — Technical Specification (Current Implementation)

> **Purpose:** Authoritative technical specification for `floragen`, a pure TypeScript, headless, deterministic Digital Terrarium simulation engine.

---

## 1. Core Philosophy
1. **Headless & Platform-Agnostic:** Pure TypeScript, zero runtime dependencies. No DOM, Node `fs`, React, Three.js, or Electron/Tauri APIs in `src/`.
2. **Pure & Deterministic:** `stepSimulation()`, `simulateOffline()`, and `applyCareAction()` are pure functions. All randomness uses a persistent `rngState` (Mulberry32 + Box-Muller) stored inside `PlantState`.
3. **Separation of Concerns:** Raw OS/hardware metrics (`RawSystemMetrics`) are decoupled from normalized biological environments (`EnvironmentSnapshot`) via `mapSystemMetricsToEnvironment()`.

---

## 2. Public Data Models (`src/types/index.ts`)
- **`GrowthStage`:** `'seed' | 'sprout' | 'growing' | 'flowering' | 'mature'` (never regresses when sick).
- **`HealthStatus`:** `'healthy' | 'normal' | 'stressed' | 'wilting' | 'dead'` (derived from `health` with hysteresis).
- **`PlantAction`:** `'survival' | 'rest' | 'conserve' | 'grow' | 'reproduce'`.
- **`CareAction`:** `'water' | 'fertilize' | 'super_fertilize'`.
- **`SeedSpecies`:** Biological traits (`idealLight`, `idealTemp`, `idealActivity`, `idealAudio`, `nutrientDemand`, `tolerance`, `recoveryRate`, `restNeed`, `isNocturnal`, `baseGrowthRate`, `maxLifespanHours`, `seedYield`, `adaptationRate`, `supportsEmergencySeed`) + optional `PlantMorphology` (`stemStyle`, `leafShape`, `leafHue`, `flowerHue`, `branchingFactor`, `stemThickness`).
- **`PlantState`:** Individual state including `personality`, `memory`, `adaptation`, `survival`, `ageHours`, `rngState`, `accumulatedGdd`, `growthStage`, `healthStatus`, `growthProgress`, `health`, `internalEnergy`, `fatigue`, `turgor`, `seedsProduced`, `lastAction`, and `smoothedEnv`.
- **`SimulationEvent`:** Structured events: `'germinated'`, `'flowered'`, `'growth_stage_changed'`, `'health_changed'`, `'stress_started'`, `'stress_ended'`, `'wilting_started'`, `'recovered'`, `'seed_produced'`, `'emergency_seed_produced'`, `'died'`.

---

## 3. Core Algorithms
All tuning thresholds are centralized in `src/core/constants.ts`.

### 3.1. Environment Processing (`src/simulation/environment.ts`)
- **Ornstein-Uhlenbeck (OU) Micro-climate:** Mean-reverting stochastic fluctuations on `lightLevel` and `tempLevel` driven by `nextRngNormal(rngState)`.
- **EMA Smoothing:** Smooths short-term spikes using `alpha = clamp(0.1 + sensitivity * 0.35, 0.1, 0.45)`.
- **Gaussian Suitability & Liebig's Law:** Evaluates each factor via Gaussian bell curves (with `branchingFactor` boosting light capture). If `min(light, temp, nutrients) < 0.65`, `overall` is bottlenecked by `minCoreFactor * 1.15`.

### 3.2. FSM & Hysteresis (`src/simulation/fsm.ts`)
- **GrowthStage:** `seed` → `sprout` (`growthProgress >= 5` AND `accumulatedGdd >= 10`) → `growing` (`>= 25`) → `flowering` (`>= 70`) → `mature` (`>= 85`).
- **HealthStatus:** `healthy` (`>= 75`), `normal` (`>= 50`), `stressed` (`25–49`), `wilting` (enters `< 25`, exits only when `>= 40`), `dead` (`<= 0` or `ageHours >= maxLifespanHours`).

### 3.3. Physiology & Source-Sink Energy (`src/simulation/physiology.ts`)
- **Energy as Buffer:** Adverse environments drain `internalEnergy` and increase `fatigue` first; `health` drains directly only when `internalEnergy <= 0` or `suitability < 0.25`.
- **Source-Sink Allocation:** Separates `energySource` (from `suitability >= 0.55`), `maintenanceSink` (base metabolism + `canopyCost` from `branchingFactor` + stress drain mitigated by `stemThickness`), and `actionSink` (`grow`/`reproduce`).
- **Turgor Pressure:** `turgor = clamp(health * 0.65 + internalEnergy * 0.35, 0, 100)`.
- **Offline Factor:** Environments with `source === 'estimated'` apply `0.6x` decay.

### 3.4. Growth, GDD & Variance (`src/simulation/growth.ts`)
- **Logistic Growth (S-curve):** Peaks at 50% progress and tapers near 0% and 100%.
- **Suitability Response:** Power curve `suitabilityOverall ** 1.5`; `stressed` grows at `30%`, `wilting`/`dead`/`rest`/`survival` at `0%`.
- **Biological Variance:** `0.9x–1.1x` per step from `rngState`.
- **GDD:** Accumulates thermal time while `growthStage === 'seed'` based on proximity to `idealTemp`.

### 3.5. Memory, Phenotypic Plasticity & Genetic Mutation (`src/simulation/engine.ts`)
- **Memory & Adaptation:** Tracks `heatStressHours`, `coldStressHours`, `darkStressHours`, `thrivingStreakHours`; gradually shifts `adaptedTempOffset` and `adaptedLightOffset` within `[-15, 15]`.
- **Multi-Trait Gaussian Mutation:** On `seed_produced` and `emergency_seed_produced`, generates `offspringSpecies` with Gaussian mutations across `idealTemp`, `idealLight`, `tolerance`, `baseGrowthRate`, `restNeed`, `morphology`, and a `2%` chance to flip `isNocturnal`, enforcing biological trade-offs (`tolerance` vs `baseGrowthRate` vs `nutrientDemand`).

---

## 4. Public API (`src/index.ts`)
- `createPlant(species, options)`
- `stepSimulation(plant, species, env, dtMinutes)`
- `simulateOffline(plant, species, fromTimestamp, toTimestamp, envEstimator, stepMinutes = 10)`
- `applyCareAction(plant, careType, timestamp)`
- `mapSystemMetricsToEnvironment(raw, timestamp)`
- Built-in presets: `SUN_MOSS`, `NIGHT_FERN`, `BUILTIN_SPECIES`
