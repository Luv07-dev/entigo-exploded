import type { MaterialId } from "./materials";
import { shapeHalfExtent } from "./part-shape";
import type { Device, Part, PartShape } from "./devices";

/* -------------------------------------------------------------------------- */
/*  Config                                                                    */
/* -------------------------------------------------------------------------- */

export type PendriveFamily = "kingston" | "ultrafit" | "alcor" | "phison";

/** How the shell is built. The four drives do not share a construction. */
export type BodyKind = "flush" | "capped" | "plain" | "swivel";

export interface CapacitySpec {
  gb: number;
  /** How many flash packages the controller is wired to. */
  nandCount: number;
  nandPackage: "TSOP-48" | "LGA-52" | "BGA-100";
  /** Board length in mm. More packages need a longer board. */
  pcbLength: number;
  layers: 2 | 4;
}

export interface PendriveConfig {
  family: PendriveFamily;
  /** Library id for this exact model. */
  id: string;
  maker: string;
  label: string;
  tagline: string;
  description: string;
  /** Colour of the moulding, in words, for the spec sheet. */
  colour: string;
  /** The same colour as a pigment, applied to the body parts. */
  bodyTint: string;
  /** Solder mask colour: what actually tells cheap boards apart. */
  pcbTint: string;

  body: {
    kind: BodyKind;
    /** mm along X, excluding the plug and the tail eye. */
    length: number;
    /** mm along Z. */
    width: number;
    /** mm along Y, both halves together. */
    height: number;
    wall: number;
    corner: number;
    material: MaterialId;
  };

  plug: { length: number; height: number; width: number };

  pcb: { width: number; thickness: number };

  chips: { controller: string; crystal: boolean };

  passives: { caps: number; resistors: number };

  optional: {
    cap: boolean;
    keyring: boolean;
    lanyardEye: boolean;
    led: boolean;
    writeProtect: boolean;
    /** Metal shell that swings or slides clear of the plug. */
    swivel: boolean;
  };

  capacity: CapacitySpec;

  /** Words that differ from the shared role copy below. */
  copy?: Partial<Record<Role, Partial<PartCopy>>>;
}

/* -------------------------------------------------------------------------- */
/*  Shared part copy                                                          */
/* -------------------------------------------------------------------------- */

export interface PartCopy {
  name: string;
  materialUse: string;
  summary: string;
  detail: string;
  connectsTo: string;
}

type Role =
  | "cap"
  | "body-upper"
  | "body-lower"
  | "keyring"
  | "lanyard-eye"
  | "swivel-arm"
  | "pivot"
  | "usb-shell"
  | "pcb"
  | "contact-plate"
  | "nand"
  | "controller"
  | "crystal"
  | "caps"
  | "resistors"
  | "led";

/*
 * Copy is written per *role*, not per drive, because a decoupling capacitor on a
 * Phison board and a decoupling capacitor on an Alcor board do the same job for
 * the same reason. Anything that genuinely differs between drives — the flash
 * package, the controller, the board, the moulding — is overridden per config.
 */
