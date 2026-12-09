/**
 * Deterministic Seeded PRNG (Mulberry32).
 * Ensures reproducible simulation results without using Math.random().
 */
export interface SeededRng {
  /** Returns a float in [0, 1) */
  next(): number;
  /** Returns a float in [min, max) */
  range(min: number, max: number): number;
}

export function createSeededRng(seed: number): SeededRng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const range = (min: number, max: number): number => {
    return min + next() * (max - min);
  };

  return { next, range };
}

/**
 * Functional Mulberry32 step for persisting rngState inside PlantState.
 */
export function nextRngFloat(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

/**
 * Box-Muller transform returning a standard normal N(0, 1) sample.
 */
export function nextRngNormal(state: number): { value: number; nextState: number } {
  const u1 = nextRngFloat(state);
  const u2 = nextRngFloat(u1.nextState);
  const safeU1 = Math.max(u1.value, 1e-10);
  const value = Math.sqrt(-2 * Math.log(safeU1)) * Math.cos(2 * Math.PI * u2.value);
  return { value, nextState: u2.nextState };
}
