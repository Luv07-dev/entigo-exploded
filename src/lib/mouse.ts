import type { MaterialId } from "./materials";
import { shapeHalfExtent } from "./part-shape";
import type { Device, Part, PartShape } from "./devices";
import { passiveGrid, type ChipMark, type PcbPlacement } from "./variant";

/* -------------------------------------------------------------------------- */
/*  Config                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * How the shell is built. The six mice do not share a silhouette: a mouse is a
 * shape you hold, and the shape is the product category, so this is the field
 * that decides the whole loft rather than a cosmetic variant tag.
 */
export type MouseForm =
  | "symmetrical"
  | "compact"
  | "gaming"
  | "slim"
  | "ergonomic"
  | "rainbow"
  | "underlit"
  | "vertical"
  | "angular"
  | "esports";

export const MOUSE_FORMS: Array<{ value: MouseForm; label: string }> = [
  { value: "symmetrical", label: "Symmetrical" },
  { value: "compact", label: "Compact" },
  { value: "gaming", label: "Gaming" },
  { value: "slim", label: "Slim" },
  { value: "ergonomic", label: "Ergonomic" },
  { value: "rainbow", label: "Rainbow" },
  { value: "underlit", label: "Underlit" },
  { value: "vertical", label: "Vertical" },
  { value: "angular", label: "Angular" },
  { value: "esports", label: "Esports" },
];

export interface MouseConfig {
  id: string;
  maker: string;
  label: string;
  tagline: string;
  description: string;
  /** The colourway in words, for the spec sheet. */
  colour: string;
  /** Shell pigment. */
  bodyTint: string;
  /** Accents: wheel tyre, grips, cable jacket, side caps. */
  accentTint: string;
  /** Thumb and palm grips. */
  gripTint: string;
  /** The button plates, which on real mice are often a different shot. */
  plateTint: string;
  /** Solder mask colour: what actually tells cheap boards apart. */
  pcbTint: string;
  /** LED and light-pipe pigment. */
  ledTint: string;

  body: {
    form: MouseForm;
    /** mm along X: nose to tail. */
    length: number;
    /** mm along Z across the widest point. */
    width: number;
    /** mm along Y, both halves together. */
    height: number;
    wall: number;
    /** How far the plan narrows towards the nose. 0 is a column, 0.8 a wedge. */
    taper: number;
    /** Palm dish depth, in millimetres. */
    dish: number;
    /** Cross-section fullness: 3.2 rounds off, 6.5 flattens the top. */
    sectionExp?: number;
  };

  wheel: { diameter: number; width: number };

  sensor: { dpi: [number, number] };

  switches: {
    /** Optical switches have no leaf spring to wear out. */
    kind: "mechanical" | "optical";
    rating: string;
  };

  connection: { wired: boolean; braided?: boolean; label: string };

  battery?: { kind: "aa" | "lipo"; capacity: string; tint: string };

  receiver?: { kind: "nano" | "dock" };

  usbC?: boolean;

  rgb?: boolean;

  /** A honeycomb skin: cell size and rib width, in millimetres. */
  perforated?: { cell: number; gap: number };

  weightTray?: boolean;

  /** Thumb buttons: 0 or 2. */
  sideButtons: number;

  dpi: boolean;

  thumbRest?: boolean;

  /** The invented wordmark, and the part code it is printed with. */
  marks: { word: string; code: string };

  usbIds: Array<{ vendorId: string; productId: string; label: string }>;
}

/* -------------------------------------------------------------------------- */
/*  Variants                                                                  */
/* -------------------------------------------------------------------------- */

export const MOUSE_VARIANTS: MouseConfig[] = [
  {
    id: "dusk-matte-100",
    maker: "Dusk",
    label: "Matte 100",
    tagline: "A typical matte office mouse: two buttons, one wheel, one sensor and a white side light strip.",
    description:
      "A matte dark grey wired office mouse with a smooth contoured body, a stereo cable and a thin white LED strip running along the upper side shell. Two side buttons sit below the strip, the left and right buttons meet at a diagonal seam, and a ridged scroll wheel sits between them. This is a typical Dusk Matte 100 design for that model.",
    colour: "matte graphite",
    bodyTint: "#242426",
    accentTint: "#d8dde3",
    gripTint: "#3a3c40",
    plateTint: "#2c2e33",
    pcbTint: "#1c3a34",
    ledTint: "#f4f6f8",
    body: { form: "symmetrical", length: 120, width: 64, height: 40, wall: 1.6, taper: 0.5, dish: 2.4 },
    wheel: { diameter: 22, width: 8 },
    sensor: { dpi: [800, 2400] },
    switches: { kind: "mechanical", rating: "20 million clicks (typical)" },
    connection: { wired: true, label: "USB-A, fixed stereo cable" },
    sideButtons: 2,
    dpi: false,
    marks: { word: "DUSK", code: "DM-100" },
    usbIds: [
      { vendorId: "2c44", productId: "0100", label: "Dusk Matte 100" },
      { vendorId: "2c44", productId: "0101", label: "Dusk Matte 100 (rev B)" },
    ],
  },
  {
    id: "luna-magic-white",
    maker: "Luna",
    label: "Magic White",
    tagline: "A typical slim wireless mouse: a glossy cap, one AA cell and a power slider.",
    description:
      "A slim wireless mouse whose top shell is a glossy pearlescent white cap over a darker grey base. It runs from one AA cell, turns on with a small power slider on the underside, and glides on two long PTFE strips either side of a central recess. A sensor window sits near the front edge, slightly offset from centre. This is a typical Luna Magic White design for that model.",
    colour: "pearl white",
    bodyTint: "#e9edf0",
    accentTint: "#9aa1a8",
    gripTint: "#cfd4d8",
    plateTint: "#e3e7ea",
    pcbTint: "#2a2c30",
    ledTint: "#e9fbff",
    body: { form: "compact", length: 100, width: 60, height: 34, wall: 1.5, taper: 0.34, dish: 1.6 },
    wheel: { diameter: 20, width: 7.5 },
    sensor: { dpi: [1000, 2600] },
    switches: { kind: "mechanical", rating: "10 million clicks (typical)" },
    connection: { wired: false, label: "2.4 GHz, nano receiver" },
    battery: { kind: "aa", capacity: "AA 1.5 V, 12 months (typical)", tint: "#2f4f6f" },
    receiver: { kind: "nano" },
    sideButtons: 0,
    dpi: false,
    marks: { word: "LUNA", code: "MW-1" },
    usbIds: [
      { vendorId: "2c44", productId: "0220", label: "Luna Magic White" },
      { vendorId: "2c44", productId: "0221", label: "Luna Magic White (silent)" },
    ],
  },
  {
    id: "orb-silver-edge",
    maker: "Orb",
    label: "Silver Edge",
    tagline: "A typical slim wireless mouse: a matte silver cap over a dark base with a faint bottom wordmark.",
    description:
      "A slim wireless mouse with a polished silver-grey cap over a darker grey base, a slightly visible underside mark near the rear curve and a longer straight cable leaving the nose. The body is elongated and gently rounded, with a low crown and a clean side profile. This is a typical Orb Silver Edge design for that model.",
    colour: "silver grey",
    bodyTint: "#c4c8cc",
    accentTint: "#4a4e53",
    gripTint: "#aeb2b6",
    plateTint: "#d0d4d8",
    pcbTint: "#16171a",
    ledTint: "#e9fbff",
    body: { form: "slim", length: 104, width: 58, height: 32, wall: 1.4, taper: 0.3, dish: 1.4, sectionExp: 6.2 },
    wheel: { diameter: 20, width: 7 },
    sensor: { dpi: [800, 2400] },
    switches: { kind: "mechanical", rating: "10 million clicks (typical)" },
    connection: { wired: false, label: "2.4 GHz, short dongle" },
    battery: { kind: "aa", capacity: "AA 1.5 V, 10 months (typical)", tint: "#2f4f6f" },
    receiver: { kind: "nano" },
    sideButtons: 0,
    dpi: false,
    marks: { word: "ORB", code: "SE-1" },
    usbIds: [
      { vendorId: "2c44", productId: "0310", label: "Orb Silver Edge" },
    ],
  },
  {
    id: "fnatic-orange-fbx",
    maker: "Fnatic",
    label: "Orange FBX",
    tagline: "A typical esports mouse: an orange shell with central branding and two side buttons.",
    description:
      "A wired esports mouse in glossy orange over a dark core, with a textured orange shell split into four grip panels and a dark central strip carrying the wordmark and a DPI indicator. Two side buttons sit above the side grip, a braided cable leaves the nose and a textured scroll wheel sits between the buttons. This is a typical Fnatic Orange FBX design for that model.",
    colour: "orange and black",
    bodyTint: "#ffa500",
    accentTint: "#2b2d31",
    gripTint: "#e08a00",
    plateTint: "#2b2d31",
    pcbTint: "#151619",
    ledTint: "#ffe9b8",
    body: { form: "esports", length: 120, width: 66, height: 40, wall: 1.6, taper: 0.5, dish: 1.8, sectionExp: 4.2 },
    wheel: { diameter: 22, width: 8 },
    sensor: { dpi: [400, 12000] },
    switches: { kind: "optical", rating: "100 million clicks, optical (typical)" },
    connection: { wired: true, braided: true, label: "USB-A, braided cable" },
    sideButtons: 2,
    dpi: true,
    thumbRest: false,
    marks: { word: "FNATIC", code: "FBX" },
    usbIds: [
      { vendorId: "2c44", productId: "0400", label: "Fnatic Orange FBX" },
    ],
  },
  {
    id: "flick-midnight-fx",
    maker: "Flick",
    label: "Midnight FX",
    tagline: "A typical gaming mouse: a matte dark shell with purple scroll lighting, orange underglow and a glow logo.",
    description:
      "A wired gaming mouse with a matte black ergonomic shell, two elongated side buttons, a purple-glowing scroll wheel, an orange strip under the base and a glowing logo near the heel. A translucent cable leaves the tail and the wordmark is printed on the side shell. This is a typical Flick Midnight FX design for that model.",
    colour: "matte black with RGB",
    bodyTint: "#2b2b2b",
    accentTint: "#7a4bff",
    gripTint: "#3a3c40",
    plateTint: "#222427",
    pcbTint: "#0e0f12",
    ledTint: "#ffd28a",
    body: { form: "gaming", length: 126, width: 68, height: 42, wall: 1.7, taper: 0.58, dish: 2.2, sectionExp: 4.0 },
    wheel: { diameter: 24, width: 9 },
    sensor: { dpi: [100, 26000] },
    switches: { kind: "mechanical", rating: "80 million clicks (typical)" },
    connection: { wired: true, braided: false, label: "USB-A, translucent cable" },
    rgb: true,
    weightTray: true,
    sideButtons: 2,
    dpi: true,
    thumbRest: false,
    marks: { word: "FLICK", code: "MFX" },
    usbIds: [
      { vendorId: "2c44", productId: "0500", label: "Flick Midnight FX" },
    ],
  },
];

