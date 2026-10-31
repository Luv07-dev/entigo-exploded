import type { Device } from "./devices";

/**
 * One physical action a scanned device can actually perform in the model.
 *
 * These are deliberately not invented animations. Each of them moves parts the
 * scan already keeps separate — the click plates, the detachable cable, the
 * headband sliders, the case lid — so the gesture can be trusted as a
 * representation of the object. A device whose parts are baked into one mesh
 * has no entry here rather than a gesture that would have to fake a seam.
 */
export type GestureKind = "press" | "slide" | "spread" | "lid";

export interface GestureSpec {
  /** Which physical action this is. */
  kind: GestureKind;
  /** Button text: the action, in the imperative. */
  label: string;
  /** One line under the button, in plain words. */
  hint: string;
  /** Scan part names the gesture moves. Unused for a lid. */
  parts: string[];
  /** Direction of travel, in model space. Unused for a lid or a spread. */
  axis?: [number, number, number];
  /**
   * Pivot the part around its rear edge instead of sliding the whole part.
   * Used for click plates: the front edge drops onto the switch while the rear
   * edge stays hinged, so the button does not sink into the body as a block.
   */
  hinge?: boolean;
  /** Travel in millimetres, measured at the front edge for a hinge. */
  distance?: number;
  /**
   * Whether the gesture springs back when the button is released. A click is
   * momentary; unplugging a cable or opening a lid is a position you leave it in.
   */
  momentary: boolean;
}

/**
 * The gesture per scanned model.
 *
 * The parts are named exactly as the scan names them, which is the same string
 * the part list and the details panel show, so a rename cannot silently leave a
 * gesture moving nothing.
 */
