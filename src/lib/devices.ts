import { PENDRIVE_DEVICES } from "./pendrive";
import type { MaterialId } from "./materials";

/* -------------------------------------------------------------------------- */
/*  Schema                                                                    */
/* -------------------------------------------------------------------------- */

export type DeviceCategory =
  | "pendrive"
  | "keyboard"
  | "mouse"
  | "headset"
  | "webcam"
  | "controller";

/**
 * A generic fallback shape. Any device can be described with nothing but these,
 * which is what makes adding a device a data-only change. A device that needs
 * finer detail registers a custom builder in `src/three/build-part.ts` and only
 * overrides the parts it cares about.
 *
 * The kinds describe *construction*, not just a primitive, because that is what
 * the parts of a real peripheral are: a moulded casing is a pocket with a wall
 * around it, not a plate; a plug is four folded walls, not a box. Every number
 * is a millimetre measurement, and `shapeHalfExtent` reads them back so the
 * camera framing and the device envelope can never disagree with the geometry.
 */
export type PartShape =
  | { kind: "box"; size: [number, number, number]; chamfer?: number }
  | { kind: "plate"; size: [number, number]; thickness: number; corner: number }
  | { kind: "cylinder"; radius: number; height: number; axis?: "x" | "y" | "z"; hole?: number }
  | { kind: "torus"; radius: number; tube: number }
  /** A moulded casing half: a wall around the seam, closed at the far end. */
  | {
      kind: "tray";
      /** Plan of the finished moulding: [length along X, width along Z]. */
      size: [number, number];
      /** Height of this half, wall included. */
      height: number;
      wall: number;
      corner: number;
      /** Which way the pocket opens — towards the other half. */
      open: "up" | "down";
    }
  /** Folded steel or a moulded cover: four walls and one closed end. */
  | {
      kind: "tube";
      size: [number, number, number];
      wall: number;
      open: "+x" | "-x";
      /** The dents that catch a USB port's spring fingers. */
      dimples?: boolean;
      /** Gripping ridges inside a friction cap. */
      ribs?: boolean;
    }
  /** A printed circuit board: wide tail, narrow contact tongue, footprints. */
  | {
      kind: "board";
      length: number;
      thickness: number;
      width: number;
      /** Length of the narrow front section that slides inside the plug shell. */
      tongue: number;
      tongueWidth: number;
      /** Silkscreen outlines: [centre x, centre z, length, width] in board space. */
      footprints?: Array<[number, number, number, number]>;
    }
  /** A chip package, with its terminals and its index mark. */
  | {
      kind: "chip";
      size: [number, number, number];
      legs?: "gullwing" | "bga" | "pads" | "none";
      dot?: boolean;
      /** A glowing lid, for an indicator rather than a memory package. */
      lens?: boolean;
    }
  /** Several small passives loose in one place on a board. */
  | {
      kind: "cluster";
      /** [spread along X, package height, spread along Z]. */
      size: [number, number, number];
      count: number;
      body: "mlcc" | "resistor";
    };

export interface Part {
  id: string;
  name: string;
  /** Mono metadata shown under the name in the part list. */
  spec: string;
  material: MaterialId;
  /**
   * Pigment override. Lets two drives share a material family — the same ABS/PC
   * with the same roughness — without sharing a colour, which is most of what
   * makes one moulded shell look different from another.
   */
  tint?: string;
  /** Which way the material is used, in plain words. */
  materialUse: string;
  /** One-sentence function. */
  summary: string;
  /** A short plain-language explanation for someone who has never opened one. */
  detail: string;
  /** How it connects to the parts around it. */
  connectsTo: string;
  /** Rest position in millimetres, device space (X = length, Y = up, Z = width). */
  position: [number, number, number];
  /** Offset at full explosion, in millimetres. */
  explode: [number, number, number];
  /** 1 = the first thing you remove during a teardown. */
  teardownOrder: number;
  /** Fallback geometry, used when a device has no custom builder. */
  shape: PartShape;
}

export interface UsbId {
  vendorId: string;
  productId: string;
  label: string;
}

