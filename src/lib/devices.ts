import { PENDRIVE_DEVICES } from "./pendrive";
import { DRIVE_FAULTS } from "./faults";
import { GALAXY_WATCH_8 } from "./watch";
import { MOUSE_MODEL_DEVICES } from "./mouse-models";
import { USB_A_PLUG, USB_A_PLUG_TONGUE_DROP, usbAPlugContacts, usbAPlugShell, usbAPlugTongue } from "./usb-a-plug";
import type { MaterialId } from "./materials";
import type { ChipMark, PcbPlacement } from "./variant";

/* -------------------------------------------------------------------------- */
/*  Schema                                                                    */
/* -------------------------------------------------------------------------- */

export type DeviceCategory =
  | "pendrive"
  | "keyboard"
  | "mouse"
  | "headset"
  | "phone"
  | "smartwatch"
  | "webcam"
  | "controller"
  | "laptop";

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
  | { kind: "box"; size: [number, number, number]; chamfer?: number;
      /** A recessed channel under the box, for a slider that rides in a slot. */
      slot?: boolean }
  | {
      kind: "plate";
      size: [number, number];
      thickness: number;
      corner: number;
      /** A 45° edge chamfer of this size, taken off the perimeter. */
      chamfer?: number;
    }
  | { kind: "cylinder"; radius: number; height: number; axis?: "x" | "y" | "z"; hole?: number }
  | { kind: "torus"; radius: number; tube: number }
  /**
   * A pressed end cap: a flat plate whose rounded outline lies in the YZ plane,
   * so its silhouette can follow a tube's bore. `plate` rounds in XZ, which is
   * the wrong face for a cap that is seen end-on.
   */
  | {
      kind: "endCap";
      /** [height along Y, width along Z]. */
      size: [number, number];
      /** Depth along X, into the tube. */
      thickness: number;
      corner: number;
    }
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
      /** Width of the board the seat rails and ribs are cut for. */
      seatWidth?: number;
      /** Ridges that press the board down onto its seat. */
      ribs?: boolean;
      /** Snap-fit hooks, as a count: two to four along each wall. */
      clips?: number;
      /** Screw posts, as a count: two or four. */
      bosses?: number;
      /** The ultrasonic weld ridge that fuses this half to the other. */
      weld?: boolean;
      /** The opening the plug shell leaves through, cut to the shell's own size. */
      plugExit?: { height: number; width: number };
      /**
       * The wall that closes the casing behind the plug, slotted for the board.
       * Without it the plug's hollow bore looks straight into the body: through
       * the mouth you saw the inside of the drive instead of its end wall.
       */
      noseSlot?: { centre: number; height: number; width: number };
      /**
       * Cut the nose open for the plug instead of leaving a closed front wall
       * with a collar drawn on it. A push-slide retracts, so its casing has to
       * have a real hole at the front: through it you see the shell sitting in
       * the drive when the plug is shut away.
       */
      noseOpening?: boolean;
      /** If true, the pocket is shown cut open along the seam so the seat reads. */
      cut?: boolean;
      /**
       * A window through the closed face, given as the aperture's own size:
       * the sensor well in a biometric drive's top half, and the opening a
       * light pipe shows through.
       */
      window?: { length: number; width: number };
      /**
       * A real opening through the closed face rather than a recess: the slot a
       * push-slide's thumb button travels in, cut clean through the roof.
       */
      slot?: { length: number; width: number };
      /**
       * Guide rails moulded into the floor of a lower half, with detent notches
       * taken out of the underside of one of them: the track a slider carriage
       * rides on, and the two positions its pawl can lock into.
       */
      guideRails?: {
        /** Section of one rail: width across the drive, height off the floor. */
        width: number;
        height: number;
        /** How far each rail sits from the drive's centreline. */
        z: number;
        /** How far the rail stands off the pocket floor, for the pawl below it. */
        lift?: number;
        /** Length along the drive, and where its front end sits, in local x. */
        length: number;
        front: number;
        /** Detent notches as local x positions, with their own size. */
        notches: number[];
        notchWidth: number;
        notchDepth: number;
      };
    }
  /**
   * The stamped arm of a swivel drive: a flat steel plate with a pivot hole
   * the rivet runs through, a bracket folded down at the nose, and a detent
   * nub that clicks it shut against the casing.
   */
  | {
      kind: "swivelArm";
      /** Plan of the plate: [length along X, width along Z]. */
      size: [number, number];
      /** Sheet thickness. */
      thickness: number;
      /** Local x of the pivot hole, so the pin's gap is real. */
      pivot: number;
      /** Radius of the pivot hole around the pin. */
      hole: number;
      /** How far the bracket folds down past the plate, in millimetres. */
      fold: number;
      /** The detent nub that holds the arm against the casing. */
      detent?: boolean;
      /** Radius of the lanyard hole at the arm's far end, when it has one. */
      lanyard?: number;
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
      /** The retention bump a cap clicks over on its way on. */
      bumps?: boolean;
      /**
       * A recess in the inner face of the closed end, for the spring clip a cap
       * carries: the seat is cut back into the wall so the clip sits below the
       * surface with the plug under it, rather than standing on the outside.
       */
      clipSeat?: { length: number; width: number; depth: number };
      /**
       * A slot through the closed end over that seat, so the clip can be seen
       * pressing on the plug through the cap's own top wall.
       */
      window?: { length: number; width: number };
    }
  /**
   * A USB Type-A plug shell: an extruded rounded-rectangle profile with a hole
   * through it, so the tube is hollow and you can look into the opening and see
   * the tongue, rather than a solid block where a plug should be.
   */
  | {
      kind: "plugShell";
      length: number;
      height: number;
      width: number;
      wall: number;
      /** Radius of the four long edges, so the section is a rounded rectangle. */
      corner?: number;
      /** Lead-in chamfer around the mouth. */
      chamfer?: number;
      /** The four pressed dents that catch a port's spring fingers. */
      dimples?: boolean;
      /** The two stamped spring windows in the top face of the sleeve. */
      windows?: boolean;
      /** How many gold contacts sit on the block inside this shell. */
      count?: number;
      /** If true, the shell is sliced lengthwise so the interior reads from the front. */
      section?: boolean;
    }
  /**
   * The gold contacts on the board's tongue: four for USB 2.0, or four plus a
   * second row of five for USB 3.0, on USB's own 2.6 mm pitch.
   */
  | {
      kind: "fingers";
      count: number;
      length: number;
      thickness: number;
      span: number;
      /** How far a second row is set back from the first, in millimetres. */
      stagger?: number;
      /** Width of one gold pad. */
      padWidth?: number;
      /** The amber stiffener the pads are plated onto. */
      stiffener?: boolean;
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
      /**
       * Thickness of the tongue where it runs inside a Type-A sleeve. A 0.8 mm
       * board cannot be 1.0 mm thick, so the tongue is built up by the moulded
       * backing underneath it over the part that enters the shell.
       */
      tongueThickness?: number;
      /**
       * The stiffener moulded under the tongue, where the tongue runs inside a
       * shell: 0.7 mm under the 0.8 mm board is the 1.5 mm a port is cut for.
       */
      tongueBacking?: number;
      /**
       * Which drive this board belongs to. It seeds the whole surface — mask,
       * copper, vias, silkscreen — so two boards are never the same drawing.
       */
      variant: string;
      /** Solder mask colour: what actually tells cheap boards apart. */
      mask?: string;
      /** Contacts on the tongue: 4 for USB 2.0, 9 for USB 3.0. */
      fingers?: number;
      /** How many copper layers the board is made of. */
      layers?: 2 | 4;
      /** Where this board's components actually sit, in board millimetres. */
      placements?: PcbPlacement[];
      /** If true, the board contributes the contact tongue and the mask is opened on its front edge. */
      tongueFormedByBoard?: boolean;
    }
  /** A chip package, with its terminals and its index mark. */
  | {
      kind: "chip";
      size: [number, number, number];
      legs?: "gullwing" | "bga" | "pads" | "none";
      dot?: boolean;
      /** Explicit pin-1 dot when the package's own shape wants one without the
          generic chip body index mark. */
      pinDot?: boolean;
      /** A stamped marking on the chip lid, for parts that carry their own
          identifier beyond the body marking. */
      lidMark?: boolean;
      /** A glowing lid, for an indicator rather than a memory package. */
      lens?: boolean;
      /** The laser marking etched into the lid. */
      mark?: ChipMark;
      /** Terminal count, where the package has one to count. */
      pins?: number;
    }
  /** Several small passives loose in one place on a board. */
  | {
      kind: "cluster";
      /** [spread along X, package height, spread along Z]. */
      size: [number, number, number];
      count: number;
      body: "mlcc" | "resistor";
    }
  /**
   * A compression spring, drawn as a real helix rather than a stack of rings:
   * the pitch, the wire and the closed end coils are all real, which is what
   * makes a return spring read as a spring at a glance.
   */
  | {
      kind: "spring";
      /** Coil radius, centre of the wire to the axis. */
      radius: number;
      /** Free length along the axis. */
      height: number;
      /** Wire diameter. */
      wire: number;
      coils: number;
      axis?: "x" | "y" | "z";
    }
  /**
   * The moulded thumb button of a push-slide drive: a ridged pad on a neck
   * that rides through a slot in the upper casing.
   */
  | {
      kind: "sliderButton";
      /** [length along X, height, width along Z]. */
      size: [number, number, number];
      /** Grip ridges across the top. */
      ribs?: number;
      /**
       * The flange under the casing roof: wider than the slot the button rides
       * in, so the button is captive and can never be pulled out of the drive.
       *
       * `front` and `back` are its reach either side of the neck, in millimetres
       * along X (front being towards the nose). Left out, both are half of
       * `length`; a button whose slot sits behind its rest position needs a
       * longer front than back, or the flange reaches through the tail.
       */
      base?: { length: number; width: number; thickness: number; front?: number; back?: number };
    }
  /**
   * The sled the board rides on inside a sliding or tubular body: a floor, two
   * guide rails and a seat the board is pressed down into.
   */
  | {
      kind: "carriage";
      size: [number, number, number];
      /** Rails the sled runs along, one either side. */
      rails?: boolean;
      /** Ledges that hold the board flat, plus the stop at the front. */
      seat?: boolean;
    }
  /**
   * The latch that holds a push-slide drive open or shut: a leaf with a tooth
   * that drops into a detent notch, pivoting on its own moulded boss.
   */
  | {
      kind: "pawl";
      size: [number, number, number];
      /** How far the tooth stands proud of the leaf. */
      tooth: number;
      /** Local x of the pivot boss. */
      pivot: number;
    }
  /**
   * An extruded ring: a rounded-rectangle profile with the middle taken out and
   * both ends open. A front bezel, a sensor trim ring and a one-piece metal
   * sleeve are all this shape at different lengths.
   */
  | {
      kind: "bezel";
      /** Outer size of the profile: width along Z, height along Y. */
      width: number;
      height: number;
      /** Length along X, so the axis of the ring is the drive's length axis. */
      depth: number;
      wall: number;
      corner: number;
      /**
       * A closed end, with one opening for the plug. The plate sits on the
       * outside face of the sleeve, so the board and carrier behind it stay
       * hidden and the connector appears to pass through a real nose.
       */
      frontExit?: { height: number; width: number; y?: number };
      /** The same, at the +x end: a Type-C plug or a tail connector. */
      backExit?: { height: number; width: number; y?: number };
    }
  /**
   * The clear acrylic pipe that carries an indicator's light to a window in the
   * casing: a bar, a turned-down foot over the LED and a lens where it shows.
   */
  | {
      kind: "lightPipe";
      /** [length along X, height, width along Z]. */
      size: [number, number, number];
      /** How far the tail bends down towards the LED. */
      bend: number;
    }
  /**
   * A flat washer: a ring lying in the plane of the device, wall and hole real.
   * A sensor trim ring and a moulded keyring eye are both this shape.
   */
  | {
      kind: "ring";
      /** Plan: [length along X, width along Z]. */
      size: [number, number];
      /** Height of the ring. */
      thickness: number;
      wall: number;
      corner: number;
    }
  /**
   * A USB Type-C plug shell: the same folded tube idea as Type-A, extruded from
   * a stadium profile, at 8.25 × 2.4 mm.
   */
  | {
      kind: "cShell";
      length: number;
      height: number;
      width: number;
      wall: number;
    }
  /**
   * The tongue inside a Type-C plug: contacts on both faces, which is why a
   * Type-C plug works either way up.
   */
  | {
      kind: "cTongue";
      length: number;
      width: number;
      thickness: number;
      /** Contacts per face: twelve on a full 24-pin plug. */
      contacts: number;
    }
  /**
   * A flexible printed circuit: a thin ribbon that folds between two boards,
   * drawn as a swept rectangle along a curve so it has a real bend radius.
   */
  | {
      kind: "flex";
      length: number;
      width: number;
      thickness: number;
      /** How far the ribbon steps sideways from end to end. */
      bend: number;
    }
  /**
   * Chip-on-board flash or controller: the bare die glued straight to the board
   * and sealed under a blob of epoxy, with the bond wires running out of it.
   */
  | {
      kind: "cob";
      /** Footprint on the board: [length along X, width along Z]. */
      size: [number, number];
      /** Height of the epoxy dome above the board. */
      height: number;
      /** Bond wires drawn around the die. */
      bondWires?: number;
    }
  /**
   * A fingerprint sensor module: a small carrier board with the capacitive die
   * mounted proud of it, sitting under a bezel ring.
   */
  | {
      kind: "sensor";
      size: [number, number, number];
      /** Side length of the square sensing die. */
      die: number;
    }
  /**
   * A zero-insertion-force connector: a body with a hinged lid that clamps a
   * flex down onto its row of gold contacts.
   */
  | {
      kind: "connector";
      size: [number, number, number];
      contacts: number;
    }
  /**
   * A die-cut spacer: a thin plate with rectangular cut-outs, one per component
   * it has to clear inside a wafer-thin card body.
   */
  | {
      kind: "cardFrame";
      /** Plan: [length along X, width along Z]. */
      size: [number, number];
      thickness: number;
      /** Cut-outs in local board millimetres: [x, z, length, width]. */
      cutouts: Array<[number, number, number, number]>;
    }
  /**
   * A spring clip: the two arms inside a cap that grip the plug shell, or the
   * ring that keeps a cap tethered to the body.
   */
  | {
      kind: "clip";
      size: [number, number, number];
      arms: number;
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
  /**
   * The sub-features to look at once the camera is close on this part: the
   * things you can actually see and touch, in the words a technician would use
   * for them. Rendered as callout chips in the part panel.
   */
  features?: string[];
  /**
   * How this part fails in the field. Resolved per role from `src/lib/faults.ts`
   * for the generated models, and set here for the hand-authored ones.
   */
  failure?: string;
  /** The one test that tells this failure from the next one. */
  check?: string;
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
  /**
   * A familiar object drawn beside the model in its library card, for the one
   * device whose whole point is how little it takes up.
   */
  scaleReference?: { label: string; note: string };
  parts: Part[];
  usbIds: UsbId[];
  /**
   * Set for devices drawn from a real model file by the standalone viewer in
   * src/mouse, rather than from the procedural part builders.
   */
  model?: { file: "g502" | "g203" | "magic" | "mxv" | "razer" | "g413" | "buds" | "airpods" | "jbl" | "bose" | "airpodspro3" | "airpodsmax" | "iphone17" | "applewatchultra2" | "applewatchseries9" | "zfold7" | "iphone18" | "iphone16" | "s26ultra" | "iphoneduofold" | "macbookair15" | "asustufdash" | "asusscar17" | "macbookpro16" | "asuszephyrusduo16" | "hpstream14" | "tabs8ultra" };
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
    partCount: "20–23 parts",
  },
  {
    id: "mouse",
    label: "Mouse",
    blurb:
      "An optical sensor, two switches and a scroll encoder on one small board — wired, wireless, upright or perforated.",
    partCount: "24–31 parts",
  },
  {
    id: "headset",
    label: "Headphones & earbuds",
    blurb:
      "Earbuds and headphones: a driver, a cell and a small board in each, and the case or wire that joins them.",
    partCount: "26–55 parts",
  },
  {
    id: "phone",
    label: "Phone",
    blurb:
      "A glass sandwich around a battery: a stacked logic board, three cameras, a wireless-charging coil and a vapor chamber, all held in one machined frame.",
    partCount: "120–252 parts",
  },
  {
    id: "smartwatch",
    label: "Smartwatch",
    blurb:
      "A display, a battery and a heart-rate sensor in a sealed case, with a strap that is meant to come off.",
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
  {
    id: "laptop",
    label: "Laptop",
    blurb:
      "A thin aluminium shell around a keyboard, a battery and one small board: a fanless chip, a hinge that carries the screen cable, and a display built as a stack of films.",
    partCount: "149–268 parts",
  },
];

