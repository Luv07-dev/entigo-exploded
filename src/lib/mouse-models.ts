import { MOUSE_MODEL_META, type MouseModelMeta } from "@/mouse/models-meta";
import type { Device, Part, SpecRow } from "./devices";
import type { MaterialId } from "./materials";
import { MOUSE_FAULTS } from "./faults";

/* -------------------------------------------------------------------------- */
/*  The scanned mice and keyboards                                            */
/*                                                                            */
/*  Each of these is a real model file (src/mouse/models) drawn by the         */
/*  standalone viewer in src/mouse, not by the procedural builders. This file  */
/*  holds what the library and the explorer need around it: the card text,   */
/*  and a plain-language write-up for every part.                             */
/* -------------------------------------------------------------------------- */

export type MouseFile = MouseModelMeta["file"];

interface MouseInfo {
  id: string;
  category?: "mouse" | "keyboard";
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
      { label: "sensor", value: "HERO · 25,600 DPI" },
      { label: "switches", value: "Omron · 50 M" },
      { label: "weights", value: "5 × 3.6 g" },
      { label: "cable", value: "2.1 m braided" },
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
      { label: "sensor", value: "8,000 DPI" },
      { label: "switches", value: "Omron · 10 M" },
      { label: "lighting", value: "side strip" },
      { label: "cable", value: "2.1 m rubber" },
    ],
  },
  {
    id: "mouse-touch",
    name: "Apple Magic Mouse",
    file: "magic",
    tagline: "No buttons: a touch surface over one battery.",
    description:
      "A wireless mouse with no visible buttons. The whole top is a Multi-Touch surface on an aluminium body, and it still clicks: the shell pivots on clips and presses one small switch underneath. Inside are a rechargeable cell, a capacitive film and a single board; the USB-C port sits on the underside, so it cannot be used while charging.",
    specs: [
      { label: "connection", value: "wireless" },
      { label: "buttons", value: "touch + click" },
      { label: "power", value: "rechargeable" },
      { label: "charging", value: "USB-C underneath" },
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
      { label: "sensor", value: "400–4,000 DPI" },
      { label: "power", value: "240 mAh Li-Po" },
      { label: "charging", value: "USB-C at the nose" },
    ],
  },
  {
    id: "keyboard-compact",
    category: "keyboard",
    file: "razer",
    name: "Razer Huntsman Mini Keyboard",
    tagline: "Sixty-one optical switches under an aluminium plate.",
    description:
      "A compact 60% keyboard. Every key is a stack of five small parts: a keycap, a stem, a wire, a housing and an LED. Pull it apart to see them leave one layer at a time, then the stabilizers, the plate, the board and the case. The scan has no circuit board, so the board and its parts are drawn to match.",
    specs: [
      { label: "connection", value: "wired USB-C" },
      { label: "keys", value: "61" },
      { label: "switches", value: "optical" },
    ],
  },
  {
    id: "keyboard-fullsize",
    category: "keyboard",
    file: "g413",
    name: "Logitech G413 Carbon Mechanical Gaming Keyboard",
    tagline: "A hundred and five keys, one plate, red backlight.",
    description:
      "A full-size keyboard with a brushed aluminium top and Romer-G tactile switches. Pull it apart to see 105 caps with their legends, light lenses, switch housings and springs leave above a plate with 105 openings, then the board and the case. The scan shows the outside and the key tops, so the board, plate openings and springs are drawn to match.",
    specs: [
      { label: "connection", value: "wired USB" },
      { label: "keys", value: "105" },
      { label: "switches", value: "Romer-G" },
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

/** Keyboard parts are checked first, so "Switch housings" is not read as a mouse part. */
const KEYBOARD_COPY: Array<[RegExp, Copy]> = [
  [/kickstand/i, { material: "plasticBody", use: "Moulded plastic.", summary: "Fold-out legs on the underside that tilt the keyboard.",
    detail: "The Huntsman Mini has a base angle plus two kickstand angles, 6 and 9 degrees. A steeper angle lifts the back edge so the keys face your hands.", connects: "Hinged into recesses in the bottom case." }],
  [/rubber feet/i, { material: "rubber", use: "Soft rubber.", summary: "Grippy pads that keep the keyboard from sliding.",
    detail: "Rubber feet also stop the plastic from scratching the desk. On this model the rear pads sit in the corners and the front pads under the middle and each end.", connects: "Stuck into recesses in the underside." }],
  [/bottom case/i, { material: "plasticShell", use: "Moulded plastic.", summary: "The tray that holds everything else.",
    detail: "The bottom case is the floor and the walls. The board sits on posts in it, and the top plate closes it from above. The outside shape is from the scan; the inside walls are drawn to match.", connects: "Carries the board; the top plate rests on its rim.", features: ["Walls", "Floor"] }],
  [/aluminium top plate/i, { material: "metalShell", use: "Brushed aluminium-magnesium alloy.", summary: "The metal plate the switches clip into, with an opening for every key.",
    detail: "Logitech lists the G413's top case as brushed 5052 aluminium-magnesium alloy. The plate here has one opening for each of the 105 switch housings.", connects: "Sits over the board, under the switch housings.", features: ["105 key openings"] }],
  [/top plate/i, { material: "metalShell", use: "Aluminium.", summary: "The metal deck the keys sit on.",
    detail: "A rigid plate stops the keyboard flexing under hard typing and keeps every switch in line. Razer describes the plate as aluminium; the Logitech G413 uses a brushed aluminium-magnesium top case.", connects: "Sits on the case rim, over the board; the switches clip into it." }],
  [/circuit board/i, { material: "solderMask", use: "Fibreglass board with a green coating and copper traces.", summary: "The board that every switch is wired to.",
    detail: "Each key sends a signal to the controller, which works out which key changed and reports it over USB. The scanned file has no board, so this one is drawn to fit: the outline follows the case and the parts follow the key positions.", connects: "Sits on the floor of the case, under the plate." }],
  [/usb-c socket/i, { material: "steelBrushed", use: "Steel shell around a contact tongue.", summary: "The socket the cable plugs into.",
    detail: "The Huntsman Mini has a detachable braided USB-C cable. The socket is soldered to the board, and the plug passes through the back of the case.", connects: "Soldered to the board; the cable plug fits into it." }],
  [/controller/i, { material: "epoxy", use: "Black epoxy packages.", summary: "The chip and small parts that read the keys and talk to the computer.",
    detail: "A microcontroller scans the switches many times a second and sends the changes over USB. The small parts around it smooth the power and set the signal levels.", connects: "Soldered to the board." }],
  [/optical emitters/i, { material: "epoxy", use: "Infrared emitters and receivers in small packages.", summary: "A light source and a detector under each key.",
    detail: "Razer's optical switches register a press when part of the switch blocks an infrared beam, so there are no metal contacts to wear out. These sensors are drawn at each key's position.", connects: "Soldered to the board under each switch." }],
  [/stabilizer slot/i, { material: "steelBrushed", use: "Stamped steel.", summary: "Small clips in the plate that hold each stabilizer.",
    detail: "The long keys (Backspace, Enter, both Shift keys and the Space bar) need support at both ends, or they tilt when pressed off-centre. The clips locate that support.", connects: "Set into the notches in the plate." }],
  [/stabilizer insert/i, { material: "plasticBody", use: "Moulded plastic.", summary: "The stabilizer housings under the five long keys.",
    detail: "Razer's stabilizers clip onto a wire inside the keyboard rather than using the usual Cherry-style design. There is one at each end of Backspace, Enter, both Shift keys and the Space bar.", connects: "Fit in the plate notches under the long keycaps." }],
  [/rgb leds/i, { material: "ledLens", use: "LED under a clear lens.", summary: "A light under each key that shines through the keycap.",
    detail: "Each switch has its own light, so each key can show its own colour. The caps are made so the legends let light through.", connects: "Sits inside the switch housing." }],
  [/backlight leds/i, { material: "ledLens", use: "Red LEDs.", summary: "The lights under the keys.",
    detail: "The Carbon model has red backlighting. Each LED sits next to its switch and shines up through the key's light lens.", connects: "Soldered to the board." }],
  [/light lenses/i, { material: "plasticClear", use: "Clear moulded plastic.", summary: "A small lens that carries the backlight up into the key.",
    detail: "The lens spreads the LED's light across the legend so the character glows evenly.", connects: "Sits between the switch and the keycap." }],
  [/switch housings/i, { material: "plasticBody", use: "Moulded plastic.", summary: "The body of each switch.",
    detail: "A switch has a lower and an upper housing around a sliding stem. The housing locates the stem and holds it clear of the plate. Romer-G switches have a top and a bottom housing with a slider inside.", connects: "Clips into the plate; the stem slides inside it." }],
  [/switch wires/i, { material: "steelBrushed", use: "Thin steel wire.", summary: "A bent wire clip in each switch.",
    detail: "The scan includes one thin wire form in each of the 61 switches, between the housing and the stem.", connects: "Sits in the housing under the stem." }],
  [/switch stems/i, { material: "plasticBody", use: "Moulded plastic.", summary: "The moving part that the keycap sits on.",
    detail: "The keycap fits on a cross-shaped stem. When you press, the stem travels down inside the housing; here it blocks the infrared beam.", connects: "Slides inside the housing; the keycap clips onto it.", features: ["Cross stem"] }],
  [/switch springs/i, { material: "steelBrushed", use: "Steel coil.", summary: "A spring that pushes each key back up.",
    detail: "In a Romer-G switch the spring sits around the centre of the slider and returns it after a press. Springs here are drawn at each switch.", connects: "Sits under the slider in the switch housing." }],
  [/legends/i, { material: "plasticClear", use: "Light-through printed legends.", summary: "The letters, numbers and symbols on the caps.",
    detail: "Drawn as crisp vector lettering from each key's measured position on the scan, so the characters stay sharp at any zoom instead of blurring. They glow when the keyboard is lit.", connects: "Printed on the top of each keycap." }],
  [/keycaps/i, { material: "plasticShell", use: "PBT plastic.", summary: "The caps you press.",
    detail: "Each cap clips on a stem. Caps are sculpted so each row has its own height and tilt. The Huntsman Mini's caps are described as double-shot PBT.", connects: "Clips onto a switch stem." }],
  [/usb-c cable|usb cable/i, { material: "nylonBraid", use: "Copper wires in a braided jacket.", summary: "The cable to the computer.",
    detail: "The Huntsman Mini's cable is detachable and braided, with a USB-C plug. The G413's cable is fixed and drawn to match. It is shortened here so the model fits on screen.", connects: "Plugs into the board at one end and into the computer at the other." }],
];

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

function copyFor(name: string, keyboard = false): Copy {
  if (keyboard) {
    for (const [pattern, copy] of KEYBOARD_COPY) {
      if (pattern.test(name)) return copy;
    }
  }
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

function buildParts(meta: MouseModelMeta, keyboard = false): Part[] {
  // Teardown works from the top down: whatever travels highest when exploded
  // is the first thing you would lift off.
  const order = meta.parts
    .map((part, index) => ({ index, lift: part.off[1] }))
    .sort((a, b) => b.lift - a.lift || a.index - b.index)
    .map((entry) => entry.index);
  const rank = new Map(order.map((index, step) => [index, step + 1]));

  return meta.parts.map((part, index) => {
    const copy = copyFor(part.name, keyboard);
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
  const parts = buildParts(meta, info.category === "keyboard");
  return {
    id: info.id,
    name: info.name,
    category: info.category ?? "mouse",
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
    case "razer":
      await import("@/mouse/models/razer.js");
      break;
    case "g413":
      await import("@/mouse/models/g413.js");
      break;
  }
}
