# Floragen

**Floragen** is a headless, deterministic Digital Terrarium simulation engine written in pure TypeScript.

It models virtual plant lifecycles driven by environmental snapshots (e.g., mapped from a user's computer hardware metrics and activity habits), supporting physiology (`health`, `internalEnergy`, `fatigue`), finite-state lifecycle management, rule-based agency, and timestep-based offline simulation.

## Documentation
- [Technical Specification (v2)](docs/SPEC.md)
- [AI Agent Guide](AGENTS.md)

## Development
```bash
npm install
npm run typecheck
npm test
npm run example
```
