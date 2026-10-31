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
  category?: "mouse" | "keyboard" | "headset" | "earbuds";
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
  {
    id: "earbuds-live",
    category: "earbuds",
    file: "buds",
    name: "Samsung Galaxy Buds Live",
    tagline: "Two bean-shaped buds in a wireless-charging case.",
    description:
      "True wireless earbuds shaped like beans, with a 12 mm driver in each and a case that charges by cable or by pad. Pull it apart to see the case battery, charging coil and contacts, then each earbud's housing, driver, cell and board.",
    specs: [
      { label: "connection", value: "Bluetooth 5.0" },
      { label: "driver", value: "12 mm" },
      { label: "earbud cell", value: "60 mAh" },
      { label: "case cell", value: "472 mAh" },
      { label: "charging", value: "USB-C + Qi" },
    ],
  },
  {
    id: "headset-tune720",
    category: "headset",
    file: "jbl",
    name: "JBL Tune 720BT",
    tagline: "Foldable cups, a thin wire, one small board.",
    description:
      "A wireless over-ear headset with a sliding headband and cups that swivel flat. Pull it apart to see the wiring through the band, each cup's cushion, speaker cover, driver and frame, and the battery on one side with the board, buttons and charging socket on the other.",
    specs: [
      { label: "connection", value: "Bluetooth 5.3" },
      { label: "driver", value: "40 mm" },
      { label: "battery", value: "500 mAh" },
      { label: "charging", value: "USB-C" },
      { label: "wired input", value: "3.5 mm" },
    ],
  },
  {
    id: "headset-qc35",
    category: "headset",
    file: "bose",
    name: "Bose QuietComfort 35",
    tagline: "Two cups, one battery, a spring-steel band.",
    description:
      "A wireless noise-cancelling over-ear headset in black. Pull it apart to see the cushions, the speaker cover and 40 mm driver in each cup, the battery in one cup and the main board in the other, and the steel core and wiring inside the headband.",
    specs: [
      { label: "connection", value: "Bluetooth" },
      { label: "driver", value: "40 mm" },
      { label: "battery", value: "495 mAh" },
      { label: "charging", value: "Micro-USB" },
      { label: "wired input", value: "2.5 mm" },
    ],
  },
  {
    id: "earbuds-airpods-pro-3",
    category: "earbuds",
    file: "airpodspro3",
    name: "Apple AirPods Pro 3",
    tagline: "Two sensing earbuds in a MagSafe USB-C case.",
    description:
      "True wireless noise-cancelling earbuds with silicone tips, heart-rate sensing and an H2 chip in each, in a USB-C case with a MagSafe coil. Open the lid to see the buds in their pockets, then pull it apart: the lid and its bowls, the case battery, board and speaker, and every part of each earbud.",
    specs: [
      { label: "connection", value: "Bluetooth, H2 chip" },
      { label: "case cell", value: "1.334 Wh" },
      { label: "charging", value: "USB-C + MagSafe" },
      { label: "sensors", value: "heart rate, skin detect, touch" },
    ],
  },
  {
    id: "headset-airpods-max",
    category: "headset",
    file: "airpodsmax",
    name: "Apple AirPods Max",
    tagline: "Two 40 mm drivers, two batteries, one cable through the band.",
    description:
      "Space Gray over-ear noise-cancelling headphones. Pull them apart to see the knit canopy and steel rails of the headband, the cable running through it, and in each cup the cushion, the perforated grille, the 40 mm driver, the H1 chip and its board, with both batteries and the Lightning port in the right cup.",
    specs: [
      { label: "connection", value: "Bluetooth, H1 chip" },
      { label: "driver", value: "40 mm dynamic" },
      { label: "battery", value: "two cells, ~20 h" },
      { label: "charging", value: "Lightning" },
      { label: "controls", value: "Digital Crown + button" },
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

/* -------------------------------------------------------------------------- */
/*  Audio devices: earbuds and headset                                        */
/* -------------------------------------------------------------------------- */

const AUDIO_COPY: Array<[RegExp, Copy]> = [
  [/^Digital Crown sensor board/i, { material: "solderMask", use: "Small board under the crown.", summary: "Small board under the crown.",
    detail: "Reads the crown's turns and presses.", connects: "Sits under the crown in the right cup." }],
  [/^(?:Ear\ cup\ shell)/i, { material: "anodizedAluminium", use: "Anodized aluminum ear cup (Space Gray) with the inner driver housing.", summary: "Anodized aluminum ear cup (Space Gray) with the inner driver housing.",
    detail: "Holds the driver, boards and battery, seals the acoustic chamber and carries the Digital Crown, button and hinge.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Ear\ cushion)/i, { material: "leatherette", use: "Memory-foam cushion wrapped in knit fabric, magnetically attached.", summary: "Memory-foam cushion wrapped in knit fabric, magnetically attached.",
    detail: "Seals around the ear for passive isolation and comfort; pulls off to be replaced.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Driver\ acoustic\ mesh\ pad)/i, { material: "acousticWeave", use: "Fine acoustic mesh pad in front of the driver.", summary: "Fine acoustic mesh pad in front of the driver.",
    detail: "Protects the driver and shapes the sound reaching the ear.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Ear\ cup\ grille)/i, { material: "metalShell", use: "Perforated metal grille over the driver.", summary: "Perforated metal grille over the driver.",
    detail: "Covers the driver and lets sound through its fine hole pattern.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Telescoping\ arm\ end)/i, { material: "steelBrushed", use: "Stainless-steel arm fitting between the headband and the cup.", summary: "Stainless-steel arm fitting between the headband and the cup.",
    detail: "Lets the cup swivel and slide to fit different heads and carries the cable into the cup.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Headband\ sleeve\ \(soft\-touch\))/i, { material: "plasticBody", use: "Soft-touch outer cover of the headband.", summary: "Soft-touch outer cover of the headband.",
    detail: "Shapes and cushions the band and hides the frame and cable.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Headband\ frame\ rail\ \(front,\ stainless\ steel\)|Headband\ frame\ rail\ \(rear,\ stainless\ steel\))/i, { material: "steelBrushed", use: "Stainless-steel rod running along the headband.", summary: "Stainless-steel rod running along the headband.",
    detail: "Gives the band its spring and strength.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Headband\ cable\ \(power\ \+\ signal\ flex\))/i, { material: "polyimide", use: "Thin flex cable through the headband.", summary: "Thin flex cable through the headband.",
    detail: "Links the right cup's batteries and electronics to the left cup.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Canopy\ \(knit\ mesh\))/i, { material: "nylonBraid", use: "Knit mesh canopy under the headband.", summary: "Knit mesh canopy under the headband.",
    detail: "Spreads the weight across the top of the head and breathes.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Digital\ Crown\ sensor\ board|Digital\ Crown\ \(body\)|Digital\ Crown\ \(knurled\ ring\)|Digital\ Crown\ \(end\ cap\))/i, { material: "anodizedAluminium", use: "Aluminum rotary crown on the right cup.", summary: "Aluminum rotary crown on the right cup.",
    detail: "Turn for volume, press to play or pause, double-press to skip.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Noise\ control\ button)/i, { material: "anodizedAluminium", use: "Aluminum button on the right cup.", summary: "Aluminum button on the right cup.",
    detail: "Switches between noise cancelling and transparency mode.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Noise\ control\ switch)/i, { material: "contactBlock", use: "Tact switch under the noise-control button.", summary: "Tact switch under the noise-control button.",
    detail: "Registers button presses.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Hinge\ bracket\ \(cup\ side\))/i, { material: "steelBrushed", use: "Bracket inside the cup that holds the arm.", summary: "Bracket inside the cup that holds the arm.",
    detail: "Carries the arm's swivel and the cable connection.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Hinge\ screws\ \(x2\))/i, { material: "steelBrushed", use: "Small steel screws.", summary: "Small steel screws.",
    detail: "Fix the hinge bracket to the cup.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Driver\ frame\ \(aluminum\ basket\))/i, { material: "anodizedAluminium", use: "Aluminum basket of the 40 mm driver.", summary: "Aluminum basket of the 40 mm driver.",
    detail: "Holds the diaphragm and magnet system in alignment.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Driver\ diaphragm\ \(dome\ \+\ surround\))/i, { material: "mylar", use: "40 mm dynamic driver diaphragm (dome and surround).", summary: "40 mm dynamic driver diaphragm (dome and surround).",
    detail: "Moves air to make sound.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Voice\ coil\ \(copper\))/i, { material: "copper", use: "Copper coil attached to the diaphragm.", summary: "Copper coil attached to the diaphragm.",
    detail: "Moves in the magnetic gap when audio current flows.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Neodymium\ ring\ magnets\ \(dual\ ring\))/i, { material: "neodymium", use: "Dual-ring neodymium magnet motor.", summary: "Dual-ring neodymium magnet motor.",
    detail: "Creates the strong magnetic field that drives the coil.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Pole\ plates\ \(steel\))/i, { material: "steelBrushed", use: "Steel plates on top of the magnets.", summary: "Steel plates on top of the magnets.",
    detail: "Focus the magnetic field into the coil gap.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Center\ pole\ \(steel\))/i, { material: "steelBrushed", use: "Steel center pole.", summary: "Steel center pole.",
    detail: "Completes the magnetic circuit through the middle.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Back\ yoke\ \(steel\))/i, { material: "steelBrushed", use: "Steel back plate.", summary: "Steel back plate.",
    detail: "Closes the magnetic circuit behind the magnets.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Mid\-plate\ \(aluminum,\ adhesive\-bonded\))/i, { material: "anodizedAluminium", use: "Adhesive-bonded aluminum mid-plate.", summary: "Adhesive-bonded aluminum mid-plate.",
    detail: "Mounts the driver in the cup and seals the front chamber.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Cushion\ magnets\ \(x10\))/i, { material: "neodymium", use: "Magnets in the cup rim.", summary: "Magnets in the cup rim.",
    detail: "Hold the ear cushion on and let it pop off for replacement.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Optical\ sensor\ \(ear\ detection\))/i, { material: "sensorGlass", use: "Optical ear-detection sensor.", summary: "Optical ear-detection sensor.",
    detail: "Detects when the headphones are worn so music pauses when taken off.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Inner\ microphone\ \(feedback\))/i, { material: "epoxy", use: "Inner microphone.", summary: "Inner microphone.",
    detail: "Listens inside the cup so noise cancelling and equalization can adapt.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Outer\ microphones\ \(x3\))/i, { material: "epoxy", use: "Outer microphones.", summary: "Outer microphones.",
    detail: "Pick up outside noise for noise cancelling and transparency mode.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Logic\ board\ \(H1\ \+\ codec\ \+\ flash\))/i, { material: "solderMask", use: "Logic board.", summary: "Logic board.",
    detail: "Hosts the Apple H1 chip, microcontroller, flash and audio circuits for the cup.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Power\ board\ \(charger\ \+\ connector\))/i, { material: "solderMask", use: "Power board of the right cup.", summary: "Power board of the right cup.",
    detail: "Handles charging and power from the Lightning port to the batteries.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:H1\ chip)/i, { material: "epoxy", use: "Apple H1 chip (one in each cup).", summary: "Apple H1 chip (one in each cup).",
    detail: "Runs Bluetooth, noise cancelling and the audio processing.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Microcontroller\ \+\ flash)/i, { material: "epoxy", use: "Microcontroller and flash memory.", summary: "Microcontroller and flash memory.",
    detail: "Runs the headphone firmware and stores settings.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Audio\ codec\ \+\ amplifier)/i, { material: "epoxy", use: "Audio codec and amplifier.", summary: "Audio codec and amplifier.",
    detail: "Turns digital audio into the signal that drives the speaker.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Accelerometer\ \(motion\ sensor\))/i, { material: "epoxy", use: "Motion sensor.", summary: "Motion sensor.",
    detail: "Supports head-detection, automatic pause and spatial-audio head tracking.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Charger\ IC\ \+\ Lightning\ connector)/i, { material: "epoxy", use: "Charger chip and Lightning connector.", summary: "Charger chip and Lightning connector.",
    detail: "Takes power from the cable and charges the batteries.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Battery\ cell\ A|Battery\ cell\ B)/i, { material: "pouchCell", use: "Lithium battery cell (two in the right cup).", summary: "Lithium battery cell (two in the right cup).",
    detail: "Powers both cups; Apple quotes about 20 hours of listening with noise cancelling on.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^(?:Battery\ tether\ flex)/i, { material: "polyimide", use: "Flex cable joining the two battery cells.", summary: "Flex cable joining the two battery cells.",
    detail: "Connects the cells together in the right cup.", connects: "Sits with the other parts of its cup or the headband." }],
  [/^Hinge bracket$/i, { material: "steelBrushed", use: "Steel bracket.", summary: "Holds the hinge at the back of the case.",
    detail: "A small bracket that anchors the hinge pin to the base so the lid swings on a fixed line.", connects: "Fixed to the case base, holds the hinge pin." }],
  [/^Lid shell$/i, { material: "plasticShell", use: "Glossy white lid.", summary: "Glossy white lid.",
    detail: "Closes the case and keeps the buds in place.", connects: "Fits with the parts around it in the case." }],
  [/^Lid inner liner$/i, { material: "plasticBody", use: "Black inner skin of the lid.", summary: "Black inner skin of the lid.",
    detail: "Covers the lid's inside and frames the bud bowls.", connects: "Fits with the parts around it in the case." }],
  [/^Lid bud bowls$/i, { material: "plasticBody", use: "Two bowls shaped for the ear tips.", summary: "Two bowls shaped for the ear tips.",
    detail: "Cradle the heads of the buds when closed.", connects: "Fits with the parts around it in the case." }],
  [/^Base (rim liner|trim line)$/i, { material: "plasticBody", use: "Rim and trim around the top of the base.", summary: "Rim and trim around the top of the base.",
    detail: "Gives the lid a flush, sealed seat.", connects: "Fits with the parts around it in the case." }],
  [/^Bud pocket/i, { material: "plasticBody", use: "Angled pocket for one earbud stem.", summary: "Angled pocket for one earbud stem.",
    detail: "Guides the bud onto its charging contacts.", connects: "Fits with the parts around it in the case." }],
  [/^Lanyard loop$/i, { material: "plasticBody", use: "Loop on the right side of the case.", summary: "Loop on the right side of the case.",
    detail: "Attaches a lanyard strap.", connects: "Fits with the parts around it in the case." }],
  [/^Status light$/i, { material: "ledLens", use: "LED on the front.", summary: "LED on the front.",
    detail: "Shows charge and pairing state.", connects: "Fits with the parts around it in the case." }],
  [/^Bottom speaker and vent holes$/i, { material: "plasticBody", use: "Small holes on the case underside.", summary: "Small holes on the case underside.",
    detail: "Let the case speaker sound out for Find My alerts.", connects: "Fits with the parts around it in the case." }],
  [/^USB-C (port housing|connector)$/i, { material: "steelBrushed", use: "USB-C port at the bottom.", summary: "USB-C port at the bottom.",
    detail: "Charges the case.", connects: "Fits with the parts around it in the case." }],
  [/^MagSafe charging coil$/i, { material: "copper", use: "Copper wireless charging coil.", summary: "Copper wireless charging coil.",
    detail: "Receives power from a MagSafe, Qi or Apple Watch charger.", connects: "Fits with the parts around it in the case." }],
  [/^Main circuit board$/i, { material: "solderMask", use: "Case logic board.", summary: "Case logic board.",
    detail: "Connects the battery, USB-C, status light and bud contacts.", connects: "Fits with the parts around it in the case." }],
  [/^U2 ultra-wideband chip$/i, { material: "epoxy", use: "UWB chip in the case.", summary: "UWB chip in the case.",
    detail: "Enables Precision Finding of the case.", connects: "Fits with the parts around it in the case." }],
  [/^USB-C board$/i, { material: "solderMask", use: "Small board behind the USB-C port.", summary: "Small board behind the USB-C port.",
    detail: "Carries power from the port to the main board.", connects: "Fits with the parts around it in the case." }],
  [/^Case speaker$/i, { material: "steelBrushed", use: "Tiny speaker in the base.", summary: "Tiny speaker in the base.",
    detail: "Plays Find My and pairing sounds.", connects: "Fits with the parts around it in the case." }],
  [/^Pocket magnet/i, { material: "steelBrushed", use: "Magnet under each pocket.", summary: "Magnet under each pocket.",
    detail: "Pulls the bud into place for charging.", connects: "Fits with the parts around it in the case." }],
  [/^Bud (stem|head) shell/i, { material: "plasticShell", use: "Glossy white outer shell of the bud.", summary: "Glossy white outer shell of the bud.",
    detail: "Holds all bud electronics and protects against sweat and splashes.", connects: "Fits with the parts around it in the earbud." }],
  [/^Bud inner housing/i, { material: "plasticBody", use: "Dark inner housing of the bud.", summary: "Dark inner housing of the bud.",
    detail: "Forms the sealed cavity for the parts.", connects: "Fits with the parts around it in the earbud." }],
  [/^Silicone ear tip/i, { material: "rubber", use: "Foam-infused silicone tip.", summary: "Foam-infused silicone tip.",
    detail: "Seals the ear canal for noise cancelling.", connects: "Fits with the parts around it in the earbud." }],
  [/^Nozzle/i, { material: "nylonBraid", use: "Acoustic mesh and ring in the nozzle.", summary: "Acoustic mesh and ring in the nozzle.",
    detail: "Filter debris and tune the sound.", connects: "Fits with the parts around it in the earbud." }],
  [/^(Top vent|Outer microphone|Bottom microphone) grille/i, { material: "nylonBraid", use: "Fine grille on the bud.", summary: "Fine grille on the bud.",
    detail: "Lets sound reach the microphones.", connects: "Fits with the parts around it in the earbud." }],
  [/^Heart rate sensor lens|^Skin-detect/i, { material: "plasticClear", use: "Optical sensor window.", summary: "Optical sensor window.",
    detail: "Measures heart rate and detects the bud in the ear.", connects: "Fits with the parts around it in the earbud." }],
  [/^Stem (touch sensor strip|sensor marker|bottom cap)/i, { material: "solderMask", use: "Touch controls on the stem.", summary: "Touch controls on the stem.",
    detail: "Read presses and swipes.", connects: "Fits with the parts around it in the earbud." }],
  [/^Charging contact \(stem\)/i, { material: "gold", use: "Contacts at the bottom of the stem.", summary: "Contacts at the bottom of the stem.",
    detail: "Take charge from the case pocket.", connects: "Fits with the parts around it in the earbud." }],
  [/^Button cell battery/i, { material: "metalShell", use: "Small rechargeable cell.", summary: "Small rechargeable cell.",
    detail: "Powers the bud for hours of listening.", connects: "Fits with the parts around it in the earbud." }],
  [/^Speaker (driver magnet|diaphragm)/i, { material: "steelBrushed", use: "Speaker driver parts.", summary: "Speaker driver parts.",
    detail: "Turn audio signals into sound.", connects: "Fits with the parts around it in the earbud." }],
  [/^Seating magnet/i, { material: "steelBrushed", use: "Magnet in the stem.", summary: "Magnet in the stem.",
    detail: "Pulls the bud into its case pocket.", connects: "Fits with the parts around it in the earbud." }],
  [/^H2 chip/i, { material: "epoxy", use: "Apple H2 chip and its board.", summary: "Apple H2 chip and its board.",
    detail: "Runs audio, noise cancelling and Bluetooth.", connects: "Fits with the parts around it in the earbud." }],
  [/^(Touch sensor flex|Accelerometer)/i, { material: "solderMask", use: "Flex and motion sensor in the stem.", summary: "Flex and motion sensor in the stem.",
    detail: "Detect touches and speech.", connects: "Fits with the parts around it in the earbud." }],
  [/^(Microphone \(|Inward-facing microphone)/i, { material: "epoxy", use: "Tiny MEMS microphones.", summary: "Tiny MEMS microphones.",
    detail: "Pick up your voice and ambient noise for cancelling.", connects: "Fits with the parts around it in the earbud." }],
  [/^Heart rate sensor module/i, { material: "epoxy", use: "Optical module behind the lens.", summary: "Optical module behind the lens.",
    detail: "Reads heart rate from the ear.", connects: "Fits with the parts around it in the earbud." }],
  [/headband outer cover/i, { material: "plasticShell", use: "Moulded plastic with a soft-touch finish.", summary: "The visible top of the headband.",
    detail: "A curved cover that gives the band its shape and carries the brand. It is the part you see and hold; the strength comes from the steel core under it.", connects: "Clips over the steel core and the padding." }],
  [/spring steel core/i, { material: "steelBrushed", use: "Flat spring steel.", summary: "The springy strip that sets the clamping force.",
    detail: "A thin steel band runs through the headband and bends when you put the headset on. Its spring is what holds the cups against your ears, and it is why the band keeps its shape for years.", connects: "Runs from one slider arm to the other, under the cover." }],
  [/headband rivets|hinge screws/i, { material: "steelBrushed", use: "Small steel fasteners.", summary: "Hold the band and the pivots together.",
    detail: "Tiny rivets and hex screws that pin the hinge parts and the band cover. They are the first things to work loose if the headset is bent or dropped.", connects: "Through the hinge barrels and the band ends." }],
  [/hinge pins/i, { material: "steelBrushed", use: "Steel pins in plastic barrels.", summary: "The pivot each cup swings on.",
    detail: "A short pin through a barrel lets the cup tilt so it can sit flat on your ear. It is the part that wears most with daily use.", connects: "Joins the slider arm to the cup's fork arm." }],
  [/bose logo/i, { material: "steelBrushed", use: "Metal lettering.", summary: "The brand name on the outside of each cup.",
    detail: "Raised letters on the cup's back. They do no work, and they are the first thing to scratch.", connects: "Sits in a recess on the cup shell." }],
  [/cup fork arm/i, { material: "plasticBody", use: "Moulded plastic arm.", summary: "The arm that holds each cup to the headband.",
    detail: "A curved arm wraps around the back of the cup and ends in the pivot. The perforated pattern saves weight without losing stiffness.", connects: "Pivots on the cup and slides in the headband." }],
  [/cushion mounting ring/i, { material: "plasticBody", use: "Moulded plastic ring.", summary: "The ring the ear cushion clips onto.",
    detail: "A stiff oval frame around the speaker opening. The cushion snaps onto it, which is how worn cushions are replaced without tools.", connects: "Fixed to the cup shell; the cushion clips over it." }],
  [/noise-cancelling microphone/i, { material: "epoxy", use: "MEMS microphone in a rubber boot.", summary: "Listens to outside noise so it can be cancelled.",
    detail: "A tiny microphone in each cup picks up the sound around you. The board makes the opposite wave and plays it through the driver, so the two cancel. The rubber boot keeps the cup's own sound out of it.", connects: "Soldered to the board, under a small hole in the cup." }],
  [/micro-usb (socket|port)/i, { material: "steelBrushed", use: "Steel shell with gold contacts.", summary: "The charging port.",
    detail: "A micro-USB socket takes the charging cable. It carries the charge current to the battery, and it is soldered to the board, so a bent port is a board repair.", connects: "Soldered to the board, behind the opening in the cup." }],
  [/2\.5 mm jack/i, { material: "steelBrushed", use: "Metal socket.", summary: "The wired audio input.",
    detail: "A small 2.5 mm socket for the supplied cable. Plugging in lets the headset play with a flat battery.", connects: "Soldered to the board, behind the opening in the cup." }],
  [/button flex board|^left pcb$/i, { material: "solderMask", use: "Glass-fibre or flexible circuit board.", summary: "A small board that carries the buttons or the left cup's parts.",
    detail: "The cup that holds no battery has a smaller board. It joins the microphone, the speaker and the buttons to the main board through the headband wire.", connects: "Wired to the main board through the headband." }],
  [/bluetooth antenna/i, { material: "copper", use: "Printed copper trace.", summary: "The antenna for the Bluetooth link.",
    detail: "A curved copper trace follows the inside of the cup. Its shape and place set the range, which is why it sits near the outer edge, away from the battery.", connects: "Soldered to the main board." }],
  [/action button switch/i, { material: "steelBrushed", use: "Tactile switch.", summary: "The switch under the Action button.",
    detail: "A small metal-dome switch. Pressing the button presses it, and the chip reads the press as a noise-cancelling or voice-assistant command.", connects: "Soldered to the left board, under the button." }],
  [/control bezel|action button bezel/i, { material: "plasticBody", use: "Moulded plastic frame.", summary: "The frame around the buttons.",
    detail: "A recessed bezel guides the buttons and keeps dirt out of the opening in the cup.", connects: "Clips into the opening in the cup shell." }],
  [/power and bluetooth slider/i, { material: "plasticBody", use: "Plastic slider with a metal contact.", summary: "The switch that turns the headset on and starts pairing.",
    detail: "Sliding it one way powers the headset on, and further to hold it for Bluetooth pairing. It moves a contact on the board.", connects: "Rides in the control bezel, over the board's switch." }],
  [/^action button$/i, { material: "plasticBody", use: "Plastic button cap.", summary: "The button for noise cancelling or the voice assistant.",
    detail: "A single button on the left cup that you press to change noise-cancelling levels or call the assistant.", connects: "Sits in the action button bezel, over its switch." }],
  [/battery, 495 mah/i, { material: "metalShell", use: "Lithium-polymer pouch cell.", summary: "Stores charge for the headset.",
    detail: "A flat pouch cell, about 495 mAh, sits in one cup and runs the whole headset. It is soldered to the board, so replacing it is a repair job.", connects: "Soldered to the board and held in the cup." }],
  [/wordmark|logo plate/i, { material: "plasticShell", use: "Printed or inlaid trim.", summary: "The brand mark on the outside.",
    detail: "A thin inlay or print that carries the logo. It does no work, so it is the first thing to wear off.", connects: "Sits flush in a recess of the shell." }],
  [/wireless charging ferrite/i, { material: "ceramic", use: "Sintered ferrite sheet.", summary: "A thin magnetic sheet behind the charging coil.",
    detail: "It steers the coil's magnetic field up toward the charger and shields the battery and board from it. Without it the coil would heat the metal around it.", connects: "Glued between the coil and the battery." }],
  [/wireless charging coil/i, { material: "copper", use: "Flat copper coil.", summary: "Picks up power from a Qi charging pad.",
    detail: "A flat spiral of copper wire. A pad's alternating field induces a current in it, and the case's charger chip turns that into battery charge.", connects: "Soldered to the case board, on top of the ferrite sheet." }],
  [/earbud holder magnet|lid magnet/i, { material: "steelBrushed", use: "Small neodymium magnets.", summary: "Pull the earbuds into place and hold the lid shut.",
    detail: "Magnets in the cradle seat each earbud in the right orientation so its contacts meet the pins. Magnets in the lid and the body hold the lid closed, and a Hall sensor on the board reads the lid's field to know when it opens.", connects: "Pressed into pockets in the holder and the lid." }],
  [/charging pins|holder charging contacts|charging contacts/i, { material: "gold", use: "Gold-plated spring contacts.", summary: "Carry charge between the case and each earbud.",
    detail: "Two small gold pads or pogo pins touch matching pads on the earbud when it seats. They carry charging current, and on some models a data line used to report battery level.", connects: "Soldered to the case board and the earbud board." }],
  [/earbud holder$/i, { material: "plasticBody", use: "Moulded plastic cradle.", summary: "The two pockets the earbuds rest in.",
    detail: "Shaped to the earbud so it seats the same way every time. It also carries the magnets and the contact pins and keeps the earbuds from rattling.", connects: "Fits inside the case base under the lid." }],
  [/lid inner lip/i, { material: "plasticShell", use: "Moulded plastic ring.", summary: "The inner rim of the lid that closes the seam.",
    detail: "A thin ring on the underside of the lid that drops into the case body. It keeps the seam tight and stops dust and light from reaching the earbuds and board inside.", connects: "Part of the lid; it seats just inside the case base." }],
  [/case base|^lid$/i, { material: "plasticShell", use: "Moulded plastic.", summary: "The charging case body and its lid.",
    detail: "The base holds the battery, the board and the cradle. The lid folds on a hinge and closes with magnets. Everything the case does happens inside these two shells.", connects: "The lid is hinged to the base; the cradle sits inside." }],
  [/hinge (pin|brackets|knuckles|barrel)/i, { material: "steelBrushed", use: "Steel pin and moulded knuckles.", summary: "The pivot the lid swings on.",
    detail: "A thin steel pin runs through knuckles on the lid and the base. It is the only moving part of the case and the one that wears with thousands of openings.", connects: "Links the lid to the case base." }],
  [/case battery|^battery,? .*mah|battery, .*wh/i, { material: "metalShell", use: "Lithium-polymer pouch cell.", summary: "Stores charge for the earbuds.",
    detail: "A flat pouch cell holds enough charge to refill the earbuds several times. The case's charger chip regulates both the charge coming in and what goes out to the earbuds.", connects: "Wired to the case board; held in the base." }],
  [/earbud battery|airpod battery/i, { material: "metalShell", use: "Tiny lithium-ion cell.", summary: "A very small cell that runs one earbud.",
    detail: "A coin- or button-sized cell. It sets how long one earbud plays on a charge, and it is why the case matters: it recharges the earbud between listening sessions.", connects: "Wired to the earbud board; charged through the contacts." }],
  [/driver diaphragm/i, { material: "plasticClear", use: "Thin polymer film.", summary: "The membrane that moves air to make sound.",
    detail: "A thin dome or cone of polymer film. The voice coil glued to it moves it back and forth, and the air it pushes is the sound you hear.", connects: "Glued to the voice coil and held at its edge by the basket." }],
  [/voice coil/i, { material: "copper", use: "Fine copper wire coil.", summary: "The coil that makes the diaphragm move.",
    detail: "A few turns of very thin copper wire sit in the gap of a magnet. Audio current through it creates a changing field that pushes against the magnet and drives the diaphragm.", connects: "Fixed to the diaphragm, inside the magnet gap." }],
  [/driver magnet/i, { material: "steelBrushed", use: "Neodymium magnet and steel plate.", summary: "The fixed magnet the voice coil pushes against.",
    detail: "A strong ring or disc magnet with a steel back plate, which shapes its field into a narrow gap. A stronger magnet gives more output from the same current.", connects: "Seated in the back of the driver basket." }],
  [/driver basket/i, { material: "plasticBody", use: "Moulded or pressed frame.", summary: "The frame that holds the driver together.",
    detail: "It holds the diaphragm at its edge and the magnet at the back, keeping the coil in the gap. Small vents in it set how the driver sounds in the bass.", connects: "Mounted in the earcup or earbud behind the speaker cover." }],
  [/(12 mm|dynamic) driver/i, { material: "steelBrushed", use: "Dynamic speaker unit.", summary: "The small speaker inside the earbud.",
    detail: "A complete tiny speaker: a diaphragm, a voice coil and a magnet in one package. It turns the earbud's audio signal into sound pointed down the ear tip.", connects: "Fitted in the ear-side housing; wired to the earbud board." }],
  [/speaker cover/i, { material: "nylonBraid", use: "Acoustic mesh.", summary: "A fabric screen over the speaker.",
    detail: "A fine mesh that keeps dust and skin oil off the diaphragm while letting the sound through. It also damps the sound slightly.", connects: "Glued over the driver, under the cushion." }],
  [/ear cushion|headband padding/i, { material: "rubber", use: "Foam covered in soft leatherette.", summary: "The soft pad that rests on your ear or head.",
    detail: "Memory foam under a synthetic skin. It spreads pressure, seals around the ear for bass, and is the part that wears out first.", connects: "Clips onto the cup or the headband." }],
  [/headband wire/i, { material: "copper", use: "Thin insulated wire.", summary: "Carries the signal and power across the headband.",
    detail: "A pair of wires runs from the right cup, where the board lives, through the headband to the left cup's speaker and battery.", connects: "Soldered at each end to the cups' boards." }],
  [/headband slider/i, { material: "steelBrushed", use: "Steel strip in plastic.", summary: "The arm that slides to adjust the size.",
    detail: "A stiff strip slides inside the headband and clicks in steps. The wiring passes through the same channel.", connects: "Slides in the headband and joins the hinge." }],
  [/^headband$/i, { material: "plasticBody", use: "Moulded plastic with a steel core.", summary: "The arch that holds the two cups.",
    detail: "A flexible arch that gives clamping force, so the pads stay on your ears. The wires run inside it.", connects: "Slides into the cup hinges at both ends." }],
  [/hinge housing|hinge fork|hinge pin/i, { material: "plasticBody", use: "Moulded plastic with a metal pin.", summary: "Lets each cup swivel to sit flat on the ear.",
    detail: "A fork holds the cup, and a pin lets it rotate and fold flat. It takes all the stress when the headset is handled.", connects: "Joins the headband slider to the cup." }],
  [/cup shell|cup back cap/i, { material: "plasticShell", use: "Moulded plastic.", summary: "The outside of each ear cup.",
    detail: "The cup houses the driver, the battery and the board. The back cap is the outer face that carries the logo.", connects: "Clips to the yoke and holds the driver." }],
  [/cup yoke|cup clips/i, { material: "plasticBody", use: "Moulded plastic.", summary: "The frame inside the cup that holds parts in place.",
    detail: "Clips and posts locate the driver, the board and the cushion so the cup stays rigid and airtight.", connects: "Fixed inside the cup shell." }],
  [/main pcb/i, { material: "solderMask", use: "Glass-fibre circuit board.", summary: "The board that runs the audio, radio and controls.",
    detail: "A small board carries the Bluetooth chip, the audio amplifier and the charging chip, and links the battery, driver, microphone and buttons.", connects: "Wired to the battery, driver and microphone." }],
  [/chips|microphones?$|bluetooth antenna/i, { material: "epoxy", use: "Silicon chips in plastic packages.", summary: "The Bluetooth SoC, audio amplifier, sensors and microphones.",
    detail: "The Bluetooth chip decodes audio and handles the radio link. Microphones pick up your voice and ambient noise for calls and noise cancelling, and sensors detect whether the earbud is in your ear.", connects: "Soldered to the main board." }],
  [/hall sensor|case chips/i, { material: "epoxy", use: "Silicon chips in plastic packages.", summary: "Charger chip and sensors in the case.",
    detail: "A charger chip manages the battery and wireless coil, and a Hall sensor reads the lid magnet to tell when the lid opens.", connects: "Soldered to the case board." }],
  [/lightning|usb-c (receptacle|tongue|contacts|charging)/i, { material: "steelBrushed", use: "Steel shell with gold contacts.", summary: "The charging port.",
    detail: "A socket with a row of gold contacts. Cable power flows through it to the battery, and the board chip negotiates the charge current.", connects: "Soldered to the board and set into the shell wall." }],
  [/setup button|button switches|power button|volume and play|button bezels/i, { material: "plasticBody", use: "Plastic cap over a tactile switch.", summary: "A button you press.",
    detail: "A rubber or plastic cap presses a small metal-dome switch on the board. The chip reads the press and acts on it, such as power, pairing or volume.", connects: "Sits in the shell above a switch on the board." }],
  [/case main pcb|interface board/i, { material: "solderMask", use: "Glass-fibre circuit board.", summary: "The case's board: charge control and connections.",
    detail: "It joins the port, battery, charging coil, Hall sensor and contacts, and manages how charge flows to the earbuds.", connects: "Wired to the battery, port and contact pins." }],
  [/audio jack/i, { material: "steelBrushed", use: "Metal socket.", summary: "A 3.5 mm wired audio input.",
    detail: "A standard stereo socket for a cable. Plugging in bypasses the wireless link, so the headset works with a flat battery.", connects: "Soldered to the board." }],
  [/status led|power led/i, { material: "ledLens", use: "LED under a light pipe.", summary: "A small light that shows state.",
    detail: "It lights when charging or pairing, and its colour tells the charge level or Bluetooth state.", connects: "Soldered to the board, aimed through the shell." }],
  [/microphone/i, { material: "epoxy", use: "MEMS microphone.", summary: "Picks up your voice.",
    detail: "A tiny silicon microphone behind a small hole. It feeds your voice to the chip for calls.", connects: "Soldered to the board, under a hole in the shell." }],
  [/speaker mesh|sound-port mesh/i, { material: "nylonBraid", use: "Metal or fabric acoustic mesh.", summary: "The screen over the earbud's sound outlet.",
    detail: "A fine mesh that lets sound out and keeps ear wax, dust and moisture away from the driver. It is the part that clogs first, and the usual reason one earbud sounds quieter.", connects: "Fitted into the nozzle in front of the driver." }],
  [/flex pcb/i, { material: "solderMask", use: "Flexible printed circuit.", summary: "A thin bendable board that links the earbud's parts.",
    detail: "A folded polyimide strip with copper tracks carries the battery, driver, microphones and charging contacts to the main chip. It bends to follow the stem and the head of the earbud.", connects: "Soldered to the battery, driver and charging contacts." }],
  [/back shell and stem/i, { material: "plasticShell", use: "Moulded plastic.", summary: "The rear half of the earbud, including the stem.",
    detail: "It forms the stem that holds the battery, the microphones and the force sensor, and carries the charging contacts at the bottom. The stem is what you pinch to control playback.", connects: "Snaps and glues to the front shell around the driver." }],
  [/shell|housing|cover/i, { material: "plasticShell", use: "Moulded plastic.", summary: "The outside of the earbud.",
    detail: "The two halves hold the driver, battery and board and form the shape that sits in your ear.", connects: "Snaps and glues to its other half." }],
];

const AUDIO_FAULTS: Array<[RegExp, { failure: string; check: string }]> = [
  [/^Digital Crown sensor board/i, { failure: "Volume jumps or no response.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Ear\ cup\ shell)/i, { failure: "Dents, scratches in the anodizing, or a loose cushion seat spoil the seal and noise cancelling.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Ear\ cushion)/i, { failure: "Foam compresses and fabric wears; a weak seal lets bass and noise cancelling leak.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Driver\ acoustic\ mesh\ pad)/i, { failure: "Dirt or moisture clogs it and dulls the sound.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Ear\ cup\ grille)/i, { failure: "Bent or clogged holes muffle sound.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Telescoping\ arm\ end)/i, { failure: "Bent arms or a worn hinge cause rattles or loose fit.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Headband\ sleeve\ \(soft\-touch\))/i, { failure: "Wears or peels with sweat and age.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Headband\ frame\ rail\ \(front,\ stainless\ steel\)|Headband\ frame\ rail\ \(rear,\ stainless\ steel\))/i, { failure: "Bending or fatigue changes clamping force.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Headband\ cable\ \(power\ \+\ signal\ flex\))/i, { failure: "A broken conductor cuts sound or power to one side.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Canopy\ \(knit\ mesh\))/i, { failure: "Stretches or tears with long wear.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Digital\ Crown\ sensor\ board|Digital\ Crown\ \(body\)|Digital\ Crown\ \(knurled\ ring\)|Digital\ Crown\ \(end\ cap\))/i, { failure: "Dirt or wear makes it gritty or unresponsive.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Noise\ control\ button)/i, { failure: "Sticks or stops responding.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Noise\ control\ switch)/i, { failure: "Button stops responding.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Hinge\ bracket\ \(cup\ side\))/i, { failure: "Cracks or loose screws make the cup wobble.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Hinge\ screws\ \(x2\))/i, { failure: "Back out or strip, loosening the hinge.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Driver\ frame\ \(aluminum\ basket\))/i, { failure: "Distortion if bent or knocked out of alignment.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Driver\ diaphragm\ \(dome\ \+\ surround\))/i, { failure: "Tears or a dented dome cause distortion.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Voice\ coil\ \(copper\))/i, { failure: "An open coil means no sound from that side.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Neodymium\ ring\ magnets\ \(dual\ ring\))/i, { failure: "Rarely fails; shocks can chip the magnets.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Pole\ plates\ \(steel\))/i, { failure: "Misalignment causes rubbing and distortion.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Center\ pole\ \(steel\))/i, { failure: "Rarely fails.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Back\ yoke\ \(steel\))/i, { failure: "Rarely fails.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Mid\-plate\ \(aluminum,\ adhesive\-bonded\))/i, { failure: "Weak adhesive causes buzzing or loss of bass.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Cushion\ magnets\ \(x10\))/i, { failure: "Loose cushion if a magnet comes unglued.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Optical\ sensor\ \(ear\ detection\))/i, { failure: "Music pauses at the wrong time.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Inner\ microphone\ \(feedback\))/i, { failure: "Weaker noise cancelling or odd tonal balance.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Outer\ microphones\ \(x3\))/i, { failure: "Poor cancelling or hiss.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Logic\ board\ \(H1\ \+\ codec\ \+\ flash\))/i, { failure: "Random disconnects or no audio from that cup.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Power\ board\ \(charger\ \+\ connector\))/i, { failure: "Not charging or no power.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:H1\ chip)/i, { failure: "Dropouts, pairing trouble or dead cup.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Microcontroller\ \+\ flash)/i, { failure: "Boot problems or lost settings.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Audio\ codec\ \+\ amplifier)/i, { failure: "Silent, distorted or noisy audio.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Accelerometer\ \(motion\ sensor\))/i, { failure: "Wrong head tracking or false pauses.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Charger\ IC\ \+\ Lightning\ connector)/i, { failure: "Cable will not seat or charge.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Battery\ cell\ A|Battery\ cell\ B)/i, { failure: "Capacity fades with age and can swell if damaged.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^(?:Battery\ tether\ flex)/i, { failure: "Loss of capacity or sudden shutdowns.", check: "Look for dirt, damage or looseness, then test sound and charging." }],
  [/^Lid shell$/i, { failure: "Scratches and hinge wear; a loose lid stops closing flush.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Lid inner liner$/i, { failure: "Cracks or lifting edges let dust in.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Lid bud bowls$/i, { failure: "Debris in the bowls scratches the ear tips.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Base (rim liner|trim line)$/i, { failure: "Dirt along the rim stops the lid sealing.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Bud pocket/i, { failure: "Lint in the pocket causes charging faults.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Lanyard loop$/i, { failure: "Can wear or crack under load.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Status light$/i, { failure: "A dead LED hides charge status.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Bottom speaker and vent holes$/i, { failure: "Blocked holes make alerts quiet.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^USB-C (port housing|connector)$/i, { failure: "Bent pins or debris cause slow or no charging.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^MagSafe charging coil$/i, { failure: "A damaged coil stops wireless charging.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Main circuit board$/i, { failure: "Liquid damage causes dead or erratic charging.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^U2 ultra-wideband chip$/i, { failure: "Failure removes precise location.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^USB-C board$/i, { failure: "A cracked joint makes charging intermittent.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Case speaker$/i, { failure: "Dust or water muffles it.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Pocket magnet/i, { failure: "Weak seating means missed charges.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Bud (stem|head) shell/i, { failure: "Cracks let moisture in.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Bud inner housing/i, { failure: "Failed seals let moisture in.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Silicone ear tip/i, { failure: "Worn tips lose seal and bass.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Nozzle/i, { failure: "Clogging muffles sound.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^(Top vent|Outer microphone|Bottom microphone) grille/i, { failure: "Blocked grilles reduce call and noise-cancelling quality.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Heart rate sensor lens|^Skin-detect/i, { failure: "Dirt or scratches distort readings.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Stem (touch sensor strip|sensor marker|bottom cap)/i, { failure: "Wet or dirty stems mistrigger.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Charging contact \(stem\)/i, { failure: "Dirt stops charging.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Button cell battery/i, { failure: "Ageing shortens listening time.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Speaker (driver magnet|diaphragm)/i, { failure: "Water or damage causes crackle or silence.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Seating magnet/i, { failure: "A loose magnet misaligns charging.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^H2 chip/i, { failure: "Damage causes dropouts or no sound.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^(Touch sensor flex|Accelerometer)/i, { failure: "Failure disables controls or voice pickup.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^(Microphone \(|Inward-facing microphone)/i, { failure: "Clogged ports cut call quality.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/^Heart rate sensor module/i, { failure: "Failure disables heart-rate sensing.", check: "Look for dirt, damage or looseness, then test charging and sound." }],
  [/earbud battery|airpod battery|case battery|^battery/i, { failure: "The cell loses capacity after hundreds of cycles, so playtime shrinks.", check: "Fully charge it and time how long it plays; a big drop means a worn cell." }],
  [/charging pins|charging contacts/i, { failure: "The pads get dirty or oxidised, so the earbud does not charge in the case.", check: "Wipe the pads with a dry cotton swab and look for a dull film." }],
  [/ear cushion|headband padding/i, { failure: "The foam goes flat and the skin peels, so the seal and comfort are lost.", check: "Press the cushion: it should spring back, not stay flat or flake." }],
  [/driver|voice coil|speaker cover|mesh/i, { failure: "Dust or moisture blocks the mesh or the coil rubs, causing muffled or crackly sound.", check: "Play a test tone: crackle or one weak side means the driver or its mesh." }],
  [/hinge/i, { failure: "The pin or the plastic around it wears, so the lid or cup becomes loose or cracks.", check: "Open and close it slowly and watch for wobble or a split near the pin." }],
  [/lightning|usb-c|audio jack/i, { failure: "Lint packs the socket or the contacts bend, so the cable stops charging reliably.", check: "Shine a light into the port and look for lint or a bent contact." }],
  [/headband(?! pad)|slider/i, { failure: "The arch loses its spring or the slider cracks, so the fit loosens.", check: "Flex the band: it should spring back evenly on both sides." }],
  [/main pcb|chips/i, { failure: "Moisture or a drop breaks a joint, so a side goes silent or drops the link.", check: "Re-pair it: a side that still will not connect points to the board." }],
];

type DeviceKind = "mouse" | "keyboard" | "headset" | "earbuds";

const FALLBACK: Copy = {
  material: "plasticBody",
  use: "Moulded plastic.",
  summary: "A part of the mouse.",
  detail: "This part is part of the mouse's construction.",
  connects: "Fits against the parts around it.",
};

function copyFor(name: string, kind: DeviceKind = "mouse"): Copy {
  if (kind === "headset" || kind === "earbuds") {
    for (const [pattern, copy] of AUDIO_COPY) {
      if (pattern.test(name)) return copy;
    }
    return FALLBACK;
  }
  const keyboard = kind === "keyboard";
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

function faultForPart(
  name: string,
  kind: DeviceKind = "mouse",
): { failure: string; check: string } | undefined {
  if (kind === "headset" || kind === "earbuds") {
    for (const [pattern, fault] of AUDIO_FAULTS) {
      if (pattern.test(name)) return fault;
    }
    return undefined;
  }
  for (const [pattern, role] of FAULT_ROLE) {
    if (pattern.test(name)) return MOUSE_FAULTS[role];
  }
  return undefined;
}

/* -------------------------------------------------------------------------- */
/*  Device objects                                                            */
/* -------------------------------------------------------------------------- */

function buildParts(meta: MouseModelMeta, kind: DeviceKind = "mouse"): Part[] {
  // Teardown works from the top down: whatever travels highest when exploded
  // is the first thing you would lift off.
  const order = meta.parts
    .map((part, index) => ({ index, lift: part.off[1] }))
    .sort((a, b) => b.lift - a.lift || a.index - b.index)
    .map((entry) => entry.index);
  const rank = new Map(order.map((index, step) => [index, step + 1]));

  return meta.parts
    // A printed marking belongs to the surface it is printed on. The scan
    // carries the Buds lid's wordmark as a mesh of its own, but it is not a
    // teardown part: the viewer attaches it to the lid, so it stays out of this
    // list. The entry is kept in the meta (its index lines up with the scan's
    // meshes one-to-one) and dropped only here, after the id has been taken
    // from that index, so every remaining part still addresses its own mesh.
    .map((part, index) => ({ part, index }))
    .filter(
      ({ part }) =>
        !/wordmark/i.test(part.name) &&
        // A button's separate face plate is part of that button, not a second
        // control. The viewer attaches it to its host and keeps the id from the
        // original scan index here, so the remaining rows stay aligned.
        !/ button face$/i.test(part.name) &&
        // The Magic Mouse scan has a stray base copy of its sensor lens; the
        // real one is the interior part. The viewer retires the mesh and this
        // drops the duplicate row from the parts list without renumbering it.
        !(meta.file === "magic" && part.name === "Sensor lens" && part.group === "base"),
    )
    .map(({ part, index }) => {
      const copy = copyFor(part.name, kind);
      return {
        id: `p${index}`,
        name: part.name,
        spec: part.group,
        material: copy.material,
        materialUse: copy.use,
        summary: copy.summary,
        detail: copy.detail,
        connectsTo: copy.connects,
        ...faultForPart(part.name, kind),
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
  const parts = buildParts(meta, info.category ?? "mouse");
  return {
    id: info.id,
    name: info.name,
    category: info.category === "earbuds" ? "headset" : (info.category ?? "mouse"),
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
    case "buds":
      await import("@/mouse/models/buds.js");
      break;
    case "jbl":
      await import("@/mouse/models/jbl.js");
      break;
    case "bose":
      await import("@/mouse/models/bose.js");
      break;
    case "airpodspro3":
      await import("@/mouse/models/airpodspro3.js");
      break;
    case "airpodsmax":
      await import("@/mouse/models/airpodsmax.js");
      break;
  }
}