/* -------------------------------------------------------------------------- */
/*  The pendrive                                                              */
/* -------------------------------------------------------------------------- */

/**
 * A 32 GB USB 3.0 flash drive with a slider-less cap. Everything is in
 * millimetres and matches real component packages: a USB Type-A plug is
 * 11.2 × 4.5 × 12.0 mm, the body is 50 × 7.2 × 18 mm, and the chips sit on a
 * 1.0 mm FR-4 board.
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
    position: [-23.6, 0, 0],
    explode: [-40, 0, 0],
    teardownOrder: 1,
    // Hollow, open towards the body, with the two ridges and the retention bump
    // that grip the shell — and the reason a cap clicks on and then rots loose.
    // The open end stops a tenth short of the nose; the cavity is the plug plus
    // two tenths, behind a full one-millimetre wall.
    shape: { kind: "tube", size: [15, 6.7, 14.2], wall: 1, open: "+x", ribs: true, bumps: true },
  },
  {
    id: "casing-upper",
    name: "Upper casing",
    spec: "ABS/PC · 50 × 4.4 × 18 mm",
    material: "plasticBody",
    materialUse: "Injection-moulded ABS/PC blend",
    summary: "The top half of the two-piece body. Also the drive's label.",
    detail:
      "Held to the lower half by four snap clips and nothing else. No screws, no glue: a thin blade in the seam pops it. Inside you can see the two ribs that press the board down so it cannot rattle.",
    connectsTo:
      "Snaps onto the lower casing along the whole seam. Presses on the top of the PCB.",
    position: [9, 2.6, 0],
    explode: [0, 34, 0],
    teardownOrder: 2,
    shape: {
      kind: "tray",
      size: [50, 18],
      height: 5.2,
      wall: 1,
      corner: 3.6,
      open: "down",
      seatWidth: 13.5,
      ribs: true,
      clips: 4,
      weld: true,
      plugExit: { height: USB_A_PLUG.height, width: USB_A_PLUG.width },
    },
  },
  {
    id: "casing-lower",
    name: "Lower casing",
    spec: "ABS/PC · 50 × 4.4 × 18 mm",
    material: "plasticBody",
    materialUse: "Injection-moulded ABS/PC blend",
    summary: "The bottom half, and the piece that actually holds the board.",
    detail:
      "Carries two moulded rails and a step at the front. The step is the mechanical stop for the PCB, so the board can only go in one way and only one distance. The four snap clips you see on the inside are what the upper half grabs.",
    connectsTo:
      "The PCB sits in its rails. The USB shell is pressed into the front opening.",
    position: [9, -2.6, 0],
    explode: [0, -34, 0],
    teardownOrder: 3,
    shape: {
      kind: "tray",
      size: [50, 18],
      height: 5.2,
      wall: 1,
      corner: 3.6,
      open: "up",
      seatWidth: 13.5,
      ribs: true,
      clips: 4,
      weld: true,
      plugExit: { height: USB_A_PLUG.height, width: USB_A_PLUG.width },
    },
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
    position: [38.6, 0, 0],
    explode: [30, 0, 0],
    teardownOrder: 4,
    shape: { kind: "torus", radius: 3.4, tube: 1.1 },
  },
  {
    id: "usb-shell",
    name: "USB Type-A shell",
    spec: "Steel · 11.2 × 4.5 × 13.5 mm",
    material: "metalShell",
    materialUse: "0.3 mm stamped and folded steel",
    summary: "The four metal walls that hold the plug square inside a USB port.",
    detail:
      "Stamped from one sheet and folded into a tube. The two small dimples on the top wall are what you feel as a click when the drive seats: they catch the port's spring fingers. The shell is also the ground connection.",
    connectsTo:
      "Pressed into the front opening of the casing. Slips over the contact tongue. Ties to PCB ground.",
    features: ["lead-in chamfer", "retention dimples", "folded seam", "rear flange"],
    position: [-21.25, 0, 0],
    explode: [-26, 0, 0],
    teardownOrder: 5,
    // Outer 11.2 × 4.5 mm, 0.3 mm wall, hollow and open at the front, with the
    // last 1.5 mm inside the casing's opening. The shared plug builder draws it.
    shape: usbAPlugShell(13.5),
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
    explode: [6, -22, -26],
    teardownOrder: 6,
    // A slider sitting mid-travel in its own slot: the channel in front of it
    // is the travel, which is what makes it read as a switch rather than a bump.
    shape: { kind: "box", size: [6, 3.2, 2.4], slot: true },
  },
  {
    id: "pcb",
    name: "PCB",
    spec: "FR-4 · 46 × 1.0 × 13.5 mm, 2 layer",
    material: "solderMask",
    materialUse: "1.0 mm FR-4 with green solder mask",
    summary: "Holds every chip and wires them to the four USB contacts.",
    detail:
      "Two copper layers on a fibreglass core. The front narrows to 11.8 mm so it fits inside the metal shell — that narrow end is the contact tongue. The white lines are silkscreen: part numbers for whoever has to repair it.",
    connectsTo:
      "Stacks on the lower casing rails. Front edge becomes the tongue. Every component is soldered to its pads.",
    features: ["gold fingers", "NAND pad", "crystal pad", "vias", "silkscreen", "test points"],
    // The front of the board is the tongue that runs inside the plug shell,
    // stopping half a millimetre short of its mouth — and it stands on the
    // floor of that shell, so the board itself runs this far below the axis.
    position: [-4.5, USB_A_PLUG_TONGUE_DROP, 0],
    explode: [20, 0, 0],
    teardownOrder: 7,
    // Board-local millimetres: every component below is at its own rest position
    // minus the board's own, so the plan draws around the parts that are there.
    shape: {
      kind: "board",
      length: 46,
      width: 13.5,
      /*
       * 2 mm longer than the nose is from the front of the board, so the step
       * out to the wide part of the board happens 2 mm *inside* the moulding.
       * At 11.5 it landed exactly on the nose plane, where the casing's 3.6 mm
       * corner radius has already curved away: the two front corners of the
       * board stood a quarter of a millimetre proud of the rounded corner and
       * that sliver of green solder mask was visible beside the plug as soon as
       * the cap came off.
       */
      tongue: 13.5,
      // Thickness and tongue width come from the plug the board runs into.
      ...usbAPlugTongue(),
      variant: "kingston-dt",
      mask: "#1b5c3b",
      fingers: 9,
      layers: 2,
      placements: [
        { id: "controller", role: "controller", x: 2, z: 0, length: 7, width: 7, side: "front", pins: 32, designator: "U1" },
        { id: "nand", role: "nand", x: 15, z: 0, length: 15, width: 11, side: "front", pins: 48, designator: "U2" },
        { id: "crystal", role: "crystal", x: -7, z: 4.2, length: 3.2, width: 2.5, side: "front", designator: "Y1" },
        { id: "cap-1", role: "cap", x: -14.75, z: -4.95, length: 0.9, width: 0.5, side: "front", designator: "C1" },
        { id: "cap-2", role: "cap", x: -9.25, z: -4.95, length: 0.9, width: 0.5, side: "front", designator: "C2" },
        { id: "cap-3", role: "cap", x: -14.75, z: -2.25, length: 0.9, width: 0.5, side: "front", designator: "C3" },
        { id: "cap-4", role: "cap", x: -9.25, z: -2.25, length: 0.9, width: 0.5, side: "front", designator: "C4" },
        { id: "r-1", role: "resistor", x: -9.9, z: -6.475, length: 1, width: 0.55, side: "front", designator: "R1" },
        { id: "r-2", role: "resistor", x: -5.1, z: -6.475, length: 1, width: 0.55, side: "front", designator: "R2" },
        { id: "r-3", role: "resistor", x: -9.9, z: -2.725, length: 1, width: 0.55, side: "front", designator: "R3" },
        { id: "led", role: "led", x: 21.5, z: 0, length: 1.6, width: 0.8, side: "back", designator: "D1" },
      ],
    },
  },
  {
    id: "contact-plate",
    name: "Contact plate",
    spec: "9 contacts · 6 × 1.7 mm, 2.6 mm pitch",
    material: "gold",
    materialUse: "Gold flash over nickel, on a moulded PBT block",
    summary: "The nine surfaces that carry power and data into the drive.",
    detail:
      "Nine flat pads on the tongue, at the pitch USB specifies: four in the row nearest the tip and five more behind them, which is what makes this a USB 3.0 plug rather than a 2.0 one. They are gold-flashed because gold does not oxidise — a drive that lived in a pocket for ten years still makes contact. Under the pads is an amber polyimide stiffener so the tongue cannot flex.",
    connectsTo:
      "Plated onto the PCB tongue. Rubbed by the port's spring contacts when inserted.",
    features: ["gold fingers", "chamfered lead-in", "second contact row", "polyimide stiffener"],
    // Printed on the tongue's top face at its front end: looking into the
    // opening you see the shell wall, the dark gap where the port's own tongue
    // slides in, then the gold pads on the tongue, then the tongue itself.
    position: [-25.5, USB_A_PLUG_TONGUE_DROP + USB_A_PLUG.tongueThickness / 2 + 0.05, 0],
    // Printed on the tongue: it leaves along the drive's axis and lifts off
    // the board it is printed on.
    explode: [20, 8, 0],
    teardownOrder: 8,
    // Nine: four USB 2.0 contacts, and the second row of five behind them that
    // is the only visible difference between a 2.0 and a 3.0 plug. The four
    // are the shared pads: 1.5 mm of gold on a 2.5 mm pitch.
    shape: usbAPlugContacts(9),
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
    features: ["laser marking", "pin-1 dot", "gull-wing leads", "bevelled package"],
    position: [10, 1.1 + USB_A_PLUG_TONGUE_DROP, 0],
    explode: [8, 24, 0],
    teardownOrder: 9,
    shape: {
      kind: "chip",
      size: [15, 1.2, 11],
      legs: "gullwing",
      dot: true,
      pins: 48,
      mark: { maker: "KIOXIA", part: "TC58NVG2S0H", date: "2411", extra: "32G·2L" },
    },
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
    features: ["exposed pads", "pin-1 dot", "part marking", "ground pad"],
    position: [-3, 1.05 + USB_A_PLUG_TONGUE_DROP, 0],
    explode: [-2, 28, 0],
    teardownOrder: 10,
    shape: {
      kind: "chip",
      size: [7, 1.1, 7],
      legs: "none",
      dot: true,
      pins: 32,
      mark: { maker: "KINGSTON", part: "DT-USB3", date: "2411", extra: "QFN-32" },
    },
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
    features: ["stamped frequency", "drawn-can seam", "end pads"],
    position: [-12, 0.9 + USB_A_PLUG_TONGUE_DROP, 4.2],
    explode: [-18, 22, 12],
    teardownOrder: 11,
    // Two end pads and a seam across the lid, stamped with the frequency.
    shape: {
      kind: "chip",
      size: [3.2, 0.8, 2.5],
      legs: "pads",
      mark: { maker: "12.000", part: "MHz", date: "", light: true },
    },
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
    position: [-13.6, 0.79 + USB_A_PLUG_TONGUE_DROP, -4.8],
    explode: [-18, -16, -11],
    teardownOrder: 12,
    // Four packages in one place: the cluster is the footprint, not the part.
    shape: { kind: "cluster", size: [3.6, 0.55, 1.1], count: 4, body: "mlcc" },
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
    position: [-8.4, 0.8 + USB_A_PLUG_TONGUE_DROP, -4.8],
    explode: [-8, -18, -12],
    teardownOrder: 13,
    shape: { kind: "cluster", size: [3.2, 0.6, 1.0], count: 3, body: "resistor" },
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
    // On the underside of the board, opposite the flash: it can then sit at the
    // tail without occupying the NAND package's shadow.
    position: [16, -0.91 + USB_A_PLUG_TONGUE_DROP, 6.0],
    explode: [6, -20, -14],
    teardownOrder: 14,
    shape: { kind: "chip", size: [1.6, 0.7, 0.8], legs: "none", lens: true },
  },
];