const ROLE: Record<Role, PartCopy> = {
  cap: {
    name: "Cap",
    materialUse: "Moulded polycarbonate shell, friction fit",
    summary: "Protects the plug from dust and from being bent in a bag.",
    detail:
      "A friction cap. Two ridges inside grip the metal shell, which is why it clicks when you push it on and why it loosens after a few hundred pulls.",
    connectsTo: "Slides over the USB shell. Touches nothing electrical.",
  },
  "body-upper": {
    name: "Upper casing",
    materialUse: "Injection-moulded shell",
    summary: "The top half of the body, and the face you read.",
    detail:
      "Held to the lower half by snap clips and nothing else. A thin blade in the seam pops it, and you can see the ribs that press the board down so it cannot rattle.",
    connectsTo: "Snaps along the whole seam. Presses on the top of the board.",
  },
  "body-lower": {
    name: "Lower casing",
    materialUse: "Injection-moulded shell",
    summary: "The bottom half, and the piece that actually holds the board.",
    detail:
      "Carries the rails and a step at the front. The step is the mechanical stop for the board, so it can only go in one way and only one distance.",
    connectsTo: "The board sits in its rails. The plug shell is pressed into the front opening.",
  },
  keyring: {
    name: "Keyring loop",
    materialUse: "Nickel-plated spring steel",
    summary: "Lets the drive live on a keyring so you stop losing it.",
    detail:
      "A split ring posted through a moulded eye. It is the part that fails first in real life: the plastic eye cracks long before the ring does.",
    connectsTo: "Posted through the tail eye. Nothing electrical.",
  },
  "lanyard-eye": {
    name: "Lanyard eye",
    materialUse: "Moulded into the shell, same shot as the body",
    summary: "A moulded hole so the drive can be tied to something.",
    detail:
      "There is no metal here at all. The eye is part of the moulding, which is why it is the first thing to break on a drive that lives on a keyring.",
    connectsTo: "Part of the body moulding. Nothing electrical.",
  },
  "swivel-arm": {
    name: "Swivel arm",
    materialUse: "Stamped steel, folded and riveted",
    summary: "The metal cover that swings clear of the plug.",
    detail:
      "Pivots on a single rivet so it can never be lost — the cap and the body are the same piece of steel. It also means the shell wears oval around the rivet, and after a few years it hangs loose.",
    connectsTo: "Riveted to the pivot. Covers the plug when closed and rests along the body when open.",
  },
  pivot: {
    name: "Pivot rivet",
    materialUse: "Steel rivet through a nylon washer",
    summary: "The one moving joint on the whole drive.",
    detail:
      "A rivet with a nylon washer under it. The washer is what sets how stiff the arm feels; when it wears through, the arm flaps.",
    connectsTo: "Through the body shell and the swivel arm.",
  },
  "usb-shell": {
    name: "USB Type-A shell",
    materialUse: "Stamped and folded steel, 0.3 mm",
    summary: "The four metal walls that hold the plug square inside a port.",
    detail:
      "Stamped from one sheet and folded into a tube. The dimples on the top wall are what you feel as a click when the drive seats: they catch the port's spring fingers. The shell is also the ground connection.",
    connectsTo: "Pressed into the front of the body. Slips over the contact tongue.",
  },
  pcb: {
    name: "PCB",
    materialUse: "FR-4 with solder mask",
    summary: "Holds every chip and wires them to the four USB contacts.",
    detail:
      "Copper layers on a fibreglass core. The front narrows to fit inside the metal shell — that narrow end is the contact tongue. The white lines are silkscreen: part numbers for whoever has to repair it.",
    connectsTo: "Sits on the body rails. Front edge becomes the tongue.",
  },
  "contact-plate": {
    name: "Contact plate",
    materialUse: "Gold flash over nickel over copper",
    summary: "The four surfaces that carry power and data into the drive.",
    detail:
      "Four flat pads at the pitch USB specifies, on an amber stiffener so the tongue cannot flex. Gold does not oxidise, which is why a drive that lived in a pocket for ten years still makes contact.",
    connectsTo: "Plated onto the board tongue. Rubbed by the port's spring contacts.",
  },
  nand: {
    name: "NAND flash",
    materialUse: "Transfer-moulded epoxy over a silicon die",
    summary: "Stores your files as trapped charge.",
    detail:
      "Cells holding a few dozen electrons to mean a 1. Nothing moves; the data is charge sitting in an insulated well. When the wells stop holding charge, the drive is dead.",
    connectsTo: "Soldered to the board. Talks to the controller over a parallel bus.",
  },
  controller: {
    name: "Controller",
    materialUse: "Moulded epoxy, pads underneath",
    summary: "Translates USB into flash and back.",
    detail:
      "The smallest chip doing the most work: it answers USB requests, spreads writes so one cell is not worn out first, and corrects bit errors. There is no firmware you can reflash — it is masked into the silicon.",
    connectsTo: "Between the four USB contacts and the flash. Reads the crystal for its clock.",
  },
  crystal: {
    name: "Crystal oscillator",
    materialUse: "Quartz blank in a sealed ceramic package",
    summary: "Sets the clock speed everything else counts against.",
    detail:
      "A sliver of quartz cut to vibrate at an exact frequency. A voltage across it makes it ring, and the controller divides that ring down into USB timing. Wrong clock, no connection.",
    connectsTo: "Two pads beside the controller, plus load capacitors to ground.",
  },
  caps: {
    name: "Capacitors",
    materialUse: "Multilayer ceramic, X5R dielectric",
    summary: "Smooth out the power so the chips see a steady voltage.",
    detail:
      "A millimetre of ceramic that behaves like a very fast, very small battery. Every time a chip switches it draws a spike of current; without these the supply dips and the logic glitches.",
    connectsTo: "One end to the 3.3 V rail, the other to ground, as close to the pins as layout allows.",
  },
  resistors: {
    name: "Resistors",
    materialUse: "Thick-film on a ceramic substrate",
    summary: "Set the current for the LED and pull signal lines to a known level.",
    detail:
      "The boring parts, and the ones that make everything else behave. Without a pull-up on the data line the controller would read noise instead of a signal.",
    connectsTo: "Inline between the controller and the LED, and from signal lines to 3.3 V.",
  },
  led: {
    name: "Status LED",
    materialUse: "Epoxy lens over a GaN die",
    summary: "Flashes when the drive is reading or writing.",
    detail:
      "Blinking is not decoration: it is the controller reporting that it is busy. Pulling a drive while it is lit is how people lose a file mid-write.",
    connectsTo: "Driven by the controller through a series resistor, grounded on its other end.",
  },
};