/** The variant a device id belongs to, for the geometry that reads the config. */
export function mouseConfigFor(deviceId: string): MouseConfig | undefined {
  return MOUSE_VARIANTS.find((config) => config.id === deviceId);
}

/**
 * The model an unknown mouse opens as. Everything the scanner cannot identify
 * lands here rather than opening nothing, and the UI says it is the closest
 * match rather than pretending the ids were recognised.
 */
export const CLOSEST_MATCH_MOUSE = "dusk-matte-100";

/* -------------------------------------------------------------------------- */
/*  Geometry the layout and the shell agree on                                */
/* -------------------------------------------------------------------------- */

/** Where the two halves meet: the shell's own local y = 0. */

/**
 * Every position the parts are placed from, derived from the config's own
 * dimensions. A longer body or a higher column moves everything with it, so
 * nothing in the part list is typed as a coordinate. The shell geometry reads
 * the same table, which is what keeps the wheel slot over the wheel and the
 * button plates on the crown they sit on.
 */
export function mouseLayout(config: MouseConfig) {
  const { length: L, width: W, height: H, wall } = config.body;
  const halfL = L / 2;
  const halfW = W / 2;
  const halfH = H / 2;

  const pcbLength = L - 14;
  const pcbWidth = Math.min(W * 0.62, W - 16);
  const pcbThickness = 1.1;
  /** The board rides just below the seam, on the seat in the bottom shell. */
  const pcbY = -wall - pcbThickness / 2 - 0.4;
  const boardTop = pcbY + pcbThickness / 2;

  /** The nose is where the wheel, the buttons and the sensor cluster. */
  const wheelX = halfL - 22;
  const switchX = halfL - 36;
  const switchZ = pcbWidth / 2 - 3.6;
  const sensorX = halfL - 26;
  const mcuX = -halfL + 26;

  /*
   * The button plates fill the crown either side of the wheel slot. Both edges
   * are taken from the shell's own plan at that point, so the plate is exactly
   * as wide as the surface it drops into and the gap line around it is a real
   * edge rather than a drawn one.
   */
  const wheelSlotHalf = config.wheel.width / 2 + 1.2;
  const plateX = halfL - 26;
  const plateT = plateX / L + 0.5;
  const plateCrown = halfH * crownProfile(config, plateT);
  const platePlan = halfW * planWidthFactor(config, plateT);
  const plateOuter = platePlan * 0.88;
  const plateHalfWidth = Math.max(4, (plateOuter - wheelSlotHalf) / 2);
  const plateZ = wheelSlotHalf + plateHalfWidth;
  const plateLength = L * 0.34;

  const cableY = -halfH * 0.12;
  const receiverX = -halfL + 14;
  const batteryX = -L * 0.16;

  return {
    L,
    W,
    H,
    wall,
    halfL,
    halfW,
    halfH,
    pcbLength,
    pcbWidth,
    pcbThickness,
    pcbY,
    boardTop,
    wheelX,
    switchX,
    switchZ,
    sensorX,
    mcuX,
    wheelSlotHalf,
    plateX,
    plateT,
    plateCrown,
    plateHalfWidth,
    plateZ,
    plateLength,
    cableY,
    receiverX,
    batteryX,
  };
}

/** The shape of `mouseLayout`, so the geometry can take it as a parameter. */
export type MouseLayout = ReturnType<typeof mouseLayout>;

/**
 * Crown height at `t` along the body, as a fraction of half the body height.
 * `t` runs from 0 at the tail to 1 at the nose. This is the one height profile —
 * the shell loft, the button plates and the wordmark all read it, so a plate
 * can never float above the surface it is supposed to sit on.
 */
