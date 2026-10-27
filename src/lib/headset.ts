import type { MaterialId } from "./materials";
import { shapeHalfExtent } from "./part-shape";
import type { Device, Part, PartShape } from "./devices";
import type { ChipMark, PcbPlacement } from "./variant";
import { HEADSET_FAULTS } from "./faults";

/* -------------------------------------------------------------------------- */
/*  Config                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * A true-wireless earbud set, modelled the way the product is sold: two earbuds
 * and the case they charge in, in one model.
 *
 * The form is the whole silhouette, the way it is for a mouse. A `sealed` bud
 * has a silicone tip on its nozzle and a pressure-sensing stem; an `open` bud is
 * the open-fit shape with no tip at all, so it loses that part and nothing else
 * changes. Adding a third one is a third config.
 */
export type HeadsetForm = "sealed" | "open";

export interface HeadsetConfig {
  id: string;
  maker: string;
  label: string;
  tagline: string;
  description: string;
  /** The colourway in words, for the spec sheet. */
  colour: string;
  /** Shell pigment: the glossy moulding, bud and case alike. */
  shellTint: string;
  /** Silicone: the ear tips. */
  softTint: string;
  /** Metal: grilles, hinge, eyelet. */
  metalTint: string;
  /** Solder mask colour of the case's board. */
  pcbTint: string;

  form: HeadsetForm;
  /** Silicone tips on the nozzles, and therefore a nozzle they seat on. */
  tips: boolean;

  chip: { name: string; mark: ChipMark };

  /** How the driver is described, without inventing a diameter Apple omits. */
  driver: string;

  /** The head of the earbud, in millimetres: semi-axes. */
  head: { rx: number; ry: number; rz: number };

  /** Apple's published mass for one bud and for the case. */
  weight: { bud: string; case: string };

  /**
   * The ultra-wideband chip on the case's board. The Pro cases carry one so a
   * phone can point at them; the open-fit case does not, and saying otherwise
   * would put a part in the model that the product does not have.
   */
  uwb: "u1" | "u2" | null;

  /**
   * An infrared photoplethysmography sensor in each nozzle, added with the
   * third-generation Pro. It reads blood flow through the skin of the ear
   * canal and is a separate part from the skin-detect sensor.
   */
  heartRate: boolean;

  battery: { capacity: string; voltage: string; cell?: string };

  case: {
    /** External, in mm — the case as sold. */
    width: number;
    height: number;
    depth: number;
    /** Height of the seam the lid hinges on, above the case's mid-plane. */
    seam: number;
    /** How far the lid swings back, in degrees. */
    lidOpen: number;
    /** Distance from the centre line to the middle of each charging well. */
    wellPitch: number;
    /** Cells in the case, and what they hold between them. */
    cells: 1 | 2;
    capacity: string;
    port: "usb-c" | "lightning";
    coil: boolean;
    speaker: boolean;
    lanyard: boolean;
  };

  micCount: number;
  /** The part code the case is marked with. */
  marks: { word: string; code: string };
  usbIds: Array<{ vendorId: string; productId: string; label: string }>;
}

/* -------------------------------------------------------------------------- */
/*  Variants                                                                  */
/* -------------------------------------------------------------------------- */

export const HEADSET_VARIANTS: HeadsetConfig[] = [
  {
    id: "airpods-pro-2",
    maker: "Apple",
    label: "AirPods Pro (2nd gen)",
    tagline:
      "A sealed in-ear bud — one 11 mm driver, one steel button cell and the H2 in its head — in a case with a coil in the floor and a magnet in each well.",
    description:
      "An in-ear bud with a silicone tip, taken apart: the glued shell comes off first, then the clear acoustic frame holding the driver, the button cell and the H2 system in package, with the antenna and the charging contacts running down the stem. Apple lists the earbud at 30.9 × 21.8 × 24.0 mm and the charging case at 45.2 × 60.6 × 21.7 mm; the model here is rebuilt to those proportions, and it is a typical example of that design rather than a scan of one unit. The silicone tip is the only part Apple expects you to change.",
    colour: "gloss white",
    shellTint: "#f0f1f3",
    softTint: "#e4e5e7",
    metalTint: "#9aa1a8",
    pcbTint: "#1d3a2c",
    form: "sealed",
    tips: true,
    chip: { name: "H2", mark: { maker: "APPLE", part: "H2", date: "2240", extra: "SiP" } },
    driver: "Ø 11 mm dynamic, neodymium motor (teardown)",
    head: { rx: 8.6, ry: 8.2, rz: 8.6 },
    weight: { bud: "5.3 g", case: "50.8 g" },
    uwb: "u1",
    heartRate: false,
    battery: { capacity: "49.7 mAh", voltage: "3.66 V", cell: "Ø 10.5 × 3.6 mm" },
    case: {
      width: 60.6,
      height: 45.2,
      depth: 21.7,
      seam: 2,
      lidOpen: 0,
      wellPitch: 14,
      cells: 2,
      capacity: "523 mAh, 1.997 Wh",
      port: "usb-c",
      coil: true,
      speaker: true,
      lanyard: true,
    },
    micCount: 3,
    marks: { word: "APPLE", code: "A2968" },
    usbIds: [],
  },
  {
    id: "airpods-3",
    maker: "Apple",
    label: "AirPods (3rd gen)",
    tagline:
      "The open-fit bud: no silicone tip, a shorter nozzle, and the H1 in the head of a case a little smaller than the Pro's.",
    description:
      "The open-fit bud, taken apart: there is nothing to unclip first, so the shell is the first thing to come off, and the tip the in-ear model carries is simply absent. Inside sit the driver, a button cell in its holder, the H1 the whole wireless side runs on, and the mics that make up the beam-forming array, with the antenna and the charging contacts down the stem. Apple lists the earbud at 30.8 × 18.3 × 19.2 mm and the charging case at 46.4 × 54.4 × 21.5 mm; the model here is rebuilt to those proportions, and it is a typical example of that design rather than a scan of one unit.",
    colour: "gloss white",
    shellTint: "#f0f1f3",
    softTint: "#e4e5e7",
    metalTint: "#9aa1a8",
    pcbTint: "#1d3a2c",
    form: "open",
    tips: false,
    chip: { name: "H1", mark: { maker: "APPLE", part: "H1", date: "2110", extra: "SoC" } },
    driver: "custom high-excursion dynamic",
    head: { rx: 8.0, ry: 7.9, rz: 8.1 },
    weight: { bud: "4.28 g", case: "37.91 g" },
    uwb: null,
    heartRate: false,
    battery: { capacity: "133 mWh", voltage: "3.67 V" },
    case: {
      width: 54.4,
      height: 46.4,
      depth: 21.38,
      seam: 2,
      lidOpen: 0,
      wellPitch: 12.6,
      cells: 1,
      capacity: "345 mAh, 1.327 Wh",
      port: "lightning",
      coil: true,
      speaker: false,
      lanyard: false,
    },
    micCount: 3,
    marks: { word: "APPLE", code: "A2566" },
    usbIds: [],
  },
  {
    id: "airpods-pro-3",
    maker: "Apple",
    label: "AirPods Pro (3rd gen)",
    tagline:
      "The current in-ear bud: a deeper body, the H2, and a heart-rate sensor sharing the nozzle with the driver.",
    description:
      "The third-generation Pro, taken apart: the silicone tip comes off first, then the glued shell, and inside the deeper head sit the driver, a button cell, the H2 system in package and an infrared heart-rate sensor looking down the nozzle beside the acoustic path. Apple lists each earbud at 30.9 × 19.2 × 27.0 mm and 5.55 g, and the case at 47.2 × 62.2 × 21.8 mm and 43.99 g. The case moves from the Pro 2's two cells to one, adds a second-generation ultra-wideband chip, and keeps the speaker and lanyard loop. Teardown reporting puts the buds at 0.221 Wh each and the case at 1.334 Wh; the model here is rebuilt to the published proportions and is a typical example of that design rather than a scan of one unit.",
    colour: "gloss white",
    shellTint: "#f0f1f3",
    softTint: "#e4e5e7",
    metalTint: "#9aa1a8",
    pcbTint: "#1d3a2c",
    form: "sealed",
    tips: true,
    chip: { name: "H2", mark: { maker: "APPLE", part: "H2", date: "2530", extra: "SiP" } },
    driver: "custom high-excursion dynamic (HDR amplifier)",
    head: { rx: 7.8, ry: 8.2, rz: 9.4 },
    weight: { bud: "5.55 g", case: "43.99 g" },
    uwb: "u2",
    heartRate: true,
    battery: { capacity: "0.221 Wh (teardown)", voltage: "" },
    case: {
      width: 62.2,
      height: 47.2,
      depth: 21.8,
      seam: 2,
      lidOpen: 0,
      wellPitch: 13,
      cells: 1,
      capacity: "1.334 Wh (teardown)",
      port: "usb-c",
      coil: true,
      speaker: true,
      lanyard: true,
    },
    micCount: 3,
    marks: { word: "APPLE", code: "A3122" },
    usbIds: [],
  },
];

