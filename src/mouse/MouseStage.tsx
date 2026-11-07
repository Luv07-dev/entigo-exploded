import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { LogoLoader } from "@/components/LogoLoader";
import { CalloutChip, CalloutDot, CalloutLeader } from "@/three/Callout";
import { StageZoomControls } from "@/components/StageZoomControls";
import { loadMouseModelData } from "@/lib/mouse-models";
import type { Device } from "@/lib/devices";
import type { GestureSpec } from "@/lib/gestures";
import { createSpringState, stepSpring } from "@/lib/motion";
import { EntigoMouseViewer, type MouseViewerModel } from "./viewer.js";
import { MOUSE_MODEL_META } from "./models-meta";

declare global {
  interface Window {
    EntigoMice?: Record<string, MouseViewerModel>;
  }
}

/** Groups that make up the outside of the mouse, hidden by the X-ray view. */
const CASING_GROUPS = new Set(["shell", "side", "top", "base", "buttons", "top buttons", "thumb buttons", "case", "keycaps", "cushions", "headband", "frame"]);

type ViewerMaterial = { c: number[]; m: number; r: number; cc: number; e: number[]; es: number };

/**
 * Touch-ups the scans need to read as the product they are.
 *
 * The Magic Mouse is baked with its body walls and base plate as mirror metal —
 * metalness 1 at roughness 0.26. On the hero that turns the studio softboxes
 * into hard bright rectangles sliding along the bottom edge, which reads as a
 * little wireframe box floating under the mouse. The real mouse is white
 * acrylic over a matte base, so those two parts are re-materialled here. The
 * part list and every explode vector are left alone; geometry tweaks, when a
 * scan needs one, live in the tables below.
 */
const SCAN_MATERIAL_FIXES: Record<
  string,
  Array<{ part: string; mat: Partial<ViewerMaterial> }>
> = {
  /*
   * The G502 scan bakes its trim and its switch plungers as bright metal and
   * white plastic. The trim mesh shares its surface with the upper shell, so
   * the two z-fight and the metal patches read as white flakes lying on top of
   * the mouse; the plungers are white and show through the gap beside the
   * wheel. Both are given the shell's own dark finish, which is what the real
   * trim and switch bodies are, so a coincident surface no longer glares.
   */
  g502: [
    {
      part: "Shell trim and seams",
      mat: { c: [0.028, 0.029, 0.033], m: 0, r: 0.46, cc: 0.18, e: [0, 0, 0], es: 0 },
    },
    {
      part: "Plungers & actuators",
      mat: { c: [0.07, 0.072, 0.078], m: 0, r: 0.62, cc: 0, e: [0, 0, 0], es: 0 },
    },
  ],
  /*
   * The MX Vertical scan bakes almost the whole casing as near-black with a
   * low roughness and a clear coat. Against the studio softboxes that turns
   * the body into a wet mirror: the reflection slides around every curve and
   * the mouse reads as melted plastic rather than the matte soft-touch shell
   * it is. Its trim, base and wheel grip are baked as bare metal on top of
   * that, so the assembled model looks like several different objects stacked
   * together. Every casing part is re-materialled into one graphite family:
   * the body and thumb rest are matte rubber, the top plate and buttons are
   * satin plastic, the trim is dark satin and only the scroll wheel stays
   * metal. The boards are taken down to a deep PCB green as well: the scan
   * baked them bright enough that the edge of the main board read as a green
   * line through the seam beside the right button. Materials only here; the
   * part list and every explode vector are untouched.
   */
  mxv: [
    {
      part: "Main body shell",
      mat: { c: [0.045, 0.047, 0.052], m: 0, r: 0.78, cc: 0.01 },
    },
    {
      part: "Thumb-rest panel",
      mat: { c: [0.033, 0.035, 0.039], m: 0, r: 0.86, cc: 0 },
    },
    {
      part: "Side trim strip",
      mat: { c: [0.028, 0.029, 0.033], m: 0, r: 0.65, cc: 0.03 },
    },
    {
      part: "Top plate",
      mat: { c: [0.06, 0.062, 0.068], m: 0, r: 0.62, cc: 0.03 },
    },
    {
      part: "Left button",
      mat: { c: [0.057, 0.059, 0.065], m: 0, r: 0.62, cc: 0.03 },
    },
    {
      part: "Right button",
      mat: { c: [0.057, 0.059, 0.065], m: 0, r: 0.62, cc: 0.03 },
    },
    {
      part: "Top accent",
      mat: { c: [0.02, 0.021, 0.024], m: 0, r: 0.45, cc: 0.15 },
    },
    {
      part: "Side buttons",
      mat: { c: [0.048, 0.05, 0.055], m: 0, r: 0.7, cc: 0.02 },
    },
    {
      part: "Base chassis",
      mat: { c: [0.042, 0.044, 0.049], m: 0, r: 0.75, cc: 0.01 },
    },
    {
      part: "Base trim ring",
      mat: { c: [0.06, 0.062, 0.068], m: 0, r: 0.58, cc: 0.03 },
    },
    {
      part: "Sensor window",
      mat: { c: [0.02, 0.023, 0.028], m: 0.15, r: 0.2, cc: 0.55 },
    },
    {
      part: "Scroll wheel",
      mat: { c: [0.62, 0.64, 0.68], m: 1, r: 0.4, cc: 0 },
    },
    {
      part: "Wheel rubber grip",
      mat: { c: [0.03, 0.03, 0.035], m: 0, r: 0.85, cc: 0 },
    },
    {
      part: "Main circuit board",
      mat: { c: [0.004, 0.06, 0.03], m: 0, r: 0.7, cc: 0.05 },
    },
    {
      part: "Switch sub-board",
      mat: { c: [0.004, 0.06, 0.03], m: 0, r: 0.7, cc: 0.05 },
    },
    {
      part: "Sensor board",
      mat: { c: [0.004, 0.06, 0.03], m: 0, r: 0.7, cc: 0.05 },
    },
    ...["A", "B", "C", "D", "E"].map((letter) => ({
      part: `Glide foot ${letter}`,
      mat: { c: [0.38, 0.38, 0.36], m: 0, r: 0.6, cc: 0 },
    })),
  ],
  magic: [
    {
      part: "Top touch surface",
      mat: { c: [0.87, 0.88, 0.9], m: 0, r: 0.42, cc: 0.22 },
    },
    {
      part: "Aluminium body walls",
      mat: { c: [0.85, 0.86, 0.88], m: 0, r: 0.34, cc: 0.32 },
    },
    {
      // The underside sits in its own shadow; a near-white plate is what made
      // any edge of it read as a stray white line against the black ground.
      part: "Base plate",
      mat: { c: [0.58, 0.59, 0.61], m: 0, r: 0.58, cc: 0.08 },
    },
    {
      part: "Charging port insert",
      mat: { c: [0.09, 0.09, 0.1], m: 0.2, r: 0.55, cc: 0 },
    },
    {
      part: "Foot rails",
      mat: { c: [0.06, 0.06, 0.07], m: 0, r: 0.78, cc: 0 },
    },
  ],
};

