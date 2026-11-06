/**
 * The idle turn, in radians per second.
 *
 * A hero slot lasts thirty seconds. At 0.22 rad/s the device completes a full
 * revolution (360° in about 28.6s) just before the swap, so it shows its face,
 * its profile and its back at an unhurried pace. The earlier 0.36 rad/s was
 * quick enough to read as a turntable rather than a considered look at the
 * object.
 *
 * One number for both stages: `HeroCamera` integrates it into its own azimuth,
 * and the standalone viewer used by the scanned models takes radians per second
 * directly. Keeping them equal is what makes the hero turn at the same speed
 * whichever device is on it.
 */
export const IDLE_SPIN = 0.22;

/**
 * The one camera angle every device on the home page is shown from.
 *
 * Scans carry their own `view` — the buds and the keyboard face front-left,
 * the Magic Mouse faces the other way — so swapping between them used to cut
 * the camera as well as the model. A shared angle means the next device is
 * already tilted like the one leaving, and the crossfade reads as one object
 * changing instead of two clips. `pitch` is elevation; the hero's polar is
 * measured from +Y.
 */
export const HERO_VIEW = { yaw: -0.55, pitch: 0.42 };

export type StageView = { yaw: number; pitch: number };
