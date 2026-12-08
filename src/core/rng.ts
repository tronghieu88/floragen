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