export function headsetConfigFor(deviceId: string): HeadsetConfig | undefined {
  return HEADSET_VARIANTS.find((config) => config.id === deviceId);
}

/* -------------------------------------------------------------------------- */
/*  The earbud's own geometry                                                 */
/* -------------------------------------------------------------------------- */

/**
 * The bud, in its own frame, in millimetres.
 *
 * The frame is anatomical rather than decorative: **Y is the earbud's length**
 * (head at the top, stem hanging below it) and **Z is the nozzle axis**, so −Z
 * leaves the tip and +Z is the back of the head. X is what is left — the bud's
 * own front and back, which is where the mic ports and the touch surface sit.
 *
 * The nozzle is deliberately short and rises as it leaves the head. That is the
 * one measurement the whole model is built around: a bud 24 mm deep cannot lie
 * across a case whose inside is 19 mm, so the tip points across the case's
 * *width*, where there is room for it, and the bud's own depth is what settles
 * into the moulding.
 */
export const BUD_GEOMETRY = {
  /** The head: an egg with a flatter back, carrying the driver and the cell. */
  head: { y: 7.6, z: -0.6 },
  /**
   * The stem: a flat-sided column under the middle of the head, tapering to a
   * rounded charging end. It hangs straight down — the slight lean the old
   * model carried was not in the product, and it made the two buds read as
   * different shapes once one was mirrored.
   */
  stem: {
    top: -0.6,
    bottom: -16.2,
    xTop: 0,
    xBottom: 0,
    z: 0.4,
    halfX: [3.0, 2.5],
    halfZ: [2.25, 2.0],
  },
  /** The nozzle: the sound outlet, tilted up so the tip stands clear of it. */
  nozzle: { y: 2.0, z: -5.2, tilt: 18, length: 4.2, r: [4.6, 4.0] },
  /** The silicone tip, on the in-ear model only. */
  tip: { length: 3.0, r: [4.0, 5.6] },
  /** Wall of the shell, which is what the cavity inside it is inset by. */
  wall: 0.9,
} as const;

/** Where a point on the nozzle's axis sits, `d` millimetres out from the head. */
export function nozzlePoint(d: number): [number, number] {
  const tilt = (BUD_GEOMETRY.nozzle.tilt * Math.PI) / 180;
  return [
    BUD_GEOMETRY.nozzle.y + Math.sin(tilt) * d,
    BUD_GEOMETRY.nozzle.z - Math.cos(tilt) * d,
  ];
}

/** The total length of nozzle and tip together, in millimetres. */
export function nozzleReach(config: HeadsetConfig): number {
  return BUD_GEOMETRY.nozzle.length + (config.tips ? BUD_GEOMETRY.tip.length : 0);
}

/**
 * The bud's own bounding box, read off the geometry above rather than typed in:
 * the mouth of the tip is a tilted circle, so its rim reaches further along the
 * nozzle axis than its centre does, and the well has to clear the rim.
 */
export function budExtent(config: HeadsetConfig) {
  const [mouthY, mouthZ] = nozzlePoint(nozzleReach(config));
  const flare = config.tips ? BUD_GEOMETRY.tip.r[1] : BUD_GEOMETRY.nozzle.r[1];
  const tilt = (BUD_GEOMETRY.nozzle.tilt * Math.PI) / 180;
  return {
    minX: -config.head.rx,
    maxX: config.head.rx,
    minY: BUD_GEOMETRY.stem.bottom,
    maxY: BUD_GEOMETRY.head.y + config.head.ry,
    minZ: mouthZ - flare * Math.sin(tilt),
    maxZ: BUD_GEOMETRY.head.z + config.head.rz,
    mouth: [mouthY, mouthZ] as [number, number],
  };
}

/* -------------------------------------------------------------------------- */
/*  Layout                                                                    */
/* -------------------------------------------------------------------------- */

export const HEADSET_GAPS = {
  /** Wall of the two mouldings, and the floor of the case's cavity. */
  wall: 1.1,
  /** How far the wells' floors stand above the cavity's own floor. */
  layer: 7.3,
  /** Clearance between a bud's charging end and its well's floor. */
  pogoGap: 2,
  /** How far a well's wall stands off the bud's own outline. */
  wellClearance: 0.6,
} as const;

export interface HeadsetLayout {
  case: {
    halfWidth: number;
    halfDepth: number;
    bottom: number;
    seam: number;
    top: number;
    wall: number;
    /** The internal cavity. */
    interiorX: number;
    interiorZ: number;
    floorY: number;
    /** The floor of the wells: the top layer of everything stacked below. */
    wellFloor: number;
  };
  /**
   * The lid, shut on its hinge. The mounting angle stays in the layout so a
   * future teardown step can swing it open; at rest the case is the object you
   * would pick up, not a lid standing behind an empty body.
   */
  lid: {
    angle: number;
    pivot: [number, number];
    position: [number, number, number];
    size: [number, number, number];
  };
  hinge: { x: number; y: number; radius: number; pin: number };
  wells: {
    pitch: number;
    halfZ: number;
    halfX: number;
    floor: number;
  };
  /** Where each bud sits. The right bud is the mirrored one. */
  bud: {
    x: number;
    y: number;
    /** Per side, left first. */
    z: [number, number];
    extent: ReturnType<typeof budExtent>;
  };
  /** The layers stacked under the wells, from the bottom up. */
  layers: { coil: number; pcb: number; cell: number; cellZ: number; cellThickness: number };
  port: [number, number, number];
  led: [number, number, number];
  speaker: [number, number, number];
  lanyard: [number, number, number];
}

function mm(value: number): number {
  return Math.round(value * 100) / 100;
}

