# AGENTS.md — Floragen

Guide for AI agents working on or integrating **Floragen** (`floragen`), a headless, deterministic Digital Terrarium simulation engine.

## 1. Architecture & Strict Constraints
- **Pure TypeScript, Zero Runtime Dependencies:** Never import DOM APIs (`window`, `document`), Node built-ins (`fs`, `path`, `os`), React, Three.js, or Electron/Tauri APIs inside `src/`.
- **Pure & Deterministic Core:** `stepSimulation()`, `simulateOffline()`, and `applyCareAction()` are pure functions. Never use `Math.random()` or `Date.now()` inside `src/`. Always accept timestamps explicitly and advance `PlantState.rngState` via `src/core/rng.ts`.
- **Centralized Tuning:** All simulation thresholds and balance constants live in [src/core/constants.ts](src/core/constants.ts). Do not introduce magic numbers in `src/simulation/`.
- **Source of Truth:** Read [docs/SPEC.md](docs/SPEC.md) before modifying data models, FSM rules, physiology formulas, or mutation logic.

## 2. Project Structure
- `src/types/index.ts` — All public interfaces (`SeedSpecies`, `PlantMorphology`, `RawSystemMetrics`, `EnvironmentSnapshot`, `PlantState`, `SimulationEvent`, `CareAction`).
- `src/core/constants.ts` — Centralized thresholds and tuning constants.
- `src/core/rng.ts` — Deterministic Mulberry32 PRNG (`createSeededRng`, `nextRngFloat`, `nextRngNormal`).
- `src/core/math.ts` — Math utilities (`clamp`, `ema`, `gaussianSuitability`, `ornsteinUhlenbeckStep`).
- `src/simulation/environment.ts` — `mapSystemMetricsToEnvironment`, OU + EMA smoothing, Gaussian suitability + Liebig's Law, morphology light boost, nighttime resting light exemption.
- `src/simulation/fsm.ts` — `GrowthStage` (`seed → sprout → growing → flowering → mature`) and `HealthStatus` (with hysteresis).
- `src/simulation/events.ts` — Shared `collectTransitionEvents` for lifecycle and health state transitions.
- `src/simulation/agency.ts` — Action selection (`survival > rest > conserve > reproduce > grow`).
- `src/simulation/physiology.ts` — Source-Sink Energy allocation, `fatigue`, `health`, morphology stem/canopy effects.
- `src/simulation/growth.ts` — Logistic Growth (S-curve), power-curve suitability, GDD accumulation.
- `src/simulation/adaptation.ts` — `updateMemoryAndAdaptation` (PlantMemory + Phenotypic Plasticity).
- `src/simulation/care.ts` — `applyCareAction` (optional user care actions).
- `src/simulation/engine.ts` — Orchestrator Public API (`createPlant`, `stepSimulation`, `simulateOffline`).
- `src/species/` — Isolated Seed/Species module: `presets.ts` (`SUN_MOSS`, `NIGHT_FERN`), `registry.ts` (`createSpeciesRegistry`, `defaultSpeciesRegistry`), `genetics.ts` (`mutateSpecies`).
- `src/index.ts` — Package entry point.

## 3. Integration Guide (For AI Agents Building Consumer Apps)
When integrating `floragen` into a React, Electron, Tauri, or Node app:
1. **Plant a Seed:**
   ```ts
   import { SUN_MOSS, createPlant } from 'floragen';
   const plant = createPlant(SUN_MOSS, { id: 'p1', seed: 12345, plantedAt: Date.now() });
   ```
2. **Feed Environment (Every 5–10 minutes):**
   - Collect raw OS/browser metrics into `RawSystemMetrics` and convert with `mapSystemMetricsToEnvironment(raw, Date.now())`, OR construct `EnvironmentSnapshot` directly.
   - Call `const { state, events } = stepSimulation(plant, species, env, 10);`.
3. **Handle Offline Catch-up:**
   - Persist `PlantState` and `SeedSpecies` as plain JSON.
   - On app reopen, call `simulateOffline(savedPlant, species, savedPlant.lastUpdatedAt, Date.now(), envEstimator)`.
4. **Render the Plant (UI / Three.js / SVG):**
   - Use `plant.growthStage` + `plant.growthProgress` (`0–100`) for size/stage.
   - Use `plant.turgor` (`0–100`) for stem/leaf droop and `plant.healthStatus` for color.
   - Use `species.morphology` (`stemStyle`, `leafShape`, `leafHue`, `flowerHue`, `branchingFactor`, `stemThickness`) + `plant.personality.seed` for procedural uniqueness.
5. **Multi-Generation Lineage:**
   - Listen for `seed_produced` or `emergency_seed_produced` in `events` and read `event.details.offspringSpecies` to plant the next generation.
6. **Optional User Care:**
   - Call `applyCareAction(plant, 'water' | 'fertilize' | 'super_fertilize', Date.now())`.

## 4. Verification Commands
- `npm run typecheck` — TypeScript type checking.
- `npm run build` — Compile to `dist/`.
- `npm test` — Run Vitest unit tests (`tests/engine.test.ts`).
- `npm run example` — Run 24h CLI simulation (`examples/simulate-day.ts`).