export interface SpecRow {
  label: string;
  value: string;
}

export interface Device {
  id: string;
  name: string;
  category: DeviceCategory;
  status: "live" | "coming-soon";
  /** One line for cards. */
  tagline: string;
  /** Two or three sentences for the device header. */
  description: string;
  /** Mono metadata row at the bottom of a card. */
  specs: SpecRow[];
  /** Rough assembled bounding box in mm: [length, height, width]. */
  envelope: [number, number, number];
  parts: Part[];
  usbIds: UsbId[];
}

export interface DeviceCategoryInfo {
  id: DeviceCategory;
  label: string;
  /** Why this category is worth pulling apart. */
  blurb: string;
  partCount: string;
}

export interface DeviceLibrary {
  version: number;
  updated: string;
  categories: DeviceCategoryInfo[];
  devices: Device[];
}

/* -------------------------------------------------------------------------- */
/*  Categories                                                                */
/* -------------------------------------------------------------------------- */

export const CATEGORIES: DeviceCategoryInfo[] = [
  {
    id: "pendrive",
    label: "USB flash drive",
    blurb:
      "The simplest computer peripheral still sold: a connector, one flash chip, one controller.",
    partCount: "14 parts",
  },
  {
    id: "keyboard",
    label: "Keyboard",
    blurb:
      "A switch matrix under a plate, read by a microcontroller a few hundred times a second.",
    partCount: "18 parts",
  },
  {
    id: "mouse",
    label: "Mouse",
    blurb:
      "An optical sensor, two switches and a scroll encoder on one small board.",
    partCount: "15 parts",
  },
  {
    id: "headset",
    label: "Headset",
    blurb:
      "Drivers, a microphone capsule and the amplifier that drives both.",
    partCount: "16 parts",
  },
  {
    id: "webcam",
    label: "Webcam",
    blurb:
      "A lens stack, an image sensor and a USB video bridge that packages frames.",
    partCount: "14 parts",
  },
  {
    id: "controller",
    label: "Controller",
    blurb:
      "Two analog sticks built from potentiometers, plus rumble motors and a radio.",
    partCount: "21 parts",
  },
];

/* -------------------------------------------------------------------------- */
/*  The pendrive                                                              */
/* -------------------------------------------------------------------------- */

/**
 * A 32 GB USB 3.0 flash drive with a slider-less cap. Everything is in
 * millimetres and matches real component packages: a USB Type-A plug is
 * 12.0 × 4.5 × 12.0 mm, the body is 44 × 7.2 × 18 mm, and the chips sit on a
 * 0.9 mm FR-4 board.
 *
 * The part order below is the explosion cascade order: outer surfaces leave
 * first, then the plug hardware, then the chips, then the passives, then the
 * board itself. `teardownOrder` is the real disassembly sequence, which is a
 * different thing.
 */