export function crownProfile(config: MouseConfig, t: number): number {
  const u = Math.max(0, Math.min(1, t));
  switch (config.body.form) {
    case "vertical": {
      // A column with a plateau: the palm sits high and flat, the nose drops.
      const rise = Math.min(1, u / 0.34);
      const fall = u < 0.66 ? 1 : Math.max(0.4, 1 - ((u - 0.66) / 0.34) * 0.6);
      const ease = rise * rise * (3 - 2 * rise);
      return 0.42 + 0.58 * ease * fall;
    }
    case "compact": {
      const peak = 0.4;
      return u < peak
        ? 0.5 + 0.36 * (u / peak) ** 0.8
        : 0.86 - 0.34 * ((u - peak) / (1 - peak)) ** 1.5;
    }
    case "angular": {
      // Straight runs and hard shoulders rather than a smooth dome.
      if (u < 0.24) return 0.6 + 0.4 * (u / 0.24);
      if (u < 0.62) return 1;
      return 1 - 0.42 * ((u - 0.62) / 0.38) ** 0.9;
    }
    case "esports": {
      const peak = 0.42;
      return u < peak
        ? 0.46 + 0.42 * (u / peak) ** 0.9
        : 0.88 - 0.4 * ((u - peak) / (1 - peak)) ** 1.4;
    }
    case "gaming": {
      const peak = 0.44;
      return u < peak
        ? 0.44 + 0.56 * (u / peak) ** 0.75
        : 1 - 0.4 * ((u - peak) / (1 - peak)) ** 1.35;
    }
    case "symmetrical":
    default: {
      const peak = 0.42;
      return u < peak
        ? 0.42 + 0.58 * (u / peak) ** 0.85
        : 1 - 0.38 * ((u - peak) / (1 - peak)) ** 1.4;
    }
  }
}

/**
 * Plan half-width at `t`, as a fraction of half the body width. The widest point
 * sits just behind the middle, which is where the hand is, and the plan narrows
 * towards the nose so the front of the mouse is never a brick.
 */