/**
 * Parts whose scanned silhouette overshoots the shell, and how far to pull
 * their X and Z in towards the model's centre.
 *
 * The Magic Mouse's base plate was captured a little wider at the rear than
 * the white shell above it, so two thin corners of the plate stand outside the
 * body as pale brackets. The plate is a flat cover that should sit inset under
 * the shell anyway, so it is shrunk a few percent rather than hidden — the
 * exploded view, the part list and the underside all keep it.
 */
const SCAN_GEOMETRY_FIXES: Record<string, Record<string, [number, number]>> = {
  magic: { "Base plate": [0.96, 0.965] },
};

/**
 * Parts that stop a fraction of a millimetre short of the shell they meet, and
 * the factor to grow them by about their own centre to close the slit.
 *
 * The MX Vertical scan was cut into separate panels at the seams. Most of them
 * are within a third of a millimetre, but a slit that narrow is still a window
 * onto the brightly lit boards inside, and the narrow bright line reads as a
 * gap rather than as the shadow line a real panel gap has. The casing panels
 * are grown just enough to overlap their neighbours: the seam becomes an
 * intersection instead of a hole. Unlike `partScale` this is about each
 * part's own centre, so a panel expands evenly instead of sliding off the
 * model, and it leaves the explode vectors alone.
 *
 * Only the panels grow, not the shell underneath them: the body and the
 * thumb-rest overmould already share a surface, and expanding the body would
 * push it through the overmould rather than close a slit. The panels are the
 * parts that sit proud of the shell, so growing them closes the seam from the
 * outside instead of moving the shell.
 */
const SCAN_PART_GROW: Record<string, Record<string, number | [number, number, number]>> = {
  mxv: {
    "Top plate": 1.015,
    "Left button": 1.03,
    "Right button": 1.025,
  },
};

/**
 * Parts that were captured on the wrong side of their own mechanism, and the
 * millimetre shift that puts them where they belong. The Buds Live lid's two
 * latch magnets are baked beside the hinge; the latch they meet is at the front
 * of the case, so the whole pair moves to the front edge of the lid. Their
 * explode vector and the lid's opening rotation travel with them.
 *
 * The pair also drops 4 mm: the lid dives towards its front lip, so a block
 * left at the height it was scanned at broke the top surface just behind the
 * front edge — two rectangles showing through the outside of the case. Four
 * millimetres is past the lid's inner skin, not just under the paint: the
 * magnets hang inside the lid's cavity where nothing can catch a highlight on
 * them, and they still travel with the lid when it opens.
 */
const SCAN_PART_SHIFTS: Record<string, Record<string, [number, number, number]>> = {
  buds: { "Lid magnets": [0, -4, 38] },
  // The G203 scan baked its centre foot on top of the shell, where it showed
  // as a handful of light specks beside the wheel. The foot belongs under the
  // mouse, between the front pair and the sensor.
  g203: { "Foot, centre": [0, -33.4, 0] },
  // The MX Vertical side trim was captured more than a millimetre proud of the
  // shell, so it stood off the side as a loose blade. Tuck it back until it
  // touches the body; the small upward component follows the shell's slope.
  mxv: { "Side trim strip": [-1.05, 0.54, 0] },
};