const PENDRIVE_PARTS: Part[] = [
  {
    id: "cap",
    name: "Cap",
    spec: "PC · 15 × 6.4 × 13.6 mm",
    material: "plasticShell",
    materialUse: "Moulded polycarbonate shell, 0.8 mm wall",
    summary: "Protects the plug from dust and from being bent in a bag.",
    detail:
      "A friction cap. Two small ridges on the inside grip the metal shell, which is why it clicks when you push it on and why it loosens after a few hundred pulls.",
    connectsTo:
      "Slides over the USB shell. Touches nothing electrical — it exists only to keep the plug clean.",
    position: [-22, 0, 0],
    explode: [-30, 3, 0],
    teardownOrder: 1,
    shape: { kind: "box", size: [15, 6.4, 13.6] },
  },
  {
    id: "casing-upper",
    name: "Upper casing",
    spec: "ABS/PC · 44 × 4.4 × 18 mm",
    material: "plasticBody",
    materialUse: "Injection-moulded ABS/PC blend",
    summary: "The top half of the two-piece body. Also the drive's label.",
    detail:
      "Held to the lower half by four snap clips and nothing else. No screws, no glue: a thin blade in the seam pops it. Inside you can see the two ribs that press the board down so it cannot rattle.",
    connectsTo:
      "Snaps onto the lower casing along the whole seam. Presses on the top of the PCB.",
    position: [6, 2.6, 0],
    explode: [3, 26, 0],
    teardownOrder: 2,
    shape: { kind: "plate", size: [44, 18], thickness: 4.4, corner: 3.6 },
  },
  {
    id: "casing-lower",
    name: "Lower casing",
    spec: "ABS/PC · 44 × 4.4 × 18 mm",
    material: "plasticBody",
    materialUse: "Injection-moulded ABS/PC blend",
    summary: "The bottom half, and the piece that actually holds the board.",
    detail:
      "Carries two moulded rails and a step at the front. The step is the mechanical stop for the PCB, so the board can only go in one way and only one distance. The four snap clips you see on the inside are what the upper half grabs.",
    connectsTo:
      "The PCB sits in its rails. The USB shell is pressed into the front opening.",
    position: [6, -2.6, 0],
    explode: [3, -26, 0],
    teardownOrder: 3,
    shape: { kind: "plate", size: [44, 18], thickness: 4.4, corner: 3.6 },
  },
  {
    id: "keyring-loop",
    name: "Keyring loop",
    spec: "Steel · Ø 6.8 mm ring",
    material: "metalShell",
    materialUse: "Nickel-plated spring steel",
    summary: "Lets the drive live on a keyring so you stop losing it.",
    detail:
      "A split ring posted through a moulded eye at the tail of the casing. It is the part that fails first in real life: the plastic eye cracks before the ring does.",
    connectsTo:
      "Posted through the tail eye of the lower casing. Nothing electrical.",
    position: [30, 0, 0],
    explode: [26, 2, 0],
    teardownOrder: 4,
    shape: { kind: "torus", radius: 3.4, tube: 1.1 },
  },
  {
    id: "usb-shell",
    name: "USB Type-A shell",
    spec: "Steel · 12.0 × 4.5 × 12.0 mm",
    material: "metalShell",
    materialUse: "0.3 mm stamped and folded steel",
    summary: "The four metal walls that hold the plug square inside a USB port.",
    detail:
      "Stamped from one sheet and folded into a tube. The two small dimples on the top wall are what you feel as a click when the drive seats: they catch the port's spring fingers. The shell is also the ground connection.",
    connectsTo:
      "Pressed into the front opening of the casing. Slips over the contact tongue. Ties to PCB ground.",
    position: [-22, 0, 0],
    explode: [-30, 14, 0],
    teardownOrder: 5,
    shape: { kind: "box", size: [12, 4.5, 12] },
  },
  {
    id: "write-protect",
    name: "Write-protect switch",
    spec: "POM slider · 6 × 3.2 mm",
    material: "plasticShell",
    materialUse: "Moulded acetal slider on a steel detent",
    summary: "A physical switch that can lock the drive read-only.",
    detail:
      "Some drives carry this so you can hand a drive to someone without risking your files. It moves a foot that shorts a pad the controller reads at boot. Cheap firmware ignores it, which is why it is rare now.",
    connectsTo:
      "Slides in a slot in the upper casing. Its foot presses on a pad on the PCB.",
    position: [8, 0, -9.4],
    explode: [6, -16, -22],
    teardownOrder: 6,
    shape: { kind: "box", size: [6, 3.2, 2.4] },
  },
  {
    id: "pcb",
    name: "PCB",
    spec: "FR-4 · 46 × 0.9 × 13.5 mm, 2 layer",
    material: "solderMask",
    materialUse: "0.9 mm FR-4 with green solder mask",
    summary: "Holds every chip and wires them to the four USB contacts.",
    detail:
      "Two copper layers on a fibreglass core. The front narrows to 11.8 mm so it fits inside the metal shell — that narrow end is the contact tongue. The white lines are silkscreen: part numbers for whoever has to repair it.",
    connectsTo:
      "Stacks on the lower casing rails. Front edge becomes the tongue. Every component is soldered to its pads.",
    position: [1, 0, 0],
    explode: [0, -8, 0],
    teardownOrder: 7,
    shape: { kind: "box", size: [46, 0.9, 13.5] },
  },
  {
    id: "contact-plate",
    name: "Contact plate",
    spec: "4 pads · 6 × 1.7 mm, 2.6 mm pitch",
    material: "gold",
    materialUse: "Gold flash over nickel over copper",
    summary: "The four surfaces that carry power and data into the drive.",
    detail:
      "Four flat pads on the tongue, at the pitch USB specifies. They are gold-flashed because gold does not oxidise — a drive that lived in a pocket for ten years still makes contact. Under the pads is an amber polyimide stiffener so the tongue cannot flex.",
    connectsTo:
      "Plated onto the PCB tongue. Rubbed by the port's spring contacts when inserted.",
    position: [-22.6, 0.61, 0],
    explode: [-26, 20, 0],
    teardownOrder: 8,
    shape: { kind: "box", size: [6, 0.4, 11.6] },
  },
  {
    id: "nand",
    name: "NAND flash",
    spec: "TSOP-48 · 15 × 1.2 × 11 mm",
    material: "epoxy",
    materialUse: "Transfer-moulded epoxy over a silicon die",
    summary: "Stores your files as trapped charge.",
    detail:
      "One die of flash cells, each holding a few dozen electrons to mean a 1. Nothing moves; the data is charge sitting in an insulated well. Floats are erased and rewritten as you save files. When the wells stop holding charge, the drive is dead.",
    connectsTo:
      "Soldered to the board by 48 legs. Talks to the controller over an 8-bit parallel bus.",
    position: [16, 1.05, 0],
    explode: [8, 24, 0],
    teardownOrder: 9,
    shape: { kind: "box", size: [15, 1.2, 11] },
  },
  {
    id: "controller",
    name: "Controller",
    spec: "QFN-32 · 7 × 1.1 × 7 mm",
    material: "epoxy",
    materialUse: "Moulded epoxy, pads underneath",
    summary: "Translates USB into flash and back.",
    detail:
      "The smallest chip doing the most work. It answers USB requests, runs a wear-levelling map so writes spread evenly across the cells, and corrects bit errors. There is no firmware you can reflash: it is baked into masked ROM.",
    connectsTo:
      "Sits between the four USB contacts and the NAND. Reads the crystal for its clock and the LED for status.",
    position: [3, 1.0, 0],
    explode: [-2, 28, 0],
    teardownOrder: 10,
    shape: { kind: "box", size: [7, 1.1, 7] },
  },
  {
    id: "crystal",
    name: "Crystal oscillator",
    spec: "SMD 3225 · 3.2 × 0.8 × 2.5 mm",
    material: "crystalCan",
    materialUse: "Quartz blank in a sealed ceramic package",
    summary: "Sets the clock speed everything else counts against.",
    detail:
      "A sliver of quartz cut to vibrate at exactly 12 MHz. A voltage across it makes it ring, and the controller divides that ring down into USB's 480 Mbps timing. Wrong clock, no connection. It sits flat because a tall can would simply not fit under the casing.",
    connectsTo:
      "Two pads beside the controller, plus two load capacitors to ground.",
    position: [-6, 0.85, 4.2],
    explode: [-18, 22, 12],
    teardownOrder: 11,
    shape: { kind: "box", size: [3.2, 0.8, 2.5] },
  },
  {
    id: "caps",
    name: "Capacitors",
    spec: "4 × 0402/0603 MLCC",
    material: "ceramic",
    materialUse: "Multilayer ceramic, X5R dielectric",
    summary: "Smooth out the power so the chips see a steady voltage.",
    detail:
      "One or two millimetres of ceramic that behaves like a very fast, very small battery. Every time a chip switches, it draws a spike of current; without these the supply dips and the logic glitches. They sit as close to the chip pins as the layout allows.",
    connectsTo:
      "One end to the 3.3 V rail, the other to ground. Placed within a millimetre of the controller.",
    position: [-11, 0.9, -3.6],
    explode: [-20, -20, -14],
    teardownOrder: 12,
    // Four packages in one place: the box is the cluster, not one capacitor.
    shape: { kind: "box", size: [6.4, 1.0, 3.2] },
  },
  {
    id: "resistors",
    name: "Resistors",
    spec: "3 × 0402, 0.1 W",
    material: "epoxy",
    materialUse: "Thick-film on a ceramic substrate",
    summary: "Set the current for the LED and pull signal lines to a known level.",
    detail:
      "The boring parts, and the ones that make everything else behave. Without the pull-up resistor on the data line, the controller would read noise instead of a signal. Values are usually a few hundred ohms to a few kilohms.",
    connectsTo:
      "Inline between the controller and the LED, and from signal lines to 3.3 V.",
    position: [-6.5, 0.75, -4.6],
    explode: [-6, -22, -16],
    teardownOrder: 13,
    shape: { kind: "box", size: [5.8, 0.64, 4.3] },
  },
  {
    id: "led",
    name: "Status LED",
    spec: "0603 · 1.6 × 0.8 mm",
    material: "ledLens",
    materialUse: "Epoxy lens over a GaN die",
    summary: "Flashes when the drive is reading or writing.",
    detail:
      "Blinking is not decoration: it is the controller reporting that it is busy. You should treat that flicker as a warning — pulling the drive while it is lit is how people lose a file mid-write.",
    connectsTo:
      "Driven by the controller through a series resistor, grounded on its other end.",
    position: [22.5, 0.7, 0],
    explode: [20, 20, 10],
    teardownOrder: 14,
    shape: { kind: "box", size: [1.6, 0.7, 0.8] },
  },
];