export function planWidthFactor(config: MouseConfig, t: number): number {
  const u = Math.max(0, Math.min(1, t));
  const peak = config.body.form === "vertical" ? 0.5 : 0.36;
  const d = Math.abs(u - peak);
  const taper = config.body.taper;
  const spread = 0.78;
  return Math.max(0.3, 1 - Math.pow(d / spread, 1.5) * taper);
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
  | "feet"
  | "screws"
  | "bottom-shell"
  | "top-shell"
  | "battery"
  | "battery-cover"
  | "power-slider"
  | "receiver"
  | "cable-clamp"
  | "pcb"
  | "sensor"
  | "left-switch"
  | "right-switch"
  | "middle-switch"
  | "wheel"
  | "left-plate"
  | "right-plate"
  | "side-buttons"
  | "dpi-button"
  | "led-strip"
  | "weight-tray"
  | "cable"
  | "usb-plug"
  | "radio"
  | "usb-c-port"
  | "wordmark"
  | "thumb-rest"
  | "caps";

/*
 * Copy is written per role rather than per mouse: a PTFE foot does the same job
 * on a vertical mouse as on a gaming one. Anything that genuinely differs is
 * overridden per config where the difference is real — switch type, battery
 * chemistry, connection — so the copy never claims a part a model does not have.
 */
const ROLE: Record<Role, PartCopy> = {
  feet: {
    name: "PTFE feet",
    materialUse: "Machined PTFE skates, 0.5 mm, adhesive backed",
    summary: "Four pads that let the mouse slide without dragging.",
    detail:
      "PTFE pads bonded to the underside with an adhesive layer under each one. The glide comes from the plastic, not from the mouse: PTFE has one of the lowest coefficients of friction of any solid, which is why a mouse with worn feet feels heavy even though nothing about it has changed. A slightly raised edge catches on a flipped mat first.",
    connectsTo:
      "Stuck to the underside of the bottom shell, clear of the sensor window and the panel seams.",
  },
  screws: {
    name: "Shell screws",
    materialUse: "Stainless M1.4 pan head, typical",
    summary: "Short screws that clamp the two halves together under the feet.",
    detail:
      "Real designs hide the fasteners under the glides, so the answer to 'how does this come apart?' is that you lift a foot first. Each screw threads into a boss moulded into the bottom shell and the head is short enough that the adhesive covers it.",
    connectsTo: "Thread into bosses in the bottom shell; clamp the top shell down over the buttons.",
  },
  "bottom-shell": {
    name: "Bottom shell",
    materialUse: "Injection-moulded ABS/PC, matte",
    summary: "The lower half of the case: board seat, sensor window, cable exit or battery bay.",
    detail:
      "A moulded pocket, not a lid. It carries the rails the board drops onto, the ribs that press the board down so it cannot rattle, the bosses the screws bite into, and the window the sensor looks through. There is visible wall thickness at the seam because the two halves meet as two mouldings rather than one unibody.",
    connectsTo:
      "Mates to the top shell at the seam. Holds the board on its seat and the feet on its outside.",
  },
  "top-shell": {
    name: "Top shell",
    materialUse: "Injection-moulded ABS/PC, matte",
    summary: "The upper half: the palm, the button slots, the wheel slot and the sensor cover.",
    detail:
      "The face you touch. It is a lofted shell with a dished palm area, two slots the button plates drop into, a close-fitting slot for the wheel, and a seam line all the way round where it meets the lower half. On the lightest variant the same moulding is perforated with a honeycomb of real cutouts, which is where that model's stiffness per gram comes from.",
    connectsTo:
      "Clips and screws to the bottom shell. The button plates sit in its slots; the wheel posts through the front slot.",
  },
  battery: {
    name: "Battery",
    materialUse: "Cell with moulded holder and contacts",
    summary: "The cell that lets a wireless mouse run without a cable.",
    detail:
      "Either a single AA in a moulded bay with a spring at one end and a flat contact at the other, or a LiPo pouch with a small protection board and two flying leads. The chemistry decides how the model is serviced: the AA is a consumer part, the pouch is soldered in and is the first thing to swell when it fails.",
    connectsTo: "Clips into the bottom shell over its contacts, or plugs into the board's power header.",
  },
  "battery-cover": {
    name: "Battery cover",
    materialUse: "Moulded polycarbonate, slide fit",
    summary: "The sliding door that closes the battery bay.",
    detail:
      "A flat panel that slides against two rails and clicks over a detent. It is the part you lose on a hotel floor, and the reason the bay is on the underside rather than under the buttons.",
    connectsTo: "Slides into the bottom shell over the cell and latches at its front edge.",
  },
  "power-slider": {
    name: "Power slider",
    materialUse: "Moulded nylon with gold-plated contacts, typical",
    summary: "A small mechanical slider that cuts power between sessions.",
    detail:
      "A slide switch, not a button: it has to survive being knocked about in a bag, so it holds its position rather than springing back. On a rechargeable mouse the same part is also what soft-resets the radio when it hangs.",
    connectsTo: "Mounted in the underside opening; its contacts sit in the board's power loop.",
  },
  receiver: {
    name: "USB receiver",
    materialUse: "Moulded body over its own small PCB, plated tongue",
    summary: "The 2.4 GHz dongle that pairs the mouse to the host.",
    detail:
      "A complete device in its own right: a radio, a matching network, an antenna printed on its board, and a USB tongue. It is small enough to be stored inside the mouse, which is why the shell has a compartment for it and why a charging dock that holds it is worth having.",
    connectsTo: "Plugs into a USB-A port; stored in the compartment in the bottom shell or parked in the dock.",
  },
  "cable-clamp": {
    name: "Cable clamp",
    materialUse: "Moulded polycarbonate, snap-in",
    summary: "A small cage that grips the cable so it cannot be pulled out.",
    detail:
      "Two fingers bite the jacket and hold it against a rib in the shell. Without it, dragging the mouse is a slow test of the solder joint on the board; with it, the load goes into the moulding instead.",
    connectsTo: "Snap-fits into a slot in the bottom shell, over the cable, behind the strain relief.",
  },
  pcb: {
    name: "PCB",
    materialUse: "FR-4 with solder mask",
    summary: "The one small board carrying the sensor, the switches, the wheel encoder and the radio.",
    detail:
      "A narrow two-layer board shaped to the inside of the shell — wide under the buttons, scalloped where the bosses pass, with a cutout for the sensor window. Its surface is drawn per variant: mask colour, 45° routed copper between the real pad positions, vias, gold test pads, and silkscreen designators for every footprint.",
    connectsTo:
      "Drops onto the seat in the bottom shell. Switches and encoder on top, sensor underneath, battery or cable at its rear edge.",
  },
  sensor: {
    name: "Optical sensor",
    materialUse: "Moulded epoxy package with a moulded lens",
    summary: "A downward-facing sensor that images the surface and infers motion.",
    detail:
      "A black package with a pin-1 dot sitting over the shell's window, a moulded lens or light guide beneath it, and an infrared emitter beside it aimed at the floor. The sensor does the looking; the emitter is what makes the surface bright enough to read. Every variant here is a typical part for its class, from an 800 DPI office sensor to a 26,000 DPI gaming one.",
    connectsTo:
      "Soldered to the underside of the board, with its package standing over the sensor window in the bottom shell.",
  },
  "left-switch": {
    name: "Left click switch",
    materialUse: "Microswitch with a metal leaf-spring lever",
    summary: "The switch under the left button, or the optical pair that replaces it.",
    detail:
      "A small normally-open switch with a plastic body, a metal leaf-spring lever and two or three solder legs. Press the plate and the actuator drives the leaf over centre; release and the spring returns it. The esports variant uses an optical switch instead: an emitter, a receiver and a shutter blade on the button, with no contact to wear and nothing to bounce.",
    connectsTo:
      "Soldered to the board under the left button plate, with the plate's tension arm resting on its actuator.",
  },
  "right-switch": {
    name: "Right click switch",
    materialUse: "Microswitch with a metal leaf-spring lever",
    summary: "The switch under the right button, matched to the left one.",
    detail:
      "The same family as the left switch, and deliberately its own part rather than a shared actuator. Two independent switches is what gives a mouse two distinct clicks and leaves the middle button free to be its own switch under the wheel.",
    connectsTo:
      "Soldered to the board under the right button plate, with the plate's tension arm resting on its actuator.",
  },
  "middle-switch": {
    name: "Middle click switch",
    materialUse: "Microswitch, low profile",
    summary: "A third switch directly under the wheel, for middle click.",
    detail:
      "A shorter switch than the two main ones, mounted under the wheel's bracket so pressing the wheel down fires it. Keeping it separate is what stops a scroll from ever being registered as a click.",
    connectsTo: "Soldered to the board under the wheel bracket; the wheel's axle presses its actuator.",
  },
  wheel: {
    name: "Scroll wheel assembly",
    materialUse: "Rubber tyre on a slotted encoder, optical or contact readout",
    summary: "The wheel, its tyre, its slotted encoder and the parts that read it.",
    detail:
      "A moulded tyre over a disc with slots around its rim. A pair of optical emitter and receiver sits either side of the slots so each one interrupting the beam is a detent counted by the microcontroller — or, on cheaper wheels, a set of mechanical contacts does the same job. A detent spring presses the axle so the wheel clicks into place instead of spinning free.",
    connectsTo:
      "Posts up through the wheel slot in the top shell. Its bracket bolts to the board and its axle presses the middle-click switch below.",
  },
  "left-plate": {
    name: "Left button plate",
    materialUse: "Moulded ABS/PC with a moulded tension arm",
    summary: "The left button, and the thin cantilever that presses the switch.",
    detail:
      "A thin plate, not part of the shell. A cantilever underneath rests on the switch actuator, so the plate is what moves and the switch is what closes; the gap line around its edge is the seam between plate and shell. Moulding them together would make every click a flexing of the whole casing, which is how a mouse develops a creak.",
    connectsTo:
      "Clips into the slot in the top shell along its rear edge and presses on the left switch with its tension arm.",
  },
  "right-plate": {
    name: "Right button plate",
    materialUse: "Moulded ABS/PC with a moulded tension arm",
    summary: "The right button, mirroring the left plate.",
    detail:
      "Same construction, same cantilever, mirrored gap line. The two plates meeting at the wheel slot is what makes the front of the mouse three pieces — two buttons and the wheel — rather than one shell with a line moulded into it.",
    connectsTo:
      "Clips into the slot in the top shell along its rear edge and presses on the right switch with its tension arm.",
  },
  "side-buttons": {
    name: "Side buttons",
    materialUse: "Moulded caps over tactile switches",
    summary: "Two thin caps on the thumb side, each over its own tactile switch.",
    detail:
      "Caps that sit in a slot cut into the side of the shell, each with a short stem that reaches the switch behind it. They are removed from the outside, so the slot has to be moulded a little larger than the cap: that gap is the reason side buttons wobble on almost every mouse.",
    connectsTo: "Snap into the side slot; their stems rest on tactile switches soldered to the board.",
  },
  "dpi-button": {
    name: "DPI button",
    materialUse: "Moulded cap with an indicator LED beside it",
    summary: "A small button behind the wheel that steps the sensor's sensitivity.",
    detail:
      "One cap over a tactile switch, with a two-colour indicator beside it so the step you selected is visible without software. On a gaming mouse the steps are stored in the sensor's own memory, which is why the setting survives being plugged into another machine.",
    connectsTo: "Sits in a slot in the top shell behind the wheel; its switch is soldered to the board.",
  },
  "led-strip": {
    name: "LED strip and light pipes",
    materialUse: "Addressable RGB strip under moulded polycarbonate pipes",
    summary: "The lighting: an addressable strip, its pipes and a diffuser.",
    detail:
      "A flexible strip of addressable LEDs runs the inside of the seam, and moulded light pipes carry that glow up the sides of the shell so the light reads as a band rather than a row of dots. A diffuser sits over each pipe mouth to spread it. Every zone is separately addressable, which is what 'per-zone lighting' means in practice.",
    connectsTo: "Adhesive-mounted around the seam; its pipes press into the shell's openings and it plugs into the board.",
  },
  "weight-tray": {
    name: "Weight tray",
    materialUse: "Moulded tray with a steel plate",
    summary: "A removable tray in the base that lets you change how heavy the mouse is.",
    detail:
      "A tray that slides into the base under the board and holds a flat steel plate. Removing it is the cheapest way to make the same mouse lighter, and the reason the tray, not the shell, is the part that ends up missing on a used gaming mouse.",
    connectsTo: "Slides into a slot in the bottom shell under the board, held by one screw.",
  },
  cable: {
    name: "Cable",
    materialUse: "USB cable with a moulded strain-relief boot",
    summary: "The cord, its strain relief and the clamp that keeps it in the shell.",
    detail:
      "A fixed cord. The boot is a moulded sleeve that fills the gap between the jacket and the shell so the bend at the exit has something to bear on; inside, the cable is clamped so the plug's contacts never take the load. Braided jackets add a woven sleeve over the same conductors, and a flexible one uses finer strands in a thinner jacket.",
    connectsTo: "Runs from the clamp inside the shell, out through the nose, to the USB plug at the far end.",
  },
  "usb-plug": {
    name: "USB-A plug",
    materialUse: "Stamped steel shell over a moulded tongue",
    summary: "The plug that mates the mouse to a host.",
    detail:
      "A hollow folded shell over a plastic tongue carrying four gold contacts. The dimples pressed into the top wall catch a port's spring fingers, the lip at the mouth stops it going in too far, and the folded seam down one side is where a plug tears if it is pulled sideways.",
    connectsTo: "Mates with a USB-A port. The shell is the ground path; the tongue's contacts carry power and data.",
  },
  radio: {
    name: "2.4 GHz radio",
    materialUse: "QFN radio with a printed board antenna and its own crystal",
    summary: "The chip that talks to the receiver, and the antenna printed beside it.",
    detail:
      "A single-chip radio with a matching network and a trace antenna printed on the board. The antenna is not a part you can buy: it is copper geometry, tuned by its length and the ground it sits over, which is why it is laid out in the board's corner and kept clear of everything else.",
    connectsTo: "Soldered to the board next to the microcontroller, with its antenna running along the board edge.",
  },
  "usb-c-port": {
    name: "USB-C port",
    materialUse: "Steel shell with gold-plated pins on a moulded tongue",
    summary: "The charging and wired-mode connector.",
    detail:
      "A stamped shell around a moulded tongue carrying the pins, mounted at the nose where the plug can reach it. Its legs are through-hole rather than surface-mount because almost all of the force on a charging port arrives sideways.",
    connectsTo: "Through-hole soldered to the front edge of the board; opens through the nose of the shell.",
  },
  wordmark: {
    name: "Wordmark",
    materialUse: "Tampo-printed pad on the shell",
    summary: "The maker's mark, printed on the shell rather than glued to it.",
    detail:
      "A printed panel, not a badge: the shallow pad is moulded into the shell and the mark is tampo-printed into it, which is why it survives being wiped with a solvent but not being scraped with a fingernail. Its shape and its lettering are the whole of the model's identity.",
    connectsTo: "Sits in its own shallow recess in the top shell, behind the wheel.",
  },
  "thumb-rest": {
    name: "Thumb rest",
    materialUse: "Overmoulded TPE soft touch",
    summary: "The textured panel the thumb rests against on an upright mouse.",
    detail:
      "A broad soft-touch pad over the side of the shell, moulded with a fine texture so the hand stays put without gripping. On a vertical mouse it carries most of the downward force, which is why it is an overmoulded part rather than a printed panel.",
    connectsTo: "Presses into a recess in the side of the shell, over the seam.",
  },
  caps: {
    name: "Decoupling capacitors",
    materialUse: "Multilayer ceramic, X5R",
    summary: "Small capacitors that hold the supply steady while the radio transmits.",
    detail:
      "A row of ceramics beside the microcontroller on the underside of the board. A radio pulls current in bursts, and a supply that sags on every packet is a radio that drops packets; these are the parts that stop that, mounted as close to the pin as the board allows.",
    connectsTo: "Soldered to the board's power pins, beside the microcontroller.",
  },
};

/* -------------------------------------------------------------------------- */
/*  Spec lines                                                                */
/* -------------------------------------------------------------------------- */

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
    case "tray":
      return `${mm(shape.size[0])} × ${mm(shape.height)} × ${mm(shape.size[1])}`;
    case "tube":
      return shape.size.map(mm).join(" × ");
    case "plugShell":
      return `${mm(shape.length)} × ${mm(shape.height)} × ${mm(shape.width)}`;
    case "fingers":
      return `${shape.count} × ${mm(shape.length)} mm`;
    case "board":
      return `${mm(shape.length)} × ${mm(shape.thickness)} × ${mm(shape.width)}`;
    case "cylinder":
      return shape.hole
        ? `Ø ${mm(shape.radius * 2)} × ${mm(shape.height)} mm, Ø ${mm(shape.hole * 2)} mm hole`
        : `Ø ${mm(shape.radius * 2)} × ${mm(shape.height)} mm`;
    case "torus":
      return `Ø ${mm(shape.radius * 2)} mm ring`;
    case "cluster":
      return `${shape.count} × ${shape.body === "mlcc" ? "0603 MLCC" : "0603, 0.1 W"}`;
  }
}

