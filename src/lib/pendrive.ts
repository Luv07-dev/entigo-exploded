import type { MaterialId } from "./materials";
import { shapeHalfExtent } from "./part-shape";
import type { Device, Part, PartShape } from "./devices";
import { passiveGrid, variantSeed, type ChipMark, type PcbPlacement } from "./variant";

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

  /**
   * The plug. `contacts` is 9 for a USB 3.0 drive — four power and data
   * contacts with a second row of five SuperSpeed contacts behind them — and 4
   * for a USB 2.0 one. It is the difference you can see from the front.
   */
  plug: { length: number; height: number; width: number; contacts: 4 | 9 };

  pcb: { width: number; thickness: number };

  /**
   * Mount the flash on the back of the board. Denser packages often are: it
   * clears the front for routing and lets a taller package sit in the deeper
   * half of a slim shell.
   */
  flashOnBack?: boolean;

  /**
   * Translucent moulding. Cheap smoke-grey shells really are, and it is the only
   * way to see the board without taking the drive apart.
   */
  clear?: boolean;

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
    summary: "The hollow steel tube that fills a USB-A port.",
    detail:
      "Stamped from one sheet and folded into a tube with a real hole through it. Look into the mouth and you see the wall thickness, the moulded contact block on one side, and the gap beside it where a port tongue slides. A flared lip around the mouth, four retention dimples, a folded seam down one side, a crimp line where it meets the board, and two rear tabs that lock it to the housing.",
    connectsTo: "Pressed 1.4 mm into the nose of the body. Slips over the contact tongue and is ground.",
  },
  pcb: {
    name: "PCB",
    materialUse: "FR-4 with solder mask",
    summary: "Holds every chip and wires them to the USB contacts.",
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
    tagline: "A typical Ultra Fit: the plug is the drive.",
    description:
      "A drive built to stay in a laptop and be forgotten. There is barely any shell — the board runs nearly the whole length and the casing exists only to stop it rattling. This is a typical Ultra Fit design for that model.",
    body: {
      kind: "flush",
      length: 39,
      width: 14.5,
      height: 8.2,
      wall: 0.8,
      corner: 6,
      material: "plasticShell",
    },
    plug: { length: 12, height: 4.5, width: 12, contacts: 9 },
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
    flashOnBack: true,
    capacity: capacity(32, 2, "LGA-52", 1, 38),
  },
  {
    family: "ultrafit",
    id: "ultrafit-128",
    maker: "SanDisk",
    label: "Ultra Fit 128",
    colour: "graphite",
    bodyTint: "#2a2e35",
    pcbTint: "#12242e",
    tagline: "A typical Ultra Fit 128: longer shell, a bigger die.",
    description:
      "The 128 GB member of the family, in a shell stretched by four millimetres to carry the longer board the doubled capacity needs. A different outline in a pocket, a denser package underneath: typical Ultra Fit layout for that model.",
    body: {
      kind: "flush",
      length: 36,
      width: 15.5,
      height: 8.4,
      wall: 0.8,
      corner: 4.5,
      material: "plasticShell",
    },
    plug: { length: 12, height: 4.5, width: 12, contacts: 9 },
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
    flashOnBack: true,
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
    tagline: "A typical conference drive: a shell, a board, two chips.",
    description:
      "The drive you get free at a conference. Nothing here is designed for longevity: an honest single-package board, a cheap controller, and a shell that is two pieces of moulded plastic and a seam. This is a typical board you get free at a conference.",
    body: {
      kind: "plain",
      length: 47,
      width: 18,
      height: 9,
      wall: 1,
      corner: 3.6,
      material: "plasticBody",
    },
    plug: { length: 12, height: 4.5, width: 12, contacts: 4 },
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
    // Smoke grey, and you can see the board through it.
    clear: true,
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
      "A steel sleeve that swivels away from the plug instead of a cap you can drop. Heavier, better screened against noise, and built around a four-layer board with the maker's own controller on it. This is a typical Phison design, not a scan of one particular drive.",
    body: {
      kind: "swivel",
      length: 53,
      width: 19,
      height: 10,
      wall: 0.6,
      corner: 2,
      material: "metalShell",
    },
    plug: { length: 12, height: 4.5, width: 12, contacts: 9 },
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
    colour: "polished steel",
    bodyTint: "#b7bcc3",
    pcbTint: "#1d1712",
    tagline: "A typical Phison 256: two packages, a longer board.",
    description:
      "The same steel sleeve with the capacity doubled. Two flash packages sit side by side on a board that had to grow to carry them, which is why this one is visibly longer than its 64 GB sibling. Typical Phison layout, not a scan.",
    body: {
      kind: "swivel",
      length: 55,
      width: 19,
      height: 10,
      wall: 0.6,
      corner: 2,
      material: "metalShell",
    },
    plug: { length: 12, height: 4.5, width: 12, contacts: 9 },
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

/*
 * Every gap in an assembled drive is somewhere it reads as two objects instead
 * of one, so the parts overlap in the places a real drive overlaps: the two
 * moulding halves share a tenth of a millimetre at the seam, the folded plug
 * shell is pressed a millimetre and a half into the nose it enters, a friction
 * cap grips five millimetres of the shell it covers, and the moulded lanyard eye
 * is part of the same wall it is moulded into. Nothing floats until the explode
 * begins, and the explode then moves the whole lot apart.
 */
/** Millimetres the two moulding halves overlap at the seam plane. */
const SEAM = 0.1;
/** Millimetres the plug shell is pressed into the nose of the casing. */
const SHELL_BITE = 1.4;
/** Millimetres a friction cap slides over the shell, so it grips it. */
const CAP_BITE = 5;
/** Wall of the folded plug shell. Three tenths is a real one. */
const SHELL_WALL = 0.3;
/** Millimetres the moulded lanyard eye reaches back into the casing. */
const EYE_BITE = 1.2;

interface Layout {
  totalLength: number;
  front: number;
  bodyFront: number;
  bodyCentre: number;
  boardFront: number;
  boardBack: number;
  boardCentre: number;
  tail: number;
  eyeLength: number;
  capLength: number;
  /** Plug shell length, including the bite that sits inside the casing. */
  shellLength: number;
  /** The section of board that lives inside the shell: the contact tongue. */
  tongueLength: number;
}

function layout(config: PendriveConfig): Layout {
  const { body, plug, capacity: cap } = config;
  const eyeLength = config.optional.keyring || config.optional.lanyardEye ? 7 : 0;
  const capLength = config.optional.cap ? 16 : 0;
  const totalLength = plug.length + body.length + eyeLength;

  const front = -totalLength / 2;
  const bodyFront = front + plug.length;
  const bodyCentre = bodyFront + body.length / 2;

  // The board runs from behind the contact block to near the tail. The front
  // of the shell belongs to the moulded contact block — looking into the plug
  // you see that block and the gap under it, not fibreglass — so the board
  // only starts where the block ends.
  const boardFront = front + 9.5;
  const boardBack = boardFront + cap.pcbLength;

  return {
    totalLength,
    front,
    bodyFront,
    bodyCentre,
    boardFront,
    boardBack,
    boardCentre: (boardFront + boardBack) / 2,
    tail: bodyFront + body.length,
    eyeLength,
    capLength,
    shellLength: plug.length + SHELL_BITE,
    tongueLength: plug.length - 3,
  };
}

/**
 * Package dimensions, with the width clamped to the board it has to sit on. A
 * 14 mm ball-grid package on a 12 mm board overhangs the edge and pushes into
 * the casing wall, which is the one thing a real assembly could never do.
 */
function nandSize(config: PendriveConfig) {
  const { nandPackage, nandCount } = config.capacity;
  const scale = nandCount > 1 ? 0.8 : 1;
  const fits = config.pcb.width - 1;
  switch (nandPackage) {
    case "TSOP-48":
      return [15 * scale, 1.2, Math.min(11 * scale, fits)] as const;
    case "LGA-52":
      return [12 * scale, 1.0, Math.min(12 * scale, fits)] as const;
    case "BGA-100":
      return [14 * scale, 1.1, Math.min(14 * scale, fits)] as const;
  }
}

/** The terminals each package type is actually soldered by. */
const LEGS: Record<CapacitySpec["nandPackage"], "gullwing" | "bga"> = {
  "TSOP-48": "gullwing",
  "LGA-52": "bga",
  "BGA-100": "bga",
};

/* -------------------------------------------------------------------------- */
/*  Markings                                                                  */
/* -------------------------------------------------------------------------- */

/** The controller each family is actually built around, as it is stamped. */
const CONTROLLER_CODE: Record<PendriveFamily, string> = {
  kingston: "DT-USB3",
  ultrafit: "SDC-2A",
  alcor: "AU6989SN",
  phison: "PS2251-09",
};

/** The flash each package type is sold as, and who makes it. */
const NAND_CODE: Record<CapacitySpec["nandPackage"], { maker: string; part: string }> = {
  "TSOP-48": { maker: "KIOXIA", part: "TC58NVG2S0H" },
  "LGA-52": { maker: "MICRON", part: "MT29F64G08" },
  "BGA-100": { maker: "SANDISK", part: "SDTNRGAMA" },
};

/**
 * The laser marking on each package. Every real part carries the maker, the
 * part number and a date code; the code here is derived from the variant id, so
 * it is stable across renders and different for every drive in the library.
 */
function chipMarks(config: PendriveConfig): { controller: ChipMark; nand: ChipMark } {
  const seed = variantSeed(config.id, "marking");
  const date = `2${String(seed % 400).padStart(3, "0")}`;
  const flash = NAND_CODE[config.capacity.nandPackage];
  return {
    controller: {
      maker: config.maker.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8),
      part: CONTROLLER_CODE[config.family],
      date,
      extra: config.chips.controller,
    },
    nand: {
      maker: flash.maker,
      part: flash.part,
      date,
      extra: `${config.capacity.gb}G-${config.capacity.layers}L`,
    },
  };
}