/**
 * Scan parts that are stale duplicates of another part.
 *
 * The Magic Mouse scan carries a second "Sensor lens" in the base group. The
 * real lens is the interior one; the base copy sits below the base plate and
 * pokes through the underside. Retiring it also removes the duplicate row from
 * the parts list.
 */
const SCAN_RETIRED_PARTS: Record<string, Array<{ name: string; group?: string }>> = {
  magic: [{ name: "Sensor lens", group: "base" }],
};

/**
 * Explode vectors that are wrong for the part they belong to. The G203 centre
 * foot is a floor part but the scan gave it the left-click plate's 219 mm lift,
 * which would fire it through the mouse as soon as the model opens.
 */
const SCAN_PART_OFF_FIXES: Record<string, Record<string, [number, number, number]>> = {
  g203: { "Foot, centre": [0, 0, 0] },
};

function applyScanMaterials(viewer: EntigoMouseViewer, file: string) {
  const fixes = SCAN_MATERIAL_FIXES[file];
  if (!fixes) return;
  for (const fix of fixes) {
    for (const part of viewer.parts) {
      if (part.name !== fix.part) continue;
      const current = part.mat as ViewerMaterial;
      part.mat = { ...current, ...fix.mat };
    }
  }
  // The static stages only redraw on a dirty flag.
  viewer.setView();
}

export interface MouseStageProps {
  device: Device;
  /** Explosion amount 0..1, as a number or a ref the page keeps current. */
  explode?: number | MutableRefObject<number>;
  selectedId?: string | null;
  hoveredId?: string | null;
  hiddenIds?: ReadonlySet<string>;
  removedIds?: ReadonlySet<string>;
  xray?: boolean;
  /** 1 swings the lid open on a model that has one; 0 shuts it. */
  open?: number;
  /** The one physical action this scan can perform, when it has one. */
  gesture?: GestureSpec | null;
  /** 0..1 position of that gesture. Lid gestures use `open` instead. */
  gestureValue?: number;
  isolate?: boolean;
  interactive?: boolean;
  autoRotate?: number;
  /**
   * Multiplier on the camera distance the model asks for, so a host narrower
   * than the explorer's stage can sit further back. 1 is the scan's own fit.
   */
  distanceScale?: number;
  /**
   * The camera angle, shared between two stacked stages so a device swap keeps
   * the outgoing tilt instead of jumping to the next scan's own view.
   */
  viewRef?: MutableRefObject<{ yaw: number; pitch: number }>;
  /**
   * Fit the model inside this canvas at its actual aspect, never closer than
   * the scan's own framing. The keyboard is 299 mm wide and gets clipped by
   * the hero's tall column on the scan's default distance alone.
   */
  fitToCanvas?: boolean;
  /**
   * Fit the fully exploded stack as well as the assembled body.
   *
   * A scan's baked explode zoom is a single number chosen for the explorer's
   * wide stage. On a portrait hero the iPhone's layers travel much further
   * across the screen than that number allows, so the outer flex cables and
   * glass leave the canvas at the corners. This measures the moved bounds and
   * pulls the camera back just enough while the model opens.
   */
  fitExplosion?: boolean;
  /**
   * Fill the stage with the device at every angle of a turn, allowed to come
   * closer than the scan's baked distance. The body is measured without its
   * captive cable, so a wide keyboard is not shrunk by a coil that is allowed
   * to leave the frame.
   */
  fill?: boolean;
  /** Multiplier on the contain fit. 1 is the fit; lower values sit further back. */
  zoom?: number;
  /** Keep the drawing buffer so the canvas can be read back as an image. */
  preserve?: boolean;
  /** Draw the viewer's own contact shadow. The home hero paints its own set. */
  shadow?: boolean;
  /** Show the touch zoom / fit pill on narrow screens. */
  zoomControls?: boolean;
  className?: string;
  onHoverPart?: (id: string | null) => void;
  onSelectPart?: (id: string) => void;
  onPointerMissed?: () => void;
  onReady?: (canvas: HTMLCanvasElement) => void;
  /** The selected part's nearest neighbour ids, for the page's link list. */
  onLinksChange?: (ids: string[]) => void;
}

const EMPTY: ReadonlySet<string> = new Set();

/** The viewer's vertical field of view, in degrees. */
const FIT_FOV = 28;
/**
 * Air around a model that was fitted to the canvas.
 *
 * Small on purpose: the fit is what stops the keyboard leaving the frame, and
 * extra padding on top of it only makes the widest device in the reel the
 * smallest thing on the page. Five percent keeps the coiled cable clear of the
 * edges without shrinking the body another ten.
 */
const FIT_MARGIN = 1.05;

/**
 * Air around a model that is being *filled* into its stage.
 *
 * One, with no pad on top, because a keyboard's box is not a filled rectangle:
 * the corners the fit measures are rounded away on the real board, so the
 * silhouette still clears the frame there. The fit is solved exactly and for a
 * whole turn, which is what keeps the board in shot at every angle.
 */
const FILL_MARGIN = 1;