const PENDRIVE: Device = {
  id: "pendrive",
  name: "USB flash drive",
  category: "pendrive",
  status: "live",
  tagline: "A metal shell, one flash chip, one controller.",
  description:
    "A 32 GB USB 3.0 thumb drive. Four contacts on a tongue, a piece of fibreglass, two chips, and a quartz crystal keeping time. Pull it apart below.",
  specs: [
    { label: "capacity", value: "32 GB" },
    { label: "interface", value: "USB 3.0" },
    { label: "parts", value: "14" },
    { label: "board", value: "2-layer FR-4" },
  ],
  envelope: [64, 16, 20],
  parts: PENDRIVE_PARTS,
  // Only Kingston's identifiers claim this device, so a SanDisk or Phison
  // plugging in matches its own model rather than this one.
  usbIds: [{ vendorId: "0951", productId: "1666", label: "Kingston DataTraveler" }],
};

/* -------------------------------------------------------------------------- */
/*  Coming-soon categories                                                    */
/* -------------------------------------------------------------------------- */

function comingSoon(
  id: string,
  name: string,
  category: DeviceCategory,
  tagline: string,
  specs: SpecRow[],
): Device {
  return {
    id,
    name,
    category,
    status: "coming-soon",
    tagline,
    description: "This model is not built yet.",
    specs,
    envelope: [120, 40, 60],
    parts: [],
    usbIds: [],
  };
}