/** A millimetre measurement, written the way a spec sheet writes it. */
function mm(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** The dimensions of a shape, in the order the part list prints them. */
function shapeSize(shape: PartShape): string {
  switch (shape.kind) {
    case "box":
    case "chip":
      return shape.size.map(mm).join(" × ");
    case "plate":
      return `${mm(shape.size[0])} × ${mm(shape.thickness)} × ${mm(shape.size[1])}`;
    case "swivelArm":
      return `${mm(shape.size[0])} × ${mm(shape.thickness)} × ${mm(shape.size[1])}`;
    case "tray":
      return `${mm(shape.size[0])} × ${shape.height.toFixed(1)} × ${mm(shape.size[1])}`;
    case "tube":
      return shape.size.map(mm).join(" × ");
    case "plugShell":
      return `${mm(shape.length)} × ${mm(shape.height)} × ${mm(shape.width)}`;
    case "fingers":
      return `${shape.count} × ${mm(shape.length)} × 1.7 mm`;
    case "board":
      return `${mm(shape.length)} × ${mm(shape.thickness)} × ${mm(shape.width)}`;
    case "cylinder":
      return shape.hole
        ? `Ø ${mm(shape.radius * 2)} × ${mm(shape.height)} mm, Ø ${mm(shape.hole * 2)} mm hole`
        : `Ø ${mm(shape.radius * 2)} × ${mm(shape.height)} mm`;
    case "torus":
      return `Ø ${mm(shape.radius * 2)} mm ring`;
    case "cluster":
      return `${shape.count} × ${shape.body === "mlcc" ? "0402/0603 MLCC" : "0402, 0.1 W"}`;
  }
}

/**
 * One authored spec line per role. The sizes are read back off the shape the
 * part was built from rather than retyped, so the line cannot drift away from
 * the geometry it describes.
 */
function specFor(role: Role, config: PendriveConfig, shape: PartShape, index: number): string {
  const { body, capacity: cap } = config;
  const size = shapeSize(shape);
  switch (role) {
    case "cap":
      return `PC · ${size} mm, friction fit`;
    case "body-upper":
    case "body-lower":
      return `${body.material === "metalShell" ? "Steel" : "ABS/PC"} · ${size} mm, ${mm(
        body.wall,
      )} mm wall`;
    case "swivel-arm":
      return `Steel · ${size} mm, folded`;
    case "pivot":
      return `Steel rivet · ${size}`;
    case "keyring":
      return `Steel · ${size}`;
    case "lanyard-eye":
      return `Moulded · ${size}`;
    case "usb-shell":
      return `Steel · ${size} mm, ${mm(SHELL_WALL)} mm folded`;
    case "pcb":
      return `FR-4 · ${size} mm, ${cap.layers} layer, ${config.plug.contacts} contacts`;
    case "contact-plate":
      return `${config.plug.contacts} contacts · 6 × 1.7 mm, 2.6 mm pitch`;
    case "nand":
      return `${cap.nandPackage} · ${size} mm${index > 0 ? ` · package ${index + 1}` : ""}`;
    case "controller":
      return `${config.chips.controller} · ${size} mm`;
    case "crystal":
      return `SMD 3225 · ${size} mm`;
    case "caps":
    case "resistors":
      return size;
    case "led":
      return `0603 · ${size} mm`;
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
  const tongueEnd = dims.boardFront + dims.tongueLength;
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
      spec: specFor(role, config, shape, index),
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

  /* ---- where everything sits on the board -------------------------------- */
  /*
   * The controller sits immediately behind the contact tongue, the clock beside
   * it, and the flash packages queue up behind both. Placing them in that order
   * is what keeps a two-package board from dropping a chip on the controller,
   * and it is the order a repair technician probes them in. Every position is
   * worked out here so the silkscreen can be drawn under the parts that land on
   * it, and so the board knows where its own chip outlines belong.
   */
  const controllerX = tongueEnd + 3.5;
  const crystalX = controllerX + 6.5;
  const queueStart = config.chips.crystal ? crystalX + 3.6 : controllerX + 5.5;
  const [nandLength, nandHeight, nandWidth] = nandSize(config);
  const gap = nandWidth + 2;
  const nandCentreStart = queueStart + nandLength / 2;
  /** Board-local x, because silkscreen travels with the board it is printed on. */
  const boardX = (x: number) => x - dims.boardCentre;

  /*
   * Where every component actually sits, in board millimetres, and which way up
   * it is. This is the same list the geometry is positioned from, and it is what
   * the board's own plan routes its copper between and prints its silkscreen
   * around — so the drawing cannot drift away from the parts standing on it.
   */
  const flashSide: "front" | "back" = config.flashOnBack ? "back" : "front";
  const nandPins =
    cap.nandPackage === "TSOP-48" ? 48 : cap.nandPackage === "LGA-52" ? 52 : 100;

  const placements: PcbPlacement[] = [
    {
      id: "controller",
      role: "controller",
      x: boardX(controllerX),
      z: 0,
      length: 7,
      width: 7,
      side: "front",
      pins: config.chips.controller === "QFN-32" ? 32 : 24,
      designator: "U1",
      pinDot: true,
    },
  ];
  if (config.chips.crystal) {
    placements.push({
      id: "crystal",
      role: "crystal",
      x: boardX(crystalX),
      z: 0,
      length: 3.2,
      width: 2.5,
      side: "front",
      designator: "Y1",
    });
  }
  for (let i = 0; i < cap.nandCount; i += 1) {
    placements.push({
      id: i === 0 ? "nand" : `nand-${i + 1}`,
      role: "nand",
      x: boardX(nandCentreStart + i * gap),
      z: 0,
      length: nandLength,
      width: nandWidth,
      side: flashSide,
      pins: nandPins,
      designator: flashSide === "back" ? `U${4 + i}` : `U${2 + i}`,
      pinDot: true,
    });
  }

  /*
   * The passives sit along the edge of the board beside the controller: there is
   * no room left in the chip queue once the flash packages have taken their
   * places. `passiveGrid` is the same function the cluster geometry is laid out
   * with, so every package stands on its own pad under its own designator.
   */
  const capSpread = Math.min(5.4, Math.max(1.6, config.passives.caps * 1.2));
  const resistorSpread = Math.min(4.8, Math.max(1.4, config.passives.resistors * 1.4));
  const passivesZ = -(pcbHalf - 2);
  const addPassives = (
    role: "cap" | "resistor",
    count: number,
    spread: number,
    clusterX: number,
    prefix: string,
    body: [number, number],
  ) => {
    passiveGrid(count, spread, 0.55, body[0], body[1]).forEach(([dx, dz], i) => {
      placements.push({
        id: `${role}-${i + 1}`,
        role,
        x: boardX(clusterX) + dx,
        z: passivesZ + dz,
        length: body[0],
        width: body[1],
        side: "front",
        designator: `${prefix}${i + 1}`,
      });
    });
  };
  addPassives("cap", config.passives.caps, capSpread, controllerX - 1.6, "C", [0.9, 0.5]);
  addPassives("resistor", config.passives.resistors, resistorSpread, controllerX + 3, "R", [1, 0.55]);

  const lastFlashBack = nandCentreStart + (cap.nandCount - 1) * gap + nandLength / 2;
  if (config.optional.led) {
    placements.push({
      id: "led",
      role: "led",
      x: boardX(lastFlashBack + 2.2),
      z: 0,
      length: 1.6,
      width: 0.8,
      side: "front",
      designator: "D1",
    });
  }

  const marks = chipMarks(config);
  /** Front-mounted packages sit on the board; back ones hang below it. */
  const nandY =
    flashSide === "back"
      ? -pcb.thickness / 2 - nandHeight / 2
      : pcb.thickness / 2 + nandHeight / 2;

  const halfHeight = body.height / 2;
  /** Each half is a full half-height plus the overlap that closes the seam. */
  const trayHeight = halfHeight + SEAM;

  /* ---- outer surfaces first, then everything the casing hides ------------ */
  if (config.optional.cap) {
    // A friction cap grips the shell rather than sitting in front of it, which
    // is why it clicks when you push it on.
    push(
      "cap",
      "cap",
      [dims.front - dims.capLength / 2 + CAP_BITE, 0, 0],
      [-26, 4, 0],
      {
        kind: "tube",
        size: [dims.capLength, plug.height + 1.9, plug.width + 1.6],
        wall: 0.8,
        open: "+x",
        ribs: true,
        bumps: true,
      },
      config.clear ? "plasticClear" : "plasticShell",
    );
  }

  if (config.optional.swivel) {
    // The arm is the cap: one piece of steel that swings clear of the plug and
    // cannot be lost. Its rear end runs into the roof of the casing and is
    // pinned by a rivet through the nose — the only moving joint on the drive,
    // and the first thing on it to wear oval.
    const armLength = plug.length + 8;
    const armThickness = 2.2;
    const armRear = dims.bodyFront + 3;
    push(
      "swivel-arm",
      "swivel-arm",
      [armRear - armLength / 2, plug.height / 2 + armThickness / 2, 0],
      [-20, 24, 0],
      {
        kind: "swivelArm",
        size: [armLength, plug.width + 3.6],
        thickness: armThickness,
        // The rivet's hole, in the arm's own frame: the pin below and the arm
        // above are the same joint, and the ring of daylight around it is the
        // hinge gap.
        pivot: armLength / 2 - 1.4,
        hole: 1.7,
        // The bracket folds down either side of the plug, flanking the mouth
        // without covering it.
        fold: 4,
        detent: true,
      },
      "steelBrushed",
    );
    push(
      "pivot",
      "pivot",
      [armRear - 1.4, 0, 0],
      [-10, 18, -16],
      { kind: "cylinder", radius: 1.4, height: body.width + 1.6, axis: "z" },
      "steelBrushed",
    );
  }

  /*
   * The two halves of the moulding. Each is a pocket with a wall around it, and
   * they meet at the seam, so an assembled drive is one closed object: that
   * seam, plus the board passing through it into the plug, is what makes the
   * model read as a single thing until the explode starts.
   */
  /*
   * A moulded half is not a lid. Each one carries the features that assemble
   * it: the seat the board drops into, the ribs that press it down, the clips or
   * the posts that hold the two halves together, the weld ridge that fuses them
   * shut, and the opening the plug leaves through.
   */
  const shellMaterial: MaterialId = config.clear ? "plasticClear" : body.material;
  push(
    "body-upper",
    "body-upper",
    [dims.bodyCentre, halfHeight - trayHeight / 2, 0],
    [2, 20, 0],
    {
      kind: "tray",
      size: [body.length, body.width],
      height: trayHeight,
      wall: body.wall,
      corner: body.corner,
      open: "down",
      seatWidth: pcb.width,
      ribs: true,
      clips: config.optional.swivel ? 0 : 4,
      weld: true,
      plugExit: { height: plug.height, width: plug.width },
    },
    shellMaterial,
  );
  push(
    "body-lower",
    "body-lower",
    [dims.bodyCentre, trayHeight / 2 - halfHeight, 0],
    [2, -20, 0],
    {
      kind: "tray",
      size: [body.length, body.width],
      height: trayHeight,
      wall: body.wall,
      corner: body.corner,
      open: "up",
      seatWidth: pcb.width,
      ribs: true,
      clips: config.optional.swivel ? 0 : 4,
      // A steel-bodied drive is screwed shut, not clipped: that is the whole
      // reason it survives being carried on a keyring for years.
      bosses: config.optional.swivel ? 4 : 0,
      weld: true,
      plugExit: { height: plug.height, width: plug.width },
    },
    shellMaterial,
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
    // Moulded into the shell, so it overlaps the tail wall instead of hanging off
    // it — and it is the part that cracks first on a drive that lives on a ring.
    push(
      "lanyard-eye",
      "lanyard-eye",
      [dims.tail + dims.eyeLength / 2 - EYE_BITE, 0, 0],
      [22, 1, 0],
      { kind: "cylinder", radius: 3.4, height: body.wall + 1.6, axis: "y", hole: 1.7 },
      body.material,
    );
  }

  /*
   * The plug: a stamped and folded steel tube, open at the front, pressed a
   * millimetre and a half into the nose so it shares the moulding instead of
   * butting it. It is hollow — look into the opening and you see the tongue and
   * the gold contacts on it, which is the whole point of a plug.
   */
  push(
    "usb-shell",
    "usb-shell",
    [dims.front + dims.shellLength / 2, 0, 0],
    [-24, 12, 0],      {
        kind: "plugShell",
        length: dims.shellLength,
        height: plug.height,
        width: plug.width,
        wall: SHELL_WALL,
        dimples: true,
        section: true,
      },
    "metalShell",
  );

  push(
    "pcb",
    "pcb",
    [dims.boardCentre, 0, 0],
    [0, -7, 0],      {
        kind: "board",
        length: cap.pcbLength,
        thickness: pcb.thickness,
        width: pcb.width,
        tongue: dims.tongueLength,
        tongueWidth: plug.width - 0.7,
        variant: config.id,
        mask: config.pcbTint,
        fingers: plug.contacts,
        layers: cap.layers,
        placements,
        tongueFormedByBoard: true,
      },
    "solderMask",
  );

  push(
    "contact-plate",
    "contact-plate",
    // The block hangs from the top wall of the shell: its top face is the
    // shell's own inner face, and the ~2 mm below it is where the port's
    // tongue slides.
    [dims.front + 3.9, plug.height / 2 - SHELL_WALL - 1.7 / 2, 0],
    [-20, 16, 0],
    {
      kind: "fingers",
      count: plug.contacts,
      length: 6,
      // Moulded block thickness: 1.7 mm against the shell's top wall.
      thickness: 1.7,
      // Four contacts sit in the middle of the tongue; nine need the width of
      // the tongue to hold the second row.
      span: plug.contacts > 4 ? 11.4 : 9.6,
      stagger: 1.6,
    },
    "contactBlock",
  );

  for (let i = 0; i < cap.nandCount; i += 1) {
    push(
      "nand",
      i === 0 ? "nand" : `nand-${i + 1}`,
      [nandCentreStart + i * gap, nandY, 0],
      [6, 20 + i * 3, 0],
      {
        kind: "chip",
        size: [nandLength, nandHeight, nandWidth],
        legs: LEGS[cap.nandPackage],
        dot: true,
        pins: nandPins,
        mark: marks.nand,
      },
      "epoxy",
      i,
    );
  }

  push(
    "controller",
    "controller",
    [controllerX, pcb.thickness / 2 + 0.55, 0],
    [-4, 22, 0],
    {
      kind: "chip",
      size: [7, 1.1, 7],
      legs: "none",
      dot: true,
      pins: config.chips.controller === "QFN-32" ? 32 : 24,
      mark: marks.controller,
    },
    "epoxy",
  );

  if (config.chips.crystal) {
    push(
      "crystal",
      "crystal",
      [crystalX, pcb.thickness / 2 + 0.4, 0],
      [-16, 18, 9],
      {
        kind: "chip",
        size: [3.2, 0.8, 2.5],
        legs: "pads",
        // A drawn metal can is stamped, not laser-etched: light body, dark text.
        mark: { maker: "12.000", part: "MHz", date: "", light: true },
      },
      "crystalCan",
    );
  }

  // The passives sit along the edge of the board beside the controller: there is
  // no room left in the chip queue once the flash packages have taken their
  // places. There are exactly as many of them as the config asks for.
  push(
    "caps",
    "caps",
    [controllerX - 1.6, pcb.thickness / 2 + 0.28, -(pcbHalf - 2)],
    [-18, -16, -11],
    {
      kind: "cluster",
      size: [capSpread, 0.55, 0.55],
      count: config.passives.caps,
      body: "mlcc",
    },
    "ceramic",
  );
  push(
    "resistors",
    "resistors",
    [controllerX + 3, pcb.thickness / 2 + 0.3, -(pcbHalf - 2)],
    [-6, -18, -13],
    {
      kind: "cluster",
      size: [resistorSpread, 0.6, 0.6],
      count: config.passives.resistors,
      body: "resistor",
    },
    "epoxy",
  );

  if (config.optional.led) {
    // Last in the queue: an activity LED sits at the tail of the board, clear of
    // the flash packages rather than underneath one.
    push(
      "led",
      "led",
      [lastFlashBack + 2.2, pcb.thickness / 2 + 0.35, 0],
      [18, 16, 8],
      { kind: "chip", size: [1.6, 0.7, 0.8], legs: "none", lens: true },
      "epoxy",
    );
  }

  /*
   * Centre the finished drive on its own origin. The camera frames the origin,
   * so a cap hanging off the nose would otherwise drag the whole model sideways
   * and leave the framing bound measuring air on the far side of it.
   */
  let minX = Infinity;
  let maxX = -Infinity;
  for (const part of parts) {
    const half = shapeHalfExtent(part.shape)[0];
    minX = Math.min(minX, part.position[0] - half);
    maxX = Math.max(maxX, part.position[0] + half);
  }
  const shift = (minX + maxX) / 2;
  if (Number.isFinite(shift) && Math.abs(shift) > 0.02) {
    for (const part of parts) part.position[0] -= shift;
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
