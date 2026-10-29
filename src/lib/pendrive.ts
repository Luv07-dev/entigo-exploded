import type { MaterialId } from "./materials";
import { shapeHalfExtent } from "./part-shape";
import type { Device, Part, PartShape } from "./devices";
import { passiveGrid, variantSeed, type ChipMark, type PcbPlacement } from "./variant";
import { DRIVE_FAULTS } from "./faults";
import {
  USB_A_PLUG,
  USB_A_PLUG_TONGUE_DROP,
  usbAPlugContacts,
  usbAPlugShell,
  usbAPlugTongue,
} from "./usb-a-plug";

/* -------------------------------------------------------------------------- */
/*  Config                                                                    */
/* -------------------------------------------------------------------------- */

export type PendriveFamily =
  | "kingston"
  | "ultrafit"
  | "alcor"
  | "phison"
  | "cruzer"
  | "exodia"
  | "bar"
  | "slide"
  | "dual"
  | "fingerprint"
  | "card";

/** How the shell is built. The drives do not share one construction. */
export type BodyKind =
  | "flush"
  | "capped"
  | "plain"
  | "swivel"
  | "slide"
  | "sleeve"
  | "dual"
  | "biometric"
  | "card";

/**
 * Which part builder a config is assembled by. Everything up to the classic
 * drives shares one body; the seven later models each have a mechanism the
 * classic body has no place for — a slider, a sleeve, a second connector, a
 * sensor stack, or a card with no shell at all.
 */
export type DriveBuild =
  | "classic"
  | "cap"
  | "slide"
  | "loop"
  | "sleeve"
  | "dual"
  | "biometric"
  | "card";

export interface CapacitySpec {
  gb: number;
  /** How many flash packages the controller is wired to. */
  nandCount: number;
  nandPackage: "TSOP-48" | "LGA-52" | "BGA-100" | "BGA-132" | "BGA-152" | "COB";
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
  /** 
   * A second moulding colour, for the drives that are not one colour: the red
   * cap on a black body, the blue accent on a black shell.
   */
  accentTint?: string;
  /** Pigment for the cap where it differs from the body — a red cap on black. */
  capTint?: string;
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

  /**
   * The construction the part builder uses. Omitted means the classic body:
   * two moulded halves, a plug, a board and the chips on it.
   */
  build?: DriveBuild;

  chips: { controller: string; crystal: boolean; /** Terminal count, when the packing code does not say it. */ pins?: number };

  passives: { caps: number; resistors: number };