export function headsetLayout(config: HeadsetConfig): HeadsetLayout {
  const { width, height, depth, seam, wellPitch } = config.case;
  const wall = HEADSET_GAPS.wall;
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const bottom = -height / 2;
  const top = height / 2;
  const interiorX = halfDepth - wall;
  const interiorZ = halfWidth - wall;
  const floorY = bottom + HEADSET_GAPS.wall;
  const wellFloor = floorY + HEADSET_GAPS.layer;

  /* ---- the hinge, and the lid standing open on it ---- */
  const pivot: [number, number] = [halfDepth - 1, seam - 0.4];
  const angle = (-config.case.lidOpen * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  /**
   * The lid is authored open: the geometry is built shut and swung about the
   * hinge, and the two numbers that describe it — where its centre ends up and
   * how big its box is when it gets there — have to be the same here as in the
   * builder. Rotating the shut box's four corners and taking their own bounding
   * box is that agreement, in four lines.
   */
  const corners: Array<[number, number]> = [];
  for (const x of [-halfDepth - pivot[0], halfDepth - pivot[0]]) {
    for (const y of [seam - pivot[1], top - pivot[1]]) {
      corners.push([x * cos - y * sin, x * sin + y * cos]);
    }
  }
  const xs = corners.map((point) => point[0]);
  const ys = corners.map((point) => point[1]);
  const lidMinX = Math.min(...xs);
  const lidMaxX = Math.max(...xs);
  const lidMinY = Math.min(...ys);
  const lidMaxY = Math.max(...ys);

  /* ---- the wells, and the bud standing in each one ---- */
  const extent = budExtent(config);
  const halfZ = (extent.maxZ - extent.minZ) / 2 + HEADSET_GAPS.wellClearance;
  /**
   * The bud's own centre line against the well's. The nozzle makes the bud
   * lopsided, so the middle of the bud is not the middle of the pocket it drops
   * into — this is the difference, and it is why a bud looks centred when it is
   * sitting in its well.
   */
  const budOffZ = (extent.maxZ + extent.minZ) / 2;
  const budZ: [number, number] = [-(wellPitch - budOffZ), wellPitch - budOffZ];
  const budY = wellFloor + HEADSET_GAPS.pogoGap - extent.minY;

  /* ---- the layers under the wells ---- */
  const cellThickness = config.case.cells === 2 ? 3.6 : 4.2;
  const layers = {
    coil: floorY + 0.6,
    pcb: floorY + 2.7,
    cell: floorY + 5.9,
    cellZ: Math.min(interiorZ - 8, wellPitch + 3),
    cellThickness,
  };

  return {
    case: {
      halfWidth: mm(halfWidth),
      halfDepth: mm(halfDepth),
      bottom: mm(bottom),
      seam,
      top: mm(top),
      wall,
      interiorX: mm(interiorX),
      interiorZ: mm(interiorZ),
      floorY: mm(floorY),
      wellFloor: mm(wellFloor),
    },
    lid: {
      angle,
      pivot: [mm(pivot[0]), mm(pivot[1])],
      position: [
        mm((lidMinX + lidMaxX) / 2 + pivot[0]),
        mm((lidMinY + lidMaxY) / 2 + pivot[1]),
        0,
      ],
      size: [mm(lidMaxX - lidMinX), mm(lidMaxY - lidMinY), width],
    },
    hinge: { x: mm(halfDepth - 0.6), y: mm(seam - 0.4), radius: 1.7, pin: 0.8 },
    wells: {
      pitch: wellPitch,
      halfZ: mm(halfZ),
      halfX: mm(interiorX - 0.35),
      floor: mm(wellFloor),
    },
    bud: { x: 0.4, y: mm(budY), z: [mm(budZ[0]), mm(budZ[1])], extent },
    layers: {
      coil: mm(layers.coil),
      pcb: mm(layers.pcb),
      cell: mm(layers.cell),
      cellZ: mm(layers.cellZ),
      cellThickness,
    },
    port: [mm(-halfDepth + 0.2), mm(bottom + 3.6), 0],
    led: [mm(-halfDepth + 0.35), mm(seam - 3.4), 0],
    speaker: [mm(-3.0), mm(layers.cell - 1.8), 0],
    lanyard: [mm(halfDepth - 4.4), mm(-0.4), mm(halfWidth - 0.2)],
  };
}

export type HeadsetDims = HeadsetLayout;

/** A bud's own origin in device space, and whether it is the mirrored one. */
export function budAt(
  dims: HeadsetDims,
  side: 0 | 1,
): { position: [number, number, number]; mirror: boolean } {
  return {
    position: [dims.bud.x, dims.bud.y, dims.bud.z[side]],
    mirror: side === 1,
  };
}

/** A point on a bud's own axis, in device space. */
export function budPoint(
  dims: HeadsetDims,
  side: 0 | 1,
  y: number,
  z: number,
): [number, number, number] {
  const bud = budAt(dims, side);
  return [
    bud.position[0],
    mm(bud.position[1] + y),
    mm(bud.position[2] + (bud.mirror ? -z : z)),
  ];
}

/** The middle of a part that exists on both buds, which is where it is placed. */
export function pairPoint(dims: HeadsetDims, y: number, z: number): [number, number, number] {
  const left = budPoint(dims, 0, y, z);
  const right = budPoint(dims, 1, y, z);
  return [left[0], left[1], mm((left[2] + right[2]) / 2)];
}

/* -------------------------------------------------------------------------- */
/*  Parts                                                                     */
/* -------------------------------------------------------------------------- */

const box = (size: [number, number, number]): PartShape => ({ kind: "box", size });

/**
 * The case's own board. The placements are board-local millimetres — x across
 * the case's depth, z along its width — and the same list seeds the traces,
 * pads and silkscreen the board is drawn with, so the chips this part names are
 * the chips the board was laid out for.
 */
export function caseBoardPlacements(config: HeadsetConfig): PcbPlacement[] {
  const placements: PcbPlacement[] = [];
  // The open-fit case has no UWB radio and no speaker, so its board is laid out
  // without those two packages rather than carrying pads for parts it lacks.
  if (config.uwb) {
    placements.push({
      id: "u1",
      role: "mcu",
      x: 0,
      z: 17,
      length: 5.2,
      width: 5.2,
      side: "front",
      pins: 32,
      designator: "U1",
    });
  }
  placements.push(
    { id: "charger", role: "mcu", x: -1.6, z: 4, length: 4, width: 4, side: "front", pins: 24, designator: "U2" },
    { id: "coil-driver", role: "mcu", x: -1.2, z: -18.4, length: 3, width: 3, side: "front", pins: 12, designator: "U4" },
    { id: "hall", role: "mcu", x: 3.4, z: 20.4, length: 1.6, width: 1.6, side: "front", designator: "U5" },
  );
  if (config.case.speaker) {
    placements.push({
      id: "amp",
      role: "mcu",
      x: 0.6,
      z: -12,
      length: 3.2,
      width: 3.2,
      side: "front",
      pins: 16,
      designator: "U3",
    });
  }
  for (let i = 0; i < 6; i += 1) {
    placements.push({
      id: `cap-${i}`,
      role: "cap",
      x: 5,
      z: -3.4 - i * 3,
      length: 0.9,
      width: 0.5,
      side: "front",
      designator: `C${i + 1}`,
    });
    placements.push({
      id: `r-${i}`,
      role: "resistor",
      x: -5,
      z: 7 + i * 3,
      length: 1,
      width: 0.55,
      side: "front",
      designator: `R${i + 1}`,
    });
  }
  return placements;
}

/** One entry of the parts table, before it is bent into a `Part`. */
interface Role {
  id: string;
  name: string;
  spec: string;
  material: MaterialId;
  tint?: string;
  materialUse: string;
  summary: string;
  detail: string;
  connectsTo: string;
  features?: string[];
  /** Where the ray to the camera comes from, in device space. */
  position: [number, number, number];
  explode: [number, number, number];
  teardownOrder: number;
  shape: PartShape;
  /** Overridden for the parts whose failure copy is shared by role. */
  failure?: string;
  check?: string;
}

/**
 * Every part of the product, in the order the explosion cascade runs: the outer
 * surfaces leave first, then the assemblies they cover, then what is inside
 * those. `teardownOrder` is the real disassembly sequence, which is a different
 * thing again — a bud comes out of the case before the case is opened, and a
 * bud's shell comes off before anything inside it moves.
 */
export function buildHeadsetParts(config: HeadsetConfig): Part[] {
  const dims = headsetLayout(config);
  const extent = dims.bud.extent;
  const roles: Role[] = [];

  /* ---- the case's outside ------------------------------------------------ */

  roles.push({
    id: "case-lid",
    name: "Lid",
    spec: `PC · gloss white · ${(dims.case.halfWidth * 2).toFixed(1)} × ${(
      dims.case.top - dims.case.seam
    ).toFixed(1)} × ${(dims.case.halfDepth * 2).toFixed(1)} mm shell`,
    material: "glossyShell",
    tint: config.shellTint,
    materialUse: "Injection-moulded polycarbonate, polished tool",
    summary: "The lid, hinged at the back and domed to clear the buds' heads.",
    detail:
      "One moulding: a domed top, an inner rim that lands on the seam, and the magnets that hold it shut glued into its front lip. Its hinge half is electroplated plastic rather than metal, which is why it looks like aluminium and weighs like plastic. The mark inside it is pad-printed from the tool, not applied.",
    connectsTo:
      "Swings on the hinge pin at the back of the case. Its front lip shuts against the body's, where a magnet pair holds it closed.",
    features: ["domed top", "inner rim", "closing magnets", "hinge half", "pad-printed mark"],
    position: dims.lid.position,
    explode: [16, 30, 0],
    teardownOrder: 18,
    shape: box(dims.lid.size),
  });

  if (config.case.lanyard) {
    roles.push({
      id: "case-lanyard",
      name: "Lanyard eyelet",
      spec: "Aluminium · 18 × 4 mm eye, 1.4 mm wall",
      material: "metalShell",
      tint: config.metalTint,
      materialUse: "Recycled aluminium, anodised",
      summary: "The metal loop on the side of the case that a lanyard clips to.",
      detail:
        "An 18 mm eye, 4 mm deep, pressed into the case's side wall with its tail running to a metal pad around the port. The tail is what makes it more than a handle: a metal part bonded to the inside of a case is exactly what a radio wants for an aerial, and a case this small holding a Find My signal this well suggests this one is doing both jobs.",
      connectsTo:
        "Presses into a slot in the side of the case, with its tail bonded to the pad around the charging port.",
      features: ["pressed eye", "inner tail", "bonded pad"],
      position: dims.lanyard,
      explode: [0, 4, 34],
      teardownOrder: 19,
      shape: { kind: "torus", radius: 4.4, tube: 1.1 },
    });
  }

  roles.push({
    id: "case-led",
    name: "Status LED and light pipe",
    spec: "LED · 1.2 × 1.6 mm die behind a 4 mm window",
    material: "ledLens",
    tint: config.shellTint,
    materialUse: "Moulded light pipe behind a polished window",
    summary: "The light on the front that says the case is charging, or the buds are.",
    detail:
      "One package with an amber die and a green one, on the board at the back of the case, and a moulded pipe that carries its light forward to the front wall. The window is polished on the tool so it needs no cover: the light leaves through the same moulding as everything else, which is why it can be this small.",
    connectsTo:
      "Driven by the charging IC on the case's board through a series resistor. Its pipe presses into the window in the case's front wall.",
    features: ["amber and green dies", "moulded pipe", "polished window"],
    position: dims.led,
    explode: [-34, 12, 0],
    teardownOrder: 30,
    shape: box([3, 3.4, 7]),
  });

  roles.push({
    id: config.case.port === "usb-c" ? "usb-c-port" : "lightning-port",
    name: config.case.port === "usb-c" ? "USB-C port" : "Lightning port",
    spec:
      config.case.port === "usb-c"
        ? "Steel · 8.6 × 3.4 mm receptacle on a flex, 0.25 mm shell"
        : "Steel · 8.4 × 3.1 mm receptacle on a flex",
    material: "metalShell",
    tint: config.metalTint,
    materialUse: "Stamped steel shell over a moulded tongue, on a polyimide flex",
    summary: "The wired charging port in the case's front wall, at the bottom.",
    detail:
      "A receptacle on its own flex rather than pins pressed into the board, because a flex absorbs the sideways force of a cable being wrenched out. It is the one opening in the case that leads straight inside, which is why it is also the part that lets water in — and the reason a case that has been in the sea is a paperweight rather than a repair.",
    connectsTo:
      "Its flex runs under the wells to the board; its shell is clamped to a bracket that braces it against the wall.",
    features: ["drop-in receptacle", "polyimide flex", "bracing bracket"],
    position: dims.port,
    explode: [-40, -6, 0],
    teardownOrder: 29,
    shape: { kind: "cShell", length: 8.6, height: 3.4, width: 7.6, wall: 0.25 },
  });

  roles.push({
    id: "case-body",
    name: "Case body",
    spec: `PC · gloss white · ${(dims.case.halfWidth * 2).toFixed(1)} × ${(
      dims.case.seam - dims.case.bottom
    ).toFixed(1)} × ${(dims.case.halfDepth * 2).toFixed(1)} mm`,
    material: "glossyShell",
    tint: config.shellTint,
    materialUse: "Injection-moulded polycarbonate, polished tool",
    summary: "The lower half: two charging wells, the hinge seats, and the whole bottom of the case.",
    detail:
      "One shot with two pockets cut into it, each shaped around a bud's head so it drops onto its contacts without being aimed. Under the pockets sit the board, the cells and the coil; the walls are 1.1 mm because the pockets leave nothing else to carry the shape. Every opening is a moulded feature — the port, the LED window, the eyelet slot and the hinge seats — which is why the tool, not the assembly, is what this case is made of.",
    connectsTo:
      "The lid hinges on its back wall. The wells hold the buds, the board and cells sit under the pocket floors, and the coil is bonded inside its bottom.",
    features: [
      "two charging wells",
      "hinge seats",
      "port opening",
      "LED window",
      "rib between the wells",
    ],
    position: [0, (dims.case.bottom + dims.case.seam) / 2, 0],
    explode: [0, -38, 0],
    teardownOrder: 21,
    shape: box([
      dims.case.halfDepth * 2,
      dims.case.seam - dims.case.bottom,
      dims.case.halfWidth * 2,
    ]),
  });

  roles.push({
    id: "case-hinge",
    name: "Hinge",
    spec: `Steel pin Ø ${(dims.hinge.pin * 2).toFixed(1)} mm · electroplated plastic knuckles, ${
      Math.round(dims.case.halfWidth * 0.5)
    } mm barrel`,
    material: "metalShell",
    tint: config.metalTint,
    materialUse: "Steel pin through plated plastic knuckles, with a bistable steel strap",
    summary: "The pin the lid turns on, and the strap that snaps it open or shut.",
    detail:
      "A metal pin through two plated plastic knuckles, and a thin steel strap across the back bent so that it holds two positions instead of one. That strap is the click you feel: it stores a little energy as the lid passes half way and gives it back on either side, which is why the lid neither swings open by itself nor falls shut on your fingers.",
    connectsTo:
      "The pin passes through the knuckles in the lid and the back wall of the body; the strap is anchored in the body and pushes on the lid.",
    features: ["steel pin", "plated knuckles", "bistable spring strap"],
    position: [dims.hinge.x, dims.hinge.y, 0],
    explode: [30, 12, 0],
    teardownOrder: 20,
    shape: box([4, 4.4, dims.case.halfWidth * 1.1]),
  });

  roles.push({
    id: "case-pairing-button",
    name: "Pairing button",
    spec: "PC button over a tactile switch · Ø 6 mm, 0.35 mm travel",
    material: "glossyShell",
    tint: config.shellTint,
    materialUse: "Moulded polycarbonate button over a metal-dome tactile switch",
    summary: "The flush button on the back of the case that pairs it, or resets it.",
    detail:
      "A moulded cap sitting almost flush with the back wall, over a metal dome on a small switch. It is deliberately hard to press by accident: one press puts the case into pairing, and a long hold resets it. The dome is what gives it the click, and the switch behind it is the only user-operated part on the outside of the case.",
    connectsTo:
      "Clips into the back wall and presses a tactile switch on the case's board through a short flex.",
    features: ["flush moulded cap", "metal dome", "tactile switch", "pair and reset"],
    position: [dims.case.halfDepth - 0.3, dims.case.seam - 6, 0],
    explode: [36, -10, 0],
    teardownOrder: 28,
    shape: box([7, 6, 6]),
  });

  /* ---- the buds' outsides ----------------------------------------------- */

  const budCentreY = (extent.minY + extent.maxY) / 2;
  const budCentreZ = (extent.minZ + extent.maxZ) / 2;

  roles.push({
    id: "bud-shell",
    name: "Earbud shell",
    spec: `PC · gloss white · ${(extent.maxY - extent.minY).toFixed(1)} × ${(
      extent.maxZ - extent.minZ
    ).toFixed(1)} × ${(extent.maxX - extent.minX).toFixed(1)} mm, ${
      BUD_GEOMETRY.wall
    } mm wall`,
    material: "glossyShell",
    tint: config.shellTint,
    materialUse: "Injection-moulded polycarbonate, polished tool, bonded with adhesive",
    summary: "The sealed outer moulding of each bud: head, nozzle and stem in one glossy piece.",
    detail:
      "Two shells joined along a hidden seam with adhesive and then finished so the joint cannot be seen or felt. There is no screw and no clip anywhere in it: the shell is glued shut, which is the single fact that decides everything about repairing one. Look at the flat faces of the stem — those are not styling. They are the surfaces the touch control and the pressure sensor read through.",
    connectsTo:
      "Bonded shut around the acoustic frame. The nozzle carries the tip, and the charging end at the bottom of the stem is what lands on the case's contacts.",
    features: ["glued seam", "flat stem faces", "nozzle", "mic ports", "pressure vent"],
    position: pairPoint(dims, budCentreY, budCentreZ),
    explode: [0, 42, 0],
    teardownOrder: 3,
    shape: box([
      extent.maxX - extent.minX,
      extent.maxY - extent.minY,
      extent.maxZ - extent.minZ + dims.wells.pitch * 2,
    ]),
  });

  const nozzleMid = nozzlePoint(BUD_GEOMETRY.nozzle.length / 2);
  const nozzleEnd = nozzlePoint(BUD_GEOMETRY.nozzle.length);
  const tipMid = nozzlePoint(BUD_GEOMETRY.nozzle.length + BUD_GEOMETRY.tip.length / 2);

  /**
   * A part that exists once per bud, at a mirror image of the other. The two are
   * separate parts rather than one, because a nozzle points one way on the left
   * bud and the other way on the right: a single part could only travel in one
   * direction, and one of the two would have to come off backwards.
   */
  const perSide = (
    id: string,
    name: string,
    side: 0 | 1,
    role: Omit<Role, "id" | "name" | "position" | "explode" | "shape" | "teardownOrder">,
    at: [number, number],
    outward: [number, number, number],
    teardownOrder: number,
    shape: PartShape,
  ) => {
    const mirrored: [number, number, number] =
      side === 1 ? [-outward[0], outward[1], -outward[2]] : outward;
    roles.push({
      ...role,
      id,
      name,
      position: budPoint(dims, side, at[0], at[1]),
      explode: mirrored,
      teardownOrder,
      shape,
    });
  };

  if (config.tips) {
    perSide(
      "left-ear-tip",
      "Left ear tip",
      0,
      {
        spec: `Silicone · Ø ${(BUD_GEOMETRY.tip.r[1] * 2).toFixed(1)} mm mouth, ${BUD_GEOMETRY.tip.length} mm tall`,
        material: "silicone",
        tint: config.softTint,
        materialUse: "Liquid silicone rubber, 40 Shore A",
        summary:
          "The soft tip that seals the nozzle against your ear canal — and the only part here you can replace.",
        detail:
          "A silicone funnel that pushes onto the nozzle and grips it with its own inner lip, so it comes off with a fingernail and no tool. Its size decides how much of the bass you hear, because a tip that does not seal leaks the low end away — which is what the fit test in the settings is actually measuring. The mesh in its mouth is bonded in, so a torn tip is a new tip.",
        connectsTo:
          "Grips the nozzle's seat. Touches nothing electrical: it is a seal, not a sensor.",
        features: ["silicone seal", "inner grip lip", "bonded acoustic mesh"],
        failure: HEADSET_FAULTS["ear-tip"].failure,
        check: HEADSET_FAULTS["ear-tip"].check,
      },
      tipMid,
      [0, 4, -30],
      1,
      { kind: "cylinder", radius: BUD_GEOMETRY.tip.r[1], height: BUD_GEOMETRY.tip.length, axis: "z" },
    );
    perSide(
      "right-ear-tip",
      "Right ear tip",
      1,
      {
        spec: `Silicone · Ø ${(BUD_GEOMETRY.tip.r[1] * 2).toFixed(1)} mm mouth, ${BUD_GEOMETRY.tip.length} mm tall`,
        material: "silicone",
        tint: config.softTint,
        materialUse: "Liquid silicone rubber, 40 Shore A",
        summary: "The other tip. Both are the same moulding, so either fits either bud.",
        detail:
          "The two tips are identical parts — nothing about them is handed, which is why a spare tip is sold on its own and why you can swap them to even out the wear. They are also what gets lost: a bud with a tip that has gone hard or rolled off will sound thinner on that side, and it will not tell you that is why.",
        connectsTo:
          "Grips the right bud's nozzle seat. Nothing electrical.",
        features: ["identical to the left", "inner grip lip", "bonded acoustic mesh"],
        failure: HEADSET_FAULTS["ear-tip"].failure,
        check: HEADSET_FAULTS["ear-tip"].check,
      },
      tipMid,
      [0, 4, -30],
      2,
      { kind: "cylinder", radius: BUD_GEOMETRY.tip.r[1], height: BUD_GEOMETRY.tip.length, axis: "z" },
    );
  }

  for (const side of [0, 1] as const) {
    const left = side === 0;
    perSide(
      left ? "left-nozzle-mesh" : "right-nozzle-mesh",
      left ? "Left nozzle mesh" : "Right nozzle mesh",
      side,
      {
        spec: `Stainless mesh · Ø ${(BUD_GEOMETRY.nozzle.r[1] * 2).toFixed(1)} mm, 0.4 mm thick`,
        material: "metalShell",
        tint: config.metalTint,
        materialUse: "Woven stainless mesh, bonded into the nozzle's seat",
        summary: "The fine steel mesh over the sound outlet, keeping dust and earwax out.",
        detail:
          "A crimped ring of woven stainless, bonded into the mouth of the nozzle. It has to pass the whole audio band without colouring it and still stop a grain of dust, which is why it is woven rather than punched: the openings are a fraction of a millimetre across and there are thousands of them. Wax sitting on the face of it is the commonest reason one bud goes quiet, and it is also the reason that side is quieter and not silent.",
        connectsTo:
          "Bonded into the nozzle's seat, under the silicone tip, so it cannot be cleaned from the outside without taking the tip off.",
        features: ["woven mesh", "crimped ring", "bonded seat"],
        failure: HEADSET_FAULTS["nozzle-mesh"].failure,
        check: HEADSET_FAULTS["nozzle-mesh"].check,
      },
      nozzleEnd,
      [0, -4, -20],
      left ? 6 : 7,
      { kind: "cylinder", radius: BUD_GEOMETRY.nozzle.r[1], height: 0.4, axis: "z" },
    );

    perSide(
      left ? "left-driver" : "right-driver",
      left ? "Left speaker driver" : "Right speaker driver",
      side,
      {
        spec: config.driver,
        material: "metalShell",
        tint: config.metalTint,
        materialUse:
          "Mylar diaphragm on a steel basket over a neodymium magnet, with a copper voice coil",
        summary: "The 11 mm moving-coil driver: the part that actually makes the sound.",
        detail:
          "A coil of copper in a magnetic gap, glued to a diaphragm a little over a centimetre across, with a spider behind it keeping the coil centred. Current through the coil pushes it one way and pulls it the other, and the diaphragm moves the air with it. Apple calls it high excursion because it travels a long way for its size: more travel moves more air, and moving air is the only way a driver this small produces bass.",
        connectsTo:
          "Bonded and screwed into the acoustic frame, firing into the nozzle. Its two leads solder to the frame's contacts.",
        features: ["neodymium motor", "copper voice coil", "mylar diaphragm", "rear vent"],
        failure: HEADSET_FAULTS.driver.failure,
        check: HEADSET_FAULTS.driver.check,
      },
      [nozzleMid[0] + 0.6, nozzleMid[1] + 1.4],
      [0, -14, -12],
      left ? 8 : 9,
      { kind: "cylinder", radius: 5.5, height: 3.4, axis: "z" },
    );
  }

  /* ---- inside the bud --------------------------------------------------- */

  roles.push({
    id: "bud-chassis",
    name: "Acoustic frame",
    spec: "PC · clear · 26 × 17 mm frame, 0.8 mm wall",
    material: "plasticClear",
    tint: "#dfe6ec",
    materialUse: "Clear moulded polycarbonate, the structural part of the bud",
    summary: "The clear frame inside the shell that holds the driver, the cell and the board in line.",
    detail:
      "Not a bracket: this is the bud's real chassis, and the shell around it is mostly a skin. The driver sits in the front chamber it forms, the cell behind that, and the wall between them is a sealed rib, because the space in front of a driver must not connect to the space behind it or the bass cancels itself out. The channel moulded down the side is the vent that lets pressure out of your ear as the seal moves.",
    connectsTo:
      "The shell is bonded over it. The driver, the battery and the board all mount to it, and the stem's flex runs down inside it.",
    features: ["sealed front chamber", "driver mount", "cell cradle", "pressure vent channel"],
    position: pairPoint(dims, BUD_GEOMETRY.head.y - 1.4, BUD_GEOMETRY.head.z + 1.6),
    explode: [-14, 26, 0],
    teardownOrder: 4,
    shape: box([13, 26, dims.wells.pitch * 2 + 10]),
  });

  roles.push({
    id: "bud-flex",
    name: "Stem flex",
    spec: "Flex · 0.12 mm polyimide ribbon, folded twice",
    material: "polyimide",
    materialUse: "Polyimide ribbon with gold-plated pads, folded to fit the stem",
    summary: "The folded ribbon that wires the stem's sensors and contacts to the board in the head.",
    detail:
      "A flex printed circuit, not a bundle of wires: conductors etched on a ribbon and folded to fit down a stem 5 mm across. Everything in the stem hangs off it — the microphones, the touch surface, the antenna feed and the charging contacts — and each of those joins is a place a drop can end the bud. A fine ZIF connector joins the head's board to the ribbon where it crosses into the stem; the far end is soldered where it lands, because a connector would not fit down there.",
    connectsTo:
      "Starts at the board in the head, folds down the stem, and solders to the contacts, the mics and the touch surface on the way.",
    features: ["etched conductors", "folded to fit", "soldered lands", "shielding layer"],
    failure: HEADSET_FAULTS.flex.failure,
    check: HEADSET_FAULTS.flex.check,
    position: pairPoint(dims, BUD_GEOMETRY.stem.top - 3.4, BUD_GEOMETRY.stem.z),
    explode: [16, 20, 0],
    teardownOrder: 5,
    shape: box([6, 18, dims.wells.pitch * 2 + 8]),
  });

  roles.push({
    id: "bud-mics",
    name: "Microphones",
    spec: `MEMS · ${config.micCount} per bud, 3 × 2.5 × 1 mm each`,
    material: "metalShell",
    tint: "#7f868e",
    materialUse: "Silicon MEMS membrane in a steel lid, behind a bonded dust mesh",
    summary: `Three capsules per bud: voice at the bottom of the stem, ambient at the top, and one aimed at your ear.`,
    detail:
      "Each one is a silicon membrane in a package with a hole in its lid, and each has a different job. The lower stem mic picks up your voice; the upper one faces outward and listens to the room, so noise cancellation knows what to subtract; the third faces back into your ear and hears what the driver actually produced. Comparing what went in with what came out is how the bud tunes itself while it plays.",
    connectsTo:
      "Soldered to the stem flex, each behind a moulded port in the shell with its own mesh. The in-ear one sits in the frame's front chamber.",
    features: ["MEMS membrane", "port and mesh", "beam-forming pair", "in-ear feedback mic"],
    failure: HEADSET_FAULTS.mics.failure,
    check: HEADSET_FAULTS.mics.check,
    position: pairPoint(dims, BUD_GEOMETRY.stem.top - 5.6, BUD_GEOMETRY.stem.z - 2.4),
    explode: [-26, 14, 0],
    teardownOrder: 10,
    shape: box([4, 14, dims.wells.pitch * 2 + 8]),
  });

  roles.push({
    id: "bud-touch-sensor",
    name: "Touch and force sensor",
    spec: "Capacitive pad over a force-sensing layer · 12 × 3.4 mm",
    material: "polyimide",
    materialUse: "Capacitive foil laminate with a force-sensing layer, bonded to the stem",
    summary: "The flat face of the stem that reads a squeeze, and a swipe up or down it.",
    detail:
      "A foil laminate bonded to the stem's flat inner face. A capacitive layer sees your finger arrive and follows it up and down, which is the volume swipe; a second layer underneath measures force, so a squeeze is a real press with a threshold rather than a touch a scarf could trigger. That is why the same gesture on a bud you have just taken out does nothing at all.",
    connectsTo:
      "Bonded to the inside of the stem's flat face and soldered to the stem flex; read by the chip in the head.",
    features: ["capacitive layer", "force-sensing layer", "swipe axis", "bonded to the shell"],
    position: pairPoint(dims, BUD_GEOMETRY.stem.top - 6.6, BUD_GEOMETRY.stem.z - 1.2),
    explode: [-34, 2, 0],
    teardownOrder: 13,
    shape: box([1.2, 13, dims.wells.pitch * 2 + 8]),
  });

  roles.push({
    id: "bud-skin-sensor",
    name: "Skin-detect sensor",
    spec: "Optical · emitter and detector behind a 4 mm window",
    material: "ledLens",
    tint: config.shellTint,
    materialUse: "Optical emitter and photodetector behind a moulded window",
    summary: "The sensor that tells a bud it is in an ear — and stops it playing when it is not.",
    detail:
      "An emitter and a detector looking down the nozzle into the ear canal. Skin reflects their light back and a table or a pocket does not, so this one part is why music pauses when you take a bud out, and why a bud left on a desk stays asleep instead of draining itself. It is also why there is a clear window here rather than a grille: the light has to leave and come back.",
    connectsTo:
      "Sits behind a moulded window in the frame's front chamber, wired to the stem flex, read by the chip.",
    features: ["emitter and detector", "moulded window", "reflection threshold"],
    position: pairPoint(dims, BUD_GEOMETRY.head.y - 4.4, BUD_GEOMETRY.head.z - 3.2),
    explode: [-20, 8, 0],
    teardownOrder: 11,
    shape: box([5, 4, dims.wells.pitch * 2 + 8]),
  });

  if (config.heartRate) {
    roles.push({
      id: "bud-heart-rate",
      name: "Heart-rate sensor",
      spec: "PPG · infrared LED and photodetector, 256 samples per second",
      material: "ledLens",
      tint: "#2a2320",
      materialUse: "Infrared emitter and photodetector behind a moulded window",
      summary: "The optical sensor that reads blood flow through the skin of your ear canal.",
      detail:
        "Two dies behind one window: an infrared LED and a photodetector that counts what comes back. The LED pulses 256 times a second, and because blood moving through the skin changes how much light returns, the chip can plot a pulse from the difference. It is a separate part from the skin-detect sensor beside it — that one only asks whether a bud is in an ear, while this one has to resolve a heartbeat.",
      connectsTo:
        "Sits in the front chamber beside the driver, looking through a window in the nozzle, wired to the stem flex and read by the chip.",
      features: ["infrared LED", "photodetector", "256 Hz sampling", "nozzle window"],
      failure: HEADSET_FAULTS["heart-rate"].failure,
      check: HEADSET_FAULTS["heart-rate"].check,
      position: pairPoint(dims, 2.0, -5.8),
      explode: [-26, -4, 0],
      teardownOrder: 11,
      shape: box([5, 5, dims.wells.pitch * 2 + 18]),
    });
  }

  roles.push({
    id: "bud-accelerometers",
    name: "Motion and speech accelerometers",
    spec: "LGA · 2 × 2 × 0.8 mm, two per bud",
    material: "epoxy",
    materialUse: "Moulded epoxy over a silicon MEMS die",
    summary: "One senses how the bud is moving; the other senses your voice through your skull.",
    detail:
      "Two tiny packages, and the second is the clever one. It does not listen to the air at all: it feels the vibration that reaches the shell when you speak, which is why your own voice still comes through in a wind tunnel while nothing else does. The first one is what lets the audio follow your head as you turn it.",
    connectsTo:
      "Soldered to the board in the head, rigidly bonded so vibration reaches them instead of being absorbed by the frame.",
    features: ["MEMS die", "speech vibration path", "head tracking"],
    position: pairPoint(dims, BUD_GEOMETRY.head.y + 2.6, BUD_GEOMETRY.head.z + 3.4),
    explode: [-12, 34, 0],
    teardownOrder: 12,
    shape: box([4, 6, dims.wells.pitch * 2 + 8]),
  });

  roles.push({
    id: "bud-sip",
    name: `${config.chip.name} system in package`,
    spec: `SiP · 9 × 9 × 1.6 mm, ${config.chip.name} die plus its own passives`,
    material: "epoxy",
    materialUse: "Sealed epoxy package over the die, the radio and their components",
    summary: "The whole computer of a bud in one package: radio, audio, and the noise-cancelling maths.",
    detail:
      "A system in package: the die, a radio, memory and a handful of passives sealed into one moulding and tested as a single part. Everything the bud does that is not moving air happens here — decoding, the beam-forming, the filter that cancels noise, and the Bluetooth link. Packaging it this way is what makes a bud this small possible, and it is also why nothing in here can be repaired: the part is the schematic.",
    connectsTo:
      "Mounted on the board behind the cell, in the back of the head, with its radio side feeding the antenna down the stem.",
    features: [
      `${config.chip.name} die`,
      "radio front end",
      "shielded package",
      "wireless audio link",
    ],
    position: pairPoint(dims, BUD_GEOMETRY.head.y + 0.6, BUD_GEOMETRY.head.z + 3.6),
    explode: [26, 30, 0],
    teardownOrder: 15,
    shape: { kind: "chip", size: [9, 1.6, 9], legs: "bga", dot: true, pins: 96, mark: config.chip.mark },
  });

  roles.push({
    id: "bud-battery",
    name: "Earbud battery",
    spec: `Button cell · ${config.battery.cell ? `${config.battery.cell}, ` : ""}${
      config.battery.capacity
    }${config.battery.voltage ? ` ${config.battery.voltage}` : ""}`,
    material: "metalShell",
    tint: "#b8bcc2",
    materialUse: "Steel-cased lithium-ion button cell with soldered leads",
    summary: "The cell in the head of each bud: every milliamp-hour of it a trade against weight.",
    detail:
      "A steel-cased button cell, bedded into the frame with adhesive and welded to its leads rather than plugged in. It is in the head and not the stem because that is where the room is, and every gram up there is felt by your ear. Its capacity falls with every cycle, and since it is welded in and glued down, that slow fall is the life of the product rather than a part you replace.",
    connectsTo:
      "Seated in the frame's cradle under the board, leads soldered. Nothing about replacing it is gentle: it is glued against the driver.",
    features: ["steel can", "welded leads", "adhesive bed"],
    failure: HEADSET_FAULTS["bud-battery"].failure,
    check: HEADSET_FAULTS["bud-battery"].check,
    position: pairPoint(dims, BUD_GEOMETRY.head.y - 0.6, BUD_GEOMETRY.head.z - 1.2),
    explode: [20, 10, 0],
    teardownOrder: 14,
    shape: { kind: "cylinder", radius: 5.25, height: 3.6, axis: "x" },
  });

  roles.push({
    id: "bud-antenna",
    name: "Antenna",
    spec: "LDS · copper trace on a moulded carrier, 26 mm of it",
    material: "copper",
    materialUse: "Laser-direct-structured copper trace on a moulded plastic carrier",
    summary: "The radio's aerial, drawn straight onto the carrier that runs down the stem.",
    detail:
      "Not a wire: the copper is laser-structured directly onto the plastic, which is how an aerial can follow a curved surface inside a 5 mm stem and still be tuned. Its length and the ground plane under it decide which frequencies it hears, so it cannot simply be made shorter — which is why putting a bud in a metal case, or holding a hand over the stem, is audible.",
    connectsTo:
      "Runs the length of the stem's carrier and feeds the package in the head through the stem flex.",
    features: ["LDS copper trace", "moulded carrier", "feed point"],
    position: pairPoint(dims, BUD_GEOMETRY.stem.top - 4.2, BUD_GEOMETRY.stem.z + 1.4),
    explode: [30, 40, 0],
    teardownOrder: 16,
    shape: box([3.4, 13, dims.wells.pitch * 2 + 8]),
  });

  roles.push({
    id: "bud-magnets",
    name: "Well magnet and counterweight",
    spec: "Neodymium magnet + shaped iron weight, 7 × 6 × 5 mm",
    material: "metalShell",
    tint: "#6f767e",
    materialUse: "Sintered neodymium magnet and a shaped iron counterweight",
    summary: "The magnet that snaps a bud into its well, and the weight that balances it in your ear.",
    detail:
      "Two plain pieces of metal doing two different jobs. The magnet is what pulls the bud down into its well and holds the charging contacts together with no latch anywhere in the design. The weight beside it is iron, not a magnet: it sits where it does to move the bud's centre of gravity under the ear, which is most of why one stays in when you shake your head and why the two buds are so carefully matched in mass.",
    connectsTo:
      "Both sit under the cell in the frame, with the magnet facing the well it lands in and the weight filling the space behind it.",
    features: ["neodymium magnet", "iron counterweight", "charging alignment"],
    position: pairPoint(dims, BUD_GEOMETRY.head.y - 6, BUD_GEOMETRY.head.z + 0.4),
    explode: [6, 18, 0],
    teardownOrder: 17,
    shape: {
      kind: "chip",
      size: [7, 5, 6],
      legs: "none",
      mark: { maker: config.marks.word, part: config.marks.code, date: "" },
    },
  });

  /* ---- under the wells -------------------------------------------------- */

  roles.push({
    id: "case-contacts",
    name: "Charging contacts",
    spec: "Pogo pins · 2 per well, Ø 1.1 × 2.6 mm, gold plated",
    material: "gold",
    materialUse: "Gold-plated plungers in a moulded carrier, on a flex",
    summary: "The spring-loaded pins in each well that charge a bud with no plug.",
    detail:
      "Two spring-loaded pins per well, riding on their own flex. The spring is the whole trick: it takes up the millimetre of play between a moulding and a bud every time one is dropped in, so each contact is wiped clean and remade instead of sitting on one spot and corroding. Nothing on the bud is aimed at anything — the well's magnet does the aligning and the pins find the bud.",
    connectsTo:
      "Pinned into the floor of each well and soldered to the flex that runs to the board. Each pin pushes on the bud's charging end.",
    features: ["spring plungers", "gold contacts", "per-well flex"],
    failure: HEADSET_FAULTS.contacts.failure,
    check: HEADSET_FAULTS.contacts.check,
    position: [dims.bud.x, dims.wells.floor + 1.3, 0],
    explode: [12, -6, 0],
    teardownOrder: 22,
    shape: box([12, 2.6, dims.wells.pitch * 2 + 10]),
  });

  if (config.case.speaker) {
    roles.push({
      id: "case-speaker",
      name: "Find My speaker",
      spec: "Dynamic · Ø 9 mm driver in a sealed chamber",
      material: "plasticShell",
      tint: "#22262a",
      materialUse: "Moulded enclosure and steel grille over a small driver",
      summary: "The speaker in the case that pings when you have lost it.",
      detail:
        "A small driver in a sealed chamber inside the case, near the port and behind a grille in the moulding. It is there so a case can be found by sound rather than by light: it plays the locating chime on its own, lid shut, off a battery that may have been sitting for weeks. Sealing the chamber behind the driver is what makes a driver this small audible from another room.",
      connectsTo:
        "Bonded to the case's chassis, wired to the amplifier on the board, firing through the grille in the moulding beside the port.",
      features: ["sealed chamber", "steel grille", "its own amplifier"],
      position: dims.speaker,
      explode: [-30, -24, 0],
      teardownOrder: 24,
      shape: box([10, 4.4, 10]),
    });
  }

  roles.push({
    id: "case-chassis",
    name: "Case chassis",
    spec: "PC/ABS · 46 × 16 mm frame with the wells' supports",
    material: "plasticShell",
    tint: "#2a2e33",
    materialUse: "Injection-moulded frame, black, screwed and bonded",
    summary: "The black frame that holds the board, the cells and the coil under the wells.",
    detail:
      "A moulded frame that turns a hollow case into an assembly: the board screws to it, the cells cradle in it, and the coil is bonded to its underside. It also carries the shield between the coil and the radio, which is the reason a wireless charger can sit directly under a Bluetooth aerial without deafening it — take the shield out and the case would still charge, but the Find My range would collapse.",
    connectsTo:
      "Drops into the case's cavity with its supports under the wells' floors. Everything electrical in the case mounts to it.",
    features: ["board mounts", "cell cradles", "coil seat", "radio shield"],
    position: [0, (dims.case.floorY + dims.case.wellFloor) / 2, 0],
    explode: [-26, -16, 0],
    teardownOrder: 23,
    shape: box([16, dims.case.wellFloor - dims.case.floorY, dims.case.halfWidth * 1.7]),
  });

  roles.push({
    id: "case-pcb",
    name: "Logic board",
    spec: "FR-4 · 46 × 1.0 × 15 mm, 4 layer",
    material: "solderMask",
    tint: config.pcbTint,
    materialUse: "FR-4 with solder mask, four copper layers",
    summary: "The case's brain: charging, the Find My radio, and the amplifier for the speaker.",
    detail:
      config.uwb
        ? `A narrow board shaped around the supports under the wells. The charging IC lives here, so the coil and the port both land on it; so do the ${config.uwb.toUpperCase()} that lets a phone point at the case, the amplifier for the speaker, and the Hall sensor that notices the lid. What it does not have is any audio path to the buds: the case charges them and talks to the phone, and does nothing else.`
        : "A narrow board shaped around the supports under the wells. The charging IC lives here, so the coil and the port both land on it; so do the Bluetooth radio, the amplifier that drives the speaker where the case has one, and the Hall sensor that notices the lid. What it does not have is any audio path to the buds: the case charges them and talks to the phone, and does nothing else.",
    connectsTo:
      "Screwed to the chassis. The coil, the port flex, the LED, the speaker and both pogo flexes all land on it.",
    features: [
      "charging IC",
      ...(config.uwb ? [`${config.uwb.toUpperCase()} ultra-wideband`] : []),
      "Hall sensor",
      "board antenna",
      "pogo flex pads",
    ],
    failure: HEADSET_FAULTS["case-pcb"].failure,
    check: HEADSET_FAULTS["case-pcb"].check,
    position: [0, dims.layers.pcb, 0],
    explode: [26, -16, 0],
    teardownOrder: 25,
    shape: {
      kind: "board",
      length: 15,
      thickness: 1,
      width: 46,
      tongue: 0,
      tongueWidth: 46,
      variant: `${config.id}-case`,
      mask: config.pcbTint,
      layers: 4,
      placements: caseBoardPlacements(config),
    },
  });

  roles.push({
    id: "case-battery",
    name: "Case battery",
    spec: `Li-ion pouch · ${config.case.cells === 2 ? "2 cells, " : "1 cell, "}${config.case.capacity}`,
    material: "pouchCell",
    tint: "#9aa3ad",
    materialUse: "Deep-drawn aluminium-laminate pouch cells with a protection board",
    summary:
      config.case.cells === 2
        ? "The two cells that give the case its charge count, and the buds their top-ups."
        : "The single cell that gives the case its charge count, and the buds their top-ups.",
    detail:
      config.case.cells === 2
        ? "Pouch cells: a stack of electrodes in a foil wrapper, which is the lightest way to package a given capacity and the least forgiving of being flexed. Two of them sit to either side of the board under the wells, and the swelling that ends a worn cell's life starts in the middle of the pouch, where nothing can be seen until the case stops closing cleanly."
        : "One pouch cell: a stack of electrodes in a foil wrapper, which is the lightest way to package a given capacity and the least forgiving of being flexed. It fills the floor of the case under the board, and the swelling that ends a worn cell's life starts in the middle of the pouch, where nothing can be seen until the case stops closing cleanly.",
    connectsTo:
      "Cradled in the chassis, wired to the charging IC, with a thermistor taped to one of them.",
    features:
      config.case.cells === 2
        ? ["laminate pouch", "protection board", "balance leads", "thermistor"]
        : ["laminate pouch", "protection board", "thermistor"],
    failure: HEADSET_FAULTS["case-battery"].failure,
    check: HEADSET_FAULTS["case-battery"].check,
    position: [0, dims.layers.cell, 0],
    explode: [-14, -28, 0],
    teardownOrder: 26,
    shape: box([13, dims.layers.cellThickness, dims.layers.cellZ * 2 + 7]),
  });

  roles.push({
    id: "wireless-coil",
    name: "Wireless charging coil",
    spec: "LDS coil · 12 turns of 0.6 mm enamelled copper on a ferrite shield",
    material: "copper",
    materialUse: "Enamelled copper winding bonded to a ferrite plate",
    summary: "The flat coil bonded inside the bottom of the case: how a Mat charges it with no cable.",
    detail:
      "Twelve turns of enamelled copper wound flat and bonded to a ferrite plate. A changing field from the charger in the mat pushes current around it, and the board turns that into charge; the ferrite is there to send the field back out rather than let it spread through the case's own electronics. A thick wallet between the two, a case on the case, or a pad off by a centimetre all cut how much power it can take.",
    connectsTo:
      "Bonded inside the case's floor, its tails to the receiver circuit on the board, ringed by four alignment magnets.",
    features: ["flat spiral winding", "ferrite shield", "receiver board", "alignment magnet ring"],
    failure: HEADSET_FAULTS["wireless-coil"].failure,
    check: HEADSET_FAULTS["wireless-coil"].check,
    position: [0, dims.layers.coil, 0],
    explode: [8, -40, 0],
    teardownOrder: 27,
    shape: box([15, 1.2, 30]),
  });

  roles.push({
    id: "coil-magnets",
    name: "Alignment and lid magnets",
    spec: "Neodymium · 4 in a ring around the coil, plus the pair that holds the lid",
    material: "metalShell",
    tint: "#828a93",
    materialUse: "Sintered neodymium in moulded pockets",
    summary: "The magnet ring that snaps a charger into line, and the pair that holds the lid shut.",
    detail:
      "Five magnets, each doing one job. Four form a ring around the coil and pull a MagSafe or Watch charger into line before you feel it engage, which is what makes charging without a cable reliable instead of fiddly; the fifth pairs with one in the lid to hold it closed. None is strong enough to bother a bank card, and together they are why the case clicks onto a charger rather than having to be placed on it.",
    connectsTo:
      "Bonded into pockets in the case's floor and front lip, arranged around the coil so the pull is even all the way round.",
    features: ["four magnet ring", "lid magnet pair", "moulded pockets"],
    position: [0, dims.layers.coil + 0.4, 0],
    explode: [0, -52, 0],
    teardownOrder: 28,
    shape: { kind: "torus", radius: 21, tube: 2 },
  });

  /* The sub-features a part carries are the things worth looking at once the
     camera is on it, so they are written with the part rather than derived. */
  return roles.map(({ id, name, spec, material, tint, materialUse, summary, detail,
    connectsTo, features, position, explode, teardownOrder, shape, failure, check }) => ({
    id,
    name,
    spec,
    material,
    tint,
    materialUse,
    summary,
    detail,
    connectsTo,
    features,
    failure,
    check,
    position,
    explode,
    teardownOrder,
    shape,
  }));
}

/* -------------------------------------------------------------------------- */
/*  Devices                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Measured from the generated parts rather than guessed from the config, so a
 * case with its lid standing open widens the envelope instead of silently
 * exceeding it — which is what the framing and the 1:1 view both read.
 */
function envelopeFor(parts: Part[]): [number, number, number] {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const part of parts) {
    const half = shapeHalfExtent(part.shape);
    x = Math.max(x, Math.abs(part.position[0]) + half[0]);
    y = Math.max(y, Math.abs(part.position[1]) + half[1]);
    z = Math.max(z, Math.abs(part.position[2]) + half[2]);
  }
  return [Math.ceil(x * 2), Math.ceil(y * 2), Math.ceil(z * 2)];
}