const COMING_SOON: Device[] = [
  comingSoon(
    "keyboard",
    "Keyboard",
    "keyboard",
    "A switch matrix under a plate.",
    [
      { label: "parts", value: "18 planned" },
      { label: "focus", value: "switch + matrix" },
    ],
  ),
  comingSoon(
    "mouse",
    "Mouse",
    "mouse",
    "Sensor, switches and a scroll encoder.",
    [
      { label: "parts", value: "15 planned" },
      { label: "focus", value: "optical sensor" },
    ],
  ),
  comingSoon(
    "headset",
    "Headset",
    "headset",
    "Drivers, microphone capsule, amplifier.",
    [
      { label: "parts", value: "16 planned" },
      { label: "focus", value: "driver + mic" },
    ],
  ),
  comingSoon(
    "webcam",
    "Webcam",
    "webcam",
    "A lens stack and an image sensor.",
    [
      { label: "parts", value: "14 planned" },
      { label: "focus", value: "lens + sensor" },
    ],
  ),
  comingSoon(
    "controller",
    "Controller",
    "controller",
    "Two analog sticks and two rumble motors.",
    [
      { label: "parts", value: "21 planned" },
      { label: "focus", value: "sticks + rumble" },
    ],
  ),
];

export const DEVICE_LIBRARY: DeviceLibrary = {
  version: 1,
  updated: "2026-10-06",
  categories: CATEGORIES,
  // The Kingston DataTraveler is the hand-authored model; the other families
  // are generated from their configs in pendrive.ts.
  devices: [PENDRIVE, ...PENDRIVE_DEVICES, ...COMING_SOON],
};