/* -------------------------------------------------------------------------- */
/*  Configs                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Capacity is declared per model rather than derived from the number of
 * gigabytes, because that is how the real parts work: the Ultra Fit reaches
 * 128 GB by stacking dies inside *one* package, so its shell does not change,
 * while the Phison reaches 256 GB by fitting a second package, so its board and
 * body both grow.
 *
 * `pcbLength` must satisfy  pcbLength >= 14 + nandLength + (nandCount - 1) * (nandWidth + 2)
 * or a package will land on top of the controller. The verification harness
 * asserts exactly that.
 */
function capacity(
  gb: number,
  layers: 2 | 4,
  nandPackage: CapacitySpec["nandPackage"],
  nandCount: number,
  pcbLength: number,
): CapacitySpec {
  return { gb, layers, nandPackage, nandCount, pcbLength };
}

export const PENDRIVE_CONFIGS: PendriveConfig[] = [
  {
    family: "ultrafit",
    id: "ultrafit-32",
    maker: "SanDisk",
    label: "Ultra Fit",
    colour: "matte black",
    bodyTint: "#14161a",
    pcbTint: "#101418",
    tagline: "Almost no body at all. The plug is the drive.",
    description:
      "A drive built to stay in a laptop and be forgotten. There is barely any shell — the board runs nearly the whole length and the casing exists only to stop it rattling.",
    body: {
      kind: "flush",
      // Both Ultra Fits share this shell; only the board inside differs.
      length: 32,
      width: 14.5,
      height: 8.2,
      wall: 0.8,
      corner: 6,
      material: "plasticShell",
    },
    plug: { length: 12, height: 4.5, width: 12 },
    pcb: { width: 12, thickness: 0.8 },
    chips: { controller: "QFN-24", crystal: true },
    passives: { caps: 4, resistors: 2 },
    optional: {
      cap: false,
      keyring: false,
      lanyardEye: true,
      led: false,
      writeProtect: false,
      swivel: false,
    },
    capacity: capacity(32, 2, "LGA-52", 1, 38),
  },
  {
    family: "ultrafit",
    id: "ultrafit-128",
    maker: "SanDisk",
    label: "Ultra Fit 128",
    colour: "matte black",
    bodyTint: "#14161a",
    pcbTint: "#101418",
    tagline: "Same stubby shell, a bigger die inside.",
    description:
      "The 128 GB member of the family. Identical outside, and you would not know it apart in a pocket — but a denser package and a longer board are what bought the extra capacity.",
    body: {
      kind: "flush",
      length: 32,
      width: 14.5,
      height: 8.2,
      wall: 0.8,
      corner: 6,
      material: "plasticShell",
    },
    plug: { length: 12, height: 4.5, width: 12 },
    pcb: { width: 12, thickness: 0.8 },
    chips: { controller: "QFN-24", crystal: true },
    passives: { caps: 5, resistors: 2 },
    optional: {
      cap: false,
      keyring: false,
      lanyardEye: true,
      led: false,
      writeProtect: false,
      swivel: false,
    },
    capacity: capacity(128, 2, "BGA-100", 1, 40),
    copy: {
      nand: {
        summary: "Stores your files as trapped charge, stacked two dies deep.",
        detail:
          "Two dies stacked inside one package, wire-bonded to the same leads. Stacking is how a drive this small gets to 128 GB: the shell did not change, the silicon did.",
      },
      pcb: {
        summary: "A longer board to reach the extra package.",
        detail:
          "Same two-layer fibreglass as the 32 GB, cut 4 mm longer. That length is the only outward difference between the two models.",
      },
    },
  },
  {
    family: "alcor",
    id: "alcor-16",
    maker: "Alcor Micro",
    label: "Generic plastic drive",
    colour: "smoke grey",
    bodyTint: "#70747a",
    // Cheap boards are blue far more often than green: a different mask is the
    // cheapest way to make a board look like it cost less.
    pcbTint: "#1c3f78",
    tagline: "The plain one. A shell, a board, two chips.",
    description:
      "The drive you get free at a conference. Nothing here is designed for longevity: an honest single-package board, a cheap controller, and a shell that is two pieces of moulded plastic and a seam.",
    body: {
      kind: "plain",
      length: 40,
      width: 18,
      height: 9,
      wall: 1,
      corner: 3.6,
      material: "plasticBody",
    },
    plug: { length: 12, height: 4.5, width: 12 },
    pcb: { width: 13, thickness: 0.9 },
    chips: { controller: "QFN-24", crystal: false },
    passives: { caps: 2, resistors: 1 },
    optional: {
      cap: true,
      keyring: false,
      lanyardEye: false,
      led: false,
      writeProtect: false,
      swivel: false,
    },
    capacity: capacity(16, 2, "TSOP-48", 1, 37),
    copy: {
      cap: {
        summary: "A plain friction cap, and the first thing you lose.",
        detail:
          "No tether, no hinge. It grips the plug shell by friction alone, so it goes missing within a month.",
      },
      controller: {
        summary: "The cheapest controller Alcor sells into this bracket.",
        detail:
          "QFN-24 with no crystal beside it: this one times itself from the USB bus instead, which is cheaper and slightly less accurate. It is also why it has no external clock part at all.",
        connectsTo: "Between the USB contacts and the single flash package. No external clock.",
      },
    },
  },
  {
    family: "phison",
    id: "phison-64",
    maker: "Phison",
    label: "Swivel steel",
    colour: "brushed steel",
    bodyTint: "#aeb3ba",
    pcbTint: "#121a14",
    tagline: "One piece of steel, hinged so it cannot be lost.",
    description:
      "A steel sleeve that swivels away from the plug instead of a cap you can drop. Heavier, better screened against noise, and built around a four-layer board with the maker's own controller on it.",
    body: {
      kind: "swivel",
      length: 46,
      width: 19,
      height: 10,
      wall: 0.6,
      corner: 2,
      material: "metalShell",
    },
    plug: { length: 12, height: 4.5, width: 12 },
    pcb: { width: 14, thickness: 0.9 },
    chips: { controller: "QFN-32", crystal: true },
    passives: { caps: 6, resistors: 3 },
    optional: {
      cap: false,
      keyring: false,
      lanyardEye: true,
      led: true,
      writeProtect: false,
      swivel: true,
    },
    capacity: capacity(64, 4, "LGA-52", 1, 41),
    copy: {
      pcb: {
        summary: "Four copper layers instead of two, and much better screened.",
        detail:
          "The two extra layers are a ground plane and a power plane. They cost more to make and they are the reason this drive runs cooler and at a steadier voltage than a cheap two-layer board.",
      },
      controller: {
        summary: "Phison's own controller, marked with its part number on the lid.",
        detail:
          "Phison designs the controller and sells it to everyone else, so the marking on this one is the maker's own. It drives more channels than the budget parts, which is why the board is wider.",
        connectsTo: "Between the USB contacts and the flash packages, on the four-layer board.",
      },
      "swivel-arm": {
        summary: "Stamped steel, hinged at the nose of the body.",
      },
    },
  },
  {
    family: "phison",
    id: "phison-256",
    maker: "Phison",
    label: "Swivel steel 256",
    colour: "brushed steel",
    bodyTint: "#aeb3ba",
    pcbTint: "#121a14",
    tagline: "Two flash packages on a longer board.",
    description:
      "The same steel sleeve with the capacity doubled. Two flash packages sit side by side on a board that had to grow to carry them, which is why this one is visibly longer than its 64 GB sibling.",
    body: {
      kind: "swivel",
      length: 48,
      width: 19,
      height: 10,
      wall: 0.6,
      corner: 2,
      material: "metalShell",
    },
    plug: { length: 12, height: 4.5, width: 12 },
    pcb: { width: 14, thickness: 0.9 },
    chips: { controller: "QFN-32", crystal: true },
    passives: { caps: 8, resistors: 4 },
    optional: {
      cap: false,
      keyring: false,
      lanyardEye: true,
      led: true,
      writeProtect: false,
      swivel: true,
    },
    capacity: capacity(256, 4, "BGA-100", 2, 53),
    copy: {
      nand: {
        summary: "Two packages, eight channels, and twice the writes to spread.",
        detail:
          "Matching flash pairs matter here: two packages side by side let the controller write to both at once, which is the whole reason a two-package drive is faster than a one-package drive of the same size.",
      },
      pcb: {
        summary: "Cut longer to carry the second flash package.",
      },
    },
  },
];