/** Turn one config into a library entry. Another headset is another config. */
export function buildHeadset(config: HeadsetConfig): Device {
  const parts = buildHeadsetParts(config);

  return {
    id: config.id,
    name: config.label,
    category: "headset",
    status: "live",
    tagline: config.tagline,
    description: config.description,
    specs: [
      { label: "chip", value: `${config.chip.name}, one per bud (typical)` },
      { label: "drivers", value: `1 × ${config.driver} per bud` },
      { label: "mics", value: `${config.micCount} per bud` },
      {
        label: "sensors",
        value: config.heartRate ? "skin detect + heart rate (PPG)" : "skin detect + motion",
      },
      {
        label: "bud power",
        value: config.battery.voltage
          ? `${config.battery.capacity}, ${config.battery.voltage}`
          : config.battery.capacity,
      },
      {
        label: "case",
        value: `${config.case.capacity}, ${config.case.port === "usb-c" ? "USB-C" : "Lightning"}${
          config.case.coil ? " + Qi" : ""
        }`,
      },
      {
        label: "case size",
        value: `${config.case.width} × ${config.case.height} × ${config.case.depth} mm`,
      },
      { label: "fit", value: config.tips ? "silicone tips, replaceable" : "open fit, no tips" },
      { label: "weight", value: `${config.weight.bud} bud · ${config.weight.case} case` },
      { label: "parts", value: String(parts.length) },
    ],
    envelope: envelopeFor(parts),
    parts,
    usbIds: config.usbIds,
  };
}

/**
 * Newest first, so the model the library features is the one still on sale.
 * The configs stay in release order; only the shelf is ordered.
 */
export const HEADSET_DEVICES: Device[] = [
  ...HEADSET_VARIANTS.filter((config) => config.id === "airpods-pro-3"),
  ...HEADSET_VARIANTS.filter((config) => config.id !== "airpods-pro-3"),
].map((config) => buildHeadset(config));

export function getHeadsetDevice(id: string): Device | undefined {
  return HEADSET_DEVICES.find((device) => device.id === id);
}

/** Materials the headset family brought into the library, for the About page. */
export const HEADSET_MATERIALS: MaterialId[] = ["glossyShell", "silicone", "pouchCell"];
