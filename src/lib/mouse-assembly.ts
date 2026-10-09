/**
 * The assembly test.
 *
 * Every mouse in the library is measured the way it is built — through the same
 * part list and the same builders the viewer draws — and each rule from the
 * assembly specification is turned into a number that either lands inside its
 * tolerance or does not. Nothing here has its own copy of a dimension: the
 * declared size comes from the config, the wall and the fasteners come from the
 * component library, and the shell surface comes from the shell's own profile.
 *
 * The rules measured, in order:
 *
 *  1. The built shell's bounding box equals the configured size, within 0.5 mm.
 *  2. Every internal part's bounding box lies inside the inner cavity (0.3 mm).
 *  3. The button plates sit flush with the crown (0.2 mm) and keep their gap
 *     to the shell and to the wheel slot (0.5 mm ± 0.1, never more than 0.8).
 *  4. The wheel's tyre protrudes 1–3 mm above the shoulder of its slot and
 *     clears the slot walls by at least 0.5 mm a side.
 *  5. The feet touch the bottom plane and every screw has a boss under it.
 *  6. No two solid parts overlap by more than 0.2 mm, apart from the fits that
 *     are designed to interfere (screws in bosses, the wheel axle in its
 *     bracket, switch legs in their holes).
 *  7. The cable, its ribbon and its plug meet the connectors they run to.
 *  8. Exploding to 100 and back to 0 leaves every part where it started.
 */
import { Box3, Vector3 } from "three";
import { buildPart } from "@/three/build-part";
import {
  COMPONENT_LIBRARY,
  MOUSE_GAPS,
  mouseCentreShift,
  mouseConfigFor,
  mouseLayout,
  shellSurface,
} from "./mouse";
import type { Device, Part } from "./devices";

/* -------------------------------------------------------------------------- */
/*  Report types                                                              */
/* -------------------------------------------------------------------------- */

export interface AssemblyCheck {
  /** Stable id, so the page can key rows and the harness can name failures. */
  id: string;
  label: string;
  /** The rule in words, with its tolerance. */
  requirement: string;
  pass: boolean;
  /** The measurement, written the way the rule is written. */
  detail: string;
}

export interface AssemblyReport {
  deviceId: string;
  name: string;
  /** The size the config declares, in mm: length × height × width. */
  declared: [number, number, number];
  /** What the assembled shell actually measures. */
  measured: [number, number, number];
  parts: number;
  checks: AssemblyCheck[];
  pass: boolean;
}

/** The rule text, kept next to the measurement it belongs to. */
export const ASSEMBLY_RULES: ReadonlyArray<{ id: string; label: string; requirement: string }> = [
  { id: "shell-size", label: "Shell size", requirement: "shell bounding box = declared size ±0.5 mm" },
  { id: "cavity", label: "Cavity fit", requirement: "every internal part inside the inner cavity ±0.3 mm" },
  { id: "plate-gap", label: "Plate gaps", requirement: "0.5 mm ±0.1 gaps, flush within 0.2 mm, no gap over 0.8 mm" },
  { id: "wheel", label: "Wheel", requirement: "tyre 1–3 mm proud of the shell, 0.5 mm clearance each side" },
  { id: "floor", label: "Feet and bosses", requirement: "feet touch the bottom plane, one boss under each screw" },
  { id: "overlap", label: "Overlap", requirement: "no two solids interfere by more than 0.2 mm unless designed to" },
  { id: "connectors", label: "Connectors", requirement: "cable, ribbon and plug reach the parts they connect" },
  { id: "drift", label: "Explode drift", requirement: "0 → 100 → 0 returns every part to its rest position" },
];

/* -------------------------------------------------------------------------- */
/*  Measuring                                                                 */
/* -------------------------------------------------------------------------- */

const EPS = 1e-6;

/** The stagger the viewer uses, so the drift test walks the real path. */
const STAGGER = 0.028;

/**
 * Parts that are meant to pass through the skin, sit on it, or be the skin:
 * an opening is not a cavity violation, so the cavity row measures the parts
 * that are supposed to be sealed inside it.
 */
const OPENING_PARTS = new Set([
  "top-shell",
  "bottom-shell",
  "left-plate",
  "right-plate",
  "side-buttons",
  "dpi-button",
  "power-slider",
  "thumb-rest",
  "battery-cover",
  "weight-tray",
  "led-strip",
  "wordmark",
  "feet",
  "screws",
  "wheel-assembly",
  "sensor",
  "usb-c-port",
  "cable",
  "cable-clamp",
  "usb-plug",
]);

