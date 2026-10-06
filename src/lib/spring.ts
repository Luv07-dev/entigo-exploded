/**
 * One spring per animated value. Critically damped by default, lightly
 * underdamped for small confirmation moments. Interruptible: calling start()
 * while the spring is running resets the target and keeps velocity.
 */
export interface SpringState {
  value: number;
  velocity: number;
}

export interface SpringConfig {
  /** Spring constant. Higher = tighter. */
  stiffness: number;
  /** Damping coefficient. Higher = less bounce. */
  damping: number;
  /** Mass. Lower = more responsive. */
  mass: number;
}

const DEFAULT_UI = { stiffness: 170, damping: 26, mass: 1 };
const CAMERA = { stiffness: 120, damping: 20, mass: 1 };
const BOUNCY = { stiffness: 170, damping: 14, mass: 1 };

export function springState(config: SpringConfig = DEFAULT_UI): SpringState {
  return { value: 0, velocity: 0 };
}

export function springStep(
  state: SpringState,
  target: number,
  dt: number,
  config: SpringConfig = DEFAULT_UI,
): number {
  // Piecewise integration with a clamped step so a background tab doesn't
  // blow up the simulation on resume.
  const clamped = Math.min(dt, 0.05);
  const { stiffness, damping, mass } = config;

  const force = (target - state.value) * stiffness;
  const dampingForce = -damping * state.velocity;
  const acceleration = (force + dampingForce) / mass;

  state.velocity += acceleration * clamped;
  state.value += state.velocity * clamped;
  return state.value;
}

/**
 * Run a spring to completion and invoke `onSettled` exactly once.
 * Returns a stop handle.
 */
export function springSettle(
  initial: number,
  target: number,
  config: SpringConfig,
  dt: number,
  onSettled: () => void,
): () => void {
  const state = springState(config);
  state.value = initial;
  let stopped = false;
  let last = performance.now();

  const loop = () => {
    const now = performance.now();
    const delta = Math.min((now - last) / 1000, 0.05);
    last = now;

    const previous = state.value;
    springStep(state, target, delta, config);

    const epsilon = Math.abs(target - previous) + Math.abs(state.velocity);
    if (epsilon < 0.0008) {
      state.value = target;
      state.velocity = 0;
      if (!stopped) {
        stopped = true;
        onSettled();
      }
      return;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  return () => {
    stopped = true;
  };
}

/**
 * Compute the implied rest value and velocity of a spring after it has been
 * dragged 1:1 and released at `releaseValue` with `releaseVelocity`.
 * Used to rubber-band past the edges and settle back.
 */
export function releaseSettle(
  config: SpringConfig,
  value: number,
  velocity: number,
  lower: number,
  upper: number,
): { value: number; velocity: number } {
  // Push past the limit with the current velocity, then let the spring bring
  // it back. The rigid bounds here are approximate; the viewer clamps the
  // final target anyway.
  let v = value;
  let vel = velocity;
  const dt = 0.016;

  for (let i = 0; i < 60; i++) {
    if (v > upper) {
      vel = Math.min(0, vel);
      v = upper + (v - upper) * 0.5;
    } else if (v < lower) {
      vel = Math.max(0, vel);
      v = lower + (v - lower) * 0.5;
    }
    const force = (v > upper ? upper : v < lower ? lower : v) - v;
    vel += (force * config.stiffness - config.damping * vel) / config.mass * dt;
    v += vel * dt;
    if (Math.abs(vel) < 0.02 && v >= lower && v <= upper) {
      return { value: v, velocity: vel };
    }
  }
  return { value: Math.max(lower, Math.min(upper, v)), velocity: vel };
}

export const springUI = DEFAULT_UI;
export const springCamera = CAMERA;
export const springBouncy = BOUNCY;