/**
 * How far back the camera has to sit for every corner of the model's box to
 * stay inside a canvas of this aspect, from this yaw and pitch.
 *
 * `fitDist` is baked into each scan for the explorer's wide stage. That number
 * says nothing about a portrait column, which is why the keyboard's ends were
 * leaving the frame. This projects the eight corners into the camera's own
 * right, up and forward axes and solves both fields of view, so the answer
 * follows the canvas rather than the device.
 *
 * The forward term is not decoration. A corner nearer the camera projects
 * larger than one at the focus distance, and on a 299 mm keyboard turned
 * three-quarters that near end is 40 mm closer. Solving only the lateral half
 * extents — which is what this used to do — understates the distance by ten
 * percent at exactly the angles where the board looked cut.
 */
function containDistance(
  mn: [number, number, number],
  sz: [number, number, number],
  target: [number, number, number],
  yaw: number,
  pitch: number,
  aspect: number,
  margin = FIT_MARGIN,
): number {
  const cosPitch = Math.cos(pitch);
  // Camera basis, matching the viewer's own `_vp()`.
  const forward = [
    -cosPitch * Math.sin(yaw),
    -Math.sin(pitch),
    -cosPitch * Math.cos(yaw),
  ];
  const rightLength = Math.hypot(forward[2], forward[0]) || 1;
  const right = [-forward[2] / rightLength, 0, forward[0] / rightLength];
  const up = [
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0],
  ];
  const tanV = Math.tan((FIT_FOV * Math.PI) / 360);
  const tanH = tanV * Math.max(aspect, 0.0001);

  let distance = 0;
  for (const x of [mn[0], mn[0] + sz[0]]) {
    for (const y of [mn[1], mn[1] + sz[1]]) {
      for (const z of [mn[2], mn[2] + sz[2]]) {
        const dx = x - target[0];
        const dy = y - target[1];
        const dz = z - target[2];
        const near = dx * forward[0] + dy * forward[1] + dz * forward[2];
        const across = Math.abs(dx * right[0] + dz * right[2]);
        const tall = Math.abs(dx * up[0] + dy * up[1] + dz * up[2]);
        distance = Math.max(distance, near + Math.max(across / tanH, tall / tanV));
      }
    }
  }
  return distance * margin;
}

/**
 * The distance that holds a model inside the canvas for a whole turn.
 *
 * These stages idle-rotate, so a fit solved at the angle the model happened to
 * load at only holds for that angle. A 299 mm keyboard is widest broadside and
 * narrower at three-quarters, which is exactly how its ends came to leave the
 * frame part-way round. Sampling the turn and keeping the largest distance
 * means the fit is solved at the worst angle, and every angle after it is
 * inside by construction.
 */
function turnDistance(
  mn: [number, number, number],
  sz: [number, number, number],
  target: [number, number, number],
  pitch: number,
  aspect: number,
  margin: number,
): number {
  let need = 0;
  for (let step = 0; step < 24; step += 1) {
    const yaw = (step / 24) * Math.PI * 2;
    need = Math.max(need, containDistance(mn, sz, target, yaw, pitch, aspect, margin));
  }
  return need;
}

/**
 * The parts that are not the device itself: the captive cable, its plug and the
 * mouldings around them. A keyboard's scan box is 217 mm deep because the
 * coiled cable runs behind the board, and the board is only about 108 mm deep.
 * Fitting the whole box into a portrait column shrinks a 299 mm keyboard to the
 * width of the earbuds; the board is what has to fill the frame, and the cable
 * is allowed to leave it the way a real cable leaves a photograph.
 */
const CABLE_PART = /cable|strain relief|overmold|usb-a|connector/i;

interface FitBox {
  mn: [number, number, number];
  sz: [number, number, number];
}

/** The union of every part that is the device, in model millimetres. */
function bodyBox(viewer: EntigoMouseViewer): FitBox | null {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const entry of viewer.parts) {
    const part = entry as unknown as {
      name: string;
      box?: { min: number[]; max: number[] };
    };
    if (!part.box || CABLE_PART.test(part.name)) continue;
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], part.box.min[axis]);
      max[axis] = Math.max(max[axis], part.box.max[axis]);
    }
  }
  if (!Number.isFinite(min[0]) || !Number.isFinite(max[0])) return null;
  return {
    mn: [min[0], min[1], min[2]],
    sz: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
  };
}

/**
 * Fit the scan to this canvas.
 *
 * `fill` is for the keyboards, and it does two things a plain contain fit
 * cannot. It is allowed to come closer than `fitDist`, which was tuned for the
 * explorer's wide stage and left the board the smallest thing in the reel. And
 * it measures the body rather than the scan: in a tall column the coiled
 * cable's depth is what was holding the camera back, so the board is measured
 * on its own — at every angle of the turn, so no corner leaves the frame as it
 * spins. The cable is allowed out of shot. Every other device only ever moves
 * back, exactly as before.
 */
