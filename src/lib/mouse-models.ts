import { MOUSE_MODEL_META, type MouseModelMeta } from "@/mouse/models-meta";
import type { Device, Part, SpecRow } from "./devices";
import type { MaterialId } from "./materials";
import { MOUSE_FAULTS } from "./faults";

/* -------------------------------------------------------------------------- */
/*  The four scanned mice                                                     */
/*                                                                            */
/*  Each of these is a real model file (src/mouse/models) drawn by the         */
/*  standalone viewer in src/mouse, not by the procedural builders. This file  */
/*  holds what the library and the explorer need around it: the card text,   */
/*  and a plain-language write-up for every part.                             */
/* -------------------------------------------------------------------------- */

export type MouseFile = MouseModelMeta["file"];

interface MouseInfo {
  id: string;
  file: MouseFile;
  name: string;
  tagline: string;
  description: string;
  specs: SpecRow[];
}

const MOUSE_INFO: MouseInfo[] = [
  {
    id: "mouse-gaming",
    file: "g502",
    name: "Logitech G502 Hero Gaming Mouse",
    tagline: "A braided cable, a sensor, and a rack of buttons.",
    description:
      "A wired gaming mouse with a sculpted shell, a heavy scroll wheel, a row of thumb buttons, a removable weight tray and a braided USB cable. Pull it apart to see the board, the optical sensor and the switches under each button.",
    specs: [
      { label: "connection", value: "wired USB" },
      { label: "buttons", value: "11" },
      { label: "weights", value: "tray" },
    ],
  },
  {
    id: "mouse-compact",
    name: "Logitech G203 Lightsync Gaming Mouse",
    file: "g203",
    tagline: "A small shell, one board, two switches.",
    description:
      "A compact wired mouse with a glossy shell, a side light strip and a short fixed cable. It is the simplest of the four: one board, an optical sensor and a pair of micro-switches under the main buttons.",
    specs: [
      { label: "connection", value: "wired USB" },
      { label: "buttons", value: "6" },
      { label: "lighting", value: "side strip" },
    ],
  },
  {
    id: "mouse-touch",
    name: "Apple Magic Mouse",
    file: "magic",
    tagline: "No buttons: a touch surface over one battery.",
    description:
      "A wireless mouse with no visible buttons. The whole top is a touch surface, an aluminium body holds a rechargeable cell and a single board, and the only moving parts are the feet.",
    specs: [
      { label: "connection", value: "wireless" },
      { label: "buttons", value: "touch" },
      { label: "power", value: "rechargeable" },
    ],
  },
  {
    id: "mouse-vertical",
    name: "Logitech MX Vertical Ergonomic Mouse",
    file: "mxv",
    tagline: "Held like a handshake, built around a battery.",
    description:
      "A wireless mouse tilted up at 57 degrees so the forearm stays in a handshake position. A rechargeable cell sits in the base, a thumb rest wraps the side, and the buttons are on the tilted face.",
    specs: [
      { label: "connection", value: "wireless" },
      { label: "angle", value: "57°" },
      { label: "power", value: "rechargeable" },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/*  Part write-ups                                                            */
/* -------------------------------------------------------------------------- */

interface Copy {
  material: MaterialId;
  use: string;
  summary: string;
  detail: string;
  connects: string;
  features?: string[];
}

/** First match wins, so the specific names come before the general ones. */
const COPY: Array<[RegExp, Copy]> = [
  [
    /screw/i,
    {
      material: "steelBrushed",
      use: "Steel, zinc plated.",
      summary: "A small screw that holds the two halves of the shell together.",
      detail:
        "Mice are often held together by a few screws hidden under the feet or a label. Taking them out is the first step of opening one up.",
      connects: "Clamps the lower shell to the upper shell.",
    },
  ],
  [
    /usb-a tongue/i,
    {
      material: "plasticBody",
      use: "Moulded plastic.",
      summary: "The flat tongue inside the USB plug that carries the four contacts.",
      detail: "It keeps the contacts in exactly the right place so the plug meets the port the same way every time.",
      connects: "Sits inside the plug shell and holds the gold contacts.",
    },
  ],
  [
    /usb-a gold contacts|solder pads|gold contact/i,
    {
      material: "gold",
      use: "Gold over nickel plating.",
      summary: "Metal pads and contacts that carry power and signal.",
      detail:
        "Gold does not tarnish, so a contact that was soldered or plugged in years ago still conducts as well as the day it was made.",
      connects: "Soldered to the board, or touching the port when plugged in.",
    },
  ],
  [
    /usb-a connector shell/i,
    {
      material: "steelBrushed",
      use: "Folded nickel-plated steel.",
      summary: "The metal shell of the USB plug.",
      detail: "It guides the plug into the port, shields the contacts from interference and takes the force of being pulled out.",
      connects: "Wraps the tongue; the cable is attached at the back.",
    },
  ],
  [
    /usb-a plug overmold|strain relief/i,
    {
      material: "rubber",
      use: "Soft moulded plastic.",
      summary: "A flexible sleeve that keeps the cable from bending sharply where it is joined.",
      detail: "Most cable failures happen right where the cable meets something rigid. A sleeve spreads the bend out over a longer length.",
      connects: "Moulded around the cable at the plug, or where it leaves the shell.",
    },
  ],
  [
    /cable/i,
    {
      material: "nylonBraid",
      use: "Copper wires in a fabric or rubber jacket.",
      summary: "The USB cable: four thin wires for power, ground and data.",
      detail: "Two wires carry power and two carry data. A braided jacket is stiffer but resists wear better than plain rubber.",
      connects: "Soldered to the board at one end, to the USB plug at the other.",
    },
  ],
  [
    /sensor lens/i,
    {
      material: "plasticClear",
      use: "Clear moulded plastic.",
      summary: "A small lens that focuses the surface under the mouse onto the sensor.",
      detail: "It is a few millimetres wide. Its job is to keep the picture of the desk sharp so the sensor can track tiny movements.",
      connects: "Sits between the sensor and the opening in the base.",
    },
  ],
  [
    /sensor led/i,
    {
      material: "ledLens",
      use: "LED with a clear dome.",
      summary: "The light that shines on the desk so the sensor can see it.",
      detail: "The sensor takes thousands of pictures a second and compares them. The LED lights the surface so there is texture to compare.",
      connects: "Soldered to the sensor board, pointing through the base opening.",
    },
  ],
  [
    /sensor (housing|cover|bezel|ring|window)/i,
    {
      material: "plasticBody",
      use: "Moulded plastic.",
      summary: "The frame around the sensor opening in the base.",
      detail: "It holds the lens in line with the sensor and keeps dust and stray light out of the gap between them.",
      connects: "Fits between the base and the sensor board.",
    },
  ],
  [
    /sensor board/i,
    {
      material: "solderMask",
      use: "Fibreglass board with a green coating.",
      summary: "A small board that carries the optical sensor.",
      detail: "The sensor is a tiny camera chip. On some mice it sits on its own board so it can be lined up with the lens.",
      connects: "Linked to the main board by a flex cable or solder pins.",
    },
  ],
  [
    /switch sub-board/i,
    {
      material: "solderMask",
      use: "Fibreglass board with a green coating.",
      summary: "A small second board carrying the button switches.",
      detail: "Putting the switches on their own board lets them sit right under the buttons while the main board sits lower down.",
      connects: "Joined to the main board by a short cable.",
    },
  ],
  [
    /main circuit board|logic/i,
    {
      material: "solderMask",
      use: "Fibreglass board with a green coating and copper traces.",
      summary: "The board that reads the sensor and the buttons and talks to the computer.",
      detail: "One small microcontroller does almost all the work: it reads the sensor, notices button presses and sends them over USB or radio.",
      connects: "Carries every switch, the sensor and the cable or radio.",
    },
  ],
  [
    /switch & ic/i,
    {
      material: "epoxy",
      use: "Black epoxy packages.",
      summary: "The chips and switch bodies soldered to the board.",
      detail: "The black blocks are the microcontroller, the sensor chip and the button switches. The epoxy protects the silicon inside.",
      connects: "Soldered to the pads on the main board.",
    },
  ],
  [
    /metal shields|levers/i,
    {
      material: "steelBrushed",
      use: "Stamped steel.",
      summary: "Thin steel covers and levers on the switches.",
      detail: "A small lever lets the shell press the switch from a few millimetres away, and the cover keeps dust out.",
      connects: "Clipped over each switch.",
    },
  ],
  [
    /plungers|actuators/i,
    {
      material: "plasticBody",
      use: "Small moulded plastic parts.",
      summary: "The tiny plungers that carry a press from a button to its switch.",
      detail: "They make sure the press lands on the exact spot where the switch clicks.",
      connects: "Sit between the underside of each button and its switch.",
    },
  ],
  [
    /passives|resistors/i,
    {
      material: "ceramic",
      use: "Ceramic with metal end caps.",
      summary: "Tiny resistors that set currents and voltages on the board.",
      detail: "Each one is a few tenths of a millimetre across. They are placed by machine, hundreds an hour.",
      connects: "Soldered across traces on the main board.",
    },
  ],
  [
    /capacitors/i,
    {
      material: "ceramic",
      use: "Ceramic.",
      summary: "Small capacitors that smooth the power for the chips.",
      detail: "A chip draws power in tiny bursts. A capacitor next to it supplies each burst so the voltage does not wobble.",
      connects: "Soldered close to the power pins of each chip.",
    },
  ],
  [
    /battery tabs/i,
    {
      material: "steelBrushed",
      use: "Nickel strips.",
      summary: "Metal strips that join the battery to the board.",
      detail: "They are spot-welded to the cell and soldered to the board, so the connection survives being knocked about.",
      connects: "Link the battery to the main board.",
    },
  ],
  [
    /battery/i,
    {
      material: "polyimide",
      use: "Lithium cell in a foil pouch.",
      summary: "The rechargeable cell that powers the mouse.",
      detail: "A mouse uses very little power, so a small cell lasts weeks. The cell is the part that wears out first.",
      connects: "Tabs run from the cell to the board.",
    },
  ],
  [
    /charging port/i,
    {
      material: "plasticBody",
      use: "Moulded plastic around a metal port.",
      summary: "The socket that the charging cable plugs into.",
      detail: "It is soldered to the board so the cable plugs straight into the electronics.",
      connects: "Soldered to the main board; the opening is in the base.",
    },
  ],
  [
    /touch film|touch surface/i,
    {
      material: "plasticShell",
      use: "Glossy plastic over a thin sensor film.",
      summary: "The top surface that notices your fingers.",
      detail: "A thin film under the top measures where a finger rests and swipes, so the mouse can tell left from right without a visible button.",
      connects: "Linked to the main board by a flat film cable.",
    },
  ],
  [
    /thumb led (housing|bezel)/i,
    {
      material: "plasticBody",
      use: "Moulded plastic.",
      summary: "The frame around the thumb light.",
      detail: "It holds the light in place and gives it a clean edge in the side of the shell.",
      connects: "Fits in the side of the shell.",
    },
  ],
  [
    /\bled\b|light strip/i,
    {
      material: "ledLens",
      use: "LED under a diffuser.",
      summary: "A small light that shows a mode or adds lighting.",
      detail: "Mice use LEDs to show which setting is active, or as decoration. They draw very little power.",
      connects: "Soldered to the board, with a window or light guide in the shell.",
    },
  ],
  [
    /grip pad/i,
    {
      material: "rubber",
      use: "Textured rubber.",
      summary: "A rubber panel on the side where your thumb or fingers rest.",
      detail: "Rubber gives grip when your hand is warm or damp, and stops the mouse from slipping when you lift it.",
      connects: "Stuck onto the side of the shell.",
    },
  ],
  [
    /thumb-rest/i,
    {
      material: "rubber",
      use: "Soft-touch plastic.",
      summary: "The panel where the thumb rests.",
      detail: "On a vertical mouse the thumb rest takes a lot of the hand's weight, so the surface is wide and slightly soft.",
      connects: "Clipped to the body shell.",
    },
  ],
  [
    /wheel mode|dpi|g-shift|g\d button|side button|side buttons|left button|right button|left click|right click|click plate|button/i,
    {
      material: "plasticShell",
      use: "Moulded plastic.",
      summary: "A button you press with your fingers.",
      detail: "Each button is a lever that pivots at its back edge and presses a switch near its front. The switch makes the click you feel.",
      connects: "Presses a micro-switch on the board.",
      features: ["Pivot", "Switch plunger"],
    },
  ],
  [
    /wheel bracket|wheel hub|hub ring/i,
    {
      material: "steelBrushed",
      use: "Metal and moulded plastic.",
      summary: "The frame that holds the scroll wheel.",
      detail: "It lets the wheel turn freely while the notches inside keep each step distinct.",
      connects: "Sits on the board and carries the wheel's axle.",
    },
  ],
  [
    /wheel|tyre|rubber grip/i,
    {
      material: "rubber",
      use: "Rubber over a plastic core.",
      summary: "The scroll wheel.",
      detail: "A sensor under it counts how far the wheel turns. A small spring-loaded notch gives each step its tick.",
      connects: "Turns on an axle in the wheel bracket and presses a switch when clicked.",
    },
  ],
  [
    /weight tray|rear weight/i,
    {
      material: "steelBrushed",
      use: "Steel weights in a plastic tray.",
      summary: "Small steel weights that let you tune the mouse's heft.",
      detail: "Removable weights let you choose between a light mouse for quick flicks and a heavier one for steady aim.",
      connects: "The tray sits in the base; the weights drop into it.",
    },
  ],
  [
    /foot|feet|glide|rails/i,
    {
      material: "plasticBody",
      use: "PTFE (a very slippery plastic).",
      summary: "Smooth pads on the underside that let the mouse slide.",
      detail: "PTFE has very low friction, so the mouse glides without scratching the desk. Feet are the part you replace when a mouse feels scratchy.",
      connects: "Stuck to the base plate.",
    },
  ],
  [
    /base plate|base chassis|base piece|base trim|rear base|lower shell/i,
    {
      material: "plasticShell",
      use: "Moulded plastic.",
      summary: "The underside of the mouse.",
      detail: "It holds the feet, the sensor opening and, on some mice, the power switch. The board is screwed or clipped to it.",
      connects: "Joins the upper shell; the board sits on it.",
    },
  ],
  [
    /shell insert|shell trim|seams|top accent|side trim|trim/i,
    {
      material: "plasticShell",
      use: "Moulded plastic.",
      summary: "A trim piece that finishes an edge or a join in the shell.",
      detail: "Trim pieces hide the seam where two moulded parts meet and give the mouse its two-tone look.",
      connects: "Clips into the shell.",
    },
  ],
  [
    /aluminium body|body walls/i,
    {
      material: "metalShell",
      use: "Machined aluminium.",
      summary: "The aluminium sides of the mouse.",
      detail: "Metal gives a solid feel and a thin wall, so the body is strong without being thick.",
      connects: "Holds the top surface and the base plate.",
    },
  ],
  [
    /upper shell|main body shell|top plate|shell|body|surface/i,
    {
      material: "plasticShell",
      use: "Moulded plastic.",
      summary: "The outer shell that your hand rests on.",
      detail: "The shell sets the shape of the mouse. Everything else is built to fit inside it.",
      connects: "Joins the lower shell and carries the buttons.",
    },
  ],
];

const FALLBACK: Copy = {
  material: "plasticBody",
  use: "Moulded plastic.",
  summary: "A part of the mouse.",
  detail: "This part is part of the mouse's construction.",
  connects: "Fits against the parts around it.",
};

function copyFor(name: string): Copy {
  for (const [pattern, copy] of COPY) {
    if (pattern.test(name)) return copy;
  }
  return FALLBACK;
}

/**
 * Which fault entry a modelled part belongs to. The scanned mice name their
 * meshes rather than carrying roles, so the name is the only role they have —
 * and it is enough: a foot is a foot on every model in the folder.
 */
const FAULT_ROLE: Array<[RegExp, string]> = [
  [/left click|left button/i, "left-switch"],
  [/right click|right button/i, "right-switch"],
  [/dpi/i, "dpi-button"],
  [/g-shift|g\d|wheel mode/i, "side-buttons"],
  [/side button/i, "side-buttons"],
  [/touch surface|capacitive touch/i, "touch-surface"],
  [/sensor lens|sensor led|sensor housing/i, "sensor"],
  [/sensor window|sensor cover|sensor bezel|sensor board|sensor ring/i, "sensor-bezel"],
  [/scroll wheel|wheel hub|wheel tyre|wheel rubber|wheel bracket|tyre/i, "wheel"],
  [/charging port/i, "usb-c-port"],
  [/weight/i, "weight-tray"],
  [/capacitor|passives/i, "caps"],
  [/strain relief|cable/i, "cable"],
  [/usb-a/i, "usb-plug"],
  [/screw/i, "screws"],
  [/foot|feet/i, "feet"],
  [/side light strip|led/i, "led-strip"],
  [/battery|li-ion|li-po/i, "battery"],
  [/thumb-rest|thumb rest/i, "thumb-rest"],
  [/upper shell|top shell|shell insert|shell trim|grip pad|top plate|top accent|side trim|aluminium body|body shell/i, "top-shell"],
  [/lower shell|base plate|base piece|base/i, "bottom-shell"],
  [/circuit board|switch|solder pads|metal shields|plunger|logic & charging/i, "pcb"],
];

function faultForPart(name: string): { failure: string; check: string } | undefined {
  for (const [pattern, role] of FAULT_ROLE) {
    if (pattern.test(name)) return MOUSE_FAULTS[role];
  }
  return undefined;
}

/* -------------------------------------------------------------------------- */
/*  Device objects                                                            */
/* -------------------------------------------------------------------------- */

function buildParts(meta: MouseModelMeta): Part[] {
  // Teardown works from the top down: whatever travels highest when exploded
  // is the first thing you would lift off.
  const order = meta.parts
    .map((part, index) => ({ index, lift: part.off[1] }))
    .sort((a, b) => b.lift - a.lift || a.index - b.index)
    .map((entry) => entry.index);
  const rank = new Map(order.map((index, step) => [index, step + 1]));

  return meta.parts.map((part, index) => {
    const copy = copyFor(part.name);
    return {
      id: `p${index}`,
      name: part.name,
      spec: part.group,
      material: copy.material,
      materialUse: copy.use,
      summary: copy.summary,
      detail: copy.detail,
      connectsTo: copy.connects,
      ...faultForPart(part.name),
      features: copy.features,
      position: [0, 0, 0],
      explode: [part.off[0], part.off[1], part.off[2]],
      teardownOrder: rank.get(index) ?? index + 1,
      shape: { kind: "box", size: [1, 1, 1] },
    };
  });
}

function buildDevice(info: MouseInfo): Device {
  const meta = MOUSE_MODEL_META[info.file];
  const parts = buildParts(meta);
  return {
    id: info.id,
    name: info.name,
    category: "mouse",
    status: "live",
    tagline: info.tagline,
    description: info.description,
    specs: [...info.specs, { label: "parts", value: String(parts.length) }],
    // [length, height, width]; the model's size is [width, height, length].
    envelope: [meta.size[2], meta.size[1], meta.size[0]],
    parts,
    usbIds: [],
    model: { file: info.file },
  };
}

export const MOUSE_MODEL_DEVICES: Device[] = MOUSE_INFO.map(buildDevice);

/** Loads a model's data on demand: each file is a few hundred kilobytes. */
export async function loadMouseModelData(file: MouseFile): Promise<void> {
  switch (file) {
    case "g502":
      await import("@/mouse/models/g502.js");
      break;
    case "g203":
      await import("@/mouse/models/g203.js");
      break;
    case "magic":
      await import("@/mouse/models/magic.js");
      break;
    case "mxv":
      await import("@/mouse/models/mxv.js");
      break;
  }
}
