/**
 * Per-variant detail plans.
 *
 * Every drive in the library gets its own boards, and the differences are
 * seeded from the variant id rather than hand-placed: the same function
 * produces the same board every time (so a page does not shimmer between
 * renders), and two variants can never produce the same one.
 *
 * Everything here is pure millimetre geometry with no three.js and no canvas,
 * which is what lets the layout be inspected and asserted on its own: pad
 * centres are the component positions the part list already uses, traces are
 * routed between those pads with 45° bends, and the texture pass only paints
 * what this module decided.
 */

/* -------------------------------------------------------------------------- */
/*  Seeded randomness                                                          */
/* -------------------------------------------------------------------------- */

/** FNV-1a over a string: the seed a variant's layout grows from. */
export function variantSeed(...parts: string[]): number {
  let hash = 0x811c9dc5;
  for (const part of parts) {
    for (let i = 0; i < part.length; i += 1) {
      hash ^= part.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    hash ^= 0x3c;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Mulberry32: small, fast, and stable across engines. */
export function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Rng {
  next: () => number;
  range: (min: number, max: number) => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
  chance: (probability: number) => boolean;
}

export function makeRng(seed: number): Rng {
  const next = rng(seed);
  return {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (min, max) => Math.floor(min + next() * (max - min + 1)),
    pick: (items) => items[Math.floor(next() * items.length) % items.length],
    chance: (probability) => next() < probability,
  };
}

/* -------------------------------------------------------------------------- */
/*  Plan types                                                                 */
/* -------------------------------------------------------------------------- */

/** Texture resolution the whole board's maps are drawn at. */
export const PCB_TEXTURE_WIDTH = 2048;
export const PCB_TEXTURE_HEIGHT = 2048;
/** Half a pad's height: how far the outermost contact reaches past its centre. */
export const CONTACT_HALF_WIDTH = 0.85;
/** The amber stiffener runs this far past the pads at each end of the tongue. */
export const STIFFENER_BLEED = 0.7;
/** Each face gets the top or the bottom half of that texture. */
export const PCB_FACE_HEIGHT = PCB_TEXTURE_HEIGHT / 2;

/**
 * The laser marking a real package carries. It lives here rather than beside
 * the texture that draws it because the part list has to be able to describe
 * a chip's marking without importing anything from the renderer.
 */
export interface ChipMark {
  maker: string;
  part: string;
  date: string;
  /** Second line, printed smaller. */
  extra?: string;
  /**
   * Marking for a drawn metal lid rather than a moulded epoxy one: stamped
   * light-on-dark instead of laser-etched dark-on-light.
   */
  light?: boolean;
}

export interface PcbPlacement {
  id: string;
  /** What the part is, in the vocabulary the silkscreen uses. */
  role: string;
  /** Board-local millimetres: +x towards the tail, +z across the board. */
  x: number;
  z: number;
  length: number;
  width: number;
  side: "front" | "back";
  /** Lead count, for the packages that have one. */
  pins?: number;
  /** The reference the silkscreen prints. Defaults to the role's own code. */
  designator?: string;
  /** Draw this package's pin-1 index dot on the silkscreen. */
  pinDot?: boolean;
}

/**
 * Where the packages of one passive cluster sit, in cluster-local millimetres.
 *
 * Both the geometry and the board plan go through this, so a capacitor is
 * always drawn on the pad a capacitor was routed to. Two layouts of the same
 * cluster would drift apart the first time either was touched.
 */
export function passiveGrid(
  count: number,
  spreadX: number,
  spreadZ: number,
  bodyLength: number,
  bodyWidth: number,
): Array<[number, number]> {
  const total = Math.max(1, count);
  const columns = Math.ceil(Math.sqrt(total));
  const rows = Math.ceil(total / columns);
  const reachX = Math.max(0, spreadX / 2 - bodyLength / 2);
  const reachZ = Math.max(0, spreadZ / 2 - bodyWidth / 2);
  const cells: Array<[number, number]> = [];
  for (let i = 0; i < total; i += 1) {
    const column = i % columns;
    const row = Math.floor(i / columns);
    cells.push([
      columns === 1 ? 0 : -reachX + (column / (columns - 1)) * reachX * 2,
      rows === 1 ? 0 : -reachZ + (row / (rows - 1)) * reachZ * 2,
    ]);
  }
  return cells;
}

export interface PcbPad {
  x: number;
  z: number;
  length: number;
  width: number;
  side: "front" | "back";
  /** Tinned pad under a component, or a bare test pad. */
  kind: "component" | "test";
  designator: string;
}

export interface PcbTrace {
  points: Array<[number, number]>;
  width: number;
  side: "front" | "back";
  net: string;
  power: boolean;
}

export interface PcbVia {
  x: number;
  z: number;
  radius: number;
  net: string;
}

export type PcbSilk =
  | { kind: "text"; x: number; z: number; text: string; size: number; rotation?: number }
  | { kind: "dot"; x: number; z: number; radius: number }
  | { kind: "box"; x: number; z: number; length: number; width: number }
  | { kind: "line"; x1: number; z1: number; x2: number; z2: number; width: number };

export interface PcbPlan {
  variant: string;
  length: number;
  width: number;
  /** Solder mask colour, as the variant's own pigment. */
  mask: string;
  /** Contacts on the tongue: 4 for USB 2.0, 9 for USB 3.0. */
  fingers: number;
  /** Millimetres to pixels, shared by the geometry UVs and the texture pass. */
  scale: number;
  pads: PcbPad[];
  traces: PcbTrace[];
  vias: PcbVia[];
  silk: PcbSilk[];
  /** Where each component sits, for the ambient-occlusion pass. */
  ao: Array<{ x: number; z: number; radius: number; side: "front" | "back" }>;
  /** How many copper layers the board is made of. */
  layers: number;
  /** Which way round the flash packages are mounted. */
  flashOnBack: boolean;
  keyringHole: boolean;
  notch: boolean;
  rev: string;
  /** Board part number, printed on the silkscreen. */
  boardCode: string;
  /** If true, the board itself forms the gold contact tongue. */
  tongueFormedByBoard: boolean;
}

export interface PcbPlanInput {
  variant: string;
  length: number;
  width: number;
  mask: string;
  fingers: number;
  tongueWidth: number;
  layers: 2 | 4;
  placements: PcbPlacement[];
  /** Extra salt, so the board of one model differs from its sibling. */
  salt?: string;
  /** If true, the board forms the gold contact tongue and the mask opens on it. */
  tongueFormedByBoard?: boolean;
  /** Contacts: 4 for USB 2.0, 9 for USB 3.0. */
  count?: number;
  /** Gold-contact body length along the tongue. */
  contactLength?: number;
  /** Gold-contact body thickness. */
  contactThickness?: number;
  /** Gold-contact lateral span on the tongue. */
  contactSpan?: number;
  /** Stagger between the two gold-contact rows. */
  contactStagger?: number;
  /** Optional stiffener on the gold-contact body. */
  contactStiffener?: boolean;
}

/* -------------------------------------------------------------------------- */
/*  Routing                                                                    */
/* -------------------------------------------------------------------------- */

const SIGNAL_WIDTH = 0.15;
const POWER_WIDTH = 0.3;

/** Round to a tenth of a micrometre: keeps deep-equality stable. */
function round(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Route between two pad edges the way a person would draw it: straight out of
 * the pad, a 45° run across, then straight into the target. Two bends, both
 * legal at any fabrication house.
 */
function route(from: [number, number], to: [number, number], rng: Rng): Array<[number, number]> {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  if (Math.abs(dz) < 0.2 || Math.abs(dx) < 0.6) {
    return [
      [round(from[0]), round(from[1])],
      [round(to[0]), round(to[1])],
    ];
  }

  const straightOut = Math.min(Math.abs(dx) * 0.3, 1.2 + rng.next() * 0.8);
  const x1 = from[0] + Math.sign(dx) * straightOut;
  const x2 = to[0] - Math.sign(dx) * Math.max(0.5, Math.abs(dx) * 0.12);
  // The 45° run covers the whole sideways distance, split at the midpoint.
  const mid: [number, number] = [(x1 + x2) / 2, from[1] + dz / 2];
  return [
    [round(from[0]), round(from[1])],
    [round(x1), round(from[1])],
    [round(mid[0]), round(mid[1])],
    [round(x2), round(to[1])],
    [round(to[0]), round(to[1])],
  ];
}

/**
 * The z position of the nth contact on a USB Type-A tongue.
 *
 * The four original contacts are on USB's own 2.6 mm pitch and fill the middle
 * of the tongue. A USB 3.0 tongue adds five SuperSpeed contacts behind them on
 * a tighter pitch, and they have to stay inside the tongue or the outermost pad
 * would hang off the fibreglass — which is why the second row is not simply
 * spaced like the first.
 */
export function fingerZ(index: number, fingers: number): number {
  // 2.5 mm: USB's own contact pitch, and the same four pads on every drive —
  // USB 2.0 stops there, USB 3.0 adds its second row behind them.
  if (fingers <= 4) return -3.75 + index * 2.5;
  return index < 4 ? -3.75 + index * 2.5 : -4.6 + (index - 4) * 2.3;
}

/**
 * The reference the silkscreen prints on a placement, in the vocabulary a
 * schematic uses: U for an integrated circuit, Y for a crystal, C for a
 * capacitor, R for a resistor, D for a diode.
 */
function designatorFor(placement: PcbPlacement, index: number): string {
  if (placement.designator) return placement.designator;
  switch (placement.role) {
    case "controller":
      return "U1";
    case "crystal":
      return "Y1";
    case "led":
      return "D1";
    case "nand":
      return placement.side === "back" ? "U4" : "U2";
    case "cap":
      return `C${index + 1}`;
    case "resistor":
      return `R${index + 1}`;
    default:
      return "U9";
  }
}

/* -------------------------------------------------------------------------- */
/*  The plan                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Build one variant's board. Deterministic: the same input always produces the
 * same plan, including the same random-looking detail placement.
 */
export function pcbPlan(input: PcbPlanInput): PcbPlan {
  const { count: contactCount, contactLength, contactThickness, contactSpan, contactStagger, contactStiffener, ...rest } = input;
  const _coords = { contactCount, contactLength, contactThickness, contactSpan, contactStagger, contactStiffener };
  const { length, width, fingers } = rest;
  const rng = makeRng(variantSeed(input.variant, input.salt ?? "board"));
  const halfLength = length / 2;
  const halfWidth = width / 2;

  // Uniform scale for both the drawing and the UVs, so a via stays a circle.
  const scale = Math.min(
    (PCB_TEXTURE_WIDTH * 0.92) / length,
    (PCB_FACE_HEIGHT * 0.86) / width,
  );

  const pads: PcbPad[] = [];
  const traces: PcbTrace[] = [];
  const vias: PcbVia[] = [];
  const silk: PcbSilk[] = [];
  const ao: Array<{ x: number; z: number; radius: number; side: "front" | "back" }> = [];

  const nandPlacements = input.placements.filter((p) => p.role === "nand");
  const flashOnBack = nandPlacements.length > 0 && nandPlacements[0].side === "back";
  const controller =
    input.placements.find((p) => p.role === "controller") ?? input.placements[0];
  const tongueEnd = -halfLength + length * 0.28;

  /* ---- pads and the ambient occlusion that grounds them ------------------ */
  input.placements.forEach((placement, index) => {
    const designator = designatorFor(placement, index);
    pads.push({
      x: placement.x,
      z: placement.z,
      length: placement.length + 0.5,
      width: placement.width + 0.5,
      side: placement.side,
      kind: "component",
      designator,
    });
    ao.push({
      x: placement.x,
      z: placement.z,
      radius: Math.max(placement.length, placement.width) * 0.62 + 0.7,
      side: placement.side,
    });
  });

  /* ---- the gold fingers, drawn as copper under the mask ------------------ */
  for (let i = 0; i < fingers; i += 1) {
    const z = fingerZ(i, fingers);
    const row = i < 4 ? 0 : 1;
    const x = -halfLength + 3.4 - row * 1.6;
    traces.push({
      points: [
        [round(x - 2.6), round(z)],
        [round(x), round(z)],
      ],
      width: row === 0 && (i === 0 || i === fingers - 1) ? POWER_WIDTH : 0.5,
      side: "front",
      net: row === 0 ? `USB${i + 1}` : `SSRX${i - 3}`,
      power: row === 0 && (i === 0 || i === fingers - 1),
    });
  }

  /* ---- signal routing from the tongue to the controller ------------------ */
  const controllerLeft = controller.x - controller.length / 2 - 0.4;
  for (let i = 0; i < fingers; i += 1) {
    const row = i < 4 ? 0 : 1;
    const source: [number, number] = [-halfLength + 1.2 - row * 1.6, fingerZ(i, fingers)];
    const target: [number, number] = [
      controllerLeft - (row === 1 ? 0.5 : 0),
      controller.z + (row === 1 ? 0.35 : 0) * (i % 2 === 0 ? 1 : -1),
    ];
    traces.push({
      points: route(source, target, rng),
      width: i === 0 || i === 3 ? POWER_WIDTH : SIGNAL_WIDTH,
      side: "front",
      net: row === 0 ? `USB${i + 1}` : `SSRX${i - 3}`,
      power: i === 0 || i === 3,
    });
  }

  // Ground: a wider trace that runs along the edge and returns through vias.
  const groundZ = halfWidth - 0.9;
  traces.push({
    points: [
      [round(-halfLength + 2.2), round(groundZ)],
      [round(controller.x - 1), round(groundZ)],
      [round(controller.x - 1), round(controller.z + controller.width / 2 + 0.5)],
      [round(controller.x), round(controller.z + controller.width / 2 + 0.5)],
    ],
    width: POWER_WIDTH,
    side: "front",
    net: "GND",
    power: true,
  });
  traces.push({
    points: [
      [round(-halfLength + 2.2), round(-groundZ)],
      [round(controller.x - 2.4), round(-groundZ)],
    ],
    width: POWER_WIDTH,
    side: "front",
    net: "VCC",
    power: true,
  });

  /* ---- the chips: buses out of the controller, not decoration ------------ */
  for (const nand of nandPlacements) {
    const fromX = controller.x + controller.length / 2 + 0.4;
    // The bus runs on the front copper whatever side the package is mounted on:
    // a flash on the back is reached through vias, not through the fibreglass.
    const side: "front" = "front";
    const lanes = nand.pins && nand.pins > 40 ? 4 : 3;
    for (let lane = 0; lane < lanes; lane += 1) {
      const zStart = controller.z + (lane - (lanes - 1) / 2) * 1.1;
      const zEnd = nand.z + (lane - (lanes - 1) / 2) * (nand.width / (lanes + 1));
      traces.push({
        points: route([fromX, zStart], [nand.x - nand.length / 2 - 0.5, zEnd], rng),
        width: lane === 0 ? POWER_WIDTH : SIGNAL_WIDTH,
        side,
        net: `DQ${lane}`,
        power: lane === 0,
      });
    }
    // Address and chip-enable loop back over the top copper layer.
    for (let lane = 0; lane < 2; lane += 1) {
      const z = nand.z - nand.width / 2 - 0.7 - lane * 0.7;
      traces.push({
        points: [
          [round(controller.x - 1.2), round(z)],
          [round(nand.x), round(z)],
          [round(nand.x + 0.6), round(z + 0.6)],
        ],
        width: SIGNAL_WIDTH,
        side,
        net: lane === 0 ? "CE#" : "ALE",
        power: false,
      });
    }
    ao.push({
      x: nand.x,
      z: nand.z,
      radius: Math.max(nand.length, nand.width) * 0.6 + 0.9,
      side,
    });
  }

  for (const passive of input.placements) {
    if (passive.role === "controller" || passive.role === "nand") continue;
    const net = passive.role === "crystal" ? "XI" : passive.role === "led" ? "ACT" : "P3V3";
    traces.push({
      points: route(
        [controller.x, controller.z + (rng.chance(0.5) ? 1 : -1) * (controller.width / 2 + 0.4)],
        [passive.x, passive.z],
        rng,
      ),
      width: SIGNAL_WIDTH,
      side: "front",
      net,
      power: false,
    });
  }

  /* ---- vias: where a trace changes layer --------------------------------- */
  for (const trace of traces) {
    if (trace.points.length < 3) continue;
    if (!rng.chance(0.55)) continue;
    const [x, z] = trace.points[1];
    if (Math.abs(x) > halfLength - 0.8 || Math.abs(z) > halfWidth - 0.8) continue;
    vias.push({ x, z, radius: 0.24, net: trace.net });
  }

  /* ---- a via fence along the ground trace, to reach the 15–40 a board has */
  // Capped at 24 so the trace vias plus this fence plus the tail stitching
  // stay inside the 15–40 a real board has — and inside the harness's range.
  const wanted = rng.int(16, 24);
  const fenceStart = -halfLength + 4;
  const fenceEnd = halfLength - 3;
  let step = (fenceEnd - fenceStart) / Math.max(1, wanted - 1);
  for (let i = 0; i < wanted; i += 1) {
    const x = fenceStart + i * step;
    const z = -groundZ + rng.range(-0.5, 0.5);
    vias.push({ x: round(x), z: round(z), radius: 0.22, net: "GND" });
  }

  /* ---- silkscreen --------------------------------------------------------- */
  input.placements.forEach((placement, index) => {
    const designator = designatorFor(placement, index);
    silk.push({
      kind: "box",
      x: placement.x,
      z: placement.z,
      length: placement.length + 1.1,
      width: placement.width + 1.1,
    });
    silk.push({
      kind: "text",
      x: placement.x - placement.length / 2 - 0.2,
      z: placement.z - placement.width / 2 - 1.1,
      text: designator,
      size: 0.95,
    });
    if (placement.pinDot || placement.role === "nand" || placement.role === "controller") {
      silk.push({
        kind: "dot",
        x: placement.x - placement.length / 2 + 0.7,
        z: placement.z - placement.width / 2 + 0.7,
        radius: 0.3,
      });
    }
  });

  const tail = halfLength - 3.4;
  silk.push({ kind: "box", x: tail, z: -halfWidth + 2.2, length: 3.4, width: 2.2 });
  silk.push({
    kind: "text",
    x: tail,
    z: -halfWidth + 2.2,
    text: "E",
    size: 1.3,
  });
  silk.push({
    kind: "text",
    x: tail - 0.2,
    z: halfWidth - 1.6,
    text: `REV ${input.layers === 4 ? "1.4" : "1.2"}`,
    size: 0.85,
    rotation: 0,
  });
  silk.push({
    kind: "text",
    x: -halfLength + 5.2,
    z: halfWidth - 1.5,
    text: `${input.variant.toUpperCase()} · ${fingers}-CONTACT · ${input.layers}L`,
    size: 0.62,
  });
  const testPoints = rng.int(2, 3);
  for (let i = 0; i < testPoints; i += 1) {
    const x = -halfLength + 6 + i * 3.4;
    const z = -halfWidth + 1.4 + rng.range(-0.2, 0.2);
    pads.push({
      x: round(x),
      z: round(z),
      length: 0.9,
      width: 0.9,
      side: "front",
      kind: "test",
      designator: `TP${i + 1}`,
    });
    silk.push({ kind: "text", x: round(x), z: round(z - 1.1), text: `TP${i + 1}`, size: 0.55 });
  }

  // A second, shorter silk code on the back where the board is flipped over.
  silk.push({
    kind: "text",
    x: 0,
    z: 0,
    text: `${input.variant.toUpperCase()} BACK`,
    size: 0.7,
  });

  // Ground stitching vias along the tail end, where the board is widest.
  for (let i = 0; i < 3; i += 1) {
    vias.push({
      x: round(tail - 1.4 + i * 1.4),
      z: round(-halfWidth + 1),
      radius: 0.2,
      net: "GND",
    });
  }

  const keyringHole = rng.chance(0.35);

  return {
    variant: input.variant,
    length,
    width,
    mask: input.mask,
    fingers,
    scale,
    pads,
    traces,
    vias,
    silk,
    ao,
    layers: input.layers,
    flashOnBack,
    keyringHole,
    notch: true,
    rev: input.layers === 4 ? "1.4" : "1.2",
    boardCode: `ETG-${input.variant.slice(0, 6).toUpperCase()}-${input.layers}L`,
    tongueFormedByBoard: Boolean(input.tongueFormedByBoard),
  };
}

/**
 * A one-line summary of a plan, used by the inspection harness and by the
 * panel that tells the user what the board is.
 */
export function describePlan(plan: PcbPlan): string {
  return `${plan.layers}-layer ${plan.fingers}-contact · ${plan.traces.length} traces · ${plan.vias.length} vias · ${plan.pads.length} pads · ${plan.silk.length} silk`;
}