const PENDRIVE: Device = {
  id: "pendrive",
  name: "USB flash drive",
  category: "pendrive",
  status: "live",
  tagline: "A metal shell, one flash chip, one controller.",
  description:
    "A 32 GB USB 3.0 thumb drive. Four contacts on a tongue, a piece of fibreglass, two chips, and a quartz crystal keeping time. Pull it apart below. This is a typical Kingston DataTraveler design for that model.",
  specs: [
    { label: "capacity", value: "32 GB" },
    { label: "interface", value: "USB 3.0" },
    { label: "parts", value: "14" },
    { label: "board", value: "2-layer FR-4" },
  ],
  envelope: [69, 16, 20],
  // The fault text lives in one dictionary so the same part cannot be described
  // differently here and on the drives generated in pendrive.ts.
  parts: PENDRIVE_PARTS.map((part) => {
    const fault = DRIVE_FAULTS[part.id];
    return fault ? { ...part, ...fault } : part;
  }),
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
  version: 2,
  updated: "2026-10-31",
  categories: CATEGORIES,
  // The Kingston DataTraveler is the hand-authored model; the pendrives are
  // generated from their configs in pendrive.ts and the mice from theirs in
  // mouse.ts. Another device is another config and nothing else.
  //
  // The earbuds and the scanned headphones come in with the mice in
  // MOUSE_MODEL_DEVICES. The procedural AirPods in headset.ts stay retired.
  devices: [
    PENDRIVE,
    ...PENDRIVE_DEVICES,
    ...MOUSE_MODEL_DEVICES,
    GALAXY_WATCH_8,
    ...COMING_SOON,
  ],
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
  /**
   * The HID usage that identifies what the device *is*, when the browser
   * reports one: 01:02 is a mouse, 01:06 a keyboard. It is the one signal a
   * cheap mouse with no name of its own still carries.
   */
  usagePage?: string;
  usage?: string;
  /** Only available from the File System Access fallback. */
  label?: string;
  capacityBytes?: number;
  freeBytes?: number;
}