/* -------------------------------------------------------------------------- */
/*  Lookups                                                                   */
/* -------------------------------------------------------------------------- */

export function getDevice(id: string | undefined): Device | null {
  if (!id) return null;
  return DEVICE_LIBRARY.devices.find((d) => d.id === id) ?? null;
}

export function getLiveDevices(): Device[] {
  return DEVICE_LIBRARY.devices.filter((d) => d.status === "live");
}

export function getPartsInTeardownOrder(device: Device): Part[] {
  return [...device.parts].sort((a, b) => a.teardownOrder - b.teardownOrder);
}

/* -------------------------------------------------------------------------- */
/*  Device matching (My Devices)                                              */

// Camera framing lives in src/three/framing.ts: it is the only place that may
// convert these millimetre dimensions into scene units.
/* -------------------------------------------------------------------------- */

export interface DeviceReadout {
  vendorId?: string;
  productId?: string;
  manufacturer?: string;
  productName?: string;
  /** Only available from the File System Access fallback. */
  label?: string;
  capacityBytes?: number;
  freeBytes?: number;
}

export const USB_NORMALISE = (value: number | undefined): string | undefined =>
  value === undefined ? undefined : value.toString(16).padStart(4, "0").toLowerCase();

/**
 * Match a raw readout against the local library. Vendor + product id is the
 * only reliable signal; names differ per OS and are only used as a fallback.
 */
export function matchDevice(readout: DeviceReadout): Device | null {
  const vid = readout.vendorId?.toLowerCase();
  const pid = readout.productId?.toLowerCase();

  if (vid && pid) {
    const byId = DEVICE_LIBRARY.devices.find((device) =>
      device.usbIds.some(
        (id) => id.vendorId.toLowerCase() === vid && id.productId.toLowerCase() === pid,
      ),
    );
    if (byId) return byId;

    // Same vendor, different product: still useful — we know the maker.
    const byVendor = DEVICE_LIBRARY.devices.find((device) =>
      device.usbIds.some((id) => id.vendorId.toLowerCase() === vid),
    );
    if (byVendor) return byVendor;
  }

  const haystack = `${readout.manufacturer ?? ""} ${readout.productName ?? ""} ${
    readout.label ?? ""
  }`.toLowerCase();

  if (haystack.trim()) {
    const byName = DEVICE_LIBRARY.devices.find((device) => {
      const words = device.name.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      return words.some((word) => haystack.includes(word));
    });
    if (byName) return byName;

    if (/flash|thumb|pen\s?drive|usb\s?(disk|drive|storage)/.test(haystack)) {
      return getDevice("pendrive");
    }
  }

  return null;
}

export function formatBytes(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const decimals = unit >= 3 ? (Number.isInteger(value) ? 0 : 1) : 0;
  return `${value.toFixed(decimals)} ${units[unit]}`;
}

/** The capacity a drive is sold as, which is not the same as its raw block count. */
export function nominalCapacity(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  const gb = bytes / 1_000_000_000;
  const marks = [4, 8, 16, 32, 64, 128, 256, 512, 1024];
  let closest = marks[0];
  for (const mark of marks) {
    if (Math.abs(mark - gb) < Math.abs(closest - gb)) closest = mark;
  }
  return closest >= 1024 ? `${closest / 1024} TB` : `${closest} GB`;
}