const BY_MODEL: Record<string, GestureSpec> = {
  g502: {
    kind: "press",
    label: "Click",
    hint: "Hold to press the front of the left button — it pivots on its rear hinge onto the switch.",
    parts: ["Left click button"],
    // A click is a hinge, not a slide. Moving the whole plate downwards made
    // the rear edge sink into the palm shell and the entire button read as a
    // loose block. The viewer turns the plate about its rear edge instead, so
    // only the front drops onto the switch.
    hinge: true,
    distance: 1.7,
    momentary: true,
  },
  g203: {
    kind: "press",
    label: "Click",
    hint: "Hold to press the front of the left click plate — it pivots down onto its switch.",
    parts: ["Left click plate"],
    hinge: true,
    distance: 1.2,
    momentary: true,
  },
  magic: {
    kind: "press",
    label: "Click",
    hint: "Hold to press the front of the touch surface — it pivots onto the switch while the aluminium base stays put.",
    // Only the top shell is the button. Moving the body walls, base and feet
    // with it made the whole mouse sink and let the fixed internals show at the
    // bottom; the top pivots on its rear edge instead, so the front presses and
    // the base stays planted on the desk.
    parts: ["Top touch surface"],
    hinge: true,
    distance: 1.15,
    momentary: true,
  },
  mxv: {
    kind: "press",
    label: "Click",
    hint: "Hold to press the front of the left button, a little under two millimetres onto its switch.",
    parts: ["Left button"],
    hinge: true,
    distance: 1.6,
    momentary: true,
  },
  razer: {
    kind: "slide",
    label: "Unplug the cable",
    hint: "The Huntsman Mini has a detachable USB-C cable. This pulls it out of its socket.",
    parts: ["USB-C cable", "USB-A connector shell", "USB-A tongue", "USB-A gold contacts"],
    axis: [0, 0, -1],
    distance: 11,
    momentary: false,
  },
  jbl: {
    kind: "spread",
    label: "Extend the headband",
    hint: "Each side slides out of the headband on its own rail, the same way you size it to your head.",
    // Everything outboard of the band rides the slider, so both cups move out
    // together instead of the slider arms coming loose from the cups.
    parts: [
      "Headband slider (left)",
      "Hinge housing (left)",
      "Hinge pin (left)",
      "Hinge fork (left)",
      "Ear cushion (left)",
      "Speaker cover (left)",
      "Driver diaphragm (left)",
      "Driver basket (left)",
      "Voice coil (left)",
      "Driver magnet and back plate (left)",
      "Cup shell (left)",
      "Cup back cap (left)",
      "JBL logo plate (left)",
      "Cup yoke (left)",
      "Cup clips (left)",
      "Battery, 500 mAh (left)",
      "Headband slider (right)",
      "Hinge housing (right)",
      "Hinge pin (right)",
      "Hinge fork (right)",
      "Ear cushion (right)",
      "Speaker cover (right)",
      "Driver diaphragm (right)",
      "Driver basket (right)",
      "Voice coil (right)",
      "Driver magnet and back plate (right)",
      "Cup shell (right)",
      "Cup back cap (right)",
      "JBL logo plate (right)",
      "Cup yoke (right)",
      "Cup clips (right)",
      "Main PCB (right)",
      "PCB chips (right)",
      "Button switches (right)",
      "USB-C charging socket (right)",
      "Microphone (right)",
      "Bluetooth antenna (right)",
      "Power button",
      "Volume and play rocker",
      "Button bezels",
      "3.5 mm audio jack",
      "Power LED",
    ],
    distance: 7,
    momentary: false,
  },
  bose: {
    kind: "spread",
    label: "Extend the headband",
    hint: "Each side slides out of the headband, the way you size the headset to your head.",
    // The cup, cushion, driver, board and shell on each side all ride the
    // slider arm; only the headband itself stays put.
    parts: [
      "Headband slider arm (left)",
      "Hinge pins (left)",
      "Hinge screws (left)",
      "Ear cushion (left)",
      "Speaker cover (left)",
      "Driver diaphragm (left)",
      "Driver basket (left)",
      "Voice coil (left)",
      "Driver magnet (left)",
      "Cup shell (left)",
      "Bose logo (left)",
      "Cup fork arm (left)",
      "Cushion mounting ring (left)",
      "Noise-cancelling microphone (left)",
      "Battery, 495 mAh",
      "Left PCB",
      "Left PCB chips",
      "Action button switch",
      "2.5 mm jack socket",
      "Action button bezel",
      "Action button",
      "2.5 mm jack port",
      "Headband slider arm (right)",
      "Hinge pins (right)",
      "Hinge screws (right)",
      "Ear cushion (right)",
      "Speaker cover (right)",
      "Driver diaphragm (right)",
      "Driver basket (right)",
      "Voice coil (right)",
      "Driver magnet (right)",
      "Cup shell (right)",
      "Bose logo (right)",
      "Cup fork arm (right)",
      "Cushion mounting ring (right)",
      "Noise-cancelling microphone (right)",
      "Main PCB",
      "PCB chips",
      "Micro-USB socket",
      "Bluetooth antenna",
      "Button flex board",
      "Button switches",
      "Control bezel",
      "Volume and play buttons",
      "Power and Bluetooth slider",
      "Status LED window",
      "Micro-USB port",
      "Microphone grille",
    ],
    distance: 7,
    momentary: false,
  },
  airpodspro3: {
    kind: "lid",
    label: "Open the lid",
    hint: "The case lid swings on its hinge; the AirPods stay seated in their pockets.",
    parts: [],
    momentary: false,
  },
  buds: {
    kind: "lid",
    label: "Open the lid",
    hint: "The case lid swings on its hinge; the buds stay seated in their cradle.",
    parts: [],
    momentary: false,
  },
  airpods: {
    kind: "lid",
    label: "Open the lid",
    hint: "The case lid swings on its hinge; the AirPods stay seated in the holder.",
    parts: [],
    momentary: false,
  },
};

/**
 * Gestures for the hand-built models, keyed by part id rather than by name:
 * those models never came from a scan, so there are no scan names to match.
 * Only the parts that ride the movement are listed — extending a headband
 * moves the sliders, yokes and cups, not the headband they slide out of.
 */
const BY_DEVICE: Record<string, GestureSpec> = {
  "headphone-hdb630": {
    kind: "spread",
    label: "Extend the headband",
    hint: "Each cup slides out on its rail, the way you size a headphone to your head.",
    parts: [
      "hp-pad-left",
      "hp-pad-right",
      "hp-cup-left",
      "hp-cup-right",
      "hp-slider-left",
      "hp-slider-right",
      "hp-yoke-left",
      "hp-yoke-right",
      "hp-baffle-left",
      "hp-baffle-right",
      "hp-driver-left",
      "hp-driver-right",
      "hp-mics-left",
      "hp-mics-right",
    ],
    distance: 6,
    momentary: false,
  },
};

export function gestureFor(device: Device | null | undefined): GestureSpec | null {
  if (!device) return null;
  const file = device.model?.file;
  if (file) return BY_MODEL[file] ?? null;
  return BY_DEVICE[device.id] ?? null;
}
