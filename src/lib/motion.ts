import { useEffect, useState } from "react";

/* -------------------------------------------------------------------------- */
/*  Spring presets                                                            */
/* -------------------------------------------------------------------------- */

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

/**
 * Everything that moves uses one of these. No durations, no linear easing:
 * a movement is a mass being pulled towards a target, so it can be grabbed or
 * reversed mid-flight and keeps its velocity.
 */
export const SPRING = {
  /** General UI: panels, buttons, small reveals. */
  ui: { stiffness: 170, damping: 26, mass: 1 },
  /** Camera moves and anything carrying the eye. */
  camera: { stiffness: 120, damping: 20, mass: 1 },
  /** Slightly bouncier, for small confirmations only. */
  confirm: { stiffness: 220, damping: 14, mass: 1 },
  /** Heavier, for large surfaces like the mobile sheet. */
  sheet: { stiffness: 240, damping: 30, mass: 1 },
} satisfies Record<string, SpringConfig>;

export interface SpringState {
  value: number;
  velocity: number;
  /** Where the spring is heading. `stepSpring` accepts it as an argument so a
   *  value can be driven without owning a target, but callers that keep one
   *  (a scroll value, a hover flag) store it here. */
  target: number;
}

export function createSpringState(value = 0, target = value): SpringState {
  return { value, velocity: 0, target };
}

/**
 * Advance a spring one frame. Sub-stepped so a long frame (a slow tab, a heavy
 * scene) cannot blow the integrator up.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  dt: number,
  config: SpringConfig,
): SpringState {
  const step = Math.min(dt, 1 / 20);
  const substeps = Math.max(1, Math.min(6, Math.ceil(step / 0.008)));
  const h = step / substeps;

  for (let i = 0; i < substeps; i += 1) {
    const accel =
      (-config.stiffness * (state.value - target) - config.damping * state.velocity) /
      config.mass;
    state.velocity += accel * h;
    state.value += state.velocity * h;
  }

  if (Math.abs(state.value - target) < 0.0005 && Math.abs(state.velocity) < 0.0005) {
    state.value = target;
    state.velocity = 0;
  }

  return state;
}

/* -------------------------------------------------------------------------- */
/*  Small maths                                                               */
/* -------------------------------------------------------------------------- */

export const clamp = (value: number, min = 0, max = 1): number =>
  value < min ? min : value > max ? max : value;

/**
 * True once a spring has come to rest with nothing left to do. `stepSpring`
 * snaps to the target when it is within tolerance, so an at-rest spring reads
 * exactly equal to its target — which is what lets a render loop stop instead
 * of drawing the same frame at 60 Hz forever.
 */
export function springSettled(state: SpringState): boolean {
  return state.value === state.target && state.velocity === 0;
}

export const clamp01 = (value: number): number => clamp(value, 0, 1);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function invlerp(value: number, from: number, to: number): number {
  if (to === from) return 0;
  return clamp01((value - from) / (to - from));
}

/** Smooth 0→1 ramp used for scroll stages. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = invlerp(x, edge0, edge1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/* -------------------------------------------------------------------------- */
/*  Reduced motion                                                            */
/* -------------------------------------------------------------------------- */

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia(REDUCE_QUERY).matches;
}

/** Reactive reduced-motion flag, so a change mid-session is honoured. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia(REDUCE_QUERY);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

/** Reactive media query, for layout decisions that change behaviour. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const list = window.matchMedia(query);
    const onChange = () => setMatches(list.matches);
    onChange();
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

/**
 * A mutable number that spring-drives itself towards a target on every frame.
 * Used where a value is read by the render loop rather than by React.
 */
export function createSpringRef(value = 0) {
  const state = createSpringState(value);
  return {
    state,
    get value() {
      return state.value;
    },
    set value(next: number) {
      state.value = next;
      state.velocity = 0;
      state.target = next;
    },
    get target() {
      return state.target;
    },
    set target(next: number) {
      state.target = next;
    },
    /** Called from a frame loop. Returns the current value. */
    tick(dt: number, config: SpringConfig = SPRING.ui) {
      stepSpring(state, state.target, dt, config);
      return state.value;
    },
  };
}

export type SpringRef = ReturnType<typeof createSpringRef>;
