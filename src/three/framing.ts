import { Vector3 } from "three";
import { shapeHalfExtent } from "@/lib/part-shape";
import type { Device } from "@/lib/devices";

/**
 * The part data is in millimetres because those are the real dimensions, and
 * the model is drawn inside a group scaled by this factor. Every camera
 * distance must be expressed in *scene* units, i.e. millimetres × MODEL_SCALE:
 * mixing the two puts the camera ten times too far away and the device becomes
 * a speck in the middle of an empty box.
 */
export const MODEL_SCALE = 0.1;

/** Default viewing direction, shared by the hero and the explorer. */
export const HOME_DIRECTION = new Vector3(1.15, 0.78, 1.6).normalize();

/**
 * Field of view and fit margin per rig, in one place so the stages and the
 * verification harness cannot drift apart. The margin is the inverse of how
 * much of the frame the device fills: the hero fills most of the model column,
 * the explorer a little more, the library card less.
 */
export const FRAMING: Record<
  "hero" | "explorer" | "card",
  { fov: number; margin: number }
> = {
  // 1.06 framed the drive at about 82% of its column at the resting angle. The
  // hero turns, and a 40 mm drive is at its widest across the frame when it is
  // side-on: the margin that keeps the cap inside the column through a whole
  // turn, and through a drag to any polar, is 1.02. Anything tighter cuts the
  // end off at some angle — the sweep in mouse-render.mjs is the measurement.
  hero: { fov: 34, margin: 1.02 },
  explorer: { fov: 32, margin: 1.02 },
  card: { fov: 30, margin: 1.2 },
};

/**
 * Distance from the origin to the furthest corner of a part's box. Taking the
 * furthest *corner* rather than `|centre| + |half|` keeps the sphere tight
 * enough to frame the drive properly instead of leaving a wide margin.
 */
function furthestCorner(
  position: readonly [number, number, number],
  half: readonly [number, number, number],
  offset: readonly [number, number, number] = [0, 0, 0],
): number {
  let best = 0;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        best = Math.max(
          best,
          Math.hypot(
            position[0] + offset[0] + sx * half[0],
            position[1] + offset[1] + sy * half[1],
            position[2] + offset[2] + sz * half[2],
          ),
        );
      }
    }
  }
  return best;
}

export interface DeviceFraming {
  /** Bounding-sphere radius of the assembled device, in scene units. */
  assembled: number;
  /** Bounding-sphere radius once every part sits at the end of its vector. */
  exploded: number;
}

/**
 * Derives both radii from the part data, so a device added to the library is
 * framed correctly without touching any camera code. This is a bound, not a
 * measurement: it never underestimates, so a fitted sphere can never clip.
 */
export function deviceFraming(device: Device): DeviceFraming {
  const [l, h, w] = device.envelope;
  const envelope = Math.hypot(l, h, w) / 2;

  let assembled = 0;
  let exploded = 0;
  for (const part of device.parts) {
    const half = shapeHalfExtent(part.shape);
    assembled = Math.max(assembled, furthestCorner(part.position, half));
    exploded = Math.max(exploded, furthestCorner(part.position, half, part.explode));
  }

  return {
    assembled: Math.max(assembled, envelope) * MODEL_SCALE,
    exploded: Math.max(exploded, envelope) * MODEL_SCALE,
  };
}

/**
 * The distance at which a sphere of `radius` fits the frustum of a perspective
 * camera, honouring the real aspect ratio. A narrow viewport is taller than it
 * is wide, so the horizontal field of view becomes the binding constraint —
 * which is exactly the case a fixed distance multiplier gets wrong.
 */
export function fitDistance(
  radius: number,
  fovDeg: number,
  aspect: number,
  margin = 1.08,
): number {
  const vHalf = (fovDeg * Math.PI) / 360;
  const hHalf = Math.atan(Math.tan(vHalf) * Math.max(aspect, 0.2));
  return Math.max(radius / Math.sin(vHalf), radius / Math.sin(hHalf)) * margin;
}
