/**
 * Clamps a number between min and max (inclusive).
 */
export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Exponential Moving Average (EMA) to smooth short-term environmental spikes.
 */
export function ema(previous: number, current: number, alpha: number): number {
  const safeAlpha = clamp(alpha, 0, 1);
  return previous * (1 - safeAlpha) + current * safeAlpha;
}

/**
 * Gaussian suitability curve returning a score in (0, 1].
 * Returns 1 when actual === ideal, and decays smoothly based on tolerance.
 */
export function gaussianSuitability(
  actual: number,
  ideal: number,
  tolerance: number,
): number {
  const safeTolerance = Math.max(tolerance, 1);
  const diff = actual - ideal;
  return Math.exp(-(diff * diff) / (2 * safeTolerance * safeTolerance));
}

/**
 * Ornstein-Uhlenbeck mean-reverting stochastic step for micro-climate fluctuations.
 */
export function ornsteinUhlenbeckStep(
  current: number,
  mean: number,
  theta: number,
  sigma: number,
  dtHours: number,
  normalNoise: number,
): number {
  const drift = theta * (mean - current) * dtHours;
  const diffusion = sigma * Math.sqrt(Math.max(dtHours, 0)) * normalNoise;
  return clamp(current + drift + diffusion, 0, 100);
}