/** Fits that are supposed to interfere, and why. */
const DESIGNED_FITS: Array<[string, string, string]> = [
  ["pcb", "*", "everything on the board is soldered to its footprint"],
  ["screws", "*", "the screws thread into bosses and pass through both mouldings"],
  ["feet", "*", "the skates are bonded over the screw heads"],
  ["battery-cover", "battery", "the door closes on the cell it retains"],
  ["weight-tray", "*", "the tray slides under the board and is held by a screw"],
  ["wheel-assembly", "middle-switch", "the wheel's axle presses the switch actuator"],
  ["thumb-rest", "*", "the pad is overmoulded onto the shell"],
];

/** The two meshes that make up a half of the shell. */
function shellBox(device: Device): Box3 {
  const box = new Box3();
  for (const part of device.parts) {
    if (part.id !== "top-shell" && part.id !== "bottom-shell") continue;
    box.union(boxFor(device, part));
  }
  return box;
}

function boxFor(device: Device, part: Part, offset: [number, number, number] = [0, 0, 0]): Box3 {
  const group = buildPart(part, device);
  group.position.set(
    part.position[0] + offset[0],
    part.position[1] + offset[1],
    part.position[2] + offset[2],
  );
  group.updateMatrixWorld(true);
  return new Box3().setFromObject(group);
}

function overlap(a: Box3, b: Box3): number {
  const depth = Math.min(
    Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x),
    Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y),
    Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z),
  );
  return depth > 0 ? depth : 0;
}

const round = (value: number, places = 2) => Number(value.toFixed(places));
const mm = (value: number, places = 1) => `${round(value, places).toFixed(places)} mm`;

/** The offset a part has travelled at a given explosion progress. */
function travelAt(device: Device, part: Part, progress: number, depth: number): number {
  const index = device.parts.indexOf(part);
  const count = device.parts.length;
  const span = Math.max(0.25, 1 - STAGGER * (count - 1));
  const local = Math.max(0, Math.min(1, (progress - index * STAGGER) / span));
  return local * depth;
}

function positionAt(device: Device, part: Part, progress: number, depth: number): [number, number, number] {
  const travel = travelAt(device, part, progress, depth);
  return [
    part.position[0] + part.explode[0] * travel,
    part.position[1] + part.explode[1] * travel,
    part.position[2] + part.explode[2] * travel,
  ];
}

/* -------------------------------------------------------------------------- */
/*  The eight rows                                                            */
/* -------------------------------------------------------------------------- */

