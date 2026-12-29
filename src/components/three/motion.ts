function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function smootherstep(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * C2-continuous camera flight easing curve blending Ken Perlin smootherstep
 * with easeInOutCubic for a gentle takeoff, brisk cruise, and cushioned landing.
 */
export function cinematicEase(t: number): number {
  const x = clamp(t, 0, 1);
  return 0.65 * smootherstep(x) + 0.35 * easeInOutCubic(x);
}

/**
 * Distance-scaled cinematic flight duration (in seconds) between two normalized
 * journey progress points in [0, 1].
 */
export function flightDuration(from: number, to: number): number {
  const dist = Math.abs(to - from);
  if (dist < 1e-4) return 0;
  return clamp(1.35 + dist * 3.1, 1.5, 3.9);
}

/**
 * Critically-damped exponential approach for silky frame-rate-independent scroll inertia.
 */
export function dampProgress(
  current: number,
  target: number,
  dtSec: number,
  lambda = 7.5,
): number {
  if (Math.abs(target - current) < 1e-4) return target;
  const dt = clamp(dtSec, 0, 0.1);
  const next = current + (target - current) * (1 - Math.exp(-lambda * dt));
  return Math.abs(target - next) < 1e-4 ? target : next;
}

/**
 * Subtle speed-linked FOV breathing (capped at +2.6 deg) to sell forward momentum
 * during camera glides without distorting geometry.
 */
export function dynamicFov(baseFov: number, progressVelocity: number): number {
  return baseFov + Math.min(2.6, Math.abs(progressVelocity) * 7.5);
}
