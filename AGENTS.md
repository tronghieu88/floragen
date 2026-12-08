# AGENTS.md — Floragen

Guide for AI agents working on **Floragen** (`floragen`), a headless Digital Terrarium simulation engine.

## 1. Architecture & Constraints
- **Pure TypeScript, Zero Runtime Dependencies:** Never import DOM APIs (`window`, `document`), Node built-ins (`fs`, `path`, `os`), React, Three.js, or Electron/Tauri APIs inside `src/`.
- **Deterministic Simulation:** Never use `Math.random()` or `Date.now()` inside core simulation logic. Always accept timestamps explicitly and use the project's Seeded RNG (`src/core/`).
- **Source of Truth:** Read [docs/SPEC.md](docs/SPEC.md) before modifying data models, FSM rules, physiology formulas, or offline simulation behavior.

## 2. Project Structure
- `src/types/` — Data models (`SeedSpecies`, `PlantState`, `EnvironmentSnapshot`, `SimulationEvent`).
- `src/core/` — Seeded RNG and math utilities (EMA, Gaussian, clamp).
- `src/simulation/` — Physiology (`health`, `internalEnergy`, `fatigue`), FSM (`GrowthStage`, `HealthStatus` with hysteresis), Agency, Growth, and Offline simulation.
- `src/presets/` — Built-in sample `SeedSpecies` presets.
- `src/index.ts` — Public API exports.
- `tests/` — Vitest unit tests.
- `examples/` — CLI text-based simulation scripts.

## 3. Commands
- `npm run typecheck` — Run TypeScript type checking.
- `npm run build` — Compile to `dist/`.
- `npm test` — Run Vitest unit tests.
- `npm run example` — Run the CLI simulation example with `tsx`.