/** Every capacity a family is offered in, for the manual picker. */
export function configsByFamily(family: PendriveFamily): PendriveConfig[] {
  return PENDRIVE_CONFIGS.filter((config) => config.family === family);
}

/* -------------------------------------------------------------------------- */
/*  Layout                                                                    */
/* -------------------------------------------------------------------------- */

interface Layout {
  totalLength: number;
  front: number;
  bodyCentre: number;
  boardFront: number;
  boardBack: number;
  boardCentre: number;
  tail: number;
  eyeLength: number;
  capLength: number;
}

function layout(config: PendriveConfig): Layout {
  const { body, plug, capacity: cap } = config;
  const eyeLength = config.optional.keyring || config.optional.lanyardEye ? 7 : 0;
  const capLength = config.optional.cap ? 16 : 0;
  const totalLength = plug.length + body.length + eyeLength;

  const front = -totalLength / 2;
  const bodyFront = front + plug.length;
  const bodyCentre = bodyFront + body.length / 2;

  // The board runs from just inside the plug tip to near the tail, and the
  // tongue is the part of it that lives inside the metal shell.
  const boardFront = front + 3;
  const boardBack = boardFront + cap.pcbLength;

  return {
    totalLength,
    front,
    bodyCentre,
    boardFront,
    boardBack,
    boardCentre: (boardFront + boardBack) / 2,
    tail: bodyFront + body.length,
    eyeLength,
    capLength,
  };
}