/**
 * One authored spec line per role, read back off the shape rather than retyped,
 * so the line cannot drift from the geometry. Ratings are marked typical where
 * they come from the class of part rather than from a measurement.
 */
function specFor(role: Role, config: MouseConfig, shape: PartShape): string {
  const size = shapeSize(shape);
  switch (role) {
    case "feet":
      return `PTFE · 4 skates, ${mm(shape.kind === "box" ? shape.size[1] : 0.5)} mm thick`;
    case "screws":
      return `Stainless M1.4 × 4 mm, typical · ${size} pattern`;
    case "bottom-shell":
    case "top-shell": {
      const form =
        config.body.form === "vertical"
          ? "upright column"
          : config.perforated
            ? "honeycomb-skinned"
            : config.body.form === "angular"
              ? "faceted"
              : "lofted";
      return `ABS/PC · ${size} mm · ${mm(config.body.wall)} mm wall · ${form}`;
    }
    case "battery":
      return config.battery?.kind === "aa"
        ? `AA 1.5 V · ${size} mm bay with spring and flat contacts`
        : `LiPo · ${size} mm pouch with protection board, ${config.battery?.capacity}`;
    case "battery-cover":
      return `PC · ${size} mm, slide fit`;
    case "power-slider":
      return `Nylon slide switch, gold contacts, typical · ${size} mm`;
    case "receiver":
      return `2.4 GHz dongle · ${size} mm, its own board and printed antenna`;
    case "cable-clamp":
      return `PC · ${size} mm cage`;
    case "pcb":
      return `FR-4 · ${size} mm, 2 layer, ${config.sensor.dpi[1]} DPI class sensor`;
    case "sensor":
      return `Optical · ${size} mm · ${config.sensor.dpi[0]}–${config.sensor.dpi[1]} DPI (typical) · pin-1 dot`;
    case "left-switch":
    case "right-switch":
      return config.switches.kind === "optical"
        ? `Optical switch · ${size} mm · emitter, receiver, shutter`
        : `Microswitch · ${size} mm · ${config.switches.rating}`;
    case "middle-switch":
      return `Microswitch · ${size} mm · low profile`;
    case "wheel":
      return `Ø ${mm(config.wheel.diameter)} × ${mm(config.wheel.width)} mm tyre · slotted encoder · detent spring`;
    case "left-plate":
    case "right-plate":
      return `ABS/PC · ${size} mm · tension arm, ${mm(0.4)} mm cantilever`;
    case "side-buttons":
      return `${config.sideButtons} caps · ${size} mm slot · tactile switches behind`;
    case "dpi-button":
      return `Moulded cap · ${size} mm · indicator LED beside it`;
    case "led-strip":
      return `Addressable RGB · ${size} mm · light pipes + diffuser`;
    case "weight-tray":
      return `Moulded tray + steel plate · ${size} mm`;
    case "cable":
      return `${config.connection.braided ? "Braided" : config.body.form === "esports" ? "Thin flexible" : "PVC"} jacket · ${size} mm · strain relief`;
    case "usb-plug":
      return `Steel · ${size} mm, 0.3 mm folded shell`;
    case "radio":
      return `2.4 GHz QFN · ${size} mm · printed trace antenna + 16 MHz crystal (typical)`;
    case "usb-c-port":
      return `USB-C · ${size} mm · 16 pins, through-hole legs`;
    case "wordmark":
      return `Tampo print · ${size} mm pad · ${config.marks.word} ${config.marks.code}`;
    case "thumb-rest":
      return `TPE · ${size} mm, overmoulded texture`;
    case "caps":
      return `${shape.kind === "cluster" ? shape.count : 0} × 0603 MLCC, 100 nF (typical)`;
  }
}