/** HID usage pages and usages a peripheral library cares about. */
export const HID_USAGE = {
  genericDesktop: "01",
  mouse: "02",
  keyboard: "06",
} as const;

/** What kind of device a readout describes, as far as it can be told. */
export type DeviceKind = "mouse" | "keyboard" | "flash" | "unknown";

export function kindOf(readout: DeviceReadout): DeviceKind {
  const usagePage = (readout.usagePage ?? "").toLowerCase();
  const usage = (readout.usage ?? "").toLowerCase();
  if (usagePage === HID_USAGE.genericDesktop) {
    if (usage === HID_USAGE.mouse) return "mouse";
    if (usage === HID_USAGE.keyboard) return "keyboard";
  }
  const haystack = `${readout.manufacturer ?? ""} ${readout.productName ?? ""} ${readout.label ?? ""}`.toLowerCase();
  if (/\bmouse\b|optical mouse|wireless mouse/.test(haystack)) return "mouse";
  if (/keyboard/.test(haystack)) return "keyboard";
  if (/flash|thumb|pen\s?drive|usb\s?(disk|drive|storage)/.test(haystack)) return "flash";
  return "unknown";
}

export const USB_NORMALISE = (value: number | undefined): string | undefined =>
  value === undefined ? undefined : value.toString(16).padStart(4, "0").toLowerCase();