function nandSize(config: PendriveConfig) {
  const { nandPackage, nandCount } = config.capacity;
  const scale = nandCount > 1 ? 0.8 : 1;
  switch (nandPackage) {
    case "TSOP-48":
      return [15 * scale, 1.2, 11 * scale] as const;
    case "LGA-52":
      return [12 * scale, 1.0, 12 * scale] as const;
    case "BGA-100":
      return [14 * scale, 1.1, 14 * scale] as const;
  }
}

function specFor(role: Role, config: PendriveConfig, index: number): string {
  const { body, plug, capacity: cap, pcb } = config;
  switch (role) {
    case "cap":
      return `PC · ${config.plug.length + 4} × ${plug.height + 1.9} × ${plug.width + 1.6} mm`;
    case "body-upper":
    case "body-lower":
      return `${config.body.material === "metalShell" ? "Steel" : "ABS/PC"} · ${body.length} × ${(
        body.height / 2 -
        body.wall / 2
      ).toFixed(1)} × ${body.width} mm`;
    case "swivel-arm":
      return `Steel · ${plug.length + 4} × 2.2 × ${plug.width + 1.4} mm`;
    case "pivot":
      return "Steel rivet · Ø 2.4 mm";
    case "keyring":
      return "Steel · Ø 6.8 mm ring";
    case "lanyard-eye":
      return "Moulded · Ø 3.6 mm hole";
    case "usb-shell":
      return `Steel · ${plug.length.toFixed(1)} × ${plug.height} × ${plug.width} mm`;
    case "pcb":
      return `FR-4 · ${cap.pcbLength} × ${pcb.thickness} × ${pcb.width} mm, ${cap.layers} layer`;
    case "contact-plate":
      return "4 pads · 6 × 1.7 mm, 2.6 mm pitch";
    case "nand":
      return `${cap.nandPackage} · ${nandSize(config)
        .slice(0, 2)
        .map((v) => v.toFixed(1))
        .join(" × ")} mm${index > 0 ? ` · package ${index + 1}` : ""}`;
    case "controller":
      return `${config.chips.controller} · 7 × 1.1 × 7 mm`;
    case "crystal":
      return "SMD 3225 · 3.2 × 0.8 × 2.5 mm";
    case "caps":
      return `${config.passives.caps} × 0402/0603 MLCC`;
    case "resistors":
      return `${config.passives.resistors} × 0402, 0.1 W`;
    case "led":
      return "0603 · 1.6 × 0.8 mm";
  }
}