function applyContainFit(
  viewer: EntigoMouseViewer,
  model: MouseViewerModel,
  canvas: HTMLCanvasElement,
  baseDist: number,
  zoom: number,
  fill: boolean,
): number | null {
  if (!model.mn || !model.sz) return null;
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  if (aspect < 0.1) return null;
  const focused = fill ? bodyBox(viewer) : null;
  const box: FitBox = focused ?? {
    mn: [model.mn[0], model.mn[1], model.mn[2]],
    sz: [model.sz[0], model.sz[1], model.sz[2]],
  };
  // A filled device is aimed at the middle of its own body. The scan's target
  // sits near the front of the board because the cable runs behind it; once
  // that cable is not drawn, keeping the old target only pushes the board off
  // centre and forces the camera further back to keep the far corner in shot.
  const target: [number, number, number] = focused
    ? [
        focused.mn[0] + focused.sz[0] / 2,
        focused.mn[1] + focused.sz[1] / 2,
        focused.mn[2] + focused.sz[2] / 2,
      ]
    : model.target ?? [0, 20, 0];
  if (focused) viewer.target = target;
  const distance = fill
    ? turnDistance(box.mn, box.sz, target, viewer.pitch, aspect, FILL_MARGIN)
    : Math.max(
        baseDist,
        containDistance(box.mn, box.sz, target, viewer.yaw, viewer.pitch, aspect),
      );
  viewer.setView(null, null, Math.max(120, distance / Math.max(0.2, zoom)));
  return distance;
}

interface ScannedPart {
  off?: number[];
  delay?: number;
  legend?: boolean;
  box?: { min: number[]; max: number[] };
  hidden?: boolean;
  retired?: boolean;
  detail?: boolean;
}

/** The union of every drawn part's bounds after `amount` of the explosion. */
function explodedBox(viewer: EntigoMouseViewer, amount: number): FitBox | null {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const entry of viewer.parts) {
    const part = entry as unknown as ScannedPart;
    if (!part.box || part.hidden || part.retired || part.detail) continue;
    const delay = part.delay ?? 0;
    const start = delay * 0.35;
    const t =
      amount <= 0
        ? 0
        : Math.max(0, Math.min(1, (amount - start) / Math.max(0.0001, 1 - start)));
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const lift = part.legend ? 12 * eased : 0;
    for (let axis = 0; axis < 3; axis += 1) {
      const shift = (part.off?.[axis] ?? 0) * eased + (axis === 1 ? lift : 0);
      min[axis] = Math.min(min[axis], part.box.min[axis] + shift);
      max[axis] = Math.max(max[axis], part.box.max[axis] + shift);
    }
  }
  if (!Number.isFinite(min[0]) || !Number.isFinite(max[0])) return null;
  return {
    mn: [min[0], min[1], min[2]],
    sz: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
  };
}

/**
 * How much the camera must pull back to keep the open model in frame.
 *
 * The zoom is expressed as the model's `exZoom` multiplier, because that is
 * what the viewer already applies as `explode` runs. Sampling the opening and
 * keeping the largest ratio per unit of explode avoids the one-state fix that
 * works fully open but clips the half-open stage in between.
 */
function explosionZoom(
  viewer: EntigoMouseViewer,
  canvas: HTMLCanvasElement,
  assembledDistance: number,
): number {
  if (!viewer.model || assembledDistance <= 0) return 0;
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  if (aspect < 0.1) return 0;
  const lift = viewer.model.exLift ?? 10;
  let zoom = 0;
  for (const amount of [0.35, 0.5, 0.65, 0.8, 0.92, 1]) {
    const box = explodedBox(viewer, amount);
    if (!box) continue;
    const target: [number, number, number] = [
      viewer.target[0],
      viewer.target[1] - lift * amount,
      viewer.target[2],
    ];
    const needed = turnDistance(
      box.mn,
      box.sz,
      target,
      viewer.pitch,
      aspect,
      FIT_MARGIN * 1.03,
    );
    zoom = Math.max(zoom, (needed / assembledDistance - 1) / amount);
  }
  return Math.max(0, zoom * 1.03);
}

function applyExplosionFit(
  viewer: EntigoMouseViewer,
  canvas: HTMLCanvasElement,
  assembledDistance: number,
) {
  viewer.setExplodeZoom(explosionZoom(viewer, canvas, assembledDistance));
}

/**
 * The explode spring for a scanned mouse.
 *
 * Softer than the drives' shared `SPRING.ui`, because the mouse viewer has no
 * per-part spring of its own: this one carries the whole motion, so it has to
 * take long enough to read — about half a second to 95%, with the viewer's own
 * per-part stagger running on top of it.
 */
const EXPLODE_SPRING = { stiffness: 110, damping: 22, mass: 1 };
const LID_SPRING = { stiffness: 70, damping: 15, mass: 1 };
/**
 * A hand-worked part: a click or a pulled plug has to answer within the press,
 * not after it. Stiffer than the UI spring and near-critical, so a 100 ms tap
 * still travels visibly and the return has no wobble.
 */
const PRESS_SPRING = { stiffness: 300, damping: 28, mass: 1 };

/**
 * One scanned mouse, drawn by the standalone viewer in src/mouse. The viewer
 * owns its own WebGL2 context, which is released the moment this unmounts.
 */