  optional: {
    cap: boolean;
    keyring: boolean;
    lanyardEye: boolean;
    led: boolean;
    writeProtect: boolean;
    /** Metal shell that swings or slides clear of the plug. */
    swivel: boolean;
    /** A spring clip inside the cap that grips the shell, so the cap clicks on. */
    capClip?: boolean;
    /** A clear acrylic pipe from the indicator to a window in the casing. */
    lightPipe?: boolean;
    /** A loop and pin through the tail, so the drive can rotate on a ring. */
    retainingLoop?: boolean;
    /** A sliding cover over the plug, instead of a cap that comes off. */
    slidingCover?: boolean;
    /** A secure element beside the controller, holding the key material. */
    secureElement?: boolean;
    /** An ESD protection diode at the connector end. */
    esd?: boolean;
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
  | "cap-clip"
  | "body-upper"
  | "body-lower"
  | "keyring"
  | "lanyard-eye"
  | "swivel-arm"
  | "pivot"
  | "usb-shell"
  | "usb-c-shell"
  | "usb-c-tongue"
  | "pcb"
  | "contact-plate"
  | "nand"
  | "controller"
  | "secure-element"
  | "crystal"
  | "caps"
  | "resistors"
  | "led"
  | "light-pipe"
  | "slider-button"
  | "carriage"
  | "spring"
  | "pawl"
  | "bezel"
  | "tail-collar"
  | "retaining-loop"
  | "loop-pin"
  | "outer-shell"
  | "carrier"
  | "end-plug"
  | "sensor"
  | "sensor-bezel"
  | "flex"
  | "zif"
  | "sliding-cover"
  | "esd-diode"
  | "card-top"
  | "card-bottom"
  | "frame-spacer";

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
  "cap-clip": {
    name: "Cap retaining clip",
    materialUse: "Spring steel strip, formed and tumbled",
    summary: "Grips the plug shell so the cap stays on, but still comes off.",
    detail:
      "Two arms pressed out of one strip, bent so they pinch the shell. That is the whole difference between a cap that clicks when you push it on and a cap that falls off in a bag — and it is the reason the cap wears loose after a few thousand pulls.",
    connectsTo: "Pressed into a groove inside the cap. Grips the plug shell; nothing electrical.",
  },
  "usb-c-shell": {
    name: "USB Type-C plug shell",
    materialUse: "Stamped and folded steel, 0.25 mm",
    summary: "The oval tube that fills a Type-C port.",
    detail:
      "A Type-C shell is a rounded oval rather than a rectangle, which is what lets the plug go in either way up. The lip is rolled, the seam is folded down one long side, and the rear tabs are what hold it against the board.",
    connectsTo: "Pressed into the nose of the frame. Surrounds the Type-C tongue and is grounded.",
  },
  "usb-c-tongue": {
    name: "USB Type-C tongue",
    materialUse: "Gold-flashed pads on a polyimide mid-plate",
    summary: "Twelve contacts on each face, so the plug works either way up.",
    detail:
      "Because both faces are populated, the port's spring contacts can land on whichever side happens to be up — there are no mirrored wiring tricks in the plug, it is simply symmetric. The mid-plate stiffener is what stops a thin tongue from bending.",
    connectsTo: "Bonded into the Type-C shell. Its pads route back to the controller through the board.",
  },
  "secure-element": {
    name: "Secure element",
    materialUse: "Moulded epoxy over a hardened die",
    summary: "Holds the encryption key that unlocks the flash.",
    detail:
      "A tiny processor whose whole job is to keep a secret and never hand it out. It is separate from the storage controller on purpose: if the two were the same chip, a bug in the storage firmware would be a bug in the lock.",
    connectsTo: "On the bus between the controller and the fingerprint sensor. Keyed per unit at the factory.",
  },
  "light-pipe": {
    name: "Light pipe",
    materialUse: "Cast acrylic, polished ends",
    summary: "Carries the indicator's light through the casing to a window.",
    detail:
      "An acrylic bar that reflects light down itself instead of letting it escape, with a turned-down foot sitting against the LED and a lens where it shows through the moulding. Without it the LED would just glow inside an opaque shell.",
    connectsTo: "Foot sits against the status LED. Lens pokes through a window in the casing.",
  },
  "slider-button": {
    name: "Slider thumb button",
    materialUse: "Injection-moulded ABS, same shot as the shell",
    summary: "The thumb pad that pushes the plug out and pulls it back in.",
    detail:
      "A ridged pad on a narrow neck. The neck passes through a slot in the upper casing, so the button stays captive at both ends of its travel and cannot be pulled off.",
    connectsTo: "Screwed onto the carriage through the slot in the upper casing.",
  },
  carriage: {
    name: "Slider carriage",
    materialUse: "Injection-moulded POM, low friction",
    summary: "The sled the board is mounted on, and the part that slides.",
    detail:
      "Acetal rather than ABS: the same material as a zip, chosen because it slides against plastic without wearing a groove in it. The board is held down on its seat ledges and butts against the front stop, so it can only go in one way.",
    connectsTo: "Runs in the guide rails of the lower casing. The button bolts to it and the board sits on it.",
  },
  spring: {
    name: "Return spring",
    materialUse: "Music wire, zinc plated",
    summary: "Pushes the plug out when you slide the button.",
    detail:
      "A compression spring is a spring because of its shape, not its material: a wire wound into a helix stores the push of a thumb and gives it back. The end coils are wound flat so they have something to sit on.",
    connectsTo: "Seated between the carriage and the moulded post at the front of the lower casing.",
  },
  pawl: {
    name: "Latch pawl",
    materialUse: "Injection-moulded POM, moulded in place",
    summary: "Clicks into a notch and holds the plug either out or in.",
    detail:
      "A leaf with a tooth on it and a thumb tab on the end. Two notches in the carriage is the entire latching system: one for extended, one for retracted, and a click you can hear at both.",
    connectsTo: "Pivots on a moulded boss in the lower casing. The tooth rides in the carriage notches.",
  },
  "tail-collar": {
    name: "Tail collar",
    materialUse: "Moulded with the body, same shot",
    summary: "The raised shoulder the Type-C plug comes out of.",
    detail:
      "A moulded boss standing proud of the tail, with the plug's own oval pressed through it. It is there for two reasons: it gives the shell a wall to sit in rather than a hole in a flat face, and it takes the sideways load when the plug is pushed into a port, so the shell cannot lever against the end plate.",
    connectsTo: "Part of the tail moulding. The Type-C shell is pressed through its bore.",
  },
  bezel: {
    name: "Front bezel",
    materialUse: "Injection-moulded ABS, 1.2 mm wall",
    summary: "Trims the opening the plug slides out through.",
    detail:
      "A ring with no floor, pressed into the front of the casing so the slot the plug travels through has a straight, hard edge. Without it the open end of a two-piece moulding would show its own seam.",
    connectsTo: "Presses into the front opening of both casing halves. The plug passes through it.",
  },
  "retaining-loop": {
    name: "Rotating retaining loop",
    materialUse: "Glass-filled nylon, moulded in one shot",
    summary: "Lets the drive hang on a ring and turn without the body turning with it.",
    detail:
      "Unlike a moulded tail eye, this loop is a separate part on a pin, so the whole drive can swing on a keyring and still lie flat. The loop is the first thing to crack on a drive that lives in a pocket.",
    connectsTo: "Hinged on the loop pin through the tail of the casing.",
  },
  "loop-pin": {
    name: "Loop pin",
    materialUse: "Nickel-plated brass",
    summary: "The hinge the retaining loop turns on.",
    detail:
      "A press-fit pin with a knurled end, driven into the moulding so it cannot fall out. It is the only metal-to-plastic bearing on the whole drive, and the parts wear each other oval over the years.",
    connectsTo: "Through the tail of the casing and the loop. Press fit at both ends.",
  },
  "outer-shell": {
    name: "Outer metal shell",
    materialUse: "Zinc alloy, satin blasted",
    summary: "A one-piece metal body with no seam anywhere along it.",
    detail:
      "A tube closed at the plug end and open at the tail, with a milled slot for the keyring and the plug formed into the same piece of metal. One piece means there is nothing to come unsnapped.",
    connectsTo: "The carrier slides into it from the back. The plug shell is pressed into the front of it.",
  },
  carrier: {
    name: "Inner plastic carrier",
    materialUse: "Injection-moulded PBT, ribs moulded in",
    summary: "Locates the board inside the metal tube so nothing rattles.",
    detail:
      "Metal bodies have no ribs of their own, so the carrier is the part that actually holds the board: a moulded trough with ribs that press the board flat and a stop at the far end so it cannot slide into the plug.",
    connectsTo: "Slides into the outer shell from the back. The board clips onto its seat.",
  },
  "end-plug": {
    name: "Rear end plug",
    materialUse: "Injection-moulded ABS, ultrasonic welded",
    summary: "Seals the back of the tube after the board goes in.",
    detail:
      "The last part on the line: the board and carrier are pushed in from the back and this cap closes the opening, welded or pressed so it cannot come out again without being destroyed.",
    connectsTo: "Presses into the open tail of the outer shell against the carrier.",
  },
  "sensor-bezel": {
    name: "Sensor bezel ring",
    materialUse: "Injection-moulded ABS with an elastomer land",
    summary: "Trims the sensor window and presses it down onto its gasket.",
    detail:
      "A trim ring, but a working part: it presses the sensor module down onto its elastomer gasket, and that gasket is what stops dust and fingerprints reaching the flex underneath. Real damage usually starts here, at a lifted corner.",
    connectsTo: "Presses into the window in the upper casing and bears on the sensor module.",
  },
  sensor: {
    name: "Fingerprint sensor module",
    materialUse: "Silicon die on a small carrier board",
    summary: "Reads your fingerprint and hands the match to the secure element.",
    detail:
      "A capacitive array, not a camera: the ridges of a finger change the capacitance of the plates under the glass, and the die turns that map into an image it can match. The die sits proud of its carrier so a finger lands on silicon rather than on plastic.",
    connectsTo: "Under the bezel ring, bonded to the flex. Data goes through the ZIF to the controller.",
  },
  flex: {
    name: "Flex cable (FPC)",
    materialUse: "Polyimide ribbon with rolled copper",
    summary: "The folded ribbon that wires the sensor to the main board.",
    detail:
      "Copper tracks laminated between two sheets of polyimide, which is why it can fold through a tight radius instead of needing a connector at both ends. The bends are the part that eventually breaks: flexing the same crease a few thousand times cracks the copper.",
    connectsTo: "Bonded to the sensor module at one end, clamped into the ZIF connector at the other.",
  },
  zif: {
    name: "ZIF connector",
    materialUse: "LCP body, gold-plated contacts",
    summary: "Clamps the flex onto the board without soldering it.",
    detail:
      "Zero insertion force: the ribbon slides in with the lid up and is pressed onto the contacts when the lid closes, so the flex is clamped rather than soldered. It is also the part a repair technician reseats first.",
    connectsTo: "Soldered to the main board. The flex is clamped under its hinged lid.",
  },
  "sliding-cover": {
    name: "Sliding USB cover",
    materialUse: "Injection-moulded ABS with a felt gasket",
    summary: "Slides over the plug instead of a cap that comes off.",
    detail:
      "A sleeve held captive on the body, so there is nothing to lose and nothing to put down. The felt or rubber gasket at its end is what actually keeps dust out, and it is what wears first.",
    connectsTo: "Rides on the body rails. Covers the plug shell when closed.",
  },
  "esd-diode": {
    name: "ESD protection diode",
    materialUse: "Silicon in a moulded package",
    summary: "Clamps the static strike you feel when you touch a metal plug.",
    detail:
      "An array of diodes that stays invisible until something goes wrong: a few thousand volts on the data lines are shorted to ground in nanoseconds, and the controller survives a shock it would otherwise die from.",
    connectsTo: "Across the Type-A data lines and ground, right behind the contact plate.",
  },
  "card-top": {
    name: "Top card skin",
    materialUse: "Printed polycarbonate, 0.4 mm",
    summary: "The face with the logo on it, and half the card's stiffness.",
    detail:
      "Printed before it is laminated, which is why a card's artwork is under the surface and cannot be rubbed off. It is also a structural part: two skins bonded to a spacer is what makes 0.6 mm of fibreglass and a package of silicon stiff enough to live in a wallet.",
    connectsTo: "Bonded to the frame spacer. Touches nothing electrical.",
  },
  "card-bottom": {
    name: "Bottom card skin",
    materialUse: "Polycarbonate, 0.4 mm",
    summary: "The plain face, and the other half of the sandwich.",
    detail:
      "Unprinted and slightly thinner than the top skin so the card lies flat on a table. It covers the back of the board, so the only thing between your wallet and the flash is a tenth of a millimetre of plastic.",
    connectsTo: "Bonded to the frame spacer on the reverse side.",
  },
  "frame-spacer": {
    name: "Frame spacer",
    materialUse: "Die-cut polyester sheet, 1.0 mm",
    summary: "Holds the skins apart and clears each component on the board.",
    detail:
      "A die-cut outline with a hole for every component, so the board sits in the middle of the card without a single part pressing against a skin. The cut-outs are the reason a card drive has more in common with a laminate than with a moulding.",
    connectsTo: "Sandwiched between the two skins, around the board.",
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
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 9 },
    pcb: { width: 12, thickness: USB_A_PLUG.tongueThickness },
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
    capacity: capacity(32, 2, "LGA-52", 1, 41),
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
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 9 },
    pcb: { width: 12, thickness: USB_A_PLUG.tongueThickness },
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
    capacity: capacity(128, 2, "BGA-100", 1, 43),
    copy: {
      nand: {
        summary: "Stores your files as trapped charge, stacked two dies deep.",
        detail:
          "Two dies stacked inside one package, wire-bonded to the same leads. Stacking is how a drive this small gets to 128 GB: the shell did not change, the silicon did.",
      },
      pcb: {
        summary: "A longer board to reach the extra package.",
        detail:
          "Same two-layer fibreglass as the 32 GB, cut 2 mm longer. That length is the only outward difference between the two models.",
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
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 4 },
    pcb: { width: 13, thickness: USB_A_PLUG.tongueThickness },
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
    capacity: capacity(16, 2, "TSOP-48", 1, 40),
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
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 9 },
    pcb: { width: 14, thickness: USB_A_PLUG.tongueThickness },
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
    capacity: capacity(64, 4, "LGA-52", 1, 44),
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
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 9 },
    pcb: { width: 14, thickness: USB_A_PLUG.tongueThickness },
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
    capacity: capacity(256, 4, "BGA-100", 2, 56),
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
  /* ---------------------------------------------------------------------- */
  /*  The drives past the classic body                                      */
  /* ---------------------------------------------------------------------- */
  {
    build: "cap",
    family: "cruzer",
    id: "cruzer-blade-16",
    maker: "SanDisk",
    label: "Cruzer Blade 16",
    colour: "gloss black with a red cap",
    bodyTint: "#111214",
    capTint: "#c2202c",
    pcbTint: "#1d5c3a",
    tagline: "A cap, a clip, a board and a strip of flash.",
    description:
      "A slim capped drive: two glossy halves, a cap with a spring clip inside it, and one TSOP package on the back of a green board. Nothing here is spare, and nothing here is expensive. This is a typical Cruzer Blade build, not a scan of one unit.",
    body: {
      kind: "capped",
      length: 40,
      width: 17.5,
      height: 7.6,
      wall: 0.9,
      corner: 4,
      material: "plasticShell",
    },
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 4 },
    pcb: { width: 13, thickness: USB_A_PLUG.tongueThickness },
    chips: { controller: "QFN-32", crystal: true, pins: 32 },
    passives: { caps: 6, resistors: 0 },
    optional: {
      cap: true,
      keyring: false,
      lanyardEye: true,
      led: true,
      writeProtect: false,
      swivel: false,
      capClip: true,
    },
    flashOnBack: true,
    capacity: capacity(16, 2, "TSOP-48", 1, 33),
    copy: {
      cap: {
        materialUse: "Moulded polycarbonate, gloss, 0.8 mm wall",
        summary: "A red cap that clicks on over the clip, and comes off when you pull.",
        detail:
          "Colour is the only thing that separates this cap from the black body, and the clip inside it is the only reason it stays on. Push it on and the clip snaps past the shell; after a few thousand pulls it does not snap any more.",
      },
      "cap-clip": {
        materialUse: "Spring steel strip, 0.3 mm, formed",
        summary: "The springy clip inside the cap that grips the plug shell.",
        detail:
          "Two arms stamped from one strip and bent to pinch the shell. It is pressed into a groove in the cap moulding, so it comes out with the cap — which is why a cap and a clip are always replaced together.",
      },
      pcb: {
        summary: "A short green board, with the flash on the back.",
        detail:
          "Two layers, 30 mm, and only one package on it: the flash goes on the back and the controller on the front so neither has to share its footprint. It is the cheapest board a 16 GB drive can ship on.",
      },
      nand: {
        summary: "One TSOP package on the back of the board.",
        detail:
          "Forty-eight leads down two long edges, soldered onto the reverse of the board. On a board this short the package takes most of the length, which is why the controller had to shrink instead.",
      },
      led: {
        summary: "An activity LED at the tail edge, clear of the flash.",
      },
    },
  },
  {
    build: "slide",
    family: "slide",
    id: "slide-retract-64",
    maker: "Generic",
    label: "Retractable push-slide 64",
    colour: "aluminium and ABS",
    bodyTint: "#1b1d21",
    accentTint: "#8d939c",
    pcbTint: "#152232",
    tagline: "No cap to lose: you push, and the plug comes out.",
    description:
      "A carriage, a coil spring and a pawl instead of a cap. The board rides the carriage, the spring pushes the plug out when the latch releases, and two notches hold it either out or in. This is a typical push-slide build, not a scan of one unit.",
    body: {
      kind: "slide",
      length: 44,
      width: 19,
      height: 11,
      wall: 1.1,
      // A push-slide is a pebble in the hand, not a box: the 19 mm body rounds
      // off at 4.2 mm, and the roof follows the same outline because it is cut
      // from the plan rather than built out of rectangles.
      corner: 4.2,
      material: "plasticBody",
    },
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 9 },
    pcb: { width: 14, thickness: USB_A_PLUG.tongueThickness },
    chips: { controller: "QFN-46", crystal: true, pins: 46 },
    passives: { caps: 8, resistors: 0 },
    optional: {
      cap: false,
      keyring: false,
      lanyardEye: true,
      led: true,
      writeProtect: false,
      swivel: false,
    },
    capacity: capacity(64, 4, "BGA-132", 1, 38),
    copy: {
      "body-upper": {
        summary: "The half with the slot the thumb button travels in.",
        detail:
          "Aluminium over ABS: the metal gives the drive its feel and its stiffness, the plastic underneath forms the slot and the switch gear. The button's slot is the only opening in it, and the button is captive in it.",
      },
      "body-lower": {
        materialUse: "Injection-moulded ABS with moulded guide rails",
        summary: "The half that carries the rails, the spring post and the latch.",
        detail:
          "Two rails run the length of it and the carriage slides in them. There is a post at the front the return spring seats on, and a moulded boss in the middle the pawl pivots on — no screws anywhere in the mechanism.",
      },
      "slider-button": {
        detail:
          "Ridges across the top are for a thumb, and the neck below them passes through the slot so the button can never be pulled off the carriage it is screwed to.",
      },
      carriage: {
        detail:
          "Acetal, the same family of plastic a zip is made of, because it slides against ABS without wearing a groove in it. The board sits on its ledges and butts against the front stop, so it can only go in one way.",
        connectsTo: "Runs in the rails of the lower casing. The button bolts to it, the board sits on it.",
      },
      spring: {
        summary: "Pushes the carriage out the moment the pawl lets go.",
        detail:
          "A helix of music wire with both ends wound flat so they have something to sit on. Push the button, the pawl trips, and this is what actually moves the plug — the button only holds it back.",
        connectsTo: "Seated on the post in the lower casing, pressed against the tail of the carriage.",
      },
      pawl: {
        summary: "The leaf that clicks into a notch and holds the plug out or in.",
        detail:
          "A tooth on a leaf with a thumb tab on the end. Two notches in the carriage and one tooth is the whole latching system, and the click it makes is the only feedback the mechanism gives you.",
      },
      bezel: {
        detail:
          "A ring with no floor, pressed into the front of the casing so the opening the plug slides through has a hard straight edge instead of the rim of a two-piece moulding.",
      },
      pcb: {
        summary: "A four-layer board that travels with the carriage.",
      },
    },
  },
  {
    build: "loop",
    family: "exodia",
    id: "exodia-32",
    maker: "Kingston",
    label: "DataTraveler Exodia 32",
    colour: "black and blue",
    bodyTint: "#15171b",
    capTint: "#1b4fa0",
    accentTint: "#1b4fa0",
    pcbTint: "#141c30",
    tagline: "A blue-black board, a loop on a pin, and a pipe for the light.",
    description:
      "A capped drive with a rotating loop at the tail and a clear pipe carrying the indicator's light out through the casing. The board is blue-black, which is what tells it apart from the green boards around it. This is a typical DataTraveler Exodia build, not a scan of one unit.",
    body: {
      kind: "capped",
      length: 44,
      width: 21,
      height: 10,
      wall: 1,
      corner: 3.4,
      material: "plasticBody",
    },
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 9 },
    pcb: { width: 14, thickness: USB_A_PLUG.tongueThickness },
    chips: { controller: "QFN-32", crystal: true, pins: 32 },
    passives: { caps: 0, resistors: 0 },
    optional: {
      cap: true,
      keyring: false,
      lanyardEye: false,
      led: true,
      writeProtect: false,
      swivel: false,
      capClip: true,
      retainingLoop: true,
      lightPipe: true,
    },
    capacity: capacity(32, 2, "TSOP-48", 1, 36),
    copy: {
      cap: {
        materialUse: "Moulded ABS, blue, 0.8 mm wall",
        summary: "A blue cap held on by a spring, not by friction.",
      },
      "cap-clip": {
        name: "Cap clip spring",
        materialUse: "Spring steel strip, formed and heat treated",
        summary: "A formed clip that clamps the cap onto the plug shell.",
        detail:
          "Two arms pressed out of one strip, so spring steel holds the cap as well on its thousandth pull as on its first. A friction cap works by size alone and stops gripping as soon as it wears a little.",
      },
      "retaining-loop": {
        detail:
          "A separate moulding, not a moulded eye, so the drive can swing on a ring and still lie flat on a table. It turns on its own pin, and the pin is what wears first.",
      },
      "loop-pin": {
        summary: "The hinge the loop turns on, press fit so it cannot fall out.",
      },
      "light-pipe": {
        detail:
          "It gathers the LED's light at one end and lets it out at a window in the casing, which is the only way an indicator works inside an opaque shell. The bends are polished, because light that escapes at a bend never reaches the window.",
      },
      pcb: {
        summary: "A blue-black two-layer board, not the usual green.",
        detail:
          "The mask colour is cosmetic and it is also a tell: this is the same two-layer fibreglass as everything else in the bracket, coated blue-black instead of green. Thirty-three millimetres, one flash package on the front.",
      },
      led: {
        summary: "A single-colour activity LED under the pipe's foot.",
      },
    },
  },
  {
    build: "sleeve",
    family: "bar",
    id: "bar-plus-64",
    maker: "Samsung",
    label: "BAR Plus 64",
    colour: "gunmetal zinc alloy",
    bodyTint: "#5f646c",
    pcbTint: "#131518",
    tagline: "One tube of metal, no seam anywhere along it.",
    description:
      "A one-piece metal body: a tube closed at the plug end and open at the tail, with a milled slot and a bar for a keyring. The board slides in from the back on its carrier and the end plug closes it. This is a typical BAR Plus build, not a scan of one unit.",
    body: {
      kind: "sleeve",
      length: 40,
      width: 16,
      height: 9,
      wall: 0.9,
      corner: 3,
      material: "metalShell",
    },
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 9 },
    // Narrow inside a 14.2 mm tube: the carrier's rails need the margin, and a
    // 152-ball package still fits on 12 mm.
    pcb: { width: 12, thickness: USB_A_PLUG.tongueThickness },
    chips: { controller: "QFN-32", crystal: true, pins: 32 },
    passives: { caps: 0, resistors: 0 },
    optional: {
      cap: false,
      keyring: true,
      lanyardEye: false,
      led: false,
      writeProtect: false,
      swivel: false,
    },
    capacity: capacity(64, 2, "BGA-152", 1, 38),
    copy: {
      "outer-shell": {
        detail:
          "A tube with a milled slot in the tail and the plug's profile formed into the front of the same piece. No seam means nothing to come unsnapped, and no snap means nothing to rattle — which is why a metal-bodied drive outlives a moulded one.",
      },
      carrier: {
        detail:
          "Metal gives a body no ribs of its own, so the carrier is what actually holds the board: a moulded trough with ribs that press it flat and a stop at the far end so it cannot slide forwards into the plug.",
      },
      "end-plug": {
        detail:
          "The last thing on the line. Board and carrier in from the back, then this closes the opening and is welded or pressed so it cannot come out again without being destroyed.",
      },
      keyring: {
        name: "Keyring bar",
        materialUse: "Stainless bar, 2.2 mm, through the milled slot",
        summary: "A bar through the tail slot, so the drive hangs on a ring.",
        detail:
          "Not a split ring and not a moulded eye: a bar pressed through the milled slot in the shell. The bar is the wear part, and the slot in the metal is what stops it pulling out.",
      },
      nand: {
        summary: "One ball-grid package, soldered by its underside.",
        detail:
          "A 152-ball package has no leads at all: it sits on a grid of solder balls on the board, which is why a metal body can be this slim. Once it is on, the joints cannot be inspected without an X-ray.",
      },
      crystal: {
        summary: "The clock, between the controller and the flash.",
      },
    },
  },
  {
    build: "dual",
    family: "dual",
    id: "dual-drive-64",
    maker: "SanDisk",
    label: "Ultra Dual Drive 64",
    colour: "matte black with steel plugs",
    /*
     * The Go version of this drive is a black plastic bar with two steel plugs,
     * not an all-metal body. That split is most of why it reads as a product
     * rather than a slab of sheet: the connectors are the only bright parts and
     * the casing around them recedes.
     */
    bodyTint: "#191b1f",
    accentTint: "#33373d",
    pcbTint: "#2b1747",
    tagline: "One board, two connectors, either end of the same shell.",
    description:
      "A Type-A plug on one end and a Type-C plug on the other, both wired to the same controller and both standing out of opposed ends of the same black shell. A four-layer board carries both connector layouts. This is a typical Ultra Dual Drive build, not a scan of one unit.",
    body: {
      kind: "dual",
      /*
       * A soft-cornered box, not a stadium. A 3.4 mm corner on a 6.9 mm-high
       * body is half its height: the section became a half-round tube, the flat
       * sides vanished, and the Type-A plug's own square shoulders then poked
       * out past the curve and read as wider than the drive. 1.8 mm keeps the
       * edges eased and the faces flat, which is what the case is.
       */
      length: 26,
      width: 12.8,
      height: 7.8,
      wall: 0.8,
      corner: 1.8,
      material: "plasticBody",
    },
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 9 },
    // A tenth of a millimetre of clearance to each of the frame's inner walls,
    // so the board's edges cannot share a plane with them and shimmer.
    pcb: { width: 11, thickness: USB_A_PLUG.tongueThickness },
    chips: { controller: "QFN-32", crystal: true, pins: 32 },
    passives: { caps: 6, resistors: 2 },
    optional: {
      cap: false,
      keyring: false,
      lanyardEye: false,
      led: false,
      writeProtect: false,
      swivel: false,
      esd: true,
    },
    capacity: capacity(64, 4, "BGA-132", 1, 36),
    copy: {
      "outer-shell": {
        name: "Body shell",
        materialUse: "Moulded polycarbonate, 0.9 mm wall",
        summary: "The black shell that holds a plug at each end.",
        detail:
          "One moulding with a bore right through it, which is what lets a single board run from one connector to the other. A steel collar is pressed into the nose for the Type-A plug and a steel plate is bonded into the tail for the Type-C plug, because polycarbonate alone will not hold either of them straight for ten thousand insertions.",
      },
      carriage: {
        name: "Plastic inner spacer",
        materialUse: "Injection-moulded ABS, 1.1 mm wall",
        summary: "Fills the space between the board and the frame.",
        detail:
          "A frame this thin has nothing to hold a board, so the spacer is what does it: ribs and ledges that press the board flat and stop it rocking inside a metal sleeve that cannot be moulded with features of its own.",
      },
      "usb-c-shell": {
        summary: "An oval shell, which is what lets the plug go either way up.",
        detail:
          "Pressed through the frame's tail plate and standing proud of it, so the back of the drive is a port rather than a cap: an 8.25 × 2.4 mm stadium tube with a rolled lip at the mouth and the tongue set back inside it.",
      },
      "usb-c-tongue": {
        summary: "Twelve pads on each face, wired back through the board.",
        detail:
          "A full 24-pin tongue: twelve contacts up and twelve down, so whichever way the plug goes in, the port finds a set. The mid-plate between the two rows is a stiffener, not a signal layer.",
      },
      "esd-diode": {
        detail:
          "It sits within a centimetre of the Type-A contacts on purpose: the closer a clamp is to the connector, the less of the strike gets past it.",
      },
      resistors: {
        name: "CC resistors",
        summary: "Tell the Type-C port that this is a device, not a supply.",
        detail:
          "Two 5.1 kΩ resistors, one per CC line, and nothing else in the Type-C specification is more important at this end: without them a charger does not know what it is looking at and supplies nothing.",
      },
      pcb: {
        summary: "A four-layer board with a connector on each end.",
        detail:
          "Thirty-six millimetres, purple-black mask, Type-A pads at one end and a Type-C tongue at the other. The inner layers are ground and power, which is what a board carrying two connector standards and a radio-frequency-sensitive clock needs.",
      },
    },
  },
  {
    build: "biometric",
    family: "fingerprint",
    id: "fingerprint-64",
    maker: "Generic",
    label: "Fingerprint drive 64",
    colour: "matte black with a silver ring",
    bodyTint: "#15161a",
    accentTint: "#c3c8ce",
    pcbTint: "#10201c",
    tagline: "A sensor on a folded ribbon, and a lock that never leaves the drive.",
    description:
      "Two boards and a ribbon: a main board with the storage on it and a small sensor module above it, joined by a folded flex and a zero-insertion-force connector. A secure element holds the key, so the fingerprint never has to be stored anywhere else. This is a typical biometric drive build, not a scan of one unit.",
    body: {
      kind: "biometric",
      length: 46,
      width: 20,
      height: 11,
      wall: 1,
      corner: 3,
      material: "plasticBody",
    },
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 9 },
    pcb: { width: 18, thickness: USB_A_PLUG.tongueThickness },
    chips: { controller: "QFN-32", crystal: true, pins: 32 },
    passives: { caps: 8, resistors: 0 },
    optional: {
      cap: false,
      keyring: false,
      lanyardEye: true,
      led: true,
      writeProtect: false,
      swivel: false,
      slidingCover: true,
      secureElement: true,
      lightPipe: true,
    },
    capacity: capacity(64, 4, "BGA-100", 1, 45),
    copy: {
      "body-upper": {
        summary: "The half with the sensor window in it.",
        detail:
          "A moulded well for the sensor, with the flange the bezel ring presses into. It is the only casing on the site with a window that is not an opening for a plug: the sensor's glass stands in the ring's own plane, level with the roof, so a finger runs onto it without finding an edge.",
      },
      "sensor-bezel": {
        detail:
          "It presses the sensor module down onto its elastomer gasket, and that gasket is what stops dust reaching the flex underneath. A lifted corner here is the usual start of a failed sensor.",
      },
      sensor: {
        detail:
          "A capacitive array rather than a camera: the ridges of a finger change the capacitance of the plates under the glass, and the die turns that map into an image to match. The die is mounted proud of its carrier so a finger lands on silicon.",
      },
      flex: {
        summary: "A folded ribbon, one end bonded to the sensor, the other clamped.",
        detail:
          "Copper tracks laminated between two sheets of polyimide, which is why it can fold through a radius this tight without a connector at either end. The crease is the part that fails: flex it enough times and the copper cracks where the bend is.",
      },
      zif: {
        detail:
          "Zero insertion force means the ribbon slides in with the lid up and is pressed onto the contacts when the lid closes, so the flex is clamped and never soldered. It is also the first thing a technician reseats.",
      },
      "sliding-cover": {
        detail:
          "A sleeve held captive on the body, so there is nothing to lose and nothing to put down. The gasket at its end keeps the dust out, and it is the gasket that wears first.",
      },
      "secure-element": {
        detail:
          "A processor whose whole job is to keep one secret and never hand it out. It is separate from the storage controller on purpose: if the two were the same chip, a bug in the flash firmware would be a bug in the lock.",
      },
      led: {
        summary: "A two-colour LED: blue for locked, red for refused.",
      },
      "light-pipe": {
        summary: "Carries both colours of the indicator up to the window.",
      },
      pcb: {
        summary: "A 45 mm four-layer board, with a socket for the sensor ribbon.",
        detail:
          "The main board carries everything except the sensor: controller, flash, secure element and the ZIF the ribbon clamps into. Four layers because a secure element wants its own ground return and a crystal wants to be kept away from the data bus.",
      },
    },
  },
  {
    build: "card",
    family: "card",
    id: "card-flat-16",
    maker: "Generic",
    label: "Credit-card drive 16",
    colour: "printed polycarbonate",
    bodyTint: "#1e2836",
    accentTint: "#3a4553",
    pcbTint: "#1b5c3a",
    tagline: "Two printed skins, one board, and a tab for the port.",
    description:
      "A drive the size and thickness of a bank card: two printed skins, a die-cut spacer with a window in it, and a strip of fibreglass with a contact tab. The flash and the controller are bare dies sealed under epoxy, because nothing else fits in 2.2 mm. This is a typical card-drive build, not a scan of one unit.",
    body: {
      kind: "card",
      length: 71,
      width: 54,
      height: 2.2,
      wall: 0.4,
      corner: 3.2,
      material: "plasticBody",
    },
    plug: { length: USB_A_PLUG.length, height: USB_A_PLUG.height, width: USB_A_PLUG.width, contacts: 4 },
    pcb: { width: 30, thickness: 0.6 },
    chips: { controller: "COB", crystal: true, pins: 0 },
    passives: { caps: 4, resistors: 0 },
    optional: {
      cap: false,
      keyring: false,
      lanyardEye: false,
      led: false,
      writeProtect: false,
      swivel: false,
    },
    capacity: capacity(16, 2, "COB", 1, 50),
    copy: {
      "card-top": {
        detail:
          "Printed before lamination, which is why the artwork sits under the surface and cannot be rubbed off. It is also structural: two skins bonded over a spacer is what makes a 0.6 mm board stiff enough to live in a wallet.",
      },
      "card-bottom": {
        detail:
          "Plain and slightly thinner than the printed face so the card lies flat on a table. Between your wallet and the flash there is a tenth of a millimetre of plastic and nothing else.",
      },
      "frame-spacer": {
        detail:
          "A die-cut outline with a window for the board and its components, so nothing presses on a skin. The cut-outs are closer to laminate engineering than to moulding, which is exactly what a card drive is.",
      },
      pcb: {
        summary: "A flat strip of fibreglass with a contact tab at one edge.",
        detail:
          "Fifty millimetres long, 0.6 mm thick, with the gold fingers plated onto a tab that extends past the card's short edge. The metal contacts you plug in are the board itself, not a shell over it.",
      },
      "contact-plate": {
        name: "USB Type-A tab contacts",
        materialUse: "Gold flash over nickel over copper",
        summary: "Four pads on the tab that slides into the port.",
        detail:
          "There is no shell and no tongue: the tab is the board, thinned and chamfered so it enters a port. Gold does not oxidise, which is the only reason a tab this thin survives thousands of insertions.",
      },
      nand: {
        materialUse: "Bare die under an epoxy dome",
        summary: "Chip-on-board: the die glued straight to the board and sealed.",
        detail:
          "No package, no leads, no solder joints to inspect: the die is bonded to the board and covered in a blob of epoxy, with fine wires running from the die out to the pads. It is how a card gets 2.2 mm thick and it is impossible to repair.",
      },
      controller: {
        materialUse: "Bare die under an epoxy dome",
        summary: "The controller, also chip-on-board.",
        detail:
          "The same trick as the flash: the die is placed, wire-bonded and potted in place. Under X-ray the bond wires are the only thing that shows where the die ends and the board begins.",
      },
      caps: {
        name: "Rim decoupling capacitors",
        summary: "Four small caps around the rim of the board.",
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
 * of one, so the parts touch in the places a real drive touches: the two
 * moulding halves meet exactly at the seam plane and a weld lip joins them, the
 * folded plug shell is pressed a millimetre and a half into the nose it enters,
 * a friction cap grips five millimetres of the shell it covers, and the moulded
 * lanyard eye is part of the same wall it is moulded into. Nothing floats until
 * the explode begins, and the explode then moves the whole lot apart.
 *
 * The halves used to overlap by a tenth of a millimetre instead, which left
 * both outer walls in the same plane along that band and made the seam shimmer
 * on every drive in the library.
 */
/** Wall of the folded plug shell. Three tenths is a real one. */
const SHELL_WALL = 0.3;
/** A cap's wall. One millimetre of polycarbonate is what a real cap has. */
const CAP_WALL = 1;
/** The cap's inner cavity is the plug plus this much clearance, per side. */
const CAP_CLEARANCE = 0.1;
/**
 * How far the board's mid-plane runs below the axis of the plug it feeds.
 *
 * A Type-A tongue is not centred in its shell: it stands on the floor of the
 * sleeve with the port's own tongue coming down into the gap above it. The board
 * therefore runs low through the housing, and every package soldered to it goes
 * down with it, or the tongue would be in the middle of the plug where no port
 * could mate with it.
 */
const TONGUE_DROP = USB_A_PLUG_TONGUE_DROP;
/**
 * How far a push-slide stands out in its assembled state. A retractable drive is
 * shown open: the carriage, the board and the plug are all this far forward of
 * the layout the fixed-body drives use, and the explode carries them on from
 * there.
 */
const SLIDE_EXTENSION = 8;
/**
 * The clip seat in a cap's roof: the clip is pressed against the inside of the
 * top wall, in a recess cut back into it, so nothing stands above the cap.
 */
const CAP_CLIP_SEAT = { length: 7, width: 9, depth: 0.7 };
/** The slot through what is left of that roof, so the clip shows through it. */
const CAP_CLIP_WINDOW = { length: 6, width: 1 };
/** A clip that fits inside the cap and presses up into its roof recess. */
const CAP_CLIP_SIZE: [number, number, number] = [6, 0.6, 8];
/**
 * Where that clip sits: clear of the plug's own top surface, its pressed dimples
 * and the flange at the back of the sleeve, and low enough that it stays under
 * the cap's outer face. The recess it lives in runs from the cavity roof up into
 * the top wall.
 */
const CAP_CLIP_Y = USB_A_PLUG.height / 2 + 0.15 + CAP_CLIP_SIZE[1] / 2;
/** Diameter of the moulded lanyard eye, so it can be placed without biting. */
const EYE_RADIUS = 3.4;
/** Clearance between neighbouring parts that are not meant to touch. */
const CLEARANCE = 0.1;
/**
 * The slot in the nose wall the board leaves through. A millimetre over the
 * tongue's own width and under the plug's bore, so the board passes and the
 * opening does not read as a window into the casing.
 */
const NOSE_SLOT = {
  centre: TONGUE_DROP,
  height: 1.7,
  width: USB_A_PLUG.tongueWidth + 0.3,
} as const;
/**
 * How far behind the casing's nose a soldered part may start, in millimetres.
 * The plug shell bites 1.5 mm into the nose and the collar plate follows it, so
 * a chip closer than this sits inside the plug — which is exactly what could be
 * seen down the bore of a drive before this clearance existed.
 */
const NOSE_CLEARANCE = 3;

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
  /** The tongue in the board's own geometry: past the casing's nose wall too. */
  boardTongue: number;
}

function layout(config: PendriveConfig): Layout {
  const { body, plug, capacity: cap } = config;
  const eyeLength = config.optional.keyring || config.optional.lanyardEye ? 7 : 0;
  // The cap covers the whole plug: a 1 mm closed end plus the plug's own
  // length. It butts the nose of the body instead of growing through it.
  const capLength = config.optional.cap ? plug.length + CAP_WALL : 0;
  const totalLength = plug.length + body.length + eyeLength;

  const front = -totalLength / 2;
  const bodyFront = front + plug.length;
  const bodyCentre = bodyFront + body.length / 2;

  // The board's tongue stops half a millimetre short of the mouth of the shell
  // and runs the whole way back through it. The shell is a hollow tube over
  // this end of the board; there is no separate contact block in the plug.
  const boardFront = front + USB_A_PLUG.tongueSetback;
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
    // The sleeve itself is the plug's own length, plus the bite that sits
    // inside the moulding: the flange at the back of the shell disappears
    // through the casing's opening, so no joint is visible from outside.
    shellLength: plug.length + 1.5,
    tongueLength: plug.length - USB_A_PLUG.tongueSetback,
    /*
     * The tongue's length is where the components may start; the board itself
     * stays narrow for another couple of millimetres so the step out to its full
     * width happens inside the closed part of the casing. A board that widened
     * at the nose put its shoulders in the air in front of the moulding — the
     * sliver of board seen around the plug on every drive whose board is wider
     * than its shell.
     */
    boardTongue:
      plug.length -
      USB_A_PLUG.tongueSetback +
      Math.min(1.2, Math.max(1, body.wall)) +
      2,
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
    case "BGA-132":
      return [11 * scale, 0.95, Math.min(11 * scale, fits)] as const;
    case "BGA-152":
      return [13 * scale, 1.0, Math.min(11.5 * scale, fits)] as const;
    // A die-encapsulated part has no package at all: the dimensions are the
    // blob, which is why a card drive can be 2.2 mm thick.
    case "COB":
      return [8 * scale, 1.1, Math.min(7 * scale, fits)] as const;
  }
}

/** The terminals each package type is actually soldered by. */
const LEGS: Record<CapacitySpec["nandPackage"], "gullwing" | "bga" | "none"> = {
  "TSOP-48": "gullwing",
  "LGA-52": "bga",
  "BGA-100": "bga",
  "BGA-132": "bga",
  "BGA-152": "bga",
  COB: "none",
};

/** Terminal count, where the package has terminals to count. */
function nandPinsFor(nandPackage: CapacitySpec["nandPackage"]): number {
  switch (nandPackage) {
    case "TSOP-48":
      return 48;
    case "LGA-52":
      return 52;
    case "BGA-100":
      return 100;
    case "BGA-132":
      return 132;
    case "BGA-152":
      return 152;
    case "COB":
      return 0;
  }
}

/* -------------------------------------------------------------------------- */
/*  Markings                                                                  */
/* -------------------------------------------------------------------------- */

/** The controller each family is actually built around, as it is stamped. */
const CONTROLLER_CODE: Record<PendriveFamily, string> = {
  kingston: "DT-USB3",
  ultrafit: "SDC-2A",
  alcor: "AU6989SN",
  phison: "PS2251-09",
  cruzer: "SDCZ410-CT",
  exodia: "DTX-USB3",
  bar: "BAR-CTLR-1",
  slide: "SLD-CTRL-2",
  dual: "SDDD3-CTRL",
  fingerprint: "BIO-CTRL-1",
  card: "CARD-CTRL",
};

/** The flash each package type is sold as, and who makes it. */
const NAND_CODE: Record<CapacitySpec["nandPackage"], { maker: string; part: string }> = {
  "TSOP-48": { maker: "KIOXIA", part: "TC58NVG2S0H" },
  "LGA-52": { maker: "MICRON", part: "MT29F64G08" },
  "BGA-100": { maker: "SANDISK", part: "SDTNRGAMA" },
  "BGA-132": { maker: "MICRON", part: "MT29F512G08" },
  "BGA-152": { maker: "SAMSUNG", part: "KLM8G1GETF" },
  COB: { maker: "KIOXIA", part: "COB-16G-DIE" },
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
    case "endCap":
      return `${mm(shape.size[0])} × ${mm(shape.thickness)} × ${mm(shape.size[1])}`;
    case "cluster":
      return `${shape.count} × ${shape.body === "mlcc" ? "0402/0603 MLCC" : "0402, 0.1 W"}`;
    case "spring":
      return `Ø ${mm(shape.radius * 2)} × ${mm(shape.height)} mm, ${mm(shape.wire)} mm wire`;
    case "sliderButton":
    case "carriage":
    case "pawl":
    case "sensor":
    case "connector":
    case "clip":
    case "lightPipe":
      return shape.size.map(mm).join(" × ");
    case "bezel":
      return `${mm(shape.width)} × ${mm(shape.height)} × ${mm(shape.depth)}`;
    case "ring":
      return `${mm(shape.size[0])} × ${mm(shape.thickness)} × ${mm(shape.size[1])}`;
    case "cShell":
      return `${mm(shape.length)} × ${mm(shape.height)} × ${mm(shape.width)}`;
    case "cTongue":
      return `${shape.contacts} × ${mm(shape.length)} × ${mm(shape.width)} mm`;
    case "flex":
      return `${mm(shape.length)} × ${mm(shape.width)} mm ribbon`;
    case "cob":
      return `${mm(shape.size[0])} × ${mm(shape.size[1])} mm, ${mm(shape.height)} mm dome`;
    case "cardFrame":
      return `${mm(shape.size[0])} × ${mm(shape.thickness)} × ${mm(shape.size[1])}`;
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
      return `Steel · ${size} mm, stamped`;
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
    case "cap-clip":
      return shape.kind === "clip"
        ? `Spring steel · ${size} mm, ${shape.arms} arms`
        : `Music wire · ${size}`;
    case "usb-c-shell":
      return `Steel · ${size} mm, 0.25 mm folded`;
    case "usb-c-tongue":
      return `Gold on polyimide · ${size}, 24-pin`;
    case "secure-element":
      return `SOIC-8 · ${size} mm, hardened die`;
    case "light-pipe":
      return `Acrylic · ${size} mm, polished ends`;
    case "slider-button":
      return `ABS · ${size} mm, moulded`;
    case "carriage":
      return `POM · ${size} mm, low friction`;
    case "spring":
      return `Music wire · ${size}, closed ends`;
    case "pawl":
      return `POM · ${size} mm, moulded in place`;
    case "bezel":
      return `ABS · ${size} mm, ${mm(shape.kind === "bezel" ? shape.wall : 1)} mm wall`;
    case "tail-collar":
      return `ABS/PC · ${size} mm, raised`;
    case "retaining-loop":
      return `Glass-filled nylon · ${size}`;
    case "sensor-bezel":
      return `ABS · ${size} mm, gasket land`;
    case "loop-pin":
      return `Brass · ${size}`;
    case "outer-shell":
      return `${body.material === "metalShell" ? "Zinc alloy" : "ABS/PC"} · ${size} mm, one piece`;
    case "carrier":
      return `PBT · ${size} mm, ribbed`;
    case "end-plug":
      return `ABS · ${size} mm, welded`;
    case "sensor":
      return `Capacitive · ${size} mm, ${shape.kind === "sensor" ? mm(shape.die) : 8} mm die`;
    case "flex":
      return `Polyimide FPC · ${size}`;
    case "zif":
      return `${shape.kind === "connector" ? shape.contacts : 8} contacts · ${size} mm`;
    case "sliding-cover":
      return `ABS · ${size} mm, felt gasket`;
    case "esd-diode":
      return `SOD-323 · ${size} mm`;
    case "card-top":
      return `Printed PC · ${size} mm`;
    case "card-bottom":
      return `PC · ${size} mm`;
    case "frame-spacer":
      return `Polyester · ${size} mm, die-cut`;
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
  const tongueEnd = dims.boardFront + dims.tongueLength + NOSE_CLEARANCE;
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
      // What goes wrong, shared per role: the fault text is knowledge about the
      // part, not a property of one drive.
      ...DRIVE_FAULTS[role],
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
  let controllerX = tongueEnd + 3.5;
  let crystalX = controllerX + 6.5;
  let queueStart = config.chips.crystal ? crystalX + 3.6 : controllerX + 5.5;
  const [nandLength, nandHeight, nandWidth] = nandSize(config);
  // A package may not reach into the plug opening: the shell's inner wall is
  // the hard stop, so the whole queue steps back by whatever it overhangs.
  const overhang = dims.bodyFront + 3.7 - controllerX;
  if (overhang > 0) {
    controllerX += overhang;
    crystalX += overhang;
    queueStart += overhang;
  }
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
  // The two passive groups sit on opposite edges of the board, beside the
  // controller. Stacking them in one strip put the resistors inside the caps.
  const capZ = -(pcbHalf - 1.3);
  const resistorZ = pcbHalf - 1.3;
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
        z: (role === "cap" ? capZ : resistorZ) + dz,
        length: body[0],
        width: body[1],
        side: "front",
        designator: `${prefix}${i + 1}`,
      });
    });
  };
  addPassives("cap", config.passives.caps, capSpread, controllerX, "C", [0.9, 0.5]);
  addPassives("resistor", config.passives.resistors, resistorSpread, controllerX, "R", [1, 0.55]);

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
    TONGUE_DROP +
    (flashSide === "back"
      ? -pcb.thickness / 2 - nandHeight / 2 - 0.04
      : pcb.thickness / 2 + nandHeight / 2 + 0.04);

  const halfHeight = body.height / 2;
  /*
   * Each half is exactly half the body. The extra tenth of a millimetre of
   * overlap put the upper half's outer wall and the lower half's in the same
   * place over a band along the seam, and the two surfaces fought for the same
   * depth as the drive turned; the weld lip is what closes the joint.
   */
  const trayHeight = halfHeight;

  /* ---- outer surfaces first, then everything the casing hides ------------ */
  if (config.optional.cap) {
    // A friction cap grips the shell rather than sitting in front of it, which
    // is why it clicks when you push it on.
    push(
      "cap",
      "cap",
      // The open end stops a tenth of a millimetre short of the nose, so the
      // cap covers the whole plug without growing through the body wall.
      [dims.bodyFront - CLEARANCE - dims.capLength / 2, 0, 0],
      [-40, 0, 0],
      {
        kind: "tube",
        size:      [dims.capLength,
          plug.height + 2 * (CAP_WALL + CAP_CLEARANCE),
          plug.width + 2 * (CAP_WALL + CAP_CLEARANCE),
        ],
        wall: CAP_WALL,
        open: "+x",
        ribs: true,
        bumps: true,
        // The clip lives inside the cap, in a recess under its top wall.
        ...(config.optional.capClip ? { clipSeat: CAP_CLIP_SEAT, window: CAP_CLIP_WINDOW } : {}),
      },
      config.clear ? "plasticFrost" : "plasticShell",
    );
  }

  if (config.optional.swivel) {
    // The arm is the cap: one piece of steel that swings clear of the plug and
    // cannot be lost. It stops at the nose instead of running under the casing,
    // and its flanges stand wide enough of the shell to leave the plug free.
    const armLength = plug.length + 2.4;
    const armThickness = 2.2;
    const armRear = dims.bodyFront - CLEARANCE;
    push(
      "swivel-arm",
      "swivel-arm",
      [armRear - armLength / 2, plug.height / 2 + armThickness / 2 + 0.65, 0],
      [-20, 24, 0],
      {
        kind: "swivelArm",
        size: [armLength, plug.width + 4.8],
        thickness: armThickness,
        // The rivet's hole, in the arm's own frame: the pin below and the arm
        // above are the same joint, and the ring of daylight around it is the
        // hinge gap.
        pivot: armLength / 2 - 2.2,
        hole: 1.7,
        // A flat arm: it lies over the plug as the cap does. A bracket folded
        // down the sides would bury itself in the shell.
        fold: 0,
        detent: true,
      },
      "steelBrushed",
    );
    push(
      "pivot",
      "pivot",
      [armRear - 2.2, plug.height / 2 + armThickness / 2 + 1.25, 0],
      [-10, 18, -16],
      { kind: "cylinder", radius: 1.4, height: 4, axis: "z" },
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
  const shellMaterial: MaterialId = config.clear ? "plasticFrost" : body.material;
  push(
    "body-upper",
    "body-upper",
    [dims.bodyCentre, halfHeight - trayHeight / 2, 0],
    [0, 34, 0],
    {
      kind: "tray",
      size: [body.length, body.width],
      height: trayHeight,
      wall: Math.min(1.2, Math.max(1, body.wall)),
      corner: body.corner,
      open: "down",
      seatWidth: pcb.width,
      ribs: true,
      clips: config.optional.swivel ? 0 : 4,
      weld: true,
      plugExit: { height: plug.height, width: plug.width },
      noseSlot: NOSE_SLOT,
    },
    shellMaterial,
  );
  push(
    "body-lower",
    "body-lower",
    [dims.bodyCentre, trayHeight / 2 - halfHeight, 0],
    [0, -34, 0],
    {
      kind: "tray",
      size: [body.length, body.width],
      height: trayHeight,
      wall: Math.min(1.2, Math.max(1, body.wall)),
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
      noseSlot: NOSE_SLOT,
    },
    shellMaterial,
  );

  if (config.optional.keyring) {
    push(
      "keyring",
      "keyring",
      [dims.tail + EYE_RADIUS * 2 + 2.4, 0, 0],
      [30, 0, 0],
      { kind: "torus", radius: 3.4, tube: 1.1 },
      "metalShell",
    );
  }
  if (config.optional.lanyardEye) {
    /*
     * Bedded 1.4 mm into the tail rather than butted against it. A washer whose
     * rim only reaches the moulding touches it along a line, so from above it
     * reads as a black ring balanced on the back of the drive — the thing the
     * Exodia's loop had wrong too. The near arc of the eye is inside the tail
     * here, so it is held along an arc and the two surfaces cannot be coplanar.
     */
    push(
      "lanyard-eye",
      "lanyard-eye",
      [dims.tail + EYE_RADIUS - 1.4, 0, 0],
      [16, 0, 0],
      { kind: "cylinder", radius: EYE_RADIUS, height: body.wall + 1.6, axis: "y", hole: 1.7 },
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
    [-26, 0, 0],
    usbAPlugShell(dims.shellLength),
    "metalShell",
  );    push(
      "pcb",
      "pcb",
      [dims.boardCentre, TONGUE_DROP, 0],
      [20, 0, 0],
    {
        kind: "board",
        length: cap.pcbLength,
        width: pcb.width,
        tongue: dims.boardTongue,
        // Thickness and tongue width are the plug's own: a 1.0 mm tongue in a
        // 12.0 mm bore, from the one shared definition.
        ...usbAPlugTongue(),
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
    // Printed on the TOP of the board's tongue, inside the shell: a 0.1 mm
    // gold layer at the tongue's front end, not a moulded block hanging from
    // the roof.
    [
      dims.boardFront + USB_A_PLUG.contactLength / 2,
      TONGUE_DROP + USB_A_PLUG.tongueThickness / 2 + 0.05,
      0,
    ],
    [20, 8, 0],
    usbAPlugContacts(plug.contacts),
    "gold",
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
    [controllerX, TONGUE_DROP + pcb.thickness / 2 + 0.55, 0],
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
      [crystalX, TONGUE_DROP + pcb.thickness / 2 + 0.4, 0],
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
    [controllerX, TONGUE_DROP + pcb.thickness / 2 + 0.32, capZ],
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
    [controllerX, TONGUE_DROP + pcb.thickness / 2 + 0.33, resistorZ],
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
      [lastFlashBack + 2.2, TONGUE_DROP + pcb.thickness / 2 + 0.4, 0],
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
/*  The later drives                                                          */
/* -------------------------------------------------------------------------- */

/*
 * The seven drives below do not share one construction, so they do not share
 * one builder. What they do share is everything that makes a part a part: the
 * same config schema, the same derived layout, the same generated board plan,
 * the same spec lines read back off the geometry, and the same teardown
 * numbering. Where a drive has a mechanism the classic body has no place for —
 * a slider, a tube with no seam, a second connector, a sensor stack, a card
 * with no shell at all — it gets a section of its own.
 */

/** Which pigment a drive puts on each role, including its second colour. */
function driveTint(config: PendriveConfig, role: Role): string | undefined {
  switch (role) {
    case "pcb":
      return config.pcbTint;
    case "cap":
      return config.capTint ?? config.bodyTint;
    case "body-upper":
    case "body-lower":
    case "lanyard-eye":
    case "outer-shell":
    case "tail-collar":
    case "sliding-cover":
    case "card-top":
    case "card-bottom":
      return config.bodyTint;
    case "sensor-bezel":
    case "bezel":
    case "slider-button":
    case "carriage":
    case "carrier":
    case "pawl":
    case "retaining-loop":
    case "frame-spacer":
    case "end-plug":
    case "cap-clip":
      return config.accentTint ?? config.bodyTint;
    default:
      return undefined;
  }
}

type Pusher = (
  role: Role,
  id: string,
  position: [number, number, number],
  explode: [number, number, number],
  shape: PartShape,
  material: MaterialId,
  index?: number,
) => void;

/** One part list builder's `push`, shared by every drive that is not classic. */
function makePusher(config: PendriveConfig, parts: Part[]): Pusher {
  const copyFor = (role: Role): PartCopy => ({ ...ROLE[role], ...config.copy?.[role] });
  return (role, id, position, explode, shape, material, index = 0) => {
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
      // What goes wrong, shared per role: the fault text is knowledge about the
      // part, not a property of one drive.
      ...DRIVE_FAULTS[role],
      position,
      explode,
      teardownOrder: parts.length + 1,
      shape,
      tint: driveTint(config, role),
    });
  };
}

/**
 * Re-centre a finished drive on its own origin. The camera frames the origin,
 * so a cap hanging off the nose would drag the model sideways and leave the
 * framing bound measuring air on the far side of it.
 */
function centreOnOrigin(parts: Part[]): Part[] {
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

/**
 * A card that is a board: no shell, no seam, no plug — two printed skins, a
 * die-cut spacer and a strip of fibreglass with a tab for the contacts.
 */
function buildCardDrive(config: PendriveConfig): Part[] {
  const parts: Part[] = [];
  const push = makePusher(config, parts);
  const { plug, pcb, capacity: cap } = config;
  /** Two printed skins over a die-cut spacer: 2.2 mm, the thickness of a card. */
  const skin = 0.4;
  const spacerThickness = 1.4;
  /** The card's own outline, without the contact tab. */
  const cardLength = 71;
  const cardWidth = 54;
  const cardCorner = 3;
  const cardChamfer = 0.3;
  const cardFront = -cardLength / 2;
  /**
   * The tab: the front 12 mm of the board itself, standing out of the card's
   * short edge. It is not a separate plate pressed onto the board — it is the
   * board, cut narrow and built up to the 1.0 mm a port is cut for.
   */
  const tabLength = 12;
  const tabWidth = 12;
  const tabThickness = 1;
  /** How far the board runs inside the card, behind the tab. */
  const boardLength = cap.pcbLength;
  const boardFront = cardFront;
  const boardBack = boardFront + boardLength;
  const boardCentre = (boardFront - tabLength + boardBack) / 2;
  /** The tab's tip: where the drive's metal begins. */
  const tabTip = cardFront - tabLength;
  const [nandLength, , nandWidth] = nandSize(config);
  /** A card's domes have to clear the skin above them, so they are shallow. */
  const domeHeight = 0.38;
  const cobTop = pcb.thickness / 2 + domeHeight / 2;
  /**
   * The spacer's window: the board's own footprint inside the card, with a
   * third of a millimetre all round, so the board and everything potted onto it
   * sits in a hole rather than under a press.
   */
  const windowLength = boardLength + 0.6;
  const windowWidth = pcb.width + 0.6;
  const windowCentre = (boardFront + boardBack) / 2;

  const controllerX = boardFront + 4.5;
  const nandX = boardFront + 13;
  const crystalX = boardFront + 16;

  const placements: PcbPlacement[] = [
    {
      id: "controller",
      role: "controller",
      x: controllerX - boardCentre,
      z: 0,
      length: nandLength * 0.9,
      width: nandLength * 0.9,
      side: "front",
      designator: "U1",
      pinDot: true,
    },
    {
      id: "nand",
      role: "nand",
      x: nandX - boardCentre,
      z: 0,
      length: nandLength,
      width: nandWidth,
      side: "front",
      designator: "U2",
      pinDot: true,
    },
    {
      id: "crystal",
      role: "crystal",
      x: crystalX - boardCentre,
      z: 6,
      length: 3.2,
      width: 2.5,
      side: "front",
      designator: "Y1",
    },
  ];
  passiveGrid(config.passives.caps, 3.6, 0.55, 0.9, 0.5).forEach(([dx, dz], i) => {
    placements.push({
      id: `cap-${i + 1}`,
      role: "cap",
      x: boardFront + 2 + dx - boardCentre,
      z: -10 + dz,
      length: 0.9,
      width: 0.5,
      side: "front",
      designator: `C${i + 1}`,
    });
  });

  const marks = chipMarks(config);

  /* ---- the stack, from the face you see to the face you do not ---------- */
  push(
    "card-top",
    "card-top",
    [0, skin / 2 + spacerThickness / 2, 0],
    [0, 30, 0],
    {
      kind: "plate",
      size: [cardLength, cardWidth],
      thickness: skin,
      corner: cardCorner,
      chamfer: cardChamfer,
    },
    "plasticBody",
  );
  push(
    "card-bottom",
    "card-bottom",
    [0, -(skin / 2 + spacerThickness / 2), 0],
    [0, -30, 0],
    {
      kind: "plate",
      size: [cardLength, cardWidth],
      thickness: skin,
      corner: cardCorner,
      chamfer: cardChamfer,
    },
    "plasticBody",
  );
  push(
    "frame-spacer",
    "frame-spacer",
    [0, 0, 0],
    [0, 20, 0],
    {
      kind: "cardFrame",
      size: [cardLength, cardWidth],
      thickness: spacerThickness,
      // The die-cut window is the board's own footprint with a third of a
      // millimetre all round it: the board and everything potted onto it sit in
      // the hole, which is why neither printed skin is pressed out of shape.
      cutouts: [[windowCentre, 0, windowLength, windowWidth]],
    },
    "polyimide",
  );
  push(
    "pcb",
    "pcb",
    [boardCentre, 0, 0],
    // Forward along the length, and only slightly: the tab is the board, so the
    // board leaves the card the only way it can — out of the short edge.
    [-8, 0, 0],
    {
      kind: "board",
      length: boardLength + tabLength,
      thickness: pcb.thickness,
      width: pcb.width,
      tongue: tabLength,
      tongueWidth: tabWidth,
      // Built up from 0.6 to 1.0 over the tab, where it enters a port.
      tongueThickness: tabThickness,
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
    // Four pads on the tab's upper face, starting 3 mm back from its tip: the
    // gold the port's own contacts land on.
    [tabTip + 3 + USB_A_PLUG.contactLength / 2, tabThickness / 2 + 0.05, 0],
    // With the board, and only its own tenth of a millimetre of lift: the pads
    // are printed on the tab, not laid on top of it.
    [-8, 2, 0],
    usbAPlugContacts(plug.contacts),
    "gold",
  );
  push(
    "nand",
    "nand",
    [nandX, cobTop, 0],
    [0, 8, 0],
    {
      kind: "cob",
      size: [nandLength, nandWidth],
      height: domeHeight,
      bondWires: 8,
    },
    "epoxy",
  );
  push(
    "controller",
    "controller",
    [controllerX, cobTop, 0],
    [0, 10, 0],
    { kind: "cob", size: [nandLength * 0.9, nandLength * 0.9], height: domeHeight, bondWires: 6 },
    "epoxy",
  );
  push(
    "crystal",
    "crystal",
    // A card's clock has to fit inside the spacer, so it is a low can lying on
    // the board's own face rather than a package standing on it.
    [crystalX, pcb.thickness / 2 + 0.18, 6],
    [0, 12, 0],
    {
      kind: "chip",
      size: [3.2, 0.35, 2.5],
      legs: "pads",
      mark: { maker: "12.000", part: "MHz", date: "", light: true },
    },
    "crystalCan",
  );
  push(
    "caps",
    "caps",
    [boardFront + 2, pcb.thickness / 2 + 0.19, -10],
    [0, 7, 0],
    { kind: "cluster", size: [3.6, 0.38, 0.55], count: config.passives.caps, body: "mlcc" },
    "ceramic",
  );
  return centreOnOrigin(parts);
}

/**
 * Turns one of the later configs into its part list. Every part is pushed in
 * teardown order, which is also the order the list and the guide print.
 */
export function buildDriveParts(config: PendriveConfig): Part[] {
  if (config.build === "card") return buildCardDrive(config);

  const dims = layout(config);
  const parts: Part[] = [];
  const push = makePusher(config, parts);
  const { body, plug, pcb, capacity: cap } = config;
  const front = dims.front;
  const halfHeight = body.height / 2;
  /*
   * Each half is exactly half the body. The two used to overlap by a tenth of a
   * millimetre at the seam plane, which put the upper half's outer wall and the
   * lower half's in the same place over a 0.2 mm band: the two surfaces fought
   * for the same depth and the seam shimmered as the drive turned. The weld lip
   * is what holds them together now, and nothing doubles up.
   */
  const trayHeight = halfHeight;
  const boardFront = dims.boardFront;
  const boardCentre = dims.boardCentre;
  const boardBack = dims.boardBack;
  const tongueEnd = boardFront + dims.tongueLength + NOSE_CLEARANCE;
  const [nandLength, nandHeight, nandWidth] = nandSize(config);
  const nandPins = nandPinsFor(cap.nandPackage);
  const marks = chipMarks(config);
  const controllerPins =
    config.chips.pins ?? (config.chips.controller === "QFN-32" ? 32 : 24);
  const nandY = config.flashOnBack
    ? TONGUE_DROP - (pcb.thickness / 2 + nandHeight / 2)
    : TONGUE_DROP + pcb.thickness / 2 + nandHeight / 2 + 0.04;

  const boardX = (x: number) => x - boardCentre;
  const placements: PcbPlacement[] = [];
  /** The retracting drive's shell sits half a millimetre inside its nose. */
  const plugWall = config.build === "slide" ? 0.5 : 0;
  /**
   * A push-slide is shown extended: the plug's mouth stands SLIDE_EXTENSION mm
   * out of the casing's nose, and the board, the carriage and every package
   * soldered to it travel with it. In the layout the other drives use, that
   * mouth already sits a whole plug length ahead of the body — that is where a
   * capped drive's plug goes — so the slide's parts move BACK by the difference
   * rather than further forward, and the casing stays the length of the body it
   * is made of.
   */
  const bodyShift = config.build === "slide" ? plug.length - SLIDE_EXTENSION : 0;

  /**
   * Components are soldered inside the body, never inside the plug shell: a
   * package that reaches past the nose would be visible through the opening.
   * This keeps its leading edge a tenth behind the casing face.
   */
  /*
   * The furthest forward a package may sit and still be a package on a board
   * rather than a lump in the plug. A fixed-body drive measures that from its
   * nose; a push-slide's board rides 10 mm ahead of the casing, so its packages
   * are measured from the end of the tongue — the last point the shell covers.
   */
  // The shell's crimped back end is the last surface a package may reach: the
  // sleeve is the only thing allowed inside a plug.
  const noseLimit =
    config.build === "slide"
      ? dims.boardFront + dims.shellLength
      : dims.bodyFront + Math.max(plugWall, NOSE_CLEARANCE);
  const inBody = (x: number, half: number) =>
    Math.max(noseLimit + half + CLEARANCE, Math.min(boardBack - half - CLEARANCE, x));

  /** The controller: a moulded package with pads underneath. */
  const controllerAt = (
    x: number,
    explode: [number, number, number],
    size: [number, number, number] = [7, 1.1, 7],
    back = false,
  ) => {
    x = inBody(x, size[0] / 2);
    placements.push({
      id: "controller",
      role: "controller",
      x: boardX(x),
      z: 0,
      length: size[0],
      width: size[2],
      side: back ? "back" : "front",
      pins: controllerPins,
      designator: "U1",
      pinDot: true,
    });
    push(
      "controller",
      "controller",
      [x + bodyShift, TONGUE_DROP + (back ? -(pcb.thickness / 2 + 0.55) : pcb.thickness / 2 + 0.55), 0],
      explode,
      { kind: "chip", size, legs: "none", dot: true, pins: controllerPins, mark: marks.controller },
      "epoxy",
    );
  };

  const crystalAt = (x: number, z: number, explode: [number, number, number]) => {
    x = inBody(x, 1.6);
    placements.push({
      id: "crystal",
      role: "crystal",
      x: boardX(x),
      z,
      length: 3.2,
      width: 2.5,
      side: "front",
      designator: "Y1",
    });
    push(
      "crystal",
      "crystal",
      [x + bodyShift, TONGUE_DROP + pcb.thickness / 2 + 0.4, z],
      explode,
      {
        kind: "chip",
        size: [3.2, 0.8, 2.5],
        legs: "pads",
        mark: { maker: "12.000", part: "MHz", date: "", light: true },
      },
      "crystalCan",
    );
  };

  const nandAt = (x: number, explode: [number, number, number]) => {
    x = inBody(x, nandLength / 2);
    placements.push({
      id: "nand",
      role: "nand",
      x: boardX(x),
      z: 0,
      length: nandLength,
      width: nandWidth,
      side: config.flashOnBack ? "back" : "front",
      pins: nandPins,
      designator: config.flashOnBack ? "U4" : "U2",
      pinDot: true,
    });
    push(
      "nand",
      "nand",
      [x + bodyShift, nandY, 0],
      explode,
      {
        kind: "chip",
        size: [nandLength, nandHeight, nandWidth],
        legs: LEGS[cap.nandPackage],
        dot: true,
        pins: nandPins,
        mark: marks.nand,
      },
      "epoxy",
    );
  };

  const capsAt = (x: number, z: number, explode: [number, number, number]) => {
    if (config.passives.caps <= 0) return;
    const spread = Math.min(5.4, Math.max(1.6, config.passives.caps * 1.2));
    x = inBody(x, spread / 2);
    z = Math.max(-pcb.width / 2 + 0.6, Math.min(pcb.width / 2 - 0.6, z));
    passiveGrid(config.passives.caps, spread, 0.55, 0.9, 0.5).forEach(([dx, dz], i) => {
      placements.push({
        id: `cap-${i + 1}`,
        role: "cap",
        x: boardX(x) + dx,
        z: z + dz,
        length: 0.9,
        width: 0.5,
        side: "front",
        designator: `C${i + 1}`,
      });
    });
    push(
      "caps",
      "caps",
      [x + bodyShift, TONGUE_DROP + pcb.thickness / 2 + 0.28, z],
      explode,
      { kind: "cluster", size: [spread, 0.55, 0.55], count: config.passives.caps, body: "mlcc" },
      "ceramic",
    );
  };

  const resistorsAt = (x: number, z: number, explode: [number, number, number], count = config.passives.resistors) => {
    if (count <= 0) return;
    const spread = Math.min(4.8, Math.max(1.4, count * 1.4));
    x = inBody(x, spread / 2);
    z = Math.max(-pcb.width / 2 + 0.6, Math.min(pcb.width / 2 - 0.6, z));
    passiveGrid(count, spread, 0.55, 1, 0.55).forEach(([dx, dz], i) => {
      placements.push({
        id: `resistor-${i + 1}`,
        role: "resistor",
        x: boardX(x) + dx,
        z: z + dz,
        length: 1,
        width: 0.55,
        side: "front",
        designator: `R${i + 1}`,
      });
    });
    push(
      "resistors",
      "resistors",
      [x + bodyShift, TONGUE_DROP + pcb.thickness / 2 + 0.3, z],
      explode,
      { kind: "cluster", size: [spread, 0.6, 0.6], count, body: "resistor" },
      "epoxy",
    );
  };

  const ledAt = (x: number, z: number, explode: [number, number, number]) => {
    x = inBody(x, 0.8);
    z = Math.max(-pcb.width / 2 + 0.5, Math.min(pcb.width / 2 - 0.5, z));
    placements.push({
      id: "led",
      role: "led",
      x: boardX(x),
      z,
      length: 1.6,
      width: 0.8,
      side: config.flashOnBack || config.build === "slide" ? "front" : "back",
      designator: "D1",
    });
    push(
      "led",
      "led",
      // Opposite face to the flash package: the indicator can then sit at the
      // tail without its box falling inside the NAND's package shadow. The
      // slider's carriage runs below the board, so its LED stays on top.
      // Half a millimetre of standoff: an 0603 lens is taller than its own
      // package outline and would otherwise sink into the solder mask.
      [
        x + bodyShift,
        TONGUE_DROP +
          (config.flashOnBack || config.build === "slide"
            ? pcb.thickness / 2 + 0.55
            : -(pcb.thickness / 2 + 0.55)),
        z,
      ],
      explode,
      { kind: "chip", size: [1.6, 0.7, 0.8], legs: "none", lens: true },
      "epoxy",
    );
  };

  /** The plug: a folded tube, hollow, with a real bite into the nose. */
  const plugAt = (x: number, explode: [number, number, number], material: MaterialId = "metalShell") => {
    push(
      "usb-shell",
      "usb-shell",
      [x, 0, 0],
      explode,
      // One sleeve for every drive in the library: the shared Type-A plug.
      usbAPlugShell(dims.shellLength),
      material,
    );
  };

  const boardAt = (explode: [number, number, number], overrides: Partial<Extract<PartShape, { kind: "board" }>> = {}) => {
    push(
      "pcb",
      "pcb",
      [boardCentre + bodyShift, TONGUE_DROP, 0],
      explode,
      {
        kind: "board",
        length: cap.pcbLength,
        width: pcb.width,
        // Metal sleeves close their nose with a plate, so the wide part of the
        // board has to begin behind that plate rather than through it.
        tongue: dims.boardTongue,
        // The tongue is the widest thing that fits through the plug, and it is
        // built to the plug's own section by the shared builder, on the floor of
        // the shell rather than in the middle of it.
        ...usbAPlugTongue(),
        variant: config.id,
        mask: config.pcbTint,
        fingers: plug.contacts,
        layers: cap.layers,
        placements,
        tongueFormedByBoard: true,
        ...overrides,
      },
      "solderMask",
    );
  };

  // A contact layer is printed on the tongue. Assembled it is part of the
  // board; exploded it lifts off, so its own cascade step is its own.
  const contactsAt = (x: number, explode: [number, number, number]) =>
    push(
      "contact-plate",
      "contact-plate",
      // A 0.1 mm printed layer on the tongue's upper face — the face that looks
      // into the gap a port's own tongue comes down through.
      [x + bodyShift, TONGUE_DROP + USB_A_PLUG.tongueThickness / 2 + 0.05, 0],
      explode,
      usbAPlugContacts(plug.contacts),
      "gold",
    );

  const capAt = (
    x: number,
    length: number,
    explode: [number, number, number],
    open: "+x" | "-x" = "+x",
    /** Overridden where the cap closes over something other than the Type-A plug. */
    size: [number, number] = [
      plug.height + 2 * (CAP_WALL + CAP_CLEARANCE),
      plug.width + 2 * (CAP_WALL + CAP_CLEARANCE),
    ],
  ) =>
    push(
      "cap",
      "cap",
      [x, 0, 0],
      explode,
      {
        kind: "tube",
        size: [length, size[0], size[1]],
        wall: CAP_WALL,
        open,
        ribs: true,
        bumps: true,
        // The roof carries the clip's own recess and the window over it, so a
        // cap that has a clip keeps that clip inside itself. A plain friction
        // cap has neither: there is nothing inside it to show.
        ...(config.optional.capClip ? { clipSeat: CAP_CLIP_SEAT, window: CAP_CLIP_WINDOW } : {}),
      },
      config.clear ? "plasticFrost" : "plasticShell",
    );

  const EYE_EMBED = 1.4;
  const eyeAt = (x: number, explode: [number, number, number]) =>
    push(
      "lanyard-eye",
      "lanyard-eye",
      // The near arc of the eye sits inside the tail, so the eye is held by the
      // moulding instead of balanced against it. See the classic builder.
      [x - EYE_EMBED, 0, 0],
      explode,
      { kind: "cylinder", radius: EYE_RADIUS, height: body.wall + 1.6, axis: "y", hole: 1.7 },
      body.material,
    );

  /** The two moulded halves, or the one-piece sleeve, of the body. */
  const casingsAt = (
    length: number,
    centre: number,
    explodeY: number,
    /** The mouldings a push-slide needs: a button slot and guide rails. */
    moulding: {
      slot?: { length: number; width: number };
      guideRails?: Extract<PartShape, { kind: "tray" }>["guideRails"];
      ribs?: boolean;
      /** A real aperture at the nose, because this plug comes and goes. */
      noseOpening?: boolean;
    } = {},
  ) => {
    push(
      "body-upper",
      "body-upper",
      [centre, halfHeight - trayHeight / 2, 0],
      [0, explodeY, 0],
      {
        kind: "tray",
        size: [length, body.width],
        height: trayHeight,
        // A moulded casing is a millimetre thick, never less.
        wall: Math.min(1.2, Math.max(1, body.wall)),
        corner: body.corner,
        open: "down",
        seatWidth: pcb.width,
        ribs: moulding.ribs ?? true,
        clips: 4,
        weld: true,
        plugExit: { height: plug.height, width: plug.width },
        noseSlot: moulding.noseOpening ? undefined : NOSE_SLOT,
        noseOpening: moulding.noseOpening,
        slot: moulding.slot,
        // The biometric drive's top half carries the sensor well. The window
        // stays smaller than the trim ring that seats over it, so the ring has
        // a real land of casing to sit on: equal sizes left a 0.05 mm lip and
        // the two surfaces shimmered against each other as the model turned.
        window: config.build === "biometric" ? { length: 12.6, width: 13.6 } : undefined,
      },
      body.material,
    );
    push(
      "body-lower",
      "body-lower",
      [centre, trayHeight / 2 - halfHeight, 0],
      [0, -explodeY, 0],
      {
        kind: "tray",
        size: [length, body.width],
        height: trayHeight,
        wall: Math.min(1.2, Math.max(1, body.wall)),
        corner: body.corner,
        open: "up",
        seatWidth: pcb.width,
        ribs: true,
        clips: 4,
        weld: true,
        plugExit: { height: plug.height, width: plug.width },
        noseSlot: moulding.noseOpening ? undefined : NOSE_SLOT,
        noseOpening: moulding.noseOpening,
        guideRails: moulding.guideRails,
      },
      body.material,
    );
  };

  /* ------------------------------------------------------------------ */
  /*  A slim capped plastic drive: the Cruzer Blade                     */
  /* ------------------------------------------------------------------ */
  if (config.build === "cap") {
    const capLength = dims.capLength;
    capAt(dims.bodyFront - CLEARANCE - capLength / 2, capLength, [-40, 0, 0]);
    if (config.optional.capClip) {
      // Inside the cap, not on top of it: the spring clip is pressed up into the
      // recess in the cap's own roof, so the drive sits flat on a table and
      // nothing stands proud of the moulding.
      push(
        "cap-clip",
        "cap-clip",
        [dims.bodyFront - CLEARANCE - capLength / 2, CAP_CLIP_Y, 0],
        // With the cap, and clear of its roof: it lifts out of the recess as the
        // pair flies forward.
        [-40, 6, 0],
        { kind: "clip", size: CAP_CLIP_SIZE, arms: 2 },
        "steelBrushed",
      );
    }
    casingsAt(body.length, dims.bodyCentre, 34);
    if (config.optional.lanyardEye) {
      eyeAt(dims.tail + EYE_RADIUS + CLEARANCE, [16, 0, 0]);
    }
    plugAt(front + dims.shellLength / 2, [-26, 0, 0]);
    boardAt([20, 0, 0]);
    contactsAt(dims.boardFront + USB_A_PLUG.contactLength / 2, [20, 8, 0]);
    // The package queue on a 30 mm board is tight: the flash runs from just
    // behind the controller to within a millimetre of the tail, the clock sits
    // beside the controller, and the indicator goes on the far edge where the
    // flash is not.
    nandAt(boardFront + 21, [6, 20, 0]);
    controllerAt(tongueEnd + 1.5, [-4, 22, 0], [5, 1.1, 5]);
    crystalAt(tongueEnd + 1.5, 4, [-14, 20, 10]);
    if (config.optional.led) ledAt(boardBack - 3.2, -(pcb.width / 2 - 0.5), [6, 20, -14]);
    capsAt(tongueEnd + 3.2, -(pcb.width / 2 - 2), [-18, -16, -11]);
  }

  /* ------------------------------------------------------------------ */
  /*  Retractable push-slide: the plug slides out of the casing         */
  /* ------------------------------------------------------------------ */
  if (config.build === "slide") {
    /*
     * The push-slide, built out of its own parts.
     *
     * The nose is the −x end, so extending the plug means moving it further
     * negative. The drive is shown EXTENDED: a push-slide that is shut is a
     * moulding with nothing to look at, and the whole reason to open this model
     * is to see the shell, the carriage and the board standing out of the nose.
     */
    const travel = -SLIDE_EXTENSION;
    /*
     * The casing is the body's own length, not the length of the whole drive. It
     * used to run over the plug as well, so its two halves stood 12 mm proud of
     * the body under them and the drive read as a lid bolted to a different
     * object. Both halves are now the same 44 mm moulding, and the plug is the
     * only part that leaves the nose.
     */
    const casingLength = body.length;
    const casingCentre = dims.bodyCentre;
    const casingFront = dims.bodyFront;

    // The carriage: the sled the board is mounted on, running in the rails.
    const carriageLength = 26;
    const carriageHeight = 1.55;
    // It starts behind the sleeve's crimped end, so the plug and the sled never
    // try to occupy the same millimetres of the nose.
    const carriageCentre = casingFront + 6.5 + carriageLength / 2;
    const carriageY = TONGUE_DROP - pcb.thickness / 2 - (carriageHeight / 2 - 0.55);

    // The rails the carriage rides, and the two notches its pawl locks into.
    const railZ = body.width / 2 - body.wall - 1;
    const railLength = 32;
    const railFrontWorld = casingFront + 1.5;
    const notchDepth = 0.4;
    // The latch rides on the carriage: its notch is wherever the pawl sits when
    // the plug is out, and the second one a travel's length behind it.
    const notchExtended = carriageCentre - carriageLength / 2 + 5 + 2.1;
    const notchRetracted = notchExtended + SLIDE_EXTENSION;

    casingsAt(casingLength, casingCentre, 34, {
      /*
       * A 12.6 × 2.6 track: barely longer than the 11.2 mm pad that rides in it,
       * so the top of the drive is casing with a button in it rather than a lid
       * with a hole under it. The flange below is 32 mm — the slot plus a full
       * 8 mm of travel at either end — so the track is shut from inside wherever
       * the button is pushed, which is what the old 18 mm slot with a 26 mm
       * flange failed to do at the front end of its travel.
       */
      slot: { length: 12.6, width: 2.6 },
      // The plug slides into this casing, so the nose is a real hole in the
      // moulding: through it the retracted shell is visible, the way it is on
      // the real drive.
      noseOpening: true,
      ribs: false,
      guideRails: {
        width: 2,
        height: 1.4,
        z: railZ,
        lift: 0.8,
        length: railLength,
        front: railFrontWorld - casingCentre,
        notches: [notchExtended - casingCentre, notchRetracted - casingCentre],
        notchWidth: 2.4,
        notchDepth,
      },
    });

    /*
     * No front bezel. A 0.8 mm frame pressed onto the nose read as a grey box
     * stuck to a front that looked closed even with the plug shut away, which
     * is the part that made the plug seem to come out of solid casing. The
     * moulding now carries the aperture itself, and the shell is visible in it
     * when the plug is retracted.
     */

    // The sled itself. Its floor is 1 mm thick and its ledges meet the board's
    // underside, so the board is carried rather than floating above the
    // mechanism.
    push(
      "carriage",
      "carriage",
      [carriageCentre, carriageY, 0],
      // Forward with the board, then clear of it: a sled drops out from under
      // the board it carries rather than sliding through it.
      [travel, -8, 0],
      { kind: "carriage", size: [carriageLength, carriageHeight, pcb.width + 2], rails: true, seat: true },
      "plasticBody",
    );

    // The thumb button: pad and five grip ribs above the roof, a stem through
    // the slot, and the flange that is too wide to pass through it.
    /*
     * The seat: the button's own origin is the bottom of its pad, so the pad
     * can sink 0.08 mm into the roof and no edge of daylight shows under it.
     * The first version floated the whole pad 0.16 mm above the roof with a
     * flange that was buried inside the roof plate instead of hanging under it,
     * so the two ends of the 18 mm slot stood open and the top of the drive was
     * a white slab hovering over two black gaps.
     */
    const buttonSeat = 0.08;
    push(
      "slider-button",
      "slider-button",
      [carriageCentre + 3, halfHeight - buttonSeat, 0],
      // Straight up the slot line, so the button leaves the drive the way a
      // thumb would find it.
      [0, 56, 0],
      {
        kind: "sliderButton",
        // Lower and narrower than the moulding it sits in: a thumb pad, not a
        // lid. 11.2 × 4.9 mm on a 19 mm roof leaves the casing reading as the
        // top of the drive with a button on it.
        size: [11.2, 2.9, 4.9],
        ribs: 5,
        /*
         * Longer than the slot by more than the button travels, so the track is
         * shut above the flange wherever the button is pushed — but not evenly:
         * the button rests ahead of the slot, so it needs 16 mm of flange in
         * front of it to keep the nose end of the track shut when it is pushed
         * back, and only 12 mm behind it, which is what keeps the rear end of
         * the flange 1.5 mm inside the tail instead of standing out of the back
         * of the drive when the plug is shut away.
         */
        base: { length: 28, width: 6.4, thickness: 0.9, front: 16, back: 12 },
      },
      "plasticShell",
    );

    // The latch: a pawl on the carriage with its tooth standing up into the
    // notch in the underside of the rail, and the small spring behind it.
    push(
      "pawl",
      "latch-pawl",
      [notchExtended - 2.1, -3.7, railZ],
      [travel, -8, 0],
      { kind: "pawl", size: [7, 1, 1.6], tooth: 0.4, pivot: -2.4 },
      "plasticBody",
    );
    push(
      "spring",
      "detent-spring",
      [notchExtended - 9.4, -3.9, railZ],
      [10, 0, 0],
      { kind: "spring", radius: 0.3, height: 3.5, wire: 0.2, coils: 5, axis: "x" },
      "steelBrushed",
    );

    // The return spring: music wire on the axis, in the pocket behind the
    // carriage, with both ends wound flat so it has something to push against.
    push(
      "spring",
      "return-spring",
      [carriageCentre + carriageLength / 2 + 5, -1.4, 0],
      [26, 0, 0],
      { kind: "spring", radius: 1.6, height: 8, wire: 0.3, coils: 8, axis: "x" },
      "steelBrushed",
    );

    if (config.optional.lanyardEye) eyeAt(dims.tail + EYE_RADIUS + CLEARANCE, [16, 0, 0]);

    // The plug, standing SLIDE_EXTENSION mm out of the nose: its flange is still
    // inside the casing, through the bezel's opening, so the drive shows no
    // joint where it slides.
    plugAt(dims.boardFront + bodyShift + dims.shellLength / 2, [-20, 0, 0]);
    boardAt([-12, 0, 0]);
    // The gold layer is printed on the tongue, so it keeps the board's travel
    // along the drive; only its own small lift makes it a cascade step of its
    // own. The sleeve is the part that comes off, not the contacts.
    contactsAt(dims.boardFront + USB_A_PLUG.contactLength / 2, [-12, 8, 0]);
    nandAt(tongueEnd + 14.8, [-12, 18, 0]);
    controllerAt(tongueEnd + 1.8, [-12, 22, 0], [8, 1.1, 8]);
    crystalAt(tongueEnd + 1.8, pcb.width / 2 - 1.4, [-12, 18, 10]);
    if (config.optional.led) ledAt(boardBack - 2.6, plug.width / 2 - 2.2, [-12, 16, 12]);
    capsAt(tongueEnd + 3.5, -(pcb.width / 2 - 2.5), [-16, -16, -11]);
  }

  /* ------------------------------------------------------------------ */
  /*  Capped drive with a rotating retaining loop: the Exodia           */
  /* ------------------------------------------------------------------ */
  if (config.build === "loop") {
    const capLength = dims.capLength;
    capAt(dims.bodyFront - CLEARANCE - capLength / 2, capLength, [-40, 0, 0]);
    if (config.optional.capClip) {
      // Inside the cap, under its roof: the clip that grips the plug shell is a
      // separate part of the teardown, but it is never on the outside.
      push(
        "cap-clip",
        "cap-clip",
        [dims.bodyFront - CLEARANCE - capLength / 2, CAP_CLIP_Y, 0],
        [-40, 6, 0],
        { kind: "clip", size: CAP_CLIP_SIZE, arms: 2 },
        "steelBrushed",
      );
    }
    casingsAt(body.length, dims.bodyCentre, 34);
    if (config.optional.retainingLoop) {
      /*
       * A flat loop in the plane of the drive, not a ring standing on edge.
       *
       * The Exodia's loop is a moulded tag the drive lies flat on, so its hole
       * faces up and a keyring threads through the thickness. Built as a torus
       * in the vertical plane it stood on edge and met the tail at a single
       * tangent point — a washer balanced on the back of the drive — which is
       * what a 3.2 mm ring centred 0.8 mm past the tail actually touches.
       *
       * The plate is bedded 2.4 mm into the tail, so its outline crosses the
       * end face and the two casing halves clamp it: the loop is held along an
       * arc, not at a point. Its own faces are inside the casing in that
       * overlap, so there is no surface of it coplanar with the tail.
       */
      const loopLength = 12;
      const loopWidth = 10;
      const loopOverlap = 2.4;
      const loopX = dims.tail - loopOverlap + loopLength / 2;
      push(
        "retaining-loop",
        "retaining-loop",
        [loopX, 0, 0],
        [30, 0, 0],
        // Thinner than the body, so it reads as a tag pressed into the seam
        // rather than a second slab the height of the drive.
        { kind: "ring", size: [loopLength, loopWidth], thickness: 4.2, wall: 2, corner: 4.6 },
        "plasticBody",
      );
      push(
        "loop-pin",
        "loop-pin",
        // Through the buried edge of the loop, across the drive's width: the
        // hinge barrel is inside the tail, where it cannot be seen or catch.
        [dims.tail - 1.2, 0, 0],
        [20, 2, 0],
        { kind: "cylinder", radius: 0.55, height: 4.6, axis: "z" },
        "metalShell",
      );
    }
    if (config.optional.lightPipe) {
      push(
        "light-pipe",
        "light-pipe",
        [boardBack + 3.5, halfHeight - 2.3, 0],
        [16, 12, 0],
        { kind: "lightPipe", size: [11, 2.4, 4], bend: 1.3 },
        "plasticClear",
      );
    }
    plugAt(front + dims.shellLength / 2, [-26, 0, 0]);
    boardAt([20, 0, 0]);
    contactsAt(dims.boardFront + USB_A_PLUG.contactLength / 2, [20, 8, 0]);
    nandAt(tongueEnd + 13.2, [4, 20, 0]);
    // The loop drive's board is short: the controller sits on the underside so
    // its package and the flash can share the length of the board.
    controllerAt(tongueEnd + 1.6, [-4, 22, 0], [7, 1.1, 7], true);
    crystalAt(tongueEnd + 1.6, pcb.width / 2 - 2, [-14, 20, 10]);
    if (config.optional.led) ledAt(boardBack - 1.5, 0, [10, 18, 6]);
  }

  /* ------------------------------------------------------------------ */
  /*  One-piece metal body with a keyring bar: the BAR Plus             */
  /* ------------------------------------------------------------------ */
  if (config.build === "sleeve") {
    // The tube draws back off the plug and the whole stack slides out of the
    // open tail behind it: everything on the length axis, so the body keeps
    // reading as the tube it is.
    push(
      "outer-shell",
      "outer-shell",
      [dims.bodyCentre, 0, 0],
      [-14, 0, 0],        { kind: "bezel",
          width: body.width,
          height: body.height,
          depth: body.length,
          wall: body.wall,
          corner: body.corner,
        // The nose is a real wall with the plug's profile in it: the open tube
        // showed the carrier and the board where the moulding should be. The
        // hole is a hair smaller than the shell, so its edge tucks behind the
        // plug's own lip and no gap shows around it at an angle.
        frontExit: { height: plug.height - 0.1, width: plug.width - 0.1 },
      },
      "steelBrushed",
    );
    push(
      "carrier",
      "carrier",
      // The carrier starts behind the plug's mouth; the tongue is the only part
      // that reaches forward into the shell.
      [dims.bodyFront + (boardBack - dims.bodyFront) / 2, -1.55, 0],
      // With the board, then it drops clear of it.
      [40, -7, 0],
      {
        kind: "carriage",
        size: [boardBack - dims.bodyFront - 0.2, 3.4, pcb.width + 1.6],
        rails: true,
        seat: true,
      },
      "plasticBody",
    );
    push(
      "end-plug",
      "end-plug",
      // The cap's back face is flush with the tube's end, not sunk behind it:
      // a recess left a ring of the bore's inner wall visible, which read as a
      // gap behind the cap. Its outline is a hair inside the bore, so the two
      // edges meet without sharing a plane and cannot z-fight.
      [dims.tail - 1.2, 0, 0],
      // Furthest along the axis of anything in the drive: the stack slides out
      // behind the tube and the plug leads it clear of the board on the way.
      [34, 0, 0],
      /*
       * A real end cap is a flat plate with the tube's own rounded outline, not
       * a box. The `endCap` shape rounds in the YZ face — the face you actually
       * see down the tail — so the corners follow the bore. The old box could
       * only round by its half-thickness, which either left sharp corners in a
       * soft opening or, when made thick enough to round, stood proud of it.
       * 0.06 mm under the bore is the seam a pressed cap really has.
       */
      {
        kind: "endCap",
        size: [body.height - body.wall * 2 - 0.06, body.width - body.wall * 2 - 0.06],
        thickness: 2.4,
        corner: Math.max(0.4, body.corner - body.wall - 0.03),
      },
      "plasticBody",
    );
    if (config.optional.keyring) {
      push(
        "keyring",
        "keyring-bar",
        // Above the board's plane, through the milled slot in the tube.
        [dims.tail - 6, 2.4, 0],
        [18, 0, 8],
        { kind: "cylinder", radius: 1.1, height: body.width - body.wall * 2 - 0.4, axis: "z" },
        "steelBrushed",
      );
    }
    plugAt(front + dims.shellLength / 2, [-26, 0, 0]);
    // The board clears the tube's tail when it slides out the back.
    boardAt([40, 0, 0]);
    contactsAt(dims.boardFront + USB_A_PLUG.contactLength / 2, [40, 8, 0]);
    // In a tube there is no seam to hide a chip beside, so the queue runs
    // straight down the middle: controller, clock, then the flash package.
    nandAt(tongueEnd + 15.8, [26, 8, 0]);
    controllerAt(tongueEnd + 1.2, [26, 12, 0], [5, 1.1, 5]);
    crystalAt(tongueEnd + 7, 0, [26, 6, 10]);
  }

  /* ------------------------------------------------------------------ */
  /*  Two connectors on one board: the Ultra Dual Drive                 */
  /* ------------------------------------------------------------------ */
  if (config.build === "dual") {
    /*
     * The Type-C plug leaves through the tail, not out of a cap. Its mouth is
     * the +X end, so the shell stands 7.5 mm proud of the frame and the tongue
     * sits inside it with its pads facing the port; the shell's crimped end is
     * pressed through the frame's own tail plate, which is the only way the two
     * connectors can share one board.
     */
    /*
     * The Type-C stub is centred in the frame's thickness and stands 6.5 mm
     * proud of it: a shop-bought stub is about that long, and at 5.5 mm the
     * oval read as a nub rather than as a connector, with the collar taking up
     * most of what you could see. The board still stops inside the tail, so
     * nothing has to be lifted out of the way of the shell.
     *
     * The shell keeps a 1.4 mm bite behind the tail plate, which is what stops
     * the longer stub levering the end plate when it is pushed home.
     */
    const cLength = 7.9;
    const cMouth = dims.tail + 6.5;
    const cShellX = cMouth - cLength / 2;
    // Ends 0.9 mm short of the mouth and 0.4 mm inside the shell's crimped end,
    // so the tongue never reaches past the bore it has to slide into a port in.
    const cTongueLength = 6.6;
    const cTongueX = cMouth - 0.9 - cTongueLength / 2;
    /*
     * No cover on this one: the body is the whole drive. The earlier swivel
     * plate, its pin and its keyring hole have been removed — they were the
     * parts that made the drive read as a bar with a lid laid on it rather than
     * a single moulding with a connector at each end.
     */
    push(
      "outer-shell",
      "metal-frame",
      [dims.bodyCentre, 0, 0],
      [0, 34, 0],
      {
        kind: "bezel",
        width: body.width,
        height: body.height,
        depth: body.length,
        wall: body.wall,
        corner: body.corner,
        // Type-A through the nose, Type-C out of the tail: both ends are real
        // walls with the connector's own profile in them, so neither end reads
        // as an open tube with the board showing inside.
        frontExit: { height: plug.height - 0.1, width: plug.width - 0.1 },
        // Both holes are a hair under the connector's own section, so the
        // frame's edge hides behind the shell instead of ringing it with a gap.
        // The Type-C aperture is on the centreline, like the plug in it.
        backExit: { height: 2.2, width: 8 },
      },
      "plasticBody",
    );
    /*
     * The shoulder at the tail. On the real drive the body does not stop at a
     * flat end with a hole in it: a boss stands about a millimetre proud, the
     * Type-C shell is pressed through that, and the step is what makes the plug
     * look like it grows out of the casing. Its bore is the plug's own section,
     * so the shell covers the joint from outside.
     */
    push(
      "tail-collar",
      "tail-collar",
      [dims.tail + 0.35, 0, 0],
      [0, 28, 0],
      /*
       * Its bore is the shell's own section plus a hair: 8.5 × 2.5 against the
       * plug's 8.25 × 2.4, with the same 1.2 mm corner. A bore cut square into
       * a rounded plug would have shown four nibs of plastic inside the oval;
       * a bore cut wider leaves the thin dark seam a real moulding has, and the
       * tail plate behind it, not the inside of the drive.
       */
      { kind: "bezel", width: 10.3, height: 4.3, depth: 1.5, wall: 0.9, corner: 2.1 },
      "plasticBody",
    );
    push(
      "carriage",
      "spacer",
      // The board's seat: the pocket drops with the board's own thickness, so a
      // thicker tongue cannot press into the carriage's ledges.
      [dims.bodyCentre, TONGUE_DROP - (pcb.thickness / 2 + 0.5), 0],
      [0, -16, 0],
      // Its width is the board plus a tenth, because the frame's bore is only
      // 11.2 mm wide: the old liner was 1.6 mm wider than the board and came
      // through both sides of the metal.
      { kind: "carriage", size: [body.length - 6, 2, pcb.width + 0.1], rails: true, seat: true },
      "plasticBody",
    );
    plugAt(front + dims.shellLength / 2, [-26, 0, 0]);
    push(
      "usb-c-shell",
      "usb-c-shell",
      [cShellX, 0, 0],
      [36, 0, 0],
      { kind: "cShell", length: cLength, height: 2.4, width: 8.25, wall: 0.25 },
      "metalShell",
    );
    push(
      "usb-c-tongue",
      "usb-c-tongue",
      // Inside the shell and short of its mouth, on the shell's own centreline:
      // a Type-C tongue is a paddle of its own, not the end of the board, so it
      // sits level in the oval bore rather than low on the board's top face.
      [cTongueX, 0, 0],
      [30, 0, 0],
      // 7.2 × 0.7 inside a 7.75 × 1.9 bore: the tongue used to be 8 mm wide in a
      // 7.75 mm bore, so its edges came through the shell's own walls.
      { kind: "cTongue", length: cTongueLength, width: 7.2, thickness: 0.7, contacts: 12 },
      "epoxy",
    );
    boardAt([22, 0, 0]);
    contactsAt(dims.boardFront + USB_A_PLUG.contactLength / 2, [22, 8, 0]);
    nandAt(tongueEnd + 12.0, [6, 20, 0]);
    controllerAt(tongueEnd + 1.7, [-4, 22, 0], [6, 1.1, 6]);
    push(
      "esd-diode",
      "esd-diode",
      [dims.bodyFront + 4.8, TONGUE_DROP + pcb.thickness / 2 + 0.5, pcb.width / 2 - 3],
      [-16, 18, 6],
      { kind: "chip", size: [2.6, 0.9, 1.5], legs: "pads", pinDot: true },
      "epoxy",
    );
    placements.push({
      id: "esd",
      role: "esd",
      x: boardX(dims.bodyFront + 4.8),
      z: pcb.width / 2 - 3,
      length: 2.6,
      width: 1.5,
      side: "front",
      designator: "D2",
    });
    resistorsAt(boardBack - 6, pcb.width / 2 - 2.5, [-8, -24, -12]);
    // The clock sits on the board's outer edge beside the controller. Placed
    // any further out its can hung 0.25 mm over the board's edge, inside the
    // frame — a package floating in the cavity as soon as the drive is opened.
    crystalAt(tongueEnd + 1.7, 4.2, [-14, 20, 9]);
    capsAt(tongueEnd + 3.5, -(pcb.width / 2 - 2.5), [-18, -16, -11]);
  }

  /* ------------------------------------------------------------------ */
  /*  Biometric: a sensor module on a flex, over two boards             */
  /* ------------------------------------------------------------------ */
  if (config.build === "biometric") {
    const sensorX = dims.bodyCentre;
    /*
     * The sensor is level with the casing, not sunk inside it: a fingerprint
     * reader is a pad you lay a finger on, so its glass stands in the roof's
     * own plane inside the trim ring, with nothing around it to catch a finger-
     * nail. The ring is flush too, and the two are 0.02 mm apart so neither
     * fights the other for the same depth.
     */
    const sensorY = halfHeight - 1.13;
    casingsAt(body.length, dims.bodyCentre, 34);
    // A trim ring that laps onto the casing instead of a flat plate set into
    // the hole: it covers the window's edges and stands a third of a millimetre
    // proud, so nothing is coplanar with the roof.
    push(
      "sensor-bezel",
      "sensor-bezel",
      [sensorX, halfHeight - 0.56, 0],
      [0, 18, 0],
      {
        kind: "ring",
        size: [14.2, 15.2],
        thickness: 1.1,
        wall: 1.6,
        corner: 1.6,
      },
      "plasticBody",
    );
    push(
      "sensor",
      "sensor",
      [sensorX, sensorY, 0],
      [0, 16, 0],
      { kind: "sensor", size: [13, 2.2, 14], die: 7 },
      "epoxy",
    );
    push(
      "flex",
      "flex",
      // Off the sensor's own tail, across the free strip of board behind the
      // flash, and down into the socket.
      // A short fold that comes off the sensor's own edge and drops towards
      // the socket: any longer and the ribbon would sit inside the sensor.
      [boardBack - 2.1, 2.6, -(pcb.width / 2 - 3)],
      [4, 12, -4],
      { kind: "flex", length: 3, width: 4, thickness: 0.25, bend: 0.5 },
      "polyimide",
    );
    push(
      "zif",
      "zif",
      [boardBack - 6, TONGUE_DROP + pcb.thickness / 2 + 0.75, -(pcb.width / 2 - 3)],
      [6, 16, -8],
      { kind: "connector", size: [9, 1.5, 6], contacts: 8 },
      "plasticBody",
    );
    if (config.optional.slidingCover) {
      // As long as the plug it covers. Nine millimetres left three of bare
      // shell showing between the cover's open end and the nose, which read as
      // a part poking out of the front of the drive.
      push(
        "sliding-cover",
        "sliding-cover",
        [front + 5.95, 0, 0],
        [-20, 0, 0],
        {
          kind: "tube",
          // A tenth of clearance all round the shell. The old 1.5 mm oversize
          // left the inner faces exactly on the shell's own top and bottom, so
          // the two surfaces fought for the same pixels as the model turned.
          size: [12.1, plug.height + 1.9, plug.width + 1.9],
          wall: 0.7,
          open: "+x",
          ribs: true,
        },
        "plasticShell",
      );
    }
    plugAt(front + dims.shellLength / 2, [-34, 0, 0]);
    boardAt([20, 0, 0]);
    contactsAt(dims.boardFront + USB_A_PLUG.contactLength / 2, [20, 8, 0]);
    nandAt(tongueEnd + 14.6, [4, 26, 0]);
    controllerAt(tongueEnd + 1.6, [-4, 22, 0]);
    if (config.optional.secureElement) {
      push(
        "secure-element",
        "secure-element",
        // Forward of the flash package, on the top edge of the board.
        [tongueEnd + 4.5, TONGUE_DROP + pcb.thickness / 2 + 0.45, pcb.width / 2 - 2.25],
        [-10, 20, 8],
        { kind: "chip", size: [3, 0.9, 4], legs: "none", pinDot: true },
        "epoxy",
      );
      placements.push({
        id: "secure",
        role: "secure",
        x: boardX(tongueEnd + 5),
        z: pcb.width / 2 - 3.5,
        length: 3,
        width: 4,
        side: "front",
        designator: "U3",
        pinDot: true,
      });
    }
    crystalAt(tongueEnd + 1.6, -(pcb.width / 2 - 4), [-14, 20, -10]);
    if (config.optional.led) ledAt(boardBack - 8, 3, [12, 16, 6]);
    if (config.optional.lightPipe) {
      push(
        "light-pipe",
        "light-pipe",
        // Behind the sensor stack, over the clear window at the tail.
        [dims.tail - 6, halfHeight - 2.4, 0],
        [16, 12, 6],
        { kind: "lightPipe", size: [10, 2.4, 3.6], bend: 1.4 },
        "plasticClear",
      );
    }
    capsAt(tongueEnd + 4, -(pcb.width / 2 - 2), [-18, -16, -11]);
    if (config.optional.lanyardEye) eyeAt(dims.tail + EYE_RADIUS + CLEARANCE, [16, 0, 0]);
  }

  return centreOnOrigin(parts);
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
  /*
   * Each axis is measured from the lowest part to the highest, not twice the
   * furthest reach from the origin. Doubling the reach only works when the
   * model is symmetric on that axis, and a drive is not: the swivel cover on the
   * Ultra Dual stands 1.3 mm above the frame and nothing stands below it, so the
   * doubled figure reported the drive as 10 mm thick when it is 8.4.
   */
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const part of parts) {
    const half = shapeHalfExtent(part.shape);
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], part.position[axis] - half[axis]);
      max[axis] = Math.max(max[axis], part.position[axis] + half[axis]);
    }
  }
  return [0, 1, 2].map((axis) => Math.ceil(max[axis] - min[axis])) as [number, number, number];
}

/*
 * The two things a user can work by hand on a finished drive, written down
 * once so the model and the explorer cannot disagree about which parts move.
 * A push-slide carries its whole sled — shell, tongue, contacts, board, every
 * package on it and the button that works it — and nothing else: the casing,
 * the bezel, the springs and the tail eye all stay where they are. A capped
 * drive takes its cap and the spring clip inside it, and nothing else.
 */
export const SLIDE_MECHANISM = {
  ids: [
    "usb-shell",
    "contact-plate",
    "pcb",
    "carriage",
    "slider-button",
    "latch-pawl",
    "nand",
    "controller",
    "crystal",
    "led",
    "caps",
  ],
  /** How far the sled travels back into the casing to shut the plug away. */
  travel: SLIDE_EXTENSION,
  /**
   * How far past the modelled position the sled can be pushed out. The model is
   * drawn with 8 mm of shell showing; a thumb pushes it to 11.5, which is as far
   * as a push-slide goes — the shell's back end stays 0.5 mm in the bore, so it
   * is guided rather than hanging on the last millimetre.
   */
  extend: 3.5,
} as const;

export const CAP_MECHANISM = { ids: ["cap", "cap-clip"] as const };

/** One entry per config, so the library is a data file and nothing else. */
export const PENDRIVE_DEVICES: Device[] = PENDRIVE_CONFIGS.map((config) => {
  const ids = {
    ultrafit: { vendorId: "0781", productId: "5583", label: "SanDisk Ultra Fit" },
    kingston: { vendorId: "0951", productId: "1666", label: "Kingston DataTraveler" },
    alcor: { vendorId: "058f", productId: "6387", label: "Alcor Micro flash drive" },
    phison: { vendorId: "13fe", productId: "4200", label: "Phison USB flash drive" },
    cruzer: { vendorId: "0781", productId: "5567", label: "SanDisk Cruzer Blade" },
    exodia: { vendorId: "0951", productId: "1665", label: "Kingston DataTraveler Exodia" },
    bar: { vendorId: "090c", productId: "1000", label: "Samsung BAR Plus" },
    slide: { vendorId: "1f75", productId: "0917", label: "Retractable flash drive" },
    dual: { vendorId: "0781", productId: "5599", label: "SanDisk Ultra Dual Drive" },
    fingerprint: { vendorId: "346d", productId: "5678", label: "Biometric flash drive" },
    card: { vendorId: "13fe", productId: "5523", label: "Credit-card flash drive" },
  }[config.family];

  const parts = config.build && config.build !== "classic"
    ? buildDriveParts(config)
    : buildPendriveParts(config);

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
    // The card drive's whole selling point is how little it takes up, so its
    // card shows the outline of the thing it is imitating.
    scaleReference:
      config.build === "card"
        ? { label: "credit card", note: "85.6 × 54 × 2.2 mm" }
        : undefined,
  };
});

export function getPendriveDevice(id: string): Device | undefined {
  return PENDRIVE_DEVICES.find((device) => device.id === id);
}