/**
 * Turns a config into the part list the viewer, the explorer and the teardown
 * guide all read. Positions are derived from the config's own dimensions, so a
 * drive with a longer body or a second flash package lays itself out without
 * anyone editing a coordinate.
 */
export function buildPendriveParts(config: PendriveConfig): Part[] {
  const dims = layout(config);
  const { body, plug, pcb, capacity: cap } = config;
  const pcbHalf = pcb.width / 2;
  /** Where the board stops being the contact tongue. */
  const tongueEnd = dims.boardFront + plug.length - 3;
  const parts: Part[] = [];

  const copyFor = (role: Role): PartCopy => ({ ...ROLE[role], ...config.copy?.[role] });
  /** Which parts carry the drive's own pigment rather than the stock colour. */
  const tintFor = (role: Role): string | undefined => {
    if (role === "pcb") return config.pcbTint;
    if (role === "body-upper" || role === "body-lower" || role === "cap") return config.bodyTint;
    if (role === "lanyard-eye") return config.bodyTint;
    return undefined;
  };
  const push = (
    role: Role,
    id: string,
    position: [number, number, number],
    explode: [number, number, number],
    shape: PartShape,
    material: MaterialId,
    index = 0,
  ) => {
    const copy = copyFor(role);
    parts.push({
      id,
      name: index > 0 ? `${copy.name} ${index + 1}` : copy.name,
      spec: specFor(role, config, index),
      material,
      materialUse: copy.materialUse,
      summary: copy.summary,
      detail: copy.detail,
      connectsTo: copy.connectsTo,
      position,
      explode,
      teardownOrder: parts.length + 1,
      shape,
      tint: tintFor(role),
    });
  };

  const upperY = (body.height - body.wall) / 2;
  const lowerY = -upperY;
  const shellY = plug.height / 2;

  if (config.optional.cap) {
    push(
      "cap",
      "cap",
      [dims.front - dims.capLength / 2, 0, 0],
      [-26, 4, 0],
      { kind: "box", size: [16, plug.height + 1.9, plug.width + 1.6] },
      "plasticShell",
    );
  }

  if (config.optional.swivel) {
    push(
      "swivel-arm",
      "swivel-arm",
      [dims.front - (plug.length + 4) / 2 + plug.length / 2, shellY + 1.6, 0],
      [-18, 22, 0],
      { kind: "box", size: [plug.length + 4, 2.2, plug.width + 1.4] },
      "metalShell",
    );
    push(
      "pivot",
      "pivot",
      [dims.front + 1, 0, 0],
      [-8, 18, -14],
      { kind: "cylinder", radius: 1.6, height: body.width + 2, axis: "z" },
      "metalShell",
    );
  }

  push(
    "body-upper",
    "body-upper",
    [dims.bodyCentre, upperY, 0],
    [2, 20, 0],
    { kind: "plate", size: [body.length, body.width], thickness: body.wall, corner: body.corner },
    body.material,
  );
  push(
    "body-lower",
    "body-lower",
    [dims.bodyCentre, lowerY, 0],
    [2, -20, 0],
    { kind: "plate", size: [body.length, body.width], thickness: body.wall, corner: body.corner },
    body.material,
  );

  if (config.optional.keyring) {
    push(
      "keyring",
      "keyring",
      [dims.tail + dims.eyeLength / 2 + 2.4, 0, 0],
      [24, 2, 0],
      { kind: "torus", radius: 3.4, tube: 1.1 },
      "metalShell",
    );
  }
  if (config.optional.lanyardEye) {
    push(
      "lanyard-eye",
      "lanyard-eye",
      [dims.tail + dims.eyeLength / 2, 0, 0],
      [22, 1, 0],
      { kind: "cylinder", radius: 3.4, height: body.wall + 1.4, axis: "y" },
      body.material,
    );
  }

  push(
    "usb-shell",
    "usb-shell",
    [dims.front + plug.length / 2, 0, 0],
    [-24, 12, 0],
    { kind: "box", size: [plug.length, plug.height, plug.width] },
    "metalShell",
  );

  push(
    "pcb",
    "pcb",
    [dims.boardCentre, 0, 0],
    [0, -7, 0],
    { kind: "box", size: [cap.pcbLength, pcb.thickness, pcb.width] },
    "solderMask",
  );

  push(
    "contact-plate",
    "contact-plate",
    [dims.boardFront + 4, pcb.thickness / 2 + 0.16, 0],
    [-20, 16, 0],
    { kind: "box", size: [6, 0.4, plug.width - 0.4] },
    "gold",
  );

  // The controller sits immediately behind the contact tongue, and the flash
  // packages queue up behind it. Placing them in that order is what keeps a
  // two-package board from dropping a chip on top of the controller.
  const controllerX = tongueEnd + 3.5;
  // Crystal, then the flash queue. Everything is spaced along X so nothing
  // shares a footprint with anything else.
  const crystalX = controllerX + 6.5;
  const queueStart = config.chips.crystal ? crystalX + 3.6 : controllerX + 5.5;
  const [nandLength, nandHeight, nandWidth] = nandSize(config);
  const gap = nandWidth + 2;
  const nandCentreStart = queueStart + nandLength / 2;
  for (let i = 0; i < cap.nandCount; i += 1) {
    push(
      "nand",
      i === 0 ? "nand" : `nand-${i + 1}`,
      [nandCentreStart + i * gap, pcb.thickness / 2 + nandHeight / 2, 0],
      [6, 20 + i * 3, 0],
      { kind: "box", size: [nandLength, nandHeight, nandWidth] },
      "epoxy",
      i,
    );
  }

  push(
    "controller",
    "controller",
    [controllerX, pcb.thickness / 2 + 0.55, 0],
    [-4, 22, 0],
    { kind: "box", size: [7, 1.1, 7] },
    "epoxy",
  );

  // The passives sit beside the controller rather than behind it: there is no
  // room in the queue once the flash packages have taken their places.
  if (config.chips.crystal) {
    push(
      "crystal",
      "crystal",
      [crystalX, pcb.thickness / 2 + 0.4, 0],
      [-16, 18, 9],
      { kind: "box", size: [3.2, 0.8, 2.5] },
      "crystalCan",
    );
  }

  // The passives sit along the edge of the board, clear of the chip queue.
  push(
    "caps",
    "caps",
    [controllerX - 1.5, pcb.thickness / 2 + 0.45, -(pcbHalf - 1.4)],
    [-18, -16, -11],
    { kind: "box", size: [1.6, 0.9, 0.8] },
    "ceramic",
  );
  push(
    "resistors",
    "resistors",
    [controllerX + 2.4, pcb.thickness / 2 + 0.3, -(pcbHalf - 1.4)],
    [-6, -18, -13],
    { kind: "box", size: [1.0, 0.6, 2.0] },
    "epoxy",
  );

  if (config.optional.led) {
    // Last in the queue: an activity LED is always at the tail of the board,
    // past the last flash package rather than underneath it.
    const lastFlashBack = nandCentreStart + (cap.nandCount - 1) * gap + nandLength / 2;
    push(
      "led",
      "led",
      [lastFlashBack + 2.2, pcb.thickness / 2 + 0.35, 0],
      [18, 16, 8],
      { kind: "box", size: [1.6, 0.7, 0.8] },
      "ledLens",
    );
  }

  return parts;
}