export function MouseStage({
  device,
  explode = 0,
  selectedId = null,
  hoveredId = null,
  hiddenIds = EMPTY,
  removedIds = EMPTY,
  xray = false,
  open = 0,
  isolate = false,
  interactive = true,
  autoRotate = 0,
  distanceScale = 1,
  viewRef,
  fitToCanvas = false,
  fitExplosion = false,
  fill = false,
  zoom = 1,
  preserve = false,
  shadow = true,
  zoomControls = false,
  className,
  onHoverPart,
  onSelectPart,
  onPointerMissed,
  onReady,
  gesture = null,
  gestureValue = 0,
  onLinksChange,
}: MouseStageProps) {
  const file = device.model?.file;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<EntigoMouseViewer | null>(null);
  const modelRef = useRef<MouseViewerModel | null>(null);
  /** The scan's own framing, before any contain fit. */
  const baseDistRef = useRef(0);
  /** The fitted distance the Fit button returns to. */
  const homeDistRef = useRef(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  // The callbacks change on every render of the page; the viewer keeps the
  // latest ones through a ref instead of being rebuilt.
  const handlers = useRef({ onHoverPart, onSelectPart, onPointerMissed, onReady, onLinksChange });
  handlers.current = { onHoverPart, onSelectPart, onPointerMissed, onReady, onLinksChange };

  const explodeRef = useRef(explode);
  explodeRef.current = explode;
  const openRef = useRef(open);
  openRef.current = open;
  const gestureRef = useRef(gestureValue);
  gestureRef.current = gestureValue;

  /* ---- create the viewer, load the model ---- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !file) return;
    let cancelled = false;
    let viewer: EntigoMouseViewer | null = null;
    setReady(false);
    setFailed(null);

    (async () => {
      try {
        viewer = new EntigoMouseViewer(canvas, {
          autoRotate,
          pickable: interactive,
          preserve,
          shadow,
          distanceScale,
          partScale: SCAN_GEOMETRY_FIXES[file],
          partShift: SCAN_PART_SHIFTS[file],
          partGrow: SCAN_PART_GROW[file],
          partOff: SCAN_PART_OFF_FIXES[file],
          retireParts: SCAN_RETIRED_PARTS[file],
        });
        await loadMouseModelData(file);
        const model = window.EntigoMice?.[file];
        if (!model) throw new Error("model data missing");
        await viewer.load(model);
        if (cancelled) return;
        modelRef.current = model;
        baseDistRef.current = viewer.dist;
        // Start at the angle the outgoing stage was showing, so a crossfade
        // between two devices does not also cut the camera to a new side.
        if (viewRef) viewer.setView(viewRef.current.yaw, viewRef.current.pitch);
        applyScanMaterials(viewer, file);

        // The gesture moves parts the scan keeps separate. A model with no
        // gesture costs nothing here: the config is cleared and the viewer
        // draws exactly what it always did.
        if (gesture && gesture.kind !== "lid") {
          viewer.setPressConfig({
            parts: gesture.parts,
            axis: gesture.axis,
            distance: gesture.distance ?? 0,
            spread: gesture.kind === "spread",
            hinge: gesture.hinge,
          });
        } else {
          viewer.setPressConfig(null);
        }

        if (fitToCanvas && canvas) {
          const fitted = applyContainFit(viewer, model, canvas, baseDistRef.current, zoom, fill);
          if (fitExplosion && fitted) applyExplosionFit(viewer, canvas, fitted);
        }
        homeDistRef.current = viewer.dist;
        // A filled stage is the product shot: the captive cable is not drawn,
        // so the fit can be the board and nothing is left hanging out of the
        // frame. Hidden here as well as in the visibility effect so the very
        // first frame the viewer draws is already without it.
        if (fill) {
          for (const part of viewer.parts) {
            if (CABLE_PART.test(part.name)) part.hidden = true;
          }
        }

        if (interactive) {
          viewer.onHover = (part) => handlers.current.onHoverPart?.(part ? `p${part.id}` : null);
          viewer.onSelect = (part) => {
            if (part) handlers.current.onSelectPart?.(`p${part.id}`);
            else handlers.current.onPointerMissed?.();
          };
        }
        viewerRef.current = viewer;
        viewer.setExplode(
          typeof explodeRef.current === "number" ? explodeRef.current : explodeRef.current.current,
        );
        viewer.setOpen(openRef.current);
        viewer.setPress(gestureRef.current);
        viewer.render();
        setReady(true);
        handlers.current.onReady?.(canvas);
      } catch (error) {
        if (!cancelled) setFailed(error instanceof Error ? error.message : "could not draw the model");
      }
    })();

    return () => {
      cancelled = true;
      viewerRef.current = null;
      // The context goes with the canvas element; losing it explicitly would
      // hand the next viewer on the same element a dead one.
      viewer?.destroy();
    };
  }, [file, autoRotate, interactive, preserve, shadow, distanceScale, fitToCanvas, fitExplosion, fill, viewRef, zoom, gesture]);

  /* Keep the shared camera angle current while this stage is on screen. */
  useEffect(() => {
    if (!ready || !viewRef) return;
    let raf = 0;
    const tick = () => {
      const viewer = viewerRef.current;
      if (viewer) {
        viewRef.current.yaw = viewer.yaw;
        viewRef.current.pitch = viewer.pitch;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, viewRef]);

  /* Refit when the column changes shape, which is when clipping appears. */
  useEffect(() => {
    if (!ready || !fitToCanvas) return;
    const canvas = canvasRef.current;
    const viewer = viewerRef.current;
    const model = modelRef.current;
    if (!canvas || !viewer || !model) return;
    const fitted = applyContainFit(viewer, model, canvas, baseDistRef.current, zoom, fill);
    if (fitExplosion && fitted) applyExplosionFit(viewer, canvas, fitted);
    homeDistRef.current = viewer.dist;
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const current = viewerRef.current;
      if (!current) return;
      const distance = applyContainFit(current, model, canvas, baseDistRef.current, zoom, fill);
      if (fitExplosion && distance) applyExplosionFit(current, canvas, distance);
      homeDistRef.current = current.dist;
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [ready, fitToCanvas, fitExplosion, fill, zoom]);

  /*
   * Explosion, integrated as a spring rather than a lerp. The drive opens over
   * half a second under its own momentum; the mouse used to snap open in three
   * or four frames, which read as a glitch next to it.
   */
  useEffect(() => {
    if (!ready) return;
    const spring = createSpringState(viewerRef.current?.explode ?? 0);
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 15);
      last = now;
      const viewer = viewerRef.current;
      if (viewer) {
        const source = explodeRef.current;
        const target = typeof source === "number" ? source : source.current;
        stepSpring(spring, target, dt, EXPLODE_SPRING);
        const settled =
          Math.abs(target - spring.value) < 0.0004 && Math.abs(spring.velocity) < 0.0004;
        if (settled) {
          spring.value = target;
          spring.velocity = 0;
        }
        viewer.setExplode(spring.value);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

  /* The lid swings on its own, slower spring: it is a hinge, not an explosion. */
  useEffect(() => {
    if (!ready) return;
    const spring = createSpringState(0);
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 15);
      last = now;
      const viewer = viewerRef.current;
      if (viewer) {
        const target = openRef.current;
        stepSpring(spring, target, dt, LID_SPRING);
        if (Math.abs(target - spring.value) < 0.0004 && Math.abs(spring.velocity) < 0.0004) {
          spring.value = target;
          spring.velocity = 0;
        }
        viewer.setOpen(spring.value);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

  /* The Try it gesture: a spring of its own, like the lid, because a button
   * being held is a movement with mass, not a style flip. */
  useEffect(() => {
    if (!ready) return;
    const spring = createSpringState(gestureRef.current);
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 15);
      last = now;
      const viewer = viewerRef.current;
      if (viewer) {
        const target = gestureRef.current;
        stepSpring(spring, target, dt, PRESS_SPRING);
        if (Math.abs(target - spring.value) < 0.0004 && Math.abs(spring.velocity) < 0.0004) {
          spring.value = target;
          spring.velocity = 0;
        }
        viewer.setPress(spring.value);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

  /* Opening the lid turns the camera to the side the lid does not hide. */
  const camBeforeOpen = useRef<[number, number] | null>(null);
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer) return;
    const view = viewer.openCfg?.view;
    if (!view) return;
    if (open > 0.5) {
      if (!camBeforeOpen.current) camBeforeOpen.current = [viewer.yaw, viewer.pitch];
      viewer.animateView(view[0], view[1], null, 1100);
    } else if (camBeforeOpen.current) {
      const [y, p] = camBeforeOpen.current;
      camBeforeOpen.current = null;
      viewer.animateView(y, p, null, 1100);
    }
  }, [open, ready]);

  /* ---- visibility, selection, hover ---- */
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer || !file) return;
    const meta = MOUSE_MODEL_META[file];
    const selectedIndex = selectedId ? Number(selectedId.slice(1)) : -1;

    if (isolate && selectedIndex >= 0) {
      viewer.isolate(selectedIndex);
    } else {
      viewer.showAll();
      meta.parts.forEach((part, index) => {
        const id = `p${index}`;
        const hide =
          (fill && CABLE_PART.test(part.name)) ||
          hiddenIds.has(id) ||
          removedIds.has(id) ||
          (xray && CASING_GROUPS.has(part.group));
        if (hide) viewer.setHiddenById(index, true);
      });
    }
    viewer.setSelected(selectedIndex);
  }, [ready, file, selectedId, isolate, xray, hiddenIds, removedIds, fill]);

  /*
   * The parts a selected part sits against.
   *
   * The scan knows the exact vertex box of every separate mesh, so this is the
   * same question as the procedural helper asks — nearest faces — answered from
   * real bounds rather than declared envelopes. Printed overlays are skipped by
   * the viewer, and hidden or removed parts are already flagged by the effect
   * above, so a link can never point at empty space.
   */
  const [linkIndices, setLinkIndices] = useState<number[]>([]);
  const linkIndicesRef = useRef<number[]>([]);
  const linkSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer) return;
    const index = selectedId && selectedId.startsWith("p") ? Number(selectedId.slice(1)) : -1;
    const selected = index >= 0 ? viewer.parts[index] : undefined;
    const next = selected && !selected.hidden ? viewer.nearestParts(index, 3) : [];
    linkIndicesRef.current = next;
    setLinkIndices(next);
    handlers.current.onLinksChange?.(next.map((step) => `p${step}`));
  }, [ready, selectedId, hiddenIds, removedIds, isolate, xray, fill]);

  /* Keep those lines on their parts while the camera turns or the model opens. */
  useEffect(() => {
    if (!ready || linkIndices.length === 0) return;
    let raf = 0;
    const tick = () => {
      const viewer = viewerRef.current;
      const svg = linkSvgRef.current;
      if (viewer && svg) {
        const index = selectedId && selectedId.startsWith("p") ? Number(selectedId.slice(1)) : -1;
        const origin = index >= 0 ? viewer.projectPart(index) : null;
        const groups = svg.querySelectorAll<SVGGElement>("g[data-link]");
        for (let i = 0; i < groups.length; i += 1) {
          const group = groups[i];
          const end = viewer.projectPart(linkIndicesRef.current[i]);
          const dot = group.querySelector("circle");
          if (!origin || !end || !dot) {
            group.setAttribute("opacity", "0");
            continue;
          }
          group.setAttribute("opacity", "1");
          dot.setAttribute("cx", String(end.x));
          dot.setAttribute("cy", String(end.y));
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, linkIndices, selectedId]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer) return;
    viewer.setHover(hoveredId ? Number(hoveredId.slice(1)) : -1);
  }, [ready, hoveredId]);

  /*
   * The label on the selected part. The drive flies a camera to the part and
   * pins a plate on it; the mouse keeps the view the visitor set and pins the
   * same plate, so clicking a part names it instead of silently opening a
   * panel on the right.
   */
  const callout = useMemo(() => {
    if (!selectedId || !selectedId.startsWith("p")) return null;
    // A label over a part that was just taken off the model would point at
    // nothing, so it goes with the part.
    if (hiddenIds.has(selectedId) || removedIds.has(selectedId)) return null;
    const index = Number(selectedId.slice(1));
    const part = device.parts.find((candidate) => candidate.id === selectedId);
    if (!Number.isInteger(index) || index < 0 || !part) return null;
    return { index, name: part.name, spec: part.spec };
  }, [device, selectedId, hiddenIds, removedIds]);

  const calloutRef = useRef<HTMLDivElement | null>(null);

  /* ---- keep the label on its part while the camera moves ---- */
  useEffect(() => {
    if (!ready || !callout) return;
    let raf = 0;
    const tick = () => {
      const viewer = viewerRef.current;
      const label = calloutRef.current;
      if (viewer && label) {
        const point = viewer.projectPart(callout.index);
        if (point) {
          const width = viewer.canvas.clientWidth;
          // Above the part, unless there is no room up there.
          const below = point.y < 104;
          label.style.left = `${Math.min(Math.max(point.x, 72), Math.max(72, width - 72))}px`;
          label.style.top = `${point.y}px`;
          label.style.transform = below ? "translate(-50%, 0)" : "translate(-50%, -100%)";
          label.style.flexDirection = below ? "column-reverse" : "column";
          label.style.opacity = "1";
        } else {
          label.style.opacity = "0";
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, callout]);

  if (!file) return null;

  return (
    <div className={className ?? "canvas-frame"} style={{ position: "relative" }}>
      <canvas
        ref={canvasRef}
        aria-label={`${device.name}, 3D model`}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          display: "block",
          touchAction: "none",
          cursor: interactive ? "grab" : "default",
          opacity: ready ? 1 : 0,
          // The stage is crossfaded by its host; this is only the hand-off from
          // the loader, so it uses the same ease rather than a linear ramp.
          transition: "opacity 260ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
      {linkIndices.length > 0 && (
        <svg
          ref={linkSvgRef}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10"
          style={{ width: "100%", height: "100%", overflow: "hidden" }}
        >
          {linkIndices.map((index) => (
            /*
             * A dot, not a line. These links are drawn in screen space, so a
             * line would run across the outside of the casing with nothing to
             * occlude it — which is precisely the white streak that used to
             * appear over a closed mouse. The named parts stay listed in the
             * details panel; the dot is only a marker on the part itself.
             */
            <g key={index} data-link={index} opacity="0">
              <circle r={2.4} fill="#5b9dff" opacity={0.95} />
            </g>
          ))}
        </svg>
      )}
      {callout && (
        <div
          key={callout.index}
          ref={calloutRef}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 z-20 flex flex-col items-center"
          style={{ opacity: 0, transition: "opacity 160ms linear" }}
        >
          <CalloutChip name={callout.name} spec={callout.spec} />
          <CalloutLeader height={24} />
          <CalloutDot />
        </div>
      )}
      {zoomControls && ready && !failed && (
        <StageZoomControls
          onZoomOut={() => viewerRef.current?.zoomBy(1.22)}
          onZoomIn={() => viewerRef.current?.zoomBy(0.82)}
          onFit={() => viewerRef.current?.animateView(null, null, homeDistRef.current, 420)}
        />
      )}
      {!ready && !failed && (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          <LogoLoader size={interactive ? 48 : 28} label="Loading model" color="#ffffff" />
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6 text-center">
          <p className="body-quiet max-w-xs text-xs">
            The 3D view could not start in this browser ({failed}). Turn on hardware
            acceleration or try Chrome or Edge.
          </p>
        </div>
      )}
    </div>
  );
}