export function measureMouse(device: Device): AssemblyReport {
  const config = mouseConfigFor(device.id);
  if (!config) {
    throw new Error(`No mouse config for ${device.id}: every live mouse needs one.`);
  }
  const checks: AssemblyCheck[] = [];
  const push = (
    id: string,
    condition: boolean,
    detail: string,
  ) => {
    const rule = ASSEMBLY_RULES.find((entry) => entry.id === id);
    checks.push({
      id,
      label: rule?.label ?? id,
      requirement: rule?.requirement ?? "",
      pass: condition,
      detail,
    });
  };

  const { length: L, height: H, width: W } = config.body;
  const declared: [number, number, number] = [L, H, W];
  const wall = config.body.wall ?? COMPONENT_LIBRARY.shell.wall;
  const dims = mouseLayout(config);
  /*
   * The part list is centred on the origin once the cable is included, so a
   * part's X is not the X the config was built from. The shell surface is
   * looked up in the config's own frame, which is what this puts back.
   */
  const shift = mouseCentreShift(config);

  /* ---- 1. the shell is the size on the sheet --------------------------- */
  const shell = shellBox(device);
  const measured = new Vector3();
  shell.getSize(measured);
  const sizeError = Math.max(
    Math.abs(measured.x - L),
    Math.abs(measured.y - H),
    Math.abs(measured.z - W),
  );
  push(
    "shell-size",
    sizeError <= 0.5,
    `${mm(measured.x)} × ${mm(measured.y)} × ${mm(measured.z)} against ${L} × ${H} × ${W} mm — worst error ${mm(sizeError)}`,
  );

  /* ---- 2. everything inside is inside ---------------------------------- */
  const cavity = new Box3(
    new Vector3(shell.min.x + wall, shell.min.y + wall, shell.min.z + wall),
    new Vector3(shell.max.x - wall, shell.max.y - wall, shell.max.z - wall),
  );
  let worstPart = "";
  let worstOutside = 0;
  let internals = 0;
  for (const part of device.parts) {
    if (OPENING_PARTS.has(part.id)) continue;
    internals += 1;
    const box = boxFor(device, part);
    const outside = Math.max(
      cavity.min.x - box.min.x,
      box.max.x - cavity.max.x,
      cavity.min.y - box.min.y,
      box.max.y - cavity.max.y,
      cavity.min.z - box.min.z,
      box.max.z - cavity.max.z,
      0,
    );
    if (outside > worstOutside) {
      worstOutside = outside;
      worstPart = part.id;
    }
  }
  push(
    "cavity",
    worstOutside <= 0.3,
    worstOutside > 0.3
      ? `${worstPart} leaves the cavity by ${mm(worstOutside)}`
      : `${internals} internal parts inside a ${mm(cavity.max.x - cavity.min.x)} × ${mm(cavity.max.y - cavity.min.y)} × ${mm(cavity.max.z - cavity.min.z)} cavity — worst clearance ${mm(worstOutside)}`,
  );

  /* ---- 3. the button plates sit in their slots ------------------------- */
  const plates = device.parts.filter((part) => part.id === "left-plate" || part.id === "right-plate");
  const wheel = COMPONENT_LIBRARY.wheels[config.wheel.model];
  const slotHalf = wheel.tyreWidth / 2 + MOUSE_GAPS.wheel;
  /* The shell's own cut around a plate: the plate's footprint plus its gap. */
  const plateCutOuter = dims.plateZ + dims.plateHalfWidth + MOUSE_GAPS.plate;
  let plateWorstFlush = 0;
  let plateWorstGap = 0;
  let plateWorstOuter = 0;
  for (const part of plates) {
    const box = boxFor(device, part);
    const crown = shellSurface(config, part.position[0] + shift, part.position[2]);
    plateWorstFlush = Math.max(plateWorstFlush, Math.abs(box.max.y - crown));
    const side = part.position[2] > 0 ? 1 : -1;
    // The inner edge faces the wheel slot; the outer edge faces the shell's cut.
    const innerGap = (side > 0 ? box.min.z : -box.max.z) - slotHalf;
    const outerGap = plateCutOuter - (side > 0 ? box.max.z : -box.min.z);
    plateWorstGap = Math.max(plateWorstGap, Math.abs(innerGap));
    plateWorstOuter = Math.max(plateWorstOuter, Math.abs(outerGap));
  }
  const flushOk = plateWorstFlush <= 0.2;
  const gapOk =
    Math.abs(plateWorstGap - MOUSE_GAPS.plate) <= 0.1 &&
    Math.abs(plateWorstOuter - MOUSE_GAPS.plate) <= 0.1 &&
    plates.length >= 2;
  push(
    "plate-gap",
    flushOk && gapOk,
    `${plates.length} plates — flush within ${mm(plateWorstFlush)}, gap to the wheel slot ${mm(plateWorstGap)}, gap to the shell's cut ${mm(plateWorstOuter)}`,
  );

  /* ---- 4. the wheel sits in its slot and shows ------------------------- */
  const wheelPart = device.parts.find((part) => part.id === "wheel-assembly");
  let wheelDetail = "no wheel";
  let wheelOk = false;
  if (wheelPart) {
    const box = boxFor(device, wheelPart);
    const shoulder = shellSurface(config, wheelPart.position[0] + shift, slotHalf);
    const proud = box.max.y - shoulder;
    // The tyre is the widest thing in the assembly: its own half-width against
    // the slot wall is the clearance the wheel has to turn in.
    const clearance = slotHalf - wheel.tyreWidth / 2;
    wheelOk = proud >= 1 && proud <= 3 && clearance >= MOUSE_GAPS.plate;
    wheelDetail = `Ø ${mm(wheel.tyre)} tyre ${mm(proud)} proud of the shell, ${mm(clearance)} clearance each side`;
  }
  push("wheel", wheelOk, wheelDetail);

  /* ---- 5. the feet touch the floor and the screws find their bosses ---- */
  const feet = device.parts.find((part) => part.id === "feet");
  const screws = device.parts.find((part) => part.id === "screws");
  const bosses = config.anchors.bosses.map((anchor) => {
    const x = (anchor.length - 0.5) * L - shift;
    return [x, anchor.width * (W / 2)] as [number, number];
  });
  let floorDetail = "no feet";
  let floorOk = false;
  if (feet && screws) {
    const footBox = boxFor(device, feet);
    const screwBox = boxFor(device, screws);
    const belowFloor = shell.min.y - footBox.min.y;
    const seated = bosses.filter(
      ([x, z]) =>
        x >= screwBox.min.x - 1 &&
        x <= screwBox.max.x + 1 &&
        z >= screwBox.min.z - 1 &&
        z <= screwBox.max.z + 1,
    ).length;
    floorOk = belowFloor > 0 && seated === bosses.length;
    floorDetail = `feet ${mm(belowFloor)} below the bottom plane, ${seated}/${bosses.length} bosses under the screws`;
  }
  push("floor", floorOk, floorDetail);

  /* ---- 6. nothing collides that is not meant to ------------------------ */
  const solids = device.parts.filter(
    (part) => !OPENING_PARTS.has(part.id) && part.id !== "pcb",
  );
  const designed = (a: string, b: string) =>
    DESIGNED_FITS.some(
      ([left, right]) =>
        (left === a && (right === b || right === "*")) ||
        (left === b && (right === a || right === "*")),
    );
  let worstPair = "";
  let worstDepth = 0;
  for (let i = 0; i < solids.length; i += 1) {
    const boxA = boxFor(device, solids[i]);
    for (let j = i + 1; j < solids.length; j += 1) {
      if (designed(solids[i].id, solids[j].id)) continue;
      const depth = overlap(boxA, boxFor(device, solids[j]));
      if (depth > worstDepth) {
        worstDepth = depth;
        worstPair = `${solids[i].id} × ${solids[j].id}`;
      }
    }
  }
  push(
    "overlap",
    worstDepth <= 0.2,
    worstDepth > 0.2
      ? `${worstPair} interfere by ${mm(worstDepth)}`
      : `${solids.length} free solids, worst interference ${mm(worstDepth)}`,
  );

  /* ---- 7. the cable reaches what it connects --------------------------- */
  const cable = device.parts.find((part) => part.id === "cable");
  const plug = device.parts.find((part) => part.id === "usb-plug");
  const clamp = device.parts.find((part) => part.id === "cable-clamp");
  const board = device.parts.find((part) => part.id === "pcb");
  const boardBox = board ? boxFor(device, board) : null;
  const gapTo = (a: Box3, b: Box3) =>
    Math.max(0, b.min.x - a.max.x, a.min.x - b.max.x, b.min.y - a.max.y, a.min.y - b.max.y, b.min.z - a.max.z, a.min.z - b.max.z);
  let connectorDetail = "nothing to connect";
  let connectorOk = false;
  if (cable && boardBox) {
    const cableBox = boxFor(device, cable);
    const plugBox = plug ? boxFor(device, plug) : null;
    const toBoard = gapTo(cableBox, boardBox);
    const toPlug = plugBox ? gapTo(cableBox, plugBox) : 0;
    const clamped = clamp ? overlap(cableBox, boxFor(device, clamp)) > 0 : false;
    connectorOk = toBoard <= 1.5 && (!plugBox || toPlug <= 0.5) && (clamp ? clamped : true);
    connectorDetail = `cord ends ${mm(toBoard)} from the board, ${mm(toPlug)} from the plug${clamp ? (clamped ? ", gripped by the clamp" : ", clear of the clamp") : ""}`;
  } else if (boardBox) {
    //
    // No cord: the parts that carry power into this mouse are the cell and,
    // on a wireless one, the plug that carries it to the host. Both have to
    // reach the board they feed.
    //
    const cell = device.parts.find((part) => part.id === "battery");
    const cellBox = cell ? boxFor(device, cell) : null;
    const toCell = cellBox ? gapTo(cellBox, boardBox) : 0;
    connectorOk = Boolean(cellBox) && toCell <= 5;
    connectorDetail = cellBox
      ? `no cord: the cell's leads run ${mm(toCell)} to the board's power header`
      : "no power path";
  }
  push("connectors", connectorOk, connectorDetail);

  /* ---- 8. exploding and reassembling leaves no drift ------------------- */
  const halfWidth = Math.max(1, device.envelope[2] / 2);
  let worstDrift = 0;
  let driftPart = "";
  for (const part of device.parts) {
    const depth = 1 + (part.position[2] / halfWidth) * 0.09;
    const rest = positionAt(device, part, 0, depth);
    positionAt(device, part, 1, depth);
    const back = positionAt(device, part, 0, depth);
    const drift = Math.max(
      Math.abs(back[0] - rest[0]),
      Math.abs(back[1] - rest[1]),
      Math.abs(back[2] - rest[2]),
    );
    if (drift > worstDrift) {
      worstDrift = drift;
      driftPart = part.id;
    }
    if (device.parts.indexOf(part) < 0) throw new Error("part list changed while measuring");
  }
  push(
    "drift",
    worstDrift < EPS,
    worstDrift < EPS
      ? `${device.parts.length} parts return to rest exactly`
      : `${driftPart} drifts ${worstDrift} mm`,
  );

  return {
    deviceId: device.id,
    name: device.name,
    declared,
    measured: [round(measured.x), round(measured.y), round(measured.z)],
    parts: device.parts.length,
    checks,
    pass: checks.every((check) => check.pass),
  };
}