/* -------------------------------------------------------------------------- */
/*  Devices                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Measured from the generated parts rather than guessed from the config, so a
 * part that sits outside the shell — a swivel arm reaching past the nose, say —
 * widens the envelope instead of silently exceeding it.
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

/** One entry per config, so the library is a data file and nothing else. */
export const PENDRIVE_DEVICES: Device[] = PENDRIVE_CONFIGS.map((config) => {
  const ids = {
    ultrafit: { vendorId: "0781", productId: "5583", label: "SanDisk Ultra Fit" },
    kingston: { vendorId: "0951", productId: "1666", label: "Kingston DataTraveler" },
    alcor: { vendorId: "058f", productId: "6387", label: "Alcor Micro flash drive" },
    phison: { vendorId: "13fe", productId: "4200", label: "Phison USB flash drive" },
  }[config.family];

  const parts = buildPendriveParts(config);

  return {
    id: config.id,
    name: `${config.maker} ${config.label}`,
    category: "pendrive" as const,
    status: "live" as const,
    tagline: config.tagline,
    description: config.description,
    specs: [
      { label: "capacity", value: `${config.capacity.gb} GB` },
      { label: "parts", value: String(parts.length) },
      { label: "board", value: `${config.capacity.layers}-layer, ${config.capacity.pcbLength} mm` },
      { label: "flash", value: `${config.capacity.nandCount} × ${config.capacity.nandPackage}` },
      { label: "shell", value: config.colour },
    ],
    envelope: envelopeFor(parts),
    parts,
    usbIds: [ids],
  };
});

export function getPendriveDevice(id: string): Device | undefined {
  return PENDRIVE_DEVICES.find((device) => device.id === id);
}