/* -------------------------------------------------------------------------- */
/*  Part list                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Turns a config into the part list the viewer, the explorer and the teardown
 * guide all read. Which parts exist is decided by the config, so a mouse with
 * no battery never grows one, and a mouse with a honeycomb skin builds that
 * shell instead of the solid one.
 */
export function buildMouseParts(config: MouseConfig): Part[] {
  const dims = mouseLayout(config);
  const {
    L,
    W,
    H,
    wall,
    halfL,
    halfW,
    halfH,
    pcbLength,
    pcbWidth,
    pcbThickness,
    pcbY,
    boardTop,
    wheelX,
    switchX,
    switchZ,
    sensorX,
    mcuX,
    plateX,
    plateCrown,
    plateHalfWidth,
    cableY,
    receiverX,
    batteryX,
  } = dims;

  const parts: Part[] = [];
  const push = (
    role: Role,
    id: string,
    position: [number, number, number],
    explode: [number, number, number],
    shape: PartShape,
    material: MaterialId,
    options?: { tint?: string; features?: string[]; name?: string },
  ) => {
    const copy = ROLE[role];
    parts.push({
      id,
      name: options?.name ?? copy.name,
      spec: specFor(role, config, shape),
      material,
      materialUse: copy.materialUse,
      summary: copy.summary,
      detail: copy.detail,
      connectsTo: copy.connectsTo,
      features: options?.features,
      position,
      explode,
      teardownOrder: parts.length + 1,
      shape,
      tint: options?.tint,
    });
  };

  const pcbTint = config.pcbTint;
  const shellTint = config.bodyTint;
  const plateTint = config.plateTint;

  /* ---- 1. what is stuck to the outside ----------------------------------- */
  push(
    "feet",
    "feet",
    [0, -halfH - 0.3, 0],
    [0, -20, 0],
    { kind: "box", size: [L - 8, 3, W - 6], chamfer: 0.2 },
    "plasticShell",
    {
      tint: config.accentTint,
      features: ["PTFE skate", "adhesive layer", "hidden screws below"],
    },
  );
  push(
    "screws",
    "screws",
    [0, -halfH * 0.4, 0],
    [0, -18, 0],
    { kind: "box", size: [L - 20, 5.2, W - 18], chamfer: 0.2 },
    "metalShell",
    { features: ["four M1.4 pan heads", "one under each foot", "thread into bosses"] },
  );

  /* ---- 2. the casing ----------------------------------------------------- */
  push(
    "bottom-shell",
    "bottom-shell",
    [0, -halfH / 2, 0],
    [0, -28, 0],
    {
      kind: "tray",
      size: [L, W],
      height: halfH,
      wall,
      corner: 8,
      open: "up",
      seatWidth: pcbWidth + 4,
      ribs: true,
      clips: 4,
      bosses: 4,
      weld: true,
      plugExit: config.usbC ? { height: 4.5, width: 10 } : { height: 7, width: 12 },
    },
    "plasticBody",
    {
      tint: shellTint,
      features: [
        "board seat rails",
        "sensor window",
        "wall thickness at the seam",
        config.battery ? "battery bay" : "cable exit",
      ],
    },
  );

  /* ---- 3. what the lower half hides -------------------------------------- */
  if (config.battery?.kind === "aa") {
    push(
      "battery",
      "battery",
      [batteryX, -halfH / 2 - 1, 0],
      [0, -24, 0],
      { kind: "box", size: [59, 20, 19], chamfer: 1 },
      "plasticShell",
      {
        tint: config.battery.tint,
        features: ["spring at the negative end", "flat contact at the positive end", "1.5 V"],
      },
    );
    push(
      "battery-cover",
      "battery-cover",
      [batteryX, -halfH - 0.2, 0],
      [0, -26, 0],
      { kind: "plate", size: [56, 32], thickness: 3.4, corner: 3 },
      "plasticBody",
      { tint: config.bodyTint, features: ["slide fit", "detent catch", "lose it and the cell falls out"] },
    );
  }
  if (config.battery?.kind === "lipo") {
    push(
      "battery",
      "battery",
      [batteryX, -halfH / 2 + 1.6, 0],
      [0, -24, 0],
      { kind: "box", size: [72, 8, 30], chamfer: 1 },
      "plasticShell",
      {
        tint: config.battery.tint,
        features: ["pouch cell", "protection board", "two flying leads"],
      },
    );
  }
  if (config.receiver) {
    push(
      "receiver",
      "receiver",
      [config.receiver.kind === "dock" ? receiverX - 6 : receiverX, -halfH / 2 + 2, 0],
      [-18, -14, 0],
      config.receiver.kind === "dock"
        ? { kind: "box", size: [30, 12, 17], chamfer: 0.6 }
        : { kind: "box", size: [28, 8, 11], chamfer: 0.6 },
      "plasticShell",
      {
        tint: config.accentTint,
        features: ["its own PCB", "printed antenna", "stored in a compartment"],
      },
    );
  }
  if (config.connection.wired) {
    push(
      "cable-clamp",
      "cable-clamp",
      [halfL - 14, pcbY + 1, 0],
      [18, -12, 0],
      { kind: "box", size: [13, 6, 7], chamfer: 0.6 },
      "plasticShell",
      { tint: config.accentTint, features: ["two biting fingers", "snap-in", "takes the cable load"] },
    );
  }
  if (!config.connection.wired) {
    push(
      "power-slider",
      "power-slider",
      [L * 0.3, -halfH - 0.5, 0],
      [14, -16, 0],
      { kind: "box", size: [9, 2.4, 4], chamfer: 0.3 },
      "plasticShell",
      { tint: config.accentTint, features: ["holds its position", "gold contacts", "cuts the radio"] },
    );
  }
  if (config.weightTray) {
    push(
      "weight-tray",
      "weight-tray",
      [0, -halfH + 3.4, 0],
      [0, -16, -14],
      { kind: "box", size: [L * 0.5, 5, W * 0.55], chamfer: 0.4 },
      "metalShell",
      { features: ["removable steel plate", "one screw", "how the mouse loses 10 g"] },
    );
  }

  /* ---- 4. the board, and what stands on it ------------------------------- */
  const placements: PcbPlacement[] = [
    {
      id: "sensor",
      role: "sensor",
      x: sensorX,
      z: 0,
      length: 9,
      width: 7.5,
      side: "back",
      pins: 8,
      designator: "U1",
    },
    {
      id: "mcu",
      role: "controller",
      x: mcuX,
      z: 0,
      length: 7,
      width: 7,
      side: "front",
      pins: 32,
      designator: "U2",
    },
    {
      id: "encoder",
      role: "encoder",
      x: wheelX,
      z: 0,
      length: 9,
      width: 5.6,
      side: "front",
      designator: "U3",
    },
    {
      id: "left-switch",
      role: "switch",
      x: switchX,
      z: -switchZ,
      length: 5.8,
      width: 5.2,
      side: "front",
      pins: 3,
      designator: "SW1",
    },
    {
      id: "right-switch",
      role: "switch",
      x: switchX,
      z: switchZ,
      length: 5.8,
      width: 5.2,
      side: "front",
      pins: 3,
      designator: "SW2",
    },
    {
      id: "middle-switch",
      role: "switch",
      x: wheelX + 7,
      z: 0,
      length: 4.6,
      width: 4.2,
      side: "front",
      pins: 3,
      designator: "SW3",
    },
    {
      id: "led",
      role: "led",
      x: -halfL + 12,
      z: 0,
      length: 1.6,
      width: 0.8,
      side: "front",
      designator: "D1",
    },
  ];
  if (config.dpi) {
    placements.push({
      id: "dpi-switch",
      role: "switch",
      x: wheelX - 5,
      z: 0,
      length: 4.2,
      width: 3.6,
      side: "front",
      pins: 2,
      designator: "SW4",
    });
  }
  if (config.sideButtons) {
    for (let i = 0; i < config.sideButtons; i += 1) {
      placements.push({
        id: `side-switch-${i + 1}`,
        role: "switch",
        x: -halfL + 24 + i * 11,
        z: -(pcbWidth / 2 - 3),
        length: 4.4,
        width: 4,
        side: "front",
        pins: 2,
        designator: `SW${5 + i}`,
      });
    }
  }
  if (!config.connection.wired) {
    placements.push({
      id: "radio",
      role: "radio",
      x: mcuX + 12,
      z: 0,
      length: 5,
      width: 5,
      side: "front",
      pins: 24,
      designator: "U4",
    });
    placements.push({
      id: "crystal",
      role: "crystal",
      x: mcuX + 6,
      z: 6,
      length: 3.2,
      width: 2.5,
      side: "front",
      designator: "Y1",
    });
  }
  if (config.usbC) {
    placements.push({
      id: "usb-c",
      role: "connector",
      x: halfL - 9,
      z: 0,
      length: 8.4,
      width: 8.9,
      side: "front",
      designator: "J1",
    });
  }
  if (config.connection.wired) {
    placements.push({
      id: "cable",
      role: "connector",
      x: halfL - 8,
      z: 0,
      length: 6,
      width: 8,
      side: "front",
      pins: 5,
      designator: "J1",
    });
  }
  passiveGrid(6, 7, pcbWidth * 0.5, 0.9, 0.5).forEach(([dx, dz], i) => {
    placements.push({
      id: `cap-${i + 1}`,
      role: "cap",
      x: mcuX - 2 + dx,
      z: dz,
      length: 0.9,
      width: 0.5,
      side: "back",
      designator: `C${i + 1}`,
    });
  });
  passiveGrid(4, 6, pcbWidth * 0.4, 1, 0.55).forEach(([dx, dz], i) => {
    placements.push({
      id: `resistor-${i + 1}`,
      role: "resistor",
      x: mcuX + 3 + dx,
      z: -pcbWidth / 2 + 3.5 + dz,
      length: 1,
      width: 0.55,
      side: "front",
      designator: `R${i + 1}`,
    });
  });

  push(
    "pcb",
    "pcb",
    [0, pcbY, 0],
    [0, 14, 0],
    {
      kind: "board",
      length: pcbLength,
      thickness: pcbThickness,
      width: pcbWidth,
      // A mouse board has no contact tongue: it is the whole board, shaped to
      // the shell, with the sensor window cut through it.
      tongue: 10,
      tongueWidth: pcbWidth,
      variant: `mouse-${config.id}`,
      mask: pcbTint,
      fingers: 0,
      layers: 2,
      placements,
    },
    "solderMask",
    { tint: pcbTint, features: ["45° routed copper", "vias", "gold test pads", "sensor cutout"] },
  );

  push(
    "caps",
    "caps",
    [mcuX - 2, pcbY - pcbThickness / 2 - 0.3, 0],
    [0, -18, 12],
    { kind: "cluster", size: [7, 0.55, pcbWidth * 0.5], count: 6, body: "mlcc" },
    "ceramic",
    { features: ["hold the supply through transmit bursts", "mounted at the pin"] },
  );

  push(
    "sensor",
    "sensor",
    [sensorX, pcbY - pcbThickness / 2 - 2.4, 0],
    [4, -24, 0],      { kind: "chip", size: [12.6, 4.8, 9],
      legs: "none",
      dot: true,
      pins: 8,
      lens: true,
      mark: { maker: config.marks.word, part: config.marks.code, date: "", extra: `${config.sensor.dpi[1]} DPI` },
    },
    "epoxy",
    { features: ["pin-1 dot", "moulded lens beneath", "IR emitter beside it"] },
  );

  push(
    "left-switch",
    "left-switch",
    [switchX, boardTop + 2.4, -switchZ],
    [0, 22, -12],
    {
      kind: "chip",
      size: [6.2, 6.4, 7.6],
      legs: "none",
      dot: true,
      pins: 3,
    },
    "plasticShell",
    {
      tint: config.switches.kind === "optical" ? config.accentTint : "#1a1c1f",
      features:
        config.switches.kind === "optical"
          ? ["IR emitter", "IR receiver", "shutter blade on the plate"]
          : ["plastic body", "metal leaf-spring lever", "actuator pin", "3 solder legs"],
    },
  );
  push(
    "right-switch",
    "right-switch",
    [switchX, boardTop + 2.4, switchZ],
    [0, 22, 12],
    {
      kind: "chip",
      size: [6.2, 6.4, 7.6],
      legs: "none",
      dot: true,
      pins: 3,
    },
    "plasticShell",
    {
      tint: config.switches.kind === "optical" ? config.accentTint : "#1a1c1f",
      features:
        config.switches.kind === "optical"
          ? ["IR emitter", "IR receiver", "shutter blade on the plate"]
          : ["plastic body", "metal leaf-spring lever", "actuator pin", "3 solder legs"],
    },
  );
  push(
    "middle-switch",
    "middle-switch",
    [wheelX + 7, boardTop + 1.4, 0],
    [0, 20, 0],
    { kind: "chip", size: [5.4, 5, 5.4], legs: "none", dot: true, pins: 3 },
    "plasticShell",
    { tint: "#1a1c1f", features: ["shorter body than the main pair", "fires on wheel press"] },
  );

  if (!config.connection.wired) {
    push(
      "radio",
      "radio",
      [mcuX + 12, boardTop + 0.6, 0],
      [0, 18, 10],
      {
        kind: "chip",
        size: [14, 3, 14],
        legs: "none",
        dot: true,
        pins: 24,
        mark: { maker: config.marks.word, part: `${config.marks.code}-R`, date: "" },
      },
      "epoxy",
      { features: ["printed trace antenna beside it", "matching network", "16 MHz crystal"] },
    );
  }
  if (config.usbC) {
    push(
      "usb-c-port",
      "usb-c-port",
      [halfL - 4, pcbY + 1.4, 0],
      [14, 12, 0],
      { kind: "box", size: [9.2, 6.4, 9], chamfer: 0.4 },
      "metalShell",
      { features: ["16 pins", "through-hole legs", "opens through the nose"] },
    );
  }

  if (config.sideButtons) {
    push(
      "side-buttons",
      "side-buttons",
      [-halfL + 30, halfH * 0.3, -halfW + 0.8],
      [0, 18, -16],
      { kind: "box", size: [config.sideButtons * 11 + 3, 9, 8], chamfer: 0.5 },
      "plasticShell",
      {
        tint: config.accentTint,
        features: [`${config.sideButtons} caps`, "stems to the switches", "moulded slot gap"],
      },
    );
  }
  if (config.thumbRest) {
    push(
      "thumb-rest",
      "thumb-rest",
      [-halfL + 26, halfH * 0.16, -halfW + 2],
      [0, 24, -18],
      { kind: "box", size: [34, 22, 4], chamfer: 2.4 },
      "rubber",
      { tint: config.gripTint, features: ["overmoulded TPE", "fine grip texture", "takes the palm's weight"] },
    );
  }
  if (config.dpi) {
    push(
      "dpi-button",
      "dpi-button",
      [wheelX - 5, boardTop + 5.2, 0],
      [0, 22, 0],
      { kind: "box", size: [10, 4, 4.4], chamfer: 0.6 },
      "plasticShell",
      { tint: config.accentTint, features: ["steps stored in the sensor", "indicator LED beside it"] },
    );
  }
  if (config.rgb) {
    push(
      "led-strip",
      "led-strip",
      [0, 2.6, 0],
      [0, 16, 14],
      { kind: "box", size: [L - 10, 10, W - 4], chamfer: 0.3 },
      "plasticClear",
      {
        tint: config.accentTint,
        features: ["addressable strip", "light pipes up the sides", "diffuser over each pipe"],
      },
    );
  }

  /* ---- 5. the wheel, on its own bracket --------------------------------- */
  push(
    "wheel",
    "wheel-assembly",
    [wheelX, boardTop + 5.4, 0],
    [0, 26, 0],
    { kind: "box", size: [config.wheel.diameter + 4, config.wheel.diameter + 4, config.wheel.width + 8], chamfer: 0.6 },
    "rubber",
    {
      tint: config.wheel.diameter > 22 ? config.accentTint : undefined,
      features:
        config.switches.kind === "optical"
          ? ["rubber tyre", "slotted encoder", "optical emitter and receiver", "detent spring", "axle and bracket"]
          : ["rubber tyre", "slotted encoder", "mechanical contact readout", "detent spring", "axle and bracket"],
    },
  );

  /* ---- 6. the buttons, then the top shell -------------------------------- */
  const plateZ = dims.plateZ;
  push(
    "left-plate",
    "left-plate",
    [plateX, plateCrown + 0.4, -plateZ],
    [0, 28, -14],
    { kind: "plate", size: [dims.plateLength + 1.2, plateHalfWidth * 2 + 1.6], thickness: 4.4, corner: 3.4 },
    "plasticBody",
    { tint: plateTint, features: ["tension arm underneath", "gap line to the shell", "clips at the rear edge"] },
  );
  push(
    "right-plate",
    "right-plate",
    [plateX, plateCrown + 0.4, plateZ],
    [0, 28, 14],
    { kind: "plate", size: [dims.plateLength + 1.2, plateHalfWidth * 2 + 1.6], thickness: 4.4, corner: 3.4 },
    "plasticBody",
    { tint: plateTint, features: ["tension arm underneath", "gap line to the shell", "clips at the rear edge"] },
  );

  push(
    "top-shell",
    "top-shell",
    [0, halfH / 2, 0],
    [0, 34, 0],
    {
      kind: "tray",
      size: [L, W],
      height: halfH,
      wall,
      corner: 8,
      open: "down",
      seatWidth: pcbWidth + 4,
      ribs: true,
      clips: 4,
      weld: true,
      plugExit: config.usbC ? { height: 4.5, width: 10 } : { height: 7, width: 12 },
    },
    "plasticBody",
    {
      tint: shellTint,
      features: [
        "button slots",
        "wheel slot",
        "seam line to the plates",
        "palm dish",
        ...(config.perforated ? ["honeycomb cutouts"] : []),
      ],
    },
  );

  push(
    "wordmark",
    "wordmark",
    [0, halfH / 2 + halfH * crownProfile(config, 0.25) - 0.15, 0],
    [0, 32, 10],
    { kind: "plate", size: [26, 7], thickness: 0.5, corner: 1 },
    "silkscreen",
    {
      tint: config.bodyTint,
      features: [`${config.marks.word} ${config.marks.code}`, "tampo print", "shallow moulded pad"],
    },
  );

  /* ---- 7. the cable, and the plug on the end of it ---------------------- */
  if (config.connection.wired) {
    push(
      "cable",
      "cable",
      [halfL + 19, cableY, 0],
      [-30, 6, 0],
      { kind: "tube", size: [44, 9, 9], wall: 0.9, open: "-x", ribs: true },
      config.connection.braided ? "nylonBraid" : "plasticShell",
      {
        tint: config.connection.braided ? config.accentTint : undefined,
        features: [
          "strain-relief boot",
          "conductor cross-section in X-ray",
          "cable clamp inside the shell",
          config.connection.braided ? "braided sleeve" : "flexible jacket",
        ],
      },
    );
    push(
      "usb-plug",
      "usb-plug",
      [halfL + 41, cableY, 0],
      [-36, 10, 0],
      { kind: "plugShell", length: 18, height: 7, width: 12, wall: 0.3, dimples: true },
      "metalShell",
      { features: ["hollow shell", "moulded tongue", "four gold contacts", "retention dimples"] },
    );
  }

  /*
   * Centre the finished mouse on its own origin. The cable reaches a long way
   * forward, so without this the camera would frame mostly cable and the body
   * would sit at the edge of the model column.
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
 * cable reaching out of the nose widens the envelope instead of silently
 * exceeding it.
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

/**
 * Turn one config into a library entry. Nothing here is per-model code: adding a
 * seventh mouse means adding a seventh config.
 */
export function buildMouse(config: MouseConfig): Device {
  const parts = buildMouseParts(config);
  const { length, width, height } = config.body;

  return {
    id: config.id,
    name: `${config.maker} ${config.label}`,
    category: "mouse",
    status: "live",
    tagline: config.tagline,
    description: config.description,
    specs: [
      { label: "connection", value: config.connection.label },
      { label: "sensor", value: `${config.sensor.dpi[0]}–${config.sensor.dpi[1]} DPI` },
      {
        label: "switches",
        value:
          config.switches.kind === "optical"
            ? "optical, no leaf spring"
            : `${config.switches.rating.split(" (")[0]}, mechanical`,
      },
      config.battery
        ? { label: "power", value: config.battery.kind === "aa" ? "1 × AA (typical)" : "LiPo, USB-C" }
        : { label: "power", value: "USB bus" },
      { label: "body", value: `${length} × ${height} × ${width} mm` },
      { label: "parts", value: String(parts.length) },
    ],
    envelope: envelopeFor(parts),
    parts,
    usbIds: config.usbIds,
  };
}

export const MOUSE_DEVICES: Device[] = MOUSE_VARIANTS.map((config) => buildMouse(config));export function getMouseDevice(id: string): Device | undefined {
  return MOUSE_DEVICES.find((device) => device.id === id);
}