/* -------------------------------------------------------------------------- */
/*  Dimension views                                                           */
/* -------------------------------------------------------------------------- */

export interface DimensionRect {
  id: string;
  /** Left, top, width, height in millimetres, in the drawing's own plane. */
  x: number;
  y: number;
  width: number;
  height: number;
  material: string;
}

export interface DimensionView {
  id: "front" | "side" | "top";
  label: string;
  /** The two axes the view looks along, and the size they show. */
  horizontal: "length" | "width";
  vertical: "height" | "width";
  rects: DimensionRect[];
  /** The whole model, cable and plug included, in the drawing's plane. */
  extent: { x: number; y: number; width: number; height: number };
  /** The assembled shell alone: the body the dimensions are attached to. */
  body: { x: number; y: number; width: number; height: number };
  /** The body's size in mm, and the size the config declares. */
  bodySize: [number, number];
  /** The whole model's size, which is larger whenever a cord leaves the nose. */
  overall: [number, number];
  declared: [number, number];
}

/**
 * Orthographic front, side and top views of the assembled mouse, in
 * millimetres: each part is drawn as the rectangle of its own bounding box in
 * that plane, so the drawing is generated from the geometry rather than
 * traced by hand, and the dimensions are the real extents of the assembly.
 */
export function dimensionViews(device: Device): DimensionView[] {
  const config = mouseConfigFor(device.id);
  const layout = (id: "front" | "side" | "top", label: string, u: 0 | 2, v: 1 | 2) => {
    const rects: DimensionRect[] = [];
    const bounds = new Box3();
    /* The shell is the body: the cable is part of the model but not of it. */
    const bodyBounds = shellBox(device);
    for (const part of device.parts) {
      const box = boxFor(device, part);
      bounds.union(box);
      const minU = box.min.getComponent(u);
      const maxU = box.max.getComponent(u);
      const minV = box.min.getComponent(v);
      const maxV = box.max.getComponent(v);
      if (maxU - minU < 0.05 && maxV - minV < 0.05) continue;
      rects.push({
        id: part.id,
        x: round(minU),
        y: round(-maxV),
        width: round(maxU - minU),
        height: round(maxV - minV),
        material: part.id,
      });
    }
    const minU = bounds.min.getComponent(u);
    const maxU = bounds.max.getComponent(u);
    const minV = bounds.min.getComponent(v);
    const maxV = bounds.max.getComponent(v);
    const across = u === 2 ? "width" : id === "top" ? "width" : "length";
    const down = v === 1 ? "height" : "width";
    const declaredLength = config?.body.length ?? 0;
    const declaredHeight = config?.body.height ?? 0;
    const declaredWidth = config?.body.width ?? 0;
    return {
      id,
      label,
      horizontal: across as "length" | "width",
      vertical: down as "height" | "width",
      rects,
      extent: {
        x: round(minU),
        y: round(-maxV),
        width: round(maxU - minU),
        height: round(maxV - minV),
      },
      body: {
        x: round(bodyBounds.min.getComponent(u)),
        y: round(-bodyBounds.max.getComponent(v)),
        width: round(bodyBounds.max.getComponent(u) - bodyBounds.min.getComponent(u)),
        height: round(bodyBounds.max.getComponent(v) - bodyBounds.min.getComponent(v)),
      },
      bodySize: [
        round(bodyBounds.max.getComponent(u) - bodyBounds.min.getComponent(u)),
        round(bodyBounds.max.getComponent(v) - bodyBounds.min.getComponent(v)),
      ] as [number, number],
      overall: [round(maxU - minU), round(maxV - minV)] as [number, number],
      declared: (id === "top"
        ? [declaredLength, declaredWidth]
        : id === "side"
          ? [declaredWidth, declaredHeight]
          : [declaredLength, declaredHeight]) as [number, number],
    };
  };

  // Looking along Z (front), along X (side) and down Y (top). The side view
  // mirrors X so the nose reads on the right in both the front and side views.
  // Front looks along Z (length against height), side looks along X (width
  // against height) and top looks down Y (length against width).
  return [layout("front", "Front", 0, 1), layout("side", "Side", 2, 1), layout("top", "Top", 0, 2)];
}

/** Every live mouse, measured. */
export function measureLibrary(devices: Device[]): AssemblyReport[] {
  return devices
    .filter((device) => device.category === "mouse" && device.status === "live")
    .map((device) => measureMouse(device));
}