/**
 * Match a raw readout against the local library, and say how sure the match is.
 *
 * Vendor + product id is the only reliable signal. A HID usage says what the
 * device is when nothing else does, which is what lets a mouse with no name of
 * its own open the closest model instead of opening nothing.
 */
export interface DeviceMatch {
  device: Device;
  /** True when the ids were not recognised and a class match was used instead. */
  closest: boolean;
}

export function matchDeviceWithConfidence(readout: DeviceReadout): DeviceMatch | null {
  const vid = readout.vendorId?.toLowerCase();
  const pid = readout.productId?.toLowerCase();

  if (vid && pid) {
    const byId = DEVICE_LIBRARY.devices.find((device) =>
      device.usbIds.some(
        (id) => id.vendorId.toLowerCase() === vid && id.productId.toLowerCase() === pid,
      ),
    );
    if (byId) return { device: byId, closest: false };
  }

  const haystack = `${readout.manufacturer ?? ""} ${readout.productName ?? ""} ${
    readout.label ?? ""
  }`.toLowerCase();

  if (haystack.trim()) {
    const byName = DEVICE_LIBRARY.devices.find((device) => {
      const words = device.name.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      words.push(...device.usbIds.map((id) => id.label.toLowerCase()));
      return words.some((word) => word.length > 3 && haystack.includes(word));
    });
    if (byName) return { device: byName, closest: false };
  }

  const kind = kindOf(readout);
  if (kind === "mouse") {
    const closest = getDevice("mouse-compact") ?? DEVICE_LIBRARY.devices.find((d) => d.category === "mouse") ?? null;
    if (closest) return { device: closest, closest: true };
  }
  if (kind === "keyboard") {
    const closest = getDevice("keyboard-compact") ?? DEVICE_LIBRARY.devices.find((d) => d.category === "keyboard" && d.status === "live") ?? null;
    if (closest) return { device: closest, closest: true };
  }
  if (kind === "flash") {
    const drive = getDevice("pendrive");
    if (drive) return { device: drive, closest: false };
  }

  // Same vendor, different product: still useful — we know the maker.
  if (vid) {
    const byVendor = DEVICE_LIBRARY.devices.find((device) =>
      device.usbIds.some((id) => id.vendorId.toLowerCase() === vid),
    );
    if (byVendor) return { device: byVendor, closest: true };
  }

  return null;
}

/** The matched model, for the callers that only want the device. */
export function matchDevice(readout: DeviceReadout): Device | null {
  return matchDeviceWithConfidence(readout)?.device ?? null;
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
