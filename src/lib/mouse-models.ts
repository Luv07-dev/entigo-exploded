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
  category?: "mouse" | "keyboard" | "headset" | "earbuds" | "phone" | "smartwatch";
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
  {
    id: "phone-iphone-17-pro-max",
    category: "phone",
    file: "iphone17",
    name: "Apple iPhone 17 Pro Max",
    tagline: "A glass sandwich around a battery, three cameras and a vapor chamber.",
    description:
      "Apple's 6.9-inch Pro phone in white. Pull it apart to see the cover glass and OLED panel, the Face ID cluster, a stacked logic board under a vapor chamber, three 48 MP camera modules with a folded telephoto, the metal-cased battery on its shield, the Taptic Engine, and the MagSafe coil and magnets behind the back glass.",
    specs: [
      { label: "display", value: "6.9 in OLED, 120 Hz" },
      { label: "chip", value: "A19 Pro, 12 GB" },
      { label: "cameras", value: "3 x 48 MP" },
      { label: "battery", value: "about 5,100 mAh" },
      { label: "charging", value: "USB-C + MagSafe (Qi2)" },
    ],
  },
  {
    id: "watch-apple-ultra-2",
    category: "smartwatch",
    file: "applewatchultra2",
    name: "Apple Watch Ultra 2",
    tagline: "A titanium case, a sapphire face and an orange Alpine Loop.",
    description:
      "Apple's 49 mm Ultra 2 in titanium on an orange Alpine Loop. Lift off the sapphire crystal and bezel to see the display, then the cell, the board with its S9 chip, the Taptic Engine and speaker, the wireless-charging coil and the sensor window under the ceramic and sapphire back. The outside is drawn from a 3D model. The inside is a reconstruction from teardown photographs, so the board and cell shapes show the typical build rather than a scan of one watch.",
    specs: [
      { label: "case", value: "49 mm titanium, 100 m water resistant" },
      { label: "display", value: "always-on OLED, up to 3,000 nits" },
      { label: "chip", value: "S9 SiP" },
      { label: "battery", value: "564 mAh (2.18 Wh), up to 36 h" },
      { label: "controls", value: "Digital Crown, side button, Action button" },
    ],
  },
  {
    id: "watch-apple-series-9",
    category: "smartwatch",
    file: "applewatchseries9",
    name: "Apple Watch Series 9",
    tagline: "A 45 mm aluminum case, an S9 chip and a soft Sport Band.",
    description:
      "Apple's 45 mm Series 9 in starlight aluminum on a Sport Band. Lift off the display, then see the main board with its S9 chip, the Taptic Engine and speaker, the 308 mAh battery, the charging coil and the heart-rate sensors on the back.",
    specs: [
      { label: "case", value: "45 mm aluminum, 50 m water resistant" },
      { label: "display", value: "always-on LTPO OLED, up to 2,000 nits" },
      { label: "chip", value: "S9 SiP" },
      { label: "battery", value: "308 mAh, up to 18 h" },
      { label: "controls", value: "Digital Crown, side button" },
    ],
  },
  {
    id: "phone-samsung-galaxy-z-fold-7",
    category: "phone",
    file: "zfold7",
    name: "Samsung Galaxy Z Fold 7",
    tagline: "Two thin halves, a hinge and a screen that opens to 8 inches.",
    description:
      "Samsung's book-style foldable, shown open. Lift away the foldable inner screen and its ultra-thin glass, then see the steel support plates, the slotted plate under the fold, the two battery cells, the board with its processor, the hinge gears, and the three rear cameras with their lens glass. The outside is drawn from a 3D model. The inside is a reconstruction from the phone's published layout, so the boards and cells show a typical build rather than a scan of one phone.",
    specs: [
      { label: "display", value: "8.0 in foldable OLED, 6.5 in cover screen" },
      { label: "chip", value: "Snapdragon 8 Elite for Galaxy, 12 GB" },
      { label: "cameras", value: "200 MP wide, 12 MP ultra-wide, 10 MP telephoto" },
      { label: "battery", value: "4,400 mAh, two cells" },
      { label: "thickness", value: "4.2 mm open, 8.9 mm folded" },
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

type DeviceKind = "mouse" | "keyboard" | "headset" | "earbuds" | "phone" | "smartwatch";

const WATCH_COPY: Array<[RegExp, Copy]> = [
  [/^Side button switch$/i, { material: "steelBrushed", use: "Tactile switch.", summary: "The switch behind the side button.",
    detail: "A press on the side button clicks this switch, which tells the chip to open the dock or wake the screen.", connects: "Sits behind the side button on its flex cable." }],
  [/^Side button flex cable$/i, { material: "polyimide", use: "Flex ribbon.", summary: "Carries the side button signal to the board.",
    detail: "A short flex cable joins the side button switch to the main board.", connects: "Runs from the switch to a connector on the board." }],
  [/^Digital Crown shaft \(steel\)$/i, { material: "steelBrushed", use: "Steel shaft.", summary: "The steel shaft the crown turns on.",
    detail: "The crown spins on this thin shaft, which passes through a seal in the case wall into the watch.", connects: "Joins the crown to the encoder inside the case." }],
  [/^Digital Crown encoder \(optical\)$/i, { material: "solderMask", use: "Optical encoder.", summary: "Counts how far you turn the crown.",
    detail: "A light sensor reads the turns of the shaft, so the watch knows how far to scroll or zoom.", connects: "Sits behind the crown shaft, joined to the board by a flex." }],
  [/^Taptic Engine (screws|flex)/i, { material: "steelBrushed", use: "Small fixings.", summary: "Screws and flex for the Taptic Engine.",
    detail: "Small screws hold the Taptic Engine in the case and a thin flex cable powers it from the board.", connects: "Join the Taptic Engine to the case and the board." }],
  [/^Case\ frame\ \(aluminum\)$/i, { material: "anodizedAluminium", use: "Aluminum case in the GLB's own finish.", summary: "Aluminum case in the GLB's own finish.",
    detail: "Holds everything, carries the crown and button and forms the antenna structure.", connects: "Holds the glass, the back, the crown and the band release." }],
  [/^Display\ glass\ \+\ OLED\ panel$/i, { material: "sapphireGlass", use: "Ion-X glass with the LTPO OLED display under it.", summary: "Ion-X glass with the LTPO OLED display under it.",
    detail: "Shows the watch face and takes touch.", connects: "Sits in the case frame over the foam ring." }],
  [/^Back\ plate\ \(ceramic\)$/i, { material: "ceramic", use: "Glossy black ceramic back with the engraved ring.", summary: "Glossy black ceramic back with the engraved ring.",
    detail: "Closes the watch and lets charging power and sensor light through.", connects: "Closes the back of the case over the sensors." }],
  [/^Sensor\ crystal\ \(smoked\ glass\)$/i, { material: "sensorGlass", use: "Smoked-glass sensor crystal.", summary: "Smoked-glass sensor crystal.",
    detail: "Protects the heart-rate sensors and passes light.", connects: "Sits in the back plate over the sensor board." }],
  [/^ECG\ electrode\ ring\ \(back\ crystal,\ 2\ halves\)$/i, { material: "steelBrushed", use: "Electrode ring around the crystal.", summary: "Electrode ring around the crystal.",
    detail: "Reads your heart's electrical signal for ECG together with the crown.", connects: "Surrounds the sensor crystal on the back." }],
  [/^Digital\ Crown\ \(knurled\ ring\)$|^Digital\ Crown\ \(cap\)$|^Digital\ Crown\ \(dark\ ring\)$|^Digital\ Crown\ \(gasket\)$|^Digital\ Crown\ shaft\ \(steel\)$|^Digital\ Crown\ encoder\ \(optical\)$/i, { material: "anodizedAluminium", use: "Aluminum rotary crown.", summary: "Aluminum rotary crown.",
    detail: "Scrolls, zooms and is the second ECG electrode.", connects: "Sits in the case wall on its shaft." }],
  [/^Crown\ flex\ cable$/i, { material: "polyimide", use: "Crown flex cable.", summary: "Crown flex cable.",
    detail: "Carries the crown encoder signal to the board.", connects: "Runs from the crown encoder to the board." }],
  [/^Side\ button$|^Side\ button\ \(stem\)$|^Side\ button\ switch$|^Side\ button\ flex\ cable$/i, { material: "anodizedAluminium", use: "Side button.", summary: "Side button.",
    detail: "Opens the dock and wakes the screen.", connects: "Sits in the case wall below the crown." }],
  [/^Band\ release\ button\ \(top\)$|^Band\ release\ button\ \(bottom\)$/i, { material: "plasticBody", use: "Band release button.", summary: "Band release button.",
    detail: "Press to slide the strap off.", connects: "Sit in the slots on the top and bottom of the case." }],
  [/^Sport\ Band$/i, { material: "silicone", use: "Fluoroelastomer strap.", summary: "Fluoroelastomer strap.",
    detail: "Holds the watch on the wrist.", connects: "Slides into the slots on the top and bottom of the case." }],
  [/^Display\ foam\ gasket\ ring$/i, { material: "silicone", use: "Foam ring behind the display.", summary: "Foam ring behind the display.",
    detail: "Seals and cushions the display against the case.", connects: "Sits between the display and the case." }],
  [/^Display\ flex\ cable$|^Display\ flex\ connector$/i, { material: "polyimide", use: "Flex cable and connector.", summary: "Flex cable and connector.",
    detail: "Carries display and touch signals to the board.", connects: "Runs from the display to the main board." }],
  [/^Main\ board\ \(rigid\-flex\)$/i, { material: "solderMask", use: "Rigid-flex main board.", summary: "Rigid-flex main board.",
    detail: "Connects the chip, memory, radios and sensors.", connects: "Sits under the display stack." }],
  [/^S9\ SiP\ \(dual\-core,\ with\ W3\ \+\ Neural\ Engine\)$/i, { material: "epoxy", use: "Apple S9 system-in-package.", summary: "Apple S9 system-in-package.",
    detail: "Runs watchOS, health sensing and the double-tap gesture.", connects: "Soldered to the main board." }],
  [/^UWB\ chip\ \(U2\)$/i, { material: "epoxy", use: "Second-generation ultra wideband chip.", summary: "Second-generation ultra wideband chip.",
    detail: "Precision Finding for your iPhone.", connects: "Soldered to the main board." }],
  [/^Barometric\ pressure\ sensor$/i, { material: "steelBrushed", use: "Barometric pressure sensor.", summary: "Barometric pressure sensor.",
    detail: "Measures altitude.", connects: "Soldered to the main board with a vent to the outside." }],
  [/^Accelerometer\ \+\ gyroscope$/i, { material: "steelBrushed", use: "Accelerometer and gyroscope.", summary: "Accelerometer and gyroscope.",
    detail: "Counts steps, detects falls and wrist raises.", connects: "Soldered to the main board." }],
  [/^ECG\ \/\ heart\-rate\ analog\ front\ end$/i, { material: "epoxy", use: "ECG and heart-rate front end.", summary: "ECG and heart-rate front end.",
    detail: "Digitises the ECG signal.", connects: "Soldered to the main board next to the sensors." }],
  [/^Touch\ controller$/i, { material: "epoxy", use: "Touch controller.", summary: "Touch controller.",
    detail: "Reads taps and swipes.", connects: "Soldered to the main board beside the display connector." }],
  [/^Flash\ storage\ \(64\ GB\)$/i, { material: "epoxy", use: "64 GB storage.", summary: "64 GB storage.",
    detail: "Stores apps, music and data.", connects: "Soldered to the main board under the shield can." }],
  [/^Power\ management\ IC$/i, { material: "epoxy", use: "Power management IC.", summary: "Power management IC.",
    detail: "Supplies and charges the battery.", connects: "Soldered to the main board under the shield can." }],
  [/^Shield\ can\ \(flash\ \+\ PMIC\)$/i, { material: "steelBrushed", use: "Metal shield can.", summary: "Metal shield can.",
    detail: "Blocks radio noise around the flash and power chips.", connects: "Clips over the flash and power chips." }],
  [/^Board\ connectors\ \(display,\ crown,\ battery\)$/i, { material: "gold", use: "Board connectors.", summary: "Board connectors.",
    detail: "Link the flex cables to the board.", connects: "Sit along the edges of the main board." }],
  [/^Board\ screws\ \(x4\)$/i, { material: "steelBrushed", use: "Small screws.", summary: "Small screws.",
    detail: "Fix the board.", connects: "Hold the main board to the case." }],
  [/^Temperature\ sensors\ \(x2\)$/i, { material: "steelBrushed", use: "Temperature sensors.", summary: "Temperature sensors.",
    detail: "Feed wrist temperature and cycle tracking.", connects: "Soldered to the main board." }],
  [/^Taptic\ Engine\ \(housing\)$|^Taptic\ Engine\ screws\ \(x3\)$|^Taptic\ Engine\ flex$/i, { material: "steelBrushed", use: "Taptic Engine.", summary: "Taptic Engine.",
    detail: "Taps your wrist with haptic feedback.", connects: "Sits under the board on the left side of the case." }],
  [/^Speaker\ module$|^Speaker\ mesh\ gasket$/i, { material: "acousticWeave", use: "Speaker module.", summary: "Speaker module.",
    detail: "Plays alerts, calls and Siri.", connects: "Sits at the edge of the case, behind a port." }],
  [/^Microphone\ module\ \(MEMS\)$/i, { material: "steelBrushed", use: "MEMS microphone.", summary: "MEMS microphone.",
    detail: "Picks up your voice.", connects: "Sits behind a small port in the case wall." }],
  [/^Battery\ \(308\ mAh\)$|^Battery\ protection\ board$|^Battery\ tab\ flex$/i, { material: "pouchCell", use: "308 mAh battery (45 mm model).", summary: "308 mAh battery (45 mm model).",
    detail: "Powers the watch for about 18 hours.", connects: "Sits under the board, above the charging coil." }],
  [/^Wireless\ charging\ coil$/i, { material: "copper", use: "Charging coil.", summary: "Charging coil.",
    detail: "Receives power from the magnetic charger.", connects: "Sits against the back plate." }],
  [/^Charging\ magnet\ ring\ \(alignment\)$/i, { material: "neodymium", use: "Alignment magnet ring.", summary: "Alignment magnet ring.",
    detail: "Snaps the charger into place.", connects: "Rings the charging coil." }],
  [/^Ferrite\ shield$/i, { material: "ceramic", use: "Ferrite shield.", summary: "Ferrite shield.",
    detail: "Guides the magnetic field and protects the battery.", connects: "Sits between the coil and the battery." }],
  [/^NFC\ antenna\ loop$/i, { material: "copper", use: "NFC antenna loop.", summary: "NFC antenna loop.",
    detail: "Apple Pay and tags.", connects: "Wraps around the charging coil." }],
  [/^Cellular\ \/\ GPS\ antenna\ flex\ \(top\)$/i, { material: "polyimide", use: "Cellular and GPS antenna flex.", summary: "Cellular and GPS antenna flex.",
    detail: "Receives LTE and satellite signals.", connects: "Runs along the top of the case." }],
  [/^Wi\-Fi\ \/\ Bluetooth\ antenna\ flex\ \(bottom\)$/i, { material: "polyimide", use: "Wi-Fi and Bluetooth antenna flex.", summary: "Wi-Fi and Bluetooth antenna flex.",
    detail: "Links to your iPhone and Wi-Fi.", connects: "Runs along the bottom of the case." }],
  [/^Antenna\ break\ inserts\ \(plastic\)$/i, { material: "plasticBody", use: "Plastic antenna breaks.", summary: "Plastic antenna breaks.",
    detail: "Let radio signals pass through the metal case.", connects: "Fill the gaps in the metal case." }],
  [/^Sensor\ board\ \(heart\ rate,\ blood\ oxygen,\ ECG\)$/i, { material: "solderMask", use: "Sensor board.", summary: "Sensor board.",
    detail: "Carries the LEDs and photodiodes for heart rate and blood oxygen.", connects: "Sits behind the back crystal." }],
  [/^Sensor\ LEDs\ \(green,\ red,\ infrared\)$/i, { material: "ledLens", use: "LEDs.", summary: "LEDs.",
    detail: "Light the skin for heart rate and SpO2.", connects: "Sit on the sensor board behind the lenses." }],
  [/^Photodiodes\ \(x4\)$/i, { material: "epoxy", use: "Photodiodes.", summary: "Photodiodes.",
    detail: "Read the light that returns.", connects: "Sit on the sensor board around the LEDs." }],
  [/^Heart\-rate\ lens\ array\ \(LEDs\ \+\ photodiodes\)$/i, { material: "sensorGlass", use: "Lens array.", summary: "Lens array.",
    detail: "Focuses light in and out of the skin.", connects: "Sit over the LEDs and photodiodes." }],
  [/^Sensor\ lens\ rings\ \(inner\)$|^Sensor\ lens\ rings\ \(outer\)$/i, { material: "plasticBody", use: "Lens rings.", summary: "Lens rings.",
    detail: "Frame the sensor lenses.", connects: "Ring each sensor lens." }],
  [/^Sensor\ window\ mask\ \(4\ apertures\)$/i, { material: "plasticBody", use: "Sensor window mask.", summary: "Sensor window mask.",
    detail: "Defines the optical openings.", connects: "Sits behind the back crystal." }],
  [/^Midframe\ \+\ sensor\ mount\ \(black\)$/i, { material: "plasticBody", use: "Black midframe.", summary: "Black midframe.",
    detail: "Holds the back sensors.", connects: "Sits inside the back of the case." }],
  [/^Back\ engraving\ \(text\)$/i, { material: "plasticBody", use: "Engraved text ring.", summary: "Engraved text ring.",
    detail: "Model and rating marks.", connects: "Sits on the back plate." }],
  [/^Band\ pin\ \+\ size\ mark$/i, { material: "steelBrushed", use: "Band pin.", summary: "Band pin.",
    detail: "Locks the band end.", connects: "Locks the band end." }],
  [/^Front sapphire crystal$/i, { material: "sapphireGlass", use: "Flat sapphire glass.", summary: "Scratch-resistant sapphire front crystal.",
    detail: "It protects the display and passes your touch through to it. Sapphire is one of the hardest transparent materials, so keys and rock do not mark it easily.", connects: "Sits in the titanium bezel over the display." }],
  [/^Front crystal rim$|^Bezel top ring$/i, { material: "titanium", use: "Raised titanium ring.", summary: "Raised titanium bezel around the crystal.",
    detail: "The bezel stands slightly proud of the glass so a knock lands on the metal first, not on the crystal.", connects: "Surrounds the front crystal and sits on the case." }],
  [/^OLED display$/i, { material: "polyimide", use: "Self-lit pixels.", summary: "Always-on OLED panel, up to 3,000 nits.",
    detail: "Every pixel makes its own light, so black pixels are simply off. That saves power and lets the screen stay on at a very low rate.", connects: "Sits under the crystal on the display frame." }],
  [/^Display frame$/i, { material: "plasticBody", use: "Support frame.", summary: "Frame under the display.",
    detail: "It holds the panel flat and in place so it does not flex when you press the glass.", connects: "Sits between the display and the case." }],
  [/^Display press connector bracket$/i, { material: "steelBrushed", use: "Small metal bracket.", summary: "Metal bracket on the display connector.",
    detail: "It clamps the display cable into its socket on the board so a bump cannot knock it loose.", connects: "Screws over the display connector on the logic board." }],
  [/^Titanium case$|^Case inner wall$/i, { material: "titanium", use: "Machined titanium.", summary: "49 mm titanium case.",
    detail: "The case holds every part and seals the watch to 100 m. Titanium is light and strong, and it resists corrosion in seawater.", connects: "Holds the crystal, the back, the buttons and the strap lugs." }],
  [/^(Inner housing liner|Case seal liner|Back inner liner|Foam spacers)$/i, { material: "silicone", use: "Black liners and foam.", summary: "Black internal liners and foam spacers.",
    detail: "They seal the case against water and cushion the parts so a drop does not rattle them.", connects: "Line the inside of the case around the parts." }],
  [/^Back (case ring|gasket ring|engraving ring|port frame|port trim|port mesh)|^Case back plate$/i, { material: "titanium", use: "Titanium back parts.", summary: "Parts of the titanium back.",
    detail: "These parts hold the back crystal and let sound reach the microphones and the speaker through small ports.", connects: "Fit between the case and the back crystal." }],
  [/^Back crystal/i, { material: "ceramic", use: "Ceramic and sapphire glass.", summary: "Ceramic and sapphire back crystal.",
    detail: "It lets the sensor light and the wireless charger's field through while keeping the back sealed and smooth against your wrist.", connects: "Sits in the back plate over the sensors." }],
  [/^Optical sensor lens array$|^Sensor (window|ring bezel)/i, { material: "sensorGlass", use: "Sensor optics.", summary: "Heart-rate and blood-oxygen sensor optics.",
    detail: "Small lights shine into your wrist and photodiodes read the light that comes back. That tells the watch your pulse and the oxygen in your blood.", connects: "Sit behind the back crystal over the sensor board." }],
  [/^Digital Crown$|^Digital Crown knurled ring$|^Crown (titanium ring|disc|gasket|guard|orange accent ring)/i, { material: "titanium", use: "Large turning crown.", summary: "Large Digital Crown with guard.",
    detail: "The crown scrolls and zooms and works with gloves on. A guard beside it stops it catching on a sleeve or being pressed by accident.", connects: "Sits in the right-hand case wall, wired to the rotation sensor." }],
  [/^Digital Crown rotation sensor$/i, { material: "gold", use: "Rotation sensor.", summary: "Sensor behind the Crown.",
    detail: "It counts how far you turn the crown and whether you press it.", connects: "Sits behind the crown inside the case." }],
  [/^Action button/i, { material: "anodizedAluminium", use: "Orange metal button.", summary: "Orange Action button on the left.",
    detail: "One press starts a workout, a dive or a custom action you choose.", connects: "Sits in the left-hand case wall above its switch." }],
  [/^Side button/i, { material: "titanium", use: "Metal button.", summary: "Side button below the Crown.",
    detail: "It opens the app switcher and Apple Pay, and a long press brings up the power menu.", connects: "Sits in a slot in the right-hand case wall." }],
  [/^Microphone/i, { material: "steelBrushed", use: "Tiny MEMS microphone.", summary: "Tiny MEMS microphones.",
    detail: "They pick up your voice for calls and Siri and the sounds around you for noise detection.", connects: "Sit behind small ports in the case wall." }],
  [/^Battery/i, { material: "pouchCell", use: "Lithium-ion cell.", summary: "Li-ion cell, 564 mAh (2.18 Wh).",
    detail: "It powers the watch for up to 36 hours of normal use. The cell sits on the logic board behind the display.", connects: "Sits under the display stack on its own tray." }],
  [/^Wireless charging coil$/i, { material: "copper", use: "Copper coil.", summary: "Copper charging coil.",
    detail: "It receives power from the magnetic charger. A ring of magnets holds the charger in the right spot.", connects: "Sits against the back crystal." }],
  [/^Logic board$/i, { material: "solderMask", use: "Circuit board.", summary: "Main circuit board.",
    detail: "It joins the chip, display, sensors and battery. Everything the watch does passes across it.", connects: "Sits above the case back, under the display stack." }],
  [/^S9 SiP$/i, { material: "epoxy", use: "System-in-package.", summary: "S9 system-in-package: processor, memory, storage and radios.",
    detail: "One small package holds the processor, the memory, the storage and the radios. It runs watchOS and every app.", connects: "Soldered onto the logic board." }],
  [/^Taptic Engine$/i, { material: "steelBrushed", use: "Linear vibration actuator.", summary: "Linear vibration actuator.",
    detail: "A small weight moves back and forth to tap your wrist for alerts, so you can feel a notification without looking.", connects: "Sits at the bottom of the case beside the battery." }],
  [/^Speaker module$/i, { material: "acousticWeave", use: "Micro speaker.", summary: "Micro speaker.",
    detail: "It plays calls, alerts and the 86 dB siren through the port in the case wall.", connects: "Sits on the left side of the case, next to the Action button switch." }],
  [/^Strap (lug|end tab)/i, { material: "titanium", use: "Titanium lugs and strap end.", summary: "Titanium lugs and strap end.",
    detail: "The lugs are the arms the strap slides into, and the strap end locks it. They attach the strap to the case.", connects: "Slot into the top and bottom of the case." }],
  [/^Strap (loop|woven pads|hook|weave strand)/i, { material: "nylonBraid", use: "Woven fabric.", summary: "Woven loop strap in orange.",
    detail: "It holds the watch on your wrist. A titanium hook and a woven loop let you adjust the fit.", connects: "Threads through the lugs on both sides of the case." }],
];

const WATCH_FAULTS: Array<[RegExp, { failure: string; check: string }]> = [
  [/^Side button (switch|flex cable)$/i, { failure: "A worn switch or torn flex gives a dead or double click.", check: "Press the button and check every press registers." }],
  [/^Digital Crown (shaft \(steel\)|encoder \(optical\))$/i, { failure: "A dirty or worn shaft makes scrolling jump.", check: "Turn the crown slowly and check the scrolling is smooth." }],
  [/^Taptic Engine (screws|flex)/i, { failure: "A loose screw or torn flex weakens the haptics.", check: "Trigger an alert and feel for a clear tap." }],
  [/^Case\ frame\ \(aluminum\)$/i, { failure: "Dents, scratches or a failed seal let water in.", check: "Look for dents and check the seal lines are even." }],
  [/^Display\ glass\ \+\ OLED\ panel$/i, { failure: "Cracks, dead pixels or ghost touches.", check: "Tilt it under a light and look for cracks and dead pixels." }],
  [/^Back\ plate\ \(ceramic\)$/i, { failure: "Cracks spoil sensors and the water seal.", check: "Look for cracks and check it sits flat." }],
  [/^Sensor\ crystal\ \(smoked\ glass\)$/i, { failure: "Scratches or dirt degrade readings.", check: "Wipe it and look for scratches." }],
  [/^ECG\ electrode\ ring\ \(back\ crystal,\ 2\ halves\)$/i, { failure: "Failed or noisy ECG readings.", check: "Clean the back and run an ECG." }],
  [/^Digital\ Crown\ \(knurled\ ring\)$|^Digital\ Crown\ \(cap\)$|^Digital\ Crown\ \(dark\ ring\)$|^Digital\ Crown\ \(gasket\)$|^Digital\ Crown\ shaft\ \(steel\)$|^Digital\ Crown\ encoder\ \(optical\)$/i, { failure: "Gritty or unresponsive.", check: "Turn it slowly and feel for grit." }],
  [/^Crown\ flex\ cable$/i, { failure: "Crown stops responding.", check: "Turn the crown and check the scrolling responds." }],
  [/^Side\ button$|^Side\ button\ \(stem\)$|^Side\ button\ switch$|^Side\ button\ flex\ cable$/i, { failure: "Sticks or stops working.", check: "Press it and check it clicks back." }],
  [/^Band\ release\ button\ \(top\)$|^Band\ release\ button\ \(bottom\)$/i, { failure: "Strap will not release or lock.", check: "Press each one and check the band locks again." }],
  [/^Sport\ Band$/i, { failure: "Stretches or splits with wear.", check: "Look for splits near the pin." }],
  [/^Display\ foam\ gasket\ ring$/i, { failure: "Water or dust ingress.", check: "Look for gaps or flattened foam after a repair." }],
  [/^Display\ flex\ cable$|^Display\ flex\ connector$/i, { failure: "Flicker or blank screen.", check: "Check the connector is seated if the screen flickers." }],
  [/^Main\ board\ \(rigid\-flex\)$/i, { failure: "Boot loops, no power.", check: "Check for a watch that will not start or keeps restarting." }],
  [/^S9\ SiP\ \(dual\-core,\ with\ W3\ \+\ Neural\ Engine\)$/i, { failure: "Freezes or dead watch.", check: "Check if the watch freezes or restarts often." }],
  [/^UWB\ chip\ \(U2\)$/i, { failure: "Precision Finding fails.", check: "Test Precision Finding with a paired iPhone." }],
  [/^Barometric\ pressure\ sensor$/i, { failure: "Wrong altitude.", check: "Check the altitude reading against a known height." }],
  [/^Accelerometer\ \+\ gyroscope$/i, { failure: "Wrong step counts.", check: "Raise your wrist and check the screen wakes." }],
  [/^ECG\ \/\ heart\-rate\ analog\ front\ end$/i, { failure: "No ECG.", check: "Run an ECG and check it completes." }],
  [/^Touch\ controller$/i, { failure: "Ghost or missed touches.", check: "Swipe across the screen and check every area responds." }],
  [/^Flash\ storage\ \(64\ GB\)$/i, { failure: "Lost data or failed boot.", check: "Check for a watch that fails to boot or loses data." }],
  [/^Power\ management\ IC$/i, { failure: "Not charging or shutdowns.", check: "Check the watch charges normally." }],
  [/^Shield\ can\ \(flash\ \+\ PMIC\)$/i, { failure: "Interference.", check: "Look for a bent or lifted can after a repair." }],
  [/^Board\ connectors\ \(display,\ crown,\ battery\)$/i, { failure: "Intermittent display or sensors.", check: "Reseat a connector if one part fails." }],
  [/^Board\ screws\ \(x4\)$/i, { failure: "Loose board.", check: "Check none are missing or loose." }],
  [/^Temperature\ sensors\ \(x2\)$/i, { failure: "Missing temperature data.", check: "Check wrist temperature data appears overnight." }],
  [/^Taptic\ Engine\ \(housing\)$|^Taptic\ Engine\ screws\ \(x3\)$|^Taptic\ Engine\ flex$/i, { failure: "Weak or no vibration.", check: "Trigger a haptic alert and feel the tap." }],
  [/^Speaker\ module$|^Speaker\ mesh\ gasket$/i, { failure: "Muffled or silent.", check: "Play an alert and listen for muffled sound." }],
  [/^Microphone\ module\ \(MEMS\)$/i, { failure: "Muffled calls.", check: "Record a voice memo and listen for muffling." }],
  [/^Battery\ \(308\ mAh\)$|^Battery\ protection\ board$|^Battery\ tab\ flex$/i, { failure: "Capacity fades with age and can swell.", check: "Look for a swollen back or fast battery drain." }],
  [/^Wireless\ charging\ coil$/i, { failure: "Slow or no charging.", check: "Place it on the charger and check it starts charging." }],
  [/^Charging\ magnet\ ring\ \(alignment\)$/i, { failure: "Charger will not align.", check: "Check the charger snaps on in the right spot." }],
  [/^Ferrite\ shield$/i, { failure: "Heat or slow charging.", check: "Check the watch does not run hot on the charger." }],
  [/^NFC\ antenna\ loop$/i, { failure: "Tap-to-pay fails.", check: "Try Apple Pay at a reader." }],
  [/^Cellular\ \/\ GPS\ antenna\ flex\ \(top\)$/i, { failure: "Weak signal.", check: "Check signal indoors and outdoors." }],
  [/^Wi\-Fi\ \/\ Bluetooth\ antenna\ flex\ \(bottom\)$/i, { failure: "Dropped connections.", check: "Check the watch stays linked to your iPhone." }],
  [/^Antenna\ break\ inserts\ \(plastic\)$/i, { failure: "Weak radio.", check: "Look for cracks along the case edge." }],
  [/^Sensor\ board\ \(heart\ rate,\ blood\ oxygen,\ ECG\)$/i, { failure: "Failed readings.", check: "Run a heart-rate reading and check it works." }],
  [/^Sensor\ LEDs\ \(green,\ red,\ infrared\)$/i, { failure: "Weak or missing readings.", check: "Look for a green flash on the back during a reading." }],
  [/^Photodiodes\ \(x4\)$/i, { failure: "Noisy readings.", check: "Check heart-rate readings stay steady." }],
  [/^Heart\-rate\ lens\ array\ \(LEDs\ \+\ photodiodes\)$/i, { failure: "Scratches degrade readings.", check: "Wipe the back and check for scratches." }],
  [/^Sensor\ lens\ rings\ \(inner\)$|^Sensor\ lens\ rings\ \(outer\)$/i, { failure: "Loose lenses.", check: "Check the lenses sit flat." }],
  [/^Sensor\ window\ mask\ \(4\ apertures\)$/i, { failure: "Light leakage.", check: "Check for light leaking around the sensors." }],
  [/^Midframe\ \+\ sensor\ mount\ \(black\)$/i, { failure: "Loose sensor mount.", check: "Check the sensors do not rattle." }],
  [/^Back\ engraving\ \(text\)$/i, { failure: "None.", check: "None." }],
  [/^Band\ pin\ \+\ size\ mark$/i, { failure: "Strap comes loose.", check: "Check the pin sits flat." }],
  [/^Front sapphire crystal$/i, { failure: "Cracks on a hard impact, and scratches blur the screen.", check: "Tilt the watch under a light and look for fine scratches or a crack at the edge." }],
  [/^Front crystal rim$|^Bezel top ring$/i, { failure: "Dents or knocks can lift the crystal edge.", check: "Run a fingertip around the rim and feel for a dent or a gap." }],
  [/^OLED display$/i, { failure: "Burn-in, dead pixels or a loose flex blank the screen.", check: "Show an all-white and an all-black screen and look for dead pixels or patches." }],
  [/^Display frame$/i, { failure: "A loose frame causes pressure marks.", check: "Press lightly on the glass and watch for ripples or marks." }],
  [/^Display press connector bracket$/i, { failure: "A loose connector blanks the display or kills touch.", check: "Reseat the connector with the watch off, and check the bracket sits flat." }],
  [/^Titanium case$|^Case inner wall$/i, { failure: "Dents or a failed seal let water in.", check: "Look for dents near the buttons and check the water-lock behaviour after any repair." }],
  [/^(Inner housing liner|Case seal liner|Back inner liner|Foam spacers)$/i, { failure: "Aged foam lets parts rattle.", check: "Shake the watch gently by your ear and listen for a rattle." }],
  [/^Back (case ring|gasket ring|engraving ring|port frame|port trim|port mesh)|^Case back plate$/i, { failure: "Clogged ports muffle sound.", check: "Look into the back ports for lint or sweat residue and clean them gently." }],
  [/^Back crystal/i, { failure: "Cracks or scratches distort readings and charging.", check: "Check the back for cracks and wipe it clean before a reading." }],
  [/^Optical sensor lens array$|^Sensor (window|ring bezel)/i, { failure: "Dirt or scratches give wrong readings.", check: "Clean the back and compare readings after you wear the watch snugly." }],
  [/^Digital Crown$|^Digital Crown knurled ring$|^Crown (titanium ring|disc|gasket|guard|orange accent ring)/i, { failure: "Grit or sweat makes it stiff or jumpy.", check: "Turn the crown slowly and feel for a gritty or uneven spot." }],
  [/^Digital Crown rotation sensor$/i, { failure: "A failure makes scrolling unresponsive.", check: "Scroll a long list with the crown and watch for skips." }],
  [/^Action button/i, { failure: "Sticks if debris reaches its switch.", check: "Press it slowly and listen for a click." }],
  [/^Side button/i, { failure: "Stops clicking if liquid reaches the switch.", check: "Press it slowly and listen for a click." }],
  [/^Microphone/i, { failure: "Clogged ports reduce call quality.", check: "Record a voice memo and listen for muffling." }],
  [/^Battery/i, { failure: "Ageing cuts battery life, and a swollen cell can lift the display.", check: "Check battery health in settings and look for a bulging screen." }],
  [/^Wireless charging coil$/i, { failure: "A damaged coil stops charging.", check: "Try a second known-good charger before blaming the coil." }],
  [/^Logic board$/i, { failure: "Water or impact damage causes boot loops.", check: "A watch that restarts again and again points to the board." }],
  [/^S9 SiP$/i, { failure: "Overheating or corrupt storage causes freezes.", check: "Restart the watch and watch for slow, hot or frozen behaviour." }],
  [/^Taptic Engine$/i, { failure: "Weak or stuck mass gives faint haptics.", check: "Turn on a haptic setting and feel the tap." }],
  [/^Speaker module$/i, { failure: "Water or dust muffles it.", check: "Play a sound and listen for crackle or a muffled tone." }],
  [/^Strap (lug|end tab)/i, { failure: "Worn lugs loosen the strap.", check: "Wiggle the strap at each lug to check that it does not rattle." }],
  [/^Strap (loop|woven pads|hook|weave strand)/i, { failure: "Fabric wears and frays at the edges.", check: "Look for frayed edges and a loose hook." }],
];

const PHONE_COPY: Array<[RegExp, Copy]> = [
  [/^(Camera-half|Cover-half) frame/i, { material: "anodizedAluminium", use: "Aluminum side rails.", summary: "The two metal halves that hold everything.",
    detail: "Each half of the Fold is a thin machined aluminum chassis. The rails carry the antenna splits, the key cut-outs and the screw bosses, and they are the only parts that take a drop directly.", connects: "Each half joins the hinge arms and carries the display, board and battery." }],
  [/^Antenna break inserts/i, { material: "plasticBody", use: "Plastic splits in the frame.", summary: "The plastic strips that cut the metal into antennas.",
    detail: "Radio waves cannot pass through a metal ring, so the frame is cut in several places and the cuts are filled with hard plastic. Each metal section between the cuts works as an antenna.", connects: "Fill the gaps between the aluminum rail sections." }],
  [/^Inner display bezel/i, { material: "plasticBody", use: "Black border layer.", summary: "The black frame under the edge of the inner glass.",
    detail: "A thin black layer hides the display edges and the glue line, so the big screen looks like one clean sheet of glass up to the frame.", connects: "Sits between the display glass and the frame rim." }],
  [/^Hinge cover/i, { material: "steelBrushed", use: "Metal hinge shroud.", summary: "The metal cover over the folding hinge.",
    detail: "The Armor FlexHinge sits behind this cover. It has to hold the two halves at any angle, stay thin when the phone is open, and hide the gear train from dust.", connects: "Covers the gear train between the two frame halves." }],
  [/^Hinge end caps/i, { material: "plasticBody", use: "Plastic end caps.", summary: "The caps that close the ends of the hinge.",
    detail: "Small dark caps seal the top and bottom of the hinge so dust cannot slide along it into the gears.", connects: "Sit at the top and bottom ends of the hinge cover." }],
  [/^Hinge gear train/i, { material: "steelBrushed", use: "Steel hinge gears.", summary: "The gears that make both halves swing together.",
    detail: "Meshed gears force the two halves to open and close by the same angle, so the screen always bends in a smooth curve around the middle.", connects: "Sit inside the hinge cover and link to the hinge arms." }],
  [/^Hinge arms/i, { material: "steelBrushed", use: "Steel hinge arms.", summary: "The arms that tie each half to the hinge.",
    detail: "Strong steel arms bolt each half to the gear train. They carry the load every time you fold the phone and also set the exact gap between the halves.", connects: "Connect each frame half to the gear train." }],
  [/^Back glass \(camera half\)/i, { material: "sapphireGlass", use: "Gorilla Glass back.", summary: "The glass back of the camera half.",
    detail: "The back is strengthened glass with a satin finish. It is thin because the whole phone is only 4.2 mm thick when open, so it relies on the frame to carry most of the load.", connects: "Sits on the frame of the camera half, around the camera island." }],
  [/^Flash window glass/i, { material: "sensorGlass", use: "Flash cover.", summary: "The small clear window over the flash.",
    detail: "A small piece of glass in the back covers the LED and diffuser so the flash is sealed from water and dust.", connects: "Sits over the flash diffuser." }],
  [/^Flash diffuser/i, { material: "ledLens", use: "Light-spreading lens.", summary: "The lens that spreads the flash evenly.",
    detail: "A frosted lens spreads the flash LED's light over the scene so photos do not get one hard hot spot.", connects: "Sits between the LED and the flash window." }],
  [/^Flash LED flex/i, { material: "polyimide", use: "Flex ribbon.", summary: "The thin ribbon that powers the flash.",
    detail: "A small flexible strip carries power from the board to the LED, bending where the board and the back glass leave very little room.", connects: "Runs from the logic board to the flash LED." }],
  [/^Flash LED \(white\)/i, { material: "ledLens", use: "White LED.", summary: "The bright LED for photos and the torch.",
    detail: "One small high-power LED is the flash and the torch. It sits at the back of the camera half so it lights the scene from close to the lens.", connects: "Mounts on the flash flex under the diffuser." }],
  [/^Inner display glass/i, { material: "sapphireGlass", use: "Ultra-thin glass.", summary: "The thin glass that bends with the screen.",
    detail: "The big inner screen is covered by glass so thin that it can fold. A soft protective film sits on top of it, which is why the inner screen feels different from a normal phone glass.", connects: "Sits on top of the foldable OLED layer." }],
  [/^Inner foldable OLED/i, { material: "sensorGlass", use: "Foldable OLED display.", summary: "The big 8-inch folding screen.",
    detail: "A flexible OLED layer lights each pixel on its own, so black is truly black and the panel can bend at the hinge. It is made to flex a very large number of times.", connects: "Sits under the glass and connects by flex cable to the main board." }],
  [/^Cover screen glass/i, { material: "sapphireGlass", use: "Hard cover glass.", summary: "The tough glass over the outer screen.",
    detail: "The outer screen is protected by hard glass built to survive keys, coins and falls, because this is the screen that faces the world when the phone is closed.", connects: "Sits on top of the cover OLED display." }],
  [/^Cover OLED display/i, { material: "sensorGlass", use: "Outer OLED screen.", summary: "The 6.5-inch screen used when the phone is closed.",
    detail: "A normal flat OLED panel makes the outer screen. It works like any phone screen, so the phone can be used closed without opening the big one.", connects: "Sits under the cover glass and links to the board by flex cable." }],
  [/^Cover display bezel/i, { material: "plasticBody", use: "Black display border.", summary: "The black border around the outer screen.",
    detail: "A thin dark frame holds the outer display and hides its edges under the glass.", connects: "Sits between the cover glass and the display." }],
  [/^Cover display flex/i, { material: "polyimide", use: "Flex ribbon.", summary: "Links the outer screen to the board.",
    detail: "A flexible ribbon carries picture and touch signals from the cover display to the board through the cover half.", connects: "Runs from the cover display to the cover-half board." }],
  [/^Display support plate/i, { material: "steelBrushed", use: "Steel plate.", summary: "A stiff plate under the foldable screen.",
    detail: "A thin metal plate under each side of the screen keeps the flexible OLED flat and gives the glass a firm back so a finger press does not dent it.", connects: "Lies under the inner screen on each half." }],
  [/^Fold-zone flexible plate/i, { material: "steelBrushed", use: "Cut metal plate.", summary: "The slotted plate under the fold.",
    detail: "Where the screen bends, a metal plate with rows of laser-cut slots lets the surface flex while still supporting the screen. It stops the soft crease turning into a sharp dent.", connects: "Spans the hinge and joins the two support plates." }],
  [/^Battery cell \((camera|cover) half\)/i, { material: "pouchCell", use: "Pouch battery cell.", summary: "One of the two battery cells.",
    detail: "The Fold has two cells, one in each half, sharing the 4,400 mAh total. Splitting the battery lets each half stay thin enough for a 4.2 mm open phone.", connects: "Each sits behind a display plate and joins the board through its protection board." }],
  [/^Battery protection board/i, { material: "board", use: "Battery guard circuit.", summary: "The small board that guards each battery.",
    detail: "A tiny board on each cell cuts the power if the battery gets too hot, too full or shorted, and tells the main board how much charge is left.", connects: "Sits at the end of each battery and connects to the board." }],
  [/^Main logic board/i, { material: "solderMask", use: "Main circuit board.", summary: "The board with the processor and memory.",
    detail: "Every chip is on this board. It sits in the camera half under the cameras, with the processor, memory, storage and radios packed close together.", connects: "Joins the battery, display flex cables and the USB-C board." }],
  [/^Application processor/i, { material: "epoxy", use: "The processor chip.", summary: "The chip that runs the phone.",
    detail: "The Snapdragon 8 Elite for Galaxy does most of the work: apps, graphics, camera processing and AI. RAM is stacked on top of it to save space.", connects: "Sits in the middle of the main board, under its shield frame." }],
  [/^SoC shield frame/i, { material: "metalShell", use: "Metal shield frame.", summary: "The metal fence around the processor.",
    detail: "A thin metal wall keeps radio noise out of the processor and stops its noise from reaching the antennas. It also helps spread heat to the vapor chamber.", connects: "Clips onto the main board around the processor." }],
  [/^UFS storage/i, { material: "epoxy", use: "Storage chip.", summary: "The chip that holds your photos and apps.",
    detail: "UFS 4.0 flash memory is the phone's storage. It is much faster than older memory, so apps open quickly and videos save without a wait.", connects: "Sits on the main board next to the processor." }],
  [/^Power management IC/i, { material: "epoxy", use: "Power chip.", summary: "The chip that hands out the power.",
    detail: "This chip turns the battery's voltage into the right power for each part, and controls charging speed so the phone does not heat up.", connects: "Sits on the main board near the battery connector." }],
  [/^Modem and RF/i, { material: "epoxy", use: "Radio chips.", summary: "The chips that talk to the mobile network.",
    detail: "The modem and radio transceiver turn the phone's data into 5G, LTE and other radio signals and back again.", connects: "Sit on the main board and feed the antenna contacts." }],
  [/^RF front-end shield/i, { material: "metalShell", use: "Metal shield can.", summary: "A metal can over the radio parts.",
    detail: "A shield can covers the amplifiers and filters that sit between the modem and the antennas, so they do not pick up or spread stray radio noise.", connects: "Clips onto the main board near the antenna feeds." }],
  [/^Audio codec/i, { material: "epoxy", use: "Sound and NFC chips.", summary: "The chips for sound and for tap-to-pay.",
    detail: "One chip turns digital audio into the signal for the speakers and mics. The other one reads and writes NFC for tap-to-pay and tags.", connects: "Sit on the main board near the bottom speaker." }],
  [/^Battery connector/i, { material: "contactBlock", use: "Board-to-board connector.", summary: "The plug that joins the battery to the board.",
    detail: "A small clip-on connector carries the battery's power to the board. It has to be seated fully or the phone will not turn on.", connects: "Sits at the edge of the main board." }],
  [/^Display flex connector/i, { material: "contactBlock", use: "Flex connector.", summary: "The socket for the display ribbon.",
    detail: "A flat clip-on connector holds the display's flex cable on the main board and carries the picture signal across the hinge.", connects: "Sits at the hinge side of the main board." }],
  [/^Inter-board flex cable/i, { material: "polyimide", use: "Flex ribbon across the hinge.", summary: "The ribbon that crosses the hinge.",
    detail: "The two halves are not on one board, so a long flexible cable carries power and signal across the hinge. It is cut to fold and unfold many thousands of times.", connects: "Joins the main board to the cover-half parts across the hinge." }],
  [/^Vapor chamber \(camera half\)/i, { material: "copper", use: "Heat spreader.", summary: "A flat metal plate that moves heat away.",
    detail: "A flat sealed chamber with a little liquid inside carries heat from the processor out over a wide area, so no one spot gets hot.", connects: "Sits on top of the main board chips." }],
  [/^Graphite thermal sheet/i, { material: "mylar", use: "Heat spreader sheet.", summary: "A thin sheet that spreads heat.",
    detail: "A thin graphite film takes heat from the board and the battery and spreads it across the cover half.", connects: "Sits over the battery of the cover half." }],
  [/^(Wide|Ultra-wide|Telephoto) \(.*\) sensor module/i, { material: "sensorGlass", use: "Camera module.", summary: "The body of one rear camera.",
    detail: "Each module holds an image sensor, its focusing coil and the stabiliser. The 200 MP wide, the 12 MP ultra-wide and the 10 MP telephoto all sit side by side in the camera island.", connects: "Sits under the lens barrel and plugs into the main board." }],
  [/^(Wide|Ultra-wide|Telephoto) camera .* bezel ring/i, { material: "titanium", use: "Metal lens ring.", summary: "The dark metal ring around each lens.",
    detail: "A thin dark metal ring frames each lens and protects the glass edge. It stands above the island glass, so the lenses are safe if the phone lies face down.", connects: "Sits around the lens barrel on the camera island." }],
  [/^(Wide|Ultra-wide|Telephoto) camera .* barrel and mount/i, { material: "plasticBody", use: "Lens barrel.", summary: "The tube that holds the lens in place.",
    detail: "A black barrel keeps the lens elements lined up at exactly the right distance from the sensor and blocks stray light.", connects: "Sits under the cover glass and on top of the sensor module." }],
  [/^(Wide|Ultra-wide|Telephoto) camera .* lens elements/i, { material: "sensorGlass", use: "Stacked lens glass.", summary: "The curved glass that focuses the light.",
    detail: "Several thin lens elements bend the light so it lands sharp on the sensor. A coating on the glass reduces reflections, which is why it shines a purple or blue.", connects: "Sit inside the lens barrel above the sensor module." }],
  [/^(Wide|Ultra-wide|Telephoto) camera .* cover glass/i, { material: "sapphireGlass", use: "Lens window.", summary: "The clear glass over each lens.",
    detail: "A hard clear glass disc covers each lens. It carries an anti-reflection coating so it looks black from the front and does not add flare.", connects: "Sits on top of each bezel ring." }],
  [/^Camera island glass/i, { material: "sapphireGlass", use: "Island glass plate.", summary: "The raised glass plate under the lenses.",
    detail: "The camera island is a raised glass plate with three holes. It lifts the lenses clear of the thin back glass and keeps the camera tidy.", connects: "Sits on the back glass around the lens rings." }],
  [/^Camera island trim/i, { material: "titanium", use: "Island trim.", summary: "The dark metal trim of the camera island.",
    detail: "A dark metal wall runs round the base of the island and seals it to the back glass.", connects: "Surrounds the base of the island glass." }],
  [/^Cover selfie camera/i, { material: "sensorGlass", use: "10 MP selfie camera.", summary: "The camera in the outer screen.",
    detail: "A small 10 MP camera sits in a hole in the outer screen. You use it for selfies and video calls when the phone is closed.", connects: "Sits under the cover glass at the top of the cover screen." }],
  [/^Inner display camera/i, { material: "sensorGlass", use: "Camera under the screen.", summary: "The camera hidden under the big screen.",
    detail: "This camera sits under the pixels of the inner display. It lets the screen stay unbroken, and it is used for selfies and calls when the phone is open.", connects: "Sits under the OLED at the top of the camera half." }],
  [/^Ambient light and proximity/i, { material: "sensorGlass", use: "Light sensor.", summary: "Reads room light and detects your face.",
    detail: "A small sensor reads the room's brightness so the display can adapt, and it detects when the phone is near your face on a call.", connects: "Sits near the top of the cover half." }],
  [/^Fingerprint sensor module/i, { material: "epoxy", use: "Fingerprint reader.", summary: "The sensor inside the side key.",
    detail: "A small capacitive sensor reads your fingerprint when you rest a finger on the power key. It unlocks the phone and approves payments.", connects: "Sits under the power key and joins the side key flex." }],
  [/^Power key/i, { material: "anodizedAluminium", use: "Side key.", summary: "The power button that is also the fingerprint reader.",
    detail: "A press wakes the phone, and the sensor under the key reads your fingerprint at the same time.", connects: "Presses a switch on the side key flex." }],
  [/^Volume rocker/i, { material: "anodizedAluminium", use: "Volume keys.", summary: "The rocker for volume up and down.",
    detail: "A single rocker clicks a small switch at each end to change volume and to take a screenshot with the power key.", connects: "Presses switches on the side key flex." }],
  [/^Side key flex/i, { material: "polyimide", use: "Flex ribbon.", summary: "Links the side keys to the board.",
    detail: "A thin ribbon runs along the edge and carries the key switch and fingerprint signals back to the main board.", connects: "Runs from the side keys to the main board." }],
  [/^SIM tray/i, { material: "metalShell", use: "SIM tray.", summary: "The tray that holds the SIM.",
    detail: "A small metal tray slides out of the top edge to hold the nano SIM. A rubber seal around it keeps water and dust out.", connects: "Slides into a socket in the top edge of the cover half." }],
  [/^USB-C port (shell|insulator|contacts)/i, { material: "gold", use: "USB-C port.", summary: "The charging and data port.",
    detail: "A metal shell, a plastic tongue and gold contacts make up the port. It charges the phone and also carries data and video.", connects: "Sits on the USB-C board at the bottom edge." }],
  [/^USB-C daughterboard/i, { material: "solderMask", use: "Charging board.", summary: "The small board with the USB-C port.",
    detail: "The port is mounted on its own board at the bottom, so a worn port can be changed without replacing the main board.", connects: "Joins the main board by a flex cable." }],
  [/^Bottom stereo speaker/i, { material: "sound", use: "Speaker module.", summary: "The speaker at the bottom edge.",
    detail: "A small speaker in a sealed box makes the bottom half of the stereo sound. The box shape sets how much bass it can make.", connects: "Sits next to the USB-C board." }],
  [/^Top stereo speaker/i, { material: "sound", use: "Speaker module.", summary: "The speaker at the top of the cover half.",
    detail: "The top speaker plays alongside the bottom one for stereo sound, and it doubles as the earpiece on calls.", connects: "Sits at the top of the cover half near the SIM tray." }],
  [/^Bottom microphone$/i, { material: "sound", use: "Microphone.", summary: "The mic at the bottom edge.",
    detail: "A tiny microphone picks up your voice on calls and videos. A small hole in the frame lets sound in, and a mesh keeps water and dust out.", connects: "Sits near the bottom edge of the camera half." }],
  [/^Linear haptic motor/i, { material: "steelBrushed", use: "Vibration motor.", summary: "The motor that gives the buzz.",
    detail: "A small weight on springs is pushed back and forth by a coil to make a short, crisp buzz for typing and alerts.", connects: "Sits at the bottom of the cover half." }],
  [/^Wireless charging coil \(cover half\)/i, { material: "copper", use: "Copper coil.", summary: "The coil for wireless charging.",
    detail: "A flat copper coil picks up power from a charging pad through the back of the phone.", connects: "Sits behind the cover display on the ferrite sheet." }],
  [/^Ferrite shield sheet \(cover half\)/i, { material: "neodymium", use: "Ferrite sheet.", summary: "The sheet that shields the battery from the coil.",
    detail: "A thin magnetic sheet under the coil guides the charging field up to the coil and keeps it from heating the metal and the battery below.", connects: "Sits between the battery and the charging coil." }],
  [/^Antenna flex/i, { material: "polyimide", use: "Antenna flex.", summary: "The ribbon that holds the antenna traces.",
    detail: "Thin metal traces printed on a flexible strip make several of the antennas. They run along the inside of the rail and connect to the board.", connects: "Run along the inside of each rail." }],
  [/^Antenna spring contacts/i, { material: "gold", use: "Gold springs.", summary: "Spring contacts for the antennas.",
    detail: "Tiny gold-plated springs press on the frame's metal sections and carry the radio signal from the board to each antenna.", connects: "Line the inside edges of the frame." }],
  [/^Ultra-wideband antenna/i, { material: "copper", use: "UWB antenna.", summary: "The antenna for finding nearby items.",
    detail: "A small antenna lets the phone measure the distance and direction to a tag or a nearby device.", connects: "Sits in the cover half behind the battery." }],
  [/^Cover-half sub-board/i, { material: "solderMask", use: "Small circuit board.", summary: "A second board at the top of the cover half.",
    detail: "A small board carries the top speaker's driver, the sensors and the outer screen's connections, so the cover half does not need its own big board.", connects: "Joins the main board by the cable across the hinge." }],
  [/^Board screws/i, { material: "steelBrushed", use: "Small screws.", summary: "The screws that clamp the board down.",
    detail: "Tiny steel screws hold the main board and the shields to the frame. Each size matters, so they come out into a tray in order during a repair.", connects: "Hold the main board to the camera-half frame." }],
  [/^Camera image sensors/i, { material: "sensorGlass", use: "Three silicon image sensors.", summary: "The chips that turn light into the picture.",
    detail: "Each camera has a large square sensor made of millions of light-sensitive pixels. The 48 MP main, ultra wide and telephoto sensors all sit behind their lenses on the sensor boards.", connects: "Sit under each lens stack, on the camera sensor boards." }],
  [/^Camera stabiliser magnets/i, { material: "neodymium", use: "Small magnets.", summary: "Magnets that move the sensor to cancel hand shake.",
    detail: "Coils and magnets around each module shift the sensor in tiny steps many times a second, so photos and video stay steady.", connects: "Stand around the edges of the camera modules." }],
  [/^Thermal pads/i, { material: "silicone", use: "Soft heat pads.", summary: "Pads that carry heat from chips to the metal.",
    detail: "Soft gap pads press between hot chips and the vapor chamber or frame so heat can spread out instead of building up.", connects: "Sit on top of the chips on the logic board." }],
  [/^Antenna contact springs/i, { material: "gold", use: "Gold-plated springs.", summary: "Spring contacts that link the antennas to the radios.",
    detail: "Tiny gold-plated springs press on the frame's antenna sections and carry the radio signal from the board to each antenna band.", connects: "Line the inside edges of the frame." }],
  [/^Side button switches/i, { material: "plasticBody", use: "Small tactile switches.", summary: "The switches the side buttons press.",
    detail: "A short press on a button clicks a tiny switch behind it, which tells the chip to sleep, change volume or run the Action button.", connects: "Sit behind each side button on a flex cable." }],
  [/^Ambient light sensor/i, { material: "epoxy", use: "Light sensor chip.", summary: "Measures room light to set the brightness.",
    detail: "A small sensor next to the earpiece reads how bright the room is so the display brightness and True Tone colour can adjust.", connects: "Sits behind the front glass at the top." }],
  [/^Board mounting posts/i, { material: "steelBrushed", use: "Small standoffs.", summary: "Posts that hold the logic board in place.",
    detail: "Short metal posts keep the board at a fixed height above the frame and take the screws that clamp it down.", connects: "Rise from the frame under the logic board." }],
  [/^(Main|Ultra wide|Telephoto) camera cover glass/i, { material: "sapphireGlass", use: "Clear sapphire glass.", summary: "The clear window that seals one rear lens.",
    detail: "A thin disc of sapphire crystal sits over the lens stack. It is hard enough to resist keys and sand, and a coating on both sides cuts reflections so the lens looks black from the front.", connects: "Sits in the camera bezel, above the lens stack." }],
  [/^Battery adhesive pull tabs/i, { material: "mylar", use: "Stretch-release strips.", summary: "The strips you pull to free the battery.",
    detail: "Four stretch-release adhesive strips hold the cell to the case. Pulling each one slowly along the plane of the battery lets the glue let go without bending the cell.", connects: "Run under the battery and fold out past its edge." }],
  [/^Face ID flex cable/i, { material: "polyimide", use: "Flex ribbon.", summary: "Links the Face ID parts to the logic board.",
    detail: "A thin flex circuit carries power and data between the infrared camera, dot projector, flood illuminator and the board.", connects: "Clips to the logic board and runs up to the Face ID bracket." }],
  [/^Chip shield frames/i, { material: "steelBrushed", use: "Thin metal frames.", summary: "The metal frames the shield cans sit on.",
    detail: "Each frame is soldered round a chip and the can snaps on top. The frame keeps the can in place and lets a technician lift it off for repair.", connects: "Soldered to the logic board around the chips." }],
  [/^Button flex cables/i, { material: "polyimide", use: "Flex ribbons.", summary: "Connect the side buttons to the board.",
    detail: "Three short flex cables carry the press from the power, volume and Action switches to the logic board.", connects: "Run from each button switch to a connector on the board." }],
  [/^Camera Control sensor/i, { material: "polyimide", use: "Touch and force sensor.", summary: "Feels the press and slide on Camera Control.",
    detail: "A thin sensor strip under the button reads a light touch, a full press and a swipe, which is how you zoom and change settings.", connects: "Sits behind the Camera Control button and joins the board by a flex." }],
  [/^Back glass adhesive gasket/i, { material: "rubber", use: "Adhesive seal.", summary: "The seal between the back glass and the frame.",
    detail: "A thin adhesive frame bonds the back glass to the frame and keeps out water and dust.", connects: "Runs round the inside edge of the back glass." }],
  [/^Display adhesive gasket/i, { material: "rubber", use: "Adhesive seal.", summary: "The seal between the display and the frame.",
    detail: "A thin adhesive frame holds the display in place and seals the front against water and dust.", connects: "Runs round the inside edge of the display." }],
  [/^Power button/i, { material: "anodizedAluminium", use: "Metal button.", summary: "The power button, on the same rail as Camera Control.",
    detail: "Press once to sleep or wake, hold for Siri or the power menu. A switch behind it senses the press.", connects: "Sits in a slot in the frame rail opposite the volume keys." }],
  [/^Camera plateau/i, { material: "glossyShell", use: "Frosted glass.", summary: "The raised block that carries the three lenses.",
    detail: "The lenses, flash, LiDAR scanner and microphone all pass through this raised plateau. It gives the camera modules, including the 4x telephoto, more depth without making the whole phone thicker.", connects: "Part of the back glass and frame, with a hole for each lens and sensor." }],
  [/^Pentalobe screws/i, { material: "steelBrushed", use: "Two small screws.", summary: "The two screws at the bottom edge.",
    detail: "They lock the display assembly into the frame. Undoing them is the first step of opening the phone, and they use a special five-point head that ordinary drivers do not fit.", connects: "Sit either side of the USB-C port in the frame." }],
  [/^(Main|Ultra wide|Telephoto) camera bezel/i, { material: "anodizedAluminium", use: "Polished metal ring.", summary: "The metal ring around one rear lens.",
    detail: "Each bezel protects its lens glass from scratches and holds the lens at a fixed height above the plateau.", connects: "Sits on the camera plateau around one lens." }],
  [/^(Main|Ultra wide|Telephoto) camera lens stack/i, { material: "sensorGlass", use: "Coated glass lens elements.", summary: "The stacked glass lenses of one rear camera.",
    detail: "Several precisely shaped lens elements stand above the sensor and bend the light into focus. Anti-reflective coatings stop flare and give the glass its blue-purple tint at an angle.", connects: "Sits on the camera module, behind the bezel." }],
  [/^Flash LED$/i, { material: "epoxy", use: "LED array.", summary: "The flash and torch.",
    detail: "A ring of LEDs fires a short bright burst for photos and stays on as a torch. It adjusts its colour to match the room so skin looks natural.", connects: "Sits on the plateau beside the lenses." }],
  [/^Microphone$/i, { material: "epoxy", use: "Tiny microphone.", summary: "Records sound for video.",
    detail: "A small microphone beside the cameras picks up audio while you film and helps cancel background noise.", connects: "Sits on the plateau next to the flash." }],
  [/^EMI shield cans/i, { material: "steelBrushed", use: "Thin metal cans.", summary: "Metal covers that shield sensitive chips.",
    detail: "Thin stamped cans clip over radio and sensor chips to stop outside signals getting in and the chips' own noise getting out.", connects: "Solder to the logic board over the chips they cover." }],
  [/^Passive components/i, { material: "ceramic", use: "Tiny capacitors and resistors.", summary: "The tiny parts that smooth power and signals.",
    detail: "Hundreds of resistors, capacitors and coils around the chips filter noise and hold the voltage steady so the processor does not glitch.", connects: "Soldered across the logic board between the chips." }],
  [/^Board test pads/i, { material: "gold", use: "Bare gold pads.", summary: "Contacts used to test the board in the factory.",
    detail: "Each pad is a spot where a probe touches a signal during manufacturing tests. They have no job once the phone is built.", connects: "Along the edge of the logic board." }],
  [/^Camera sensor boards/i, { material: "solderMask", use: "Small circuit boards.", summary: "The boards the camera sensors are mounted on.",
    detail: "Each camera's image sensor sits on a small board that carries its signal out through a flex cable and holds the stabilising parts.", connects: "Sit under each camera module and connect through the camera flex cables." }],
  [/^Battery label/i, { material: "plasticBody", use: "Printed label.", summary: "The label on the battery with its ratings.",
    detail: "The printed label shows the capacity, voltage and serial number and doubles as a covering over the case.", connects: "Sits on the face of the battery." }],
  [/^Battery tab and connector/i, { material: "polyimide", use: "Flex tab with a connector.", summary: "The tab that plugs the battery into the board.",
    detail: "A short flexible tab carries power from the cell to a connector on the logic board, so the battery can be disconnected before any repair.", connects: "Runs from the battery to the board." }],
  [/^USB-C contacts/i, { material: "gold", use: "Gold contact pins.", summary: "The pins inside the USB-C port.",
    detail: "Twenty-four gold-plated pins carry power and data in either direction, so the cable fits whichever way up it goes.", connects: "Inside the USB-C receptacle." }],
  [/^Bottom loudspeaker housing/i, { material: "plasticBody", use: "Moulded speaker box.", summary: "The box that holds the main speaker.",
    detail: "The housing seals the speaker into a small chamber and channels sound out through the grille at the bottom edge.", connects: "Sits at the bottom right next to the USB-C port." }],
  [/^Speaker magnet/i, { material: "neodymium", use: "Permanent magnet.", summary: "The magnet that drives the main speaker.",
    detail: "A strong magnet sits behind the speaker's voice coil. When current flows through the coil it moves against the magnet and pushes the diaphragm.", connects: "Sits inside the loudspeaker housing." }],
  [/^Speaker diaphragm/i, { material: "acousticWeave", use: "Thin membrane.", summary: "The membrane that makes the sound.",
    detail: "A light stiff membrane moves back and forth to push air and make sound.", connects: "Sits in front of the magnet in the loudspeaker housing." }],
  [/^Taptic Engine housing/i, { material: "steelBrushed", use: "Metal case.", summary: "The case that holds the Taptic Engine.",
    detail: "A metal case holds the moving mass and coil in one line and stops the vibration rattling the rest of the phone.", connects: "Sits at the bottom right beside the speaker." }],
  [/^Taptic Engine moving mass/i, { material: "steelBrushed", use: "Dense metal weight.", summary: "The weight that slides back and forth.",
    detail: "A heavy tungsten-alloy weight slides along one line. Its motion is what you feel as a tap or click.", connects: "Rides inside the Taptic Engine housing." }],
  [/^Taptic Engine coil/i, { material: "copper", use: "Copper coil.", summary: "The coil that drives the weight.",
    detail: "Current through the coil pushes the weight with magnets, quickly in one direction and then the other.", connects: "Sits on the Taptic Engine housing under the moving mass." }],
  [/^Aluminum unibody frame/i, { material: "anodizedAluminium", use: "Machined aluminum.", summary: "The one-piece frame that everything mounts to.",
    detail: "Hot-forged aluminum forms the sides, the camera plateau and the mounting points for every screw. It is open at the front, which is why the display is the first thing a repairer lifts off. It also carries heat away from the vapor chamber, spreading it over the whole body.", connects: "Holds the display, the battery tray, the boards and the back glass." }],
  [/^Antenna break strips/i, { material: "plasticBody", use: "Plastic-filled gaps.", summary: "The thin lines that split the frame into antennas.",
    detail: "Metal blocks radio, so the frame is cut into separate bands with plastic in the gaps. Each band works as part of an antenna for cellular, Wi-Fi or Bluetooth.", connects: "Fills the splits in the aluminum frame." }],
  [/^Camera ring/i, { material: "anodizedAluminium", use: "Raised aluminum ring.", summary: "The raised ring around one rear lens.",
    detail: "Each ring is part of the camera plateau. It protects the glass cover from scratches and sets the lens a fixed height above the surface.", connects: "Part of the plateau, around one lens cover." }],
  [/^Camera Control button/i, { material: "anodizedAluminium", use: "Pressable, touch-sensitive button.", summary: "Opens the camera and adjusts it by touch.",
    detail: "Press to open the camera or take a photo, light-press for a preview and slide a finger along it to change zoom or other settings. A small sensor under the surface reads both force and touch.", connects: "Sits in the right-hand frame rail, wired to the board." }],
  [/^Side button/i, { material: "anodizedAluminium", use: "Metal button.", summary: "The power button on the right rail.",
    detail: "Press once to sleep or wake, hold for Siri or the power menu. A switch behind it senses the press.", connects: "Sits in a slot in the right-hand frame rail." }],
  [/^Volume up button/i, { material: "anodizedAluminium", use: "Metal button.", summary: "Raises the volume.",
    detail: "A switch behind the button registers each press, and holding it repeats.", connects: "Sits in the left-hand frame rail above the volume-down button." }],
  [/^Volume down button/i, { material: "anodizedAluminium", use: "Metal button.", summary: "Lowers the volume.",
    detail: "The same switch design as the volume-up button, one slot below it.", connects: "Sits in the left-hand frame rail." }],
  [/^Action button/i, { material: "anodizedAluminium", use: "Metal button.", summary: "A programmable button above the volume keys.",
    detail: "You choose what it does: silent mode, a camera, a flashlight or a shortcut. A switch behind it reads the press.", connects: "Sits at the top of the left-hand frame rail." }],
  [/^SIM tray$/i, { material: "anodizedAluminium", use: "Metal tray.", summary: "Holds a nano-SIM card on models sold with one.",
    detail: "The tray slides out of the left rail with a pin. A rubber seal keeps water out, and gold contacts inside read the card.", connects: "Slides into the SIM socket behind the left rail." }],
  [/^Flash trim ring/i, { material: "anodizedAluminium", use: "Aluminum ring.", summary: "The ring around the flash window.",
    detail: "It frames the LED and keeps light from leaking sideways into the lens area.", connects: "Fits into the camera plateau beside the flash module." }],
  [/^Back glass panel/i, { material: "glossyShell", use: "Ceramic Shield glass.", summary: "The lower back panel, over the wireless-charging coil.",
    detail: "A strong glass panel that radio and charging fields pass through. It can be replaced on its own without opening the phone from the front.", connects: "Bonded to the frame, over the MagSafe magnets and coil." }],
  [/^Apple logo/i, { material: "glossyShell", use: "Printed mark.", summary: "The logo on the back glass.",
    detail: "A thin mirrored layer that sits on the glass. It has no function other than identity.", connects: "Part of the back glass." }],
  [/^Front cover glass/i, { material: "glossyShell", use: "Ceramic Shield glass.", summary: "The tough glass over the display.",
    detail: "Ceramic crystals are grown into the glass to make it more scratch and crack resistant. It carries the touch signal from your finger through to the panel below.", connects: "Bonded to the front of the frame and the display." }],
  [/^Camera cover glass/i, { material: "sensorGlass", use: "Glass lens covers.", summary: "Clear windows over the three rear lenses.",
    detail: "Each cover protects its lens and lets light in without bending the image. Any scratch here shows up in photos.", connects: "Sit inside the camera rings." }],
  [/^Display panel/i, { material: "plasticBody", use: "OLED panel.", summary: "The screen itself.",
    detail: "A 6.9-inch Super Retina XDR OLED panel. Every pixel makes its own light, so black is truly off, and the panel can change its refresh rate up to 120 times a second.", connects: "Sits behind the cover glass and connects by a flex cable." }],
  [/^Display black border/i, { material: "plasticBody", use: "Black print.", summary: "The black frame around the screen.",
    detail: "A printed border hides the glue and the panel's edges so the screen looks like one clean surface.", connects: "Printed on the inside of the cover glass." }],
  [/^Front camera and Face ID windows/i, { material: "sensorGlass", use: "Printed windows.", summary: "Small clear windows in the black border.",
    detail: "They let the front camera and the Face ID infrared light pass through the border.", connects: "Printed on the cover glass over the sensor cluster." }],
  [/^Dynamic Island glass cutout/i, { material: "plasticBody", use: "Black cutout.", summary: "The pill shape at the top of the screen.",
    detail: "It hides the sensors behind the display. Software uses the area for alerts and live activity.", connects: "Sits over the Face ID cluster." }],
  [/^Camera lens barrels/i, { material: "plasticBody", use: "Black lens barrels.", summary: "Black rings around the lens openings.",
    detail: "They keep stray light off the lens and hold the lens stack at the right height.", connects: "Sit in the camera rings above each module." }],
  [/^Camera lens elements/i, { material: "sensorGlass", use: "Glass lens elements.", summary: "The visible front lens of each camera.",
    detail: "Each camera uses several shaped glass elements stacked to focus light onto its sensor. The telephoto uses a prism to fold its path sideways.", connects: "Sit above the modules and below the cover glass." }],
  [/^Camera lens blackout rings/i, { material: "plasticBody", use: "Black rings.", summary: "Thin black masks around each lens.",
    detail: "They stop light entering the edge of the lens and bouncing around inside, which would show up as flare.", connects: "Sit around the lens elements." }],
  [/^Flash LED diffuser/i, { material: "plasticClear", use: "Clear diffuser.", summary: "Softens and spreads the flash light.",
    detail: "Without it the flash would be a harsh spot. The diffuser shapes the light into a wide, even beam.", connects: "Sits over the flash LED module." }],
  [/^Flash LED chip window/i, { material: "plasticClear", use: "Small clear window.", summary: "The bright dot inside the flash window.",
    detail: "The window over the flash LEDs and the ambient light sensor next to them.", connects: "Sits in the flash diffuser." }],
  [/^USB-C port opening and contacts/i, { material: "steelBrushed", use: "Steel and gold contacts.", summary: "The opening and metal pins of the charging port.",
    detail: "The slot in the frame lines up the USB-C plug. The gold contacts carry power and data from the cable into the phone.", connects: "Fits in the bottom of the frame over the USB-C module." }],
  [/^Bottom speaker and microphone grilles/i, { material: "steelBrushed", use: "Drilled metal.", summary: "The rows of holes on the bottom edge.",
    detail: "The right grille lets the loudspeaker out and the left grille lets the microphone in. The holes are tiny to keep dust out.", connects: "Drilled into the frame in front of the speaker and microphones." }],
  [/^Graphene thermal sheet/i, { material: "polyimide", use: "Black graphene film.", summary: "A thin heat spreader behind the display.",
    detail: "Graphene moves heat sideways much faster than it moves it through, so hot spots spread out instead of burning a patch on the screen.", connects: "Sits between the display and the parts behind it." }],
  [/^Display flex cable/i, { material: "polyimide", use: "Printed flex circuit.", summary: "The ribbon that carries the picture to the screen.",
    detail: "A wide flex circuit carries the display signal and touch data between the logic board and the panel.", connects: "Clips into the board connector at one end and the panel at the other." }],
  [/^Face ID bracket/i, { material: "steelBrushed", use: "Steel cage.", summary: "Holds the Face ID sensors in place.",
    detail: "A small steel cage keeps the sensors aligned to a fraction of a millimetre, which Face ID depends on.", connects: "Screws to the frame behind the display." }],
  [/^Front camera/i, { material: "sensorGlass", use: "Selfie camera.", summary: "The camera on the front of the phone.",
    detail: "An 18 MP camera that supports Center Stage, which keeps you framed as you move. It sits right next to the Face ID sensors.", connects: "Sits in the Face ID bracket." }],
  [/^Infrared camera/i, { material: "epoxy", use: "Infrared camera.", summary: "Reads the pattern Face ID projects on your face.",
    detail: "Sees the infrared dots even in the dark, then the chip compares them to your stored face.", connects: "Sits in the Face ID bracket." }],
  [/^Dot projector/i, { material: "epoxy", use: "Infrared projector.", summary: "Throws about thirty thousand invisible dots on your face.",
    detail: "The dots land on your face and the infrared camera reads how they bend, building a depth map.", connects: "Sits in the Face ID bracket next to the infrared camera." }],
  [/^Flood illuminator/i, { material: "epoxy", use: "Infrared light.", summary: "Lights your face for the infrared camera.",
    detail: "Even infrared light lets Face ID recognise you in a dark room. The proximity sensor beside it turns the screen off when held to your ear.", connects: "Sits in the Face ID bracket." }],
  [/^Earpiece speaker/i, { material: "acousticWeave", use: "Speaker with mesh.", summary: "The speaker you hold to your ear on a call.",
    detail: "A larger earpiece than before, it also works as the top half of the stereo pair when you play music.", connects: "Fits at the top edge of the frame behind a slot in the glass." }],
  [/^Logic board \(lower layer\)/i, { material: "solderMask", use: "Printed circuit board.", summary: "The bottom half of the stacked logic board.",
    detail: "The main board is smaller than last year and stacked in two layers. The lower layer carries power and the connectors for the flex cables.", connects: "Sits under the interposer and above the display." }],
  [/^Board interposer frame/i, { material: "solderMask", use: "Frame between boards.", summary: "The spacer that joins the two board layers.",
    detail: "A frame with solder connections lets signals pass between the two layers and holds them apart so chips fit between them.", connects: "Sandwiched between the lower and upper boards." }],
  [/^Logic board \(upper layer\)/i, { material: "solderMask", use: "Printed circuit board.", summary: "The top half of the stacked logic board.",
    detail: "The upper layer carries the processor, memory, storage and radios, packed tighter than before.", connects: "Sits on the interposer, under the vapor chamber." }],
  [/^A19 Pro chip/i, { material: "epoxy", use: "Apple A19 Pro processor.", summary: "The processor that runs everything.",
    detail: "A 3-nanometre chip with a fast 6-core CPU and a GPU for graphics. The vapor chamber sits right on top of it, because this is where most of the heat is made.", connects: "Soldered to the upper board and cooled by the vapor chamber." }],
  [/^12 GB LPDDR5X memory/i, { material: "epoxy", use: "Memory chip.", summary: "The working memory.",
    detail: "Stacked on top of the processor so the data has the shortest path. Apps live here while you use them.", connects: "Stacked on the A19 Pro." }],
  [/^NAND flash storage/i, { material: "epoxy", use: "Flash storage chip.", summary: "Where your photos, apps and files are stored.",
    detail: "Holds the operating system and everything you keep. Apple builds in encryption so the data is useless without your passcode.", connects: "Soldered to the upper board beside the processor." }],
  [/^Power management chips/i, { material: "epoxy", use: "Power chips.", summary: "Share the battery's power among the parts.",
    detail: "Each part needs a different voltage. These chips turn the battery's voltage into the correct one, and manage charging.", connects: "Soldered to the upper board near the battery connector." }],
  [/^Cellular modem/i, { material: "epoxy", use: "Modem chip.", summary: "Connects to the mobile network.",
    detail: "Handles calls and 5G data, and works with the radio parts and antennas around the frame.", connects: "Soldered to the upper board, wired to the antennas." }],
  [/^RF transceiver and front-end modules/i, { material: "epoxy", use: "Radio chips.", summary: "Filter and amplify the radio signals.",
    detail: "These small chips choose the right radio band and boost signals to and from the antennas.", connects: "Soldered beside the modem." }],
  [/^Apple N1 wireless chip/i, { material: "epoxy", use: "Wireless chip.", summary: "Handles Wi-Fi, Bluetooth and Thread.",
    detail: "One Apple-designed chip for the short-range radios. It connects to AirPods, watches, speakers and your router.", connects: "Soldered to the upper board and wired to its antennas." }],
  [/^Audio amplifier and codec/i, { material: "epoxy", use: "Audio chips.", summary: "Turn digital sound into a signal for the speakers.",
    detail: "The codec converts audio and the amplifier gives the speakers the power to play it loudly.", connects: "Soldered to the upper board and wired to the speakers." }],
  [/^NFC controller/i, { material: "epoxy", use: "NFC chip.", summary: "Handles tap-to-pay and tags.",
    detail: "Talks to payment terminals and tags over a few centimetres using a small antenna.", connects: "Soldered to the upper board." }],
  [/^U2 ultra wideband chip/i, { material: "epoxy", use: "Ultra wideband chip.", summary: "Finds nearby things by their direction.",
    detail: "Measures the radio travel time to locate an AirTag or another phone with centimetre accuracy. It is close to an antenna band for a better signal.", connects: "Soldered to the upper board near a frame antenna." }],
  [/^Motion sensors/i, { material: "epoxy", use: "Motion sensors.", summary: "Feel movement and rotation.",
    detail: "The accelerometer and gyroscope measure how the phone moves, for screen rotation, steps, games and crash detection.", connects: "Soldered to the upper board." }],
  [/^Barometer/i, { material: "epoxy", use: "Pressure sensor.", summary: "Measures air pressure.",
    detail: "Used to track floors climbed and help the phone work out altitude.", connects: "Soldered to the upper board with a tiny vent." }],
  [/^Board-to-board connectors/i, { material: "gold", use: "Small connectors.", summary: "Join flex cables to the board.",
    detail: "Tiny connectors press the cables from the display, cameras and buttons onto the board.", connects: "On the edge of the lower board." }],
  [/^Vapor chamber/i, { material: "steelBrushed", use: "Sealed steel plate.", summary: "Moves heat away from the processor.",
    detail: "A thin sealed plate with a little water inside. Heat from the chip boils the water, the steam carries heat to the cooler side, then it condenses and flows back through a wick. It spreads heat into the aluminum frame so the phone throttles later.", connects: "Sits on top of the A19 Pro and touches the frame." }],
  [/^Logic board screws/i, { material: "steelBrushed", use: "Small screws.", summary: "Hold the boards in place.",
    detail: "Small Torx-style screws pin the stack to the frame and press the connectors home.", connects: "Through the boards into the frame." }],
  [/^Main camera module/i, { material: "metalShell", use: "Camera module.", summary: "The 48 MP main camera.",
    detail: "The sensor sits on a floating stage that moves to cancel hand shake. It is the camera you use most.", connects: "Sits under the top-left lens ring, wired to the board by a flex." }],
  [/^Main camera lens barrel/i, { material: "plasticBody", use: "Lens barrel.", summary: "Holds the main camera's lens elements.",
    detail: "A precise tube that keeps the lens glass at the right distance from the sensor.", connects: "Rests on the main camera module." }],
  [/^Ultra wide camera module/i, { material: "metalShell", use: "Camera module.", summary: "The 48 MP ultra wide camera.",
    detail: "A wider lens that fits more of the scene in. It also does close-up macro shots.", connects: "Sits under the bottom-left lens ring." }],
  [/^Ultra wide lens barrel/i, { material: "plasticBody", use: "Lens barrel.", summary: "Holds the ultra wide lens.",
    detail: "A short barrel that holds a wide-angle lens stack in place.", connects: "Rests on the ultra wide module." }],
  [/^Telephoto module/i, { material: "metalShell", use: "Camera module.", summary: "The 48 MP telephoto camera, 4x.",
    detail: "A long module lying sideways in the phone. Light enters at the lens, bends through a prism and travels along the body to the sensor, which makes a long zoom possible in a thin phone.", connects: "Sits under the right lens ring." }],
  [/^Tetraprism/i, { material: "sensorGlass", use: "Glass prism.", summary: "Folds the telephoto light path.",
    detail: "A glass block with several reflecting faces bends the light by 90 degrees, so the long lens can lie flat inside the phone.", connects: "Sits inside the telephoto module." }],
  [/^Telephoto lens barrel/i, { material: "plasticBody", use: "Lens barrel.", summary: "Holds the telephoto lens.",
    detail: "The front of the telephoto path, just before the prism.", connects: "Rests on the telephoto module." }],
  [/^LiDAR scanner/i, { material: "epoxy", use: "Depth sensor.", summary: "Measures distance with infrared light.",
    detail: "Sends out a flash of invisible light and times how long it takes to bounce back. It helps focus in the dark and builds a depth map for portraits and AR.", connects: "Sits below the camera cluster on the right." }],
  [/^Flash LED module/i, { material: "epoxy", use: "LED array.", summary: "The flash and torch.",
    detail: "A set of LEDs with different colour temperatures, mixed to match the scene. Also used as the torch.", connects: "Sits under the flash window." }],
  [/^Rear microphone/i, { material: "epoxy", use: "Tiny microphone.", summary: "Records sound for video.",
    detail: "A small microphone next to the camera plateau, picking up sound for videos and reducing noise.", connects: "Soldered to a flex under the plateau." }],
  [/^Camera flex cables/i, { material: "polyimide", use: "Flex ribbons.", summary: "Carry the camera pictures to the board.",
    detail: "Thin ribbons carry the huge amount of image data and power the cameras need.", connects: "Plug into the board and the modules." }],
  [/^Battery cell/i, { material: "pouchCell", use: "Lithium-ion cell.", summary: "The battery, about 5,100 mAh.",
    detail: "The cell is encased in metal for safety and sits in a tray that screws to the frame. This version can be swapped without adhesive, but you have to remove the display first.", connects: "Screwed to the frame under the shield plate." }],
  [/^Battery shield plate/i, { material: "steelBrushed", use: "Steel tray.", summary: "The metal tray the battery sits on.",
    detail: "A large plate holds the battery, protects it from the rest of the phone and carries heat from the chip to the frame.", connects: "Screws to the frame and holds the battery." }],
  [/^Battery shield screws/i, { material: "steelBrushed", use: "Steel screws.", summary: "Hold the battery tray in place.",
    detail: "Six screws pin the tray down so it does not move when you drop the phone.", connects: "Through the tray into the frame." }],
  [/^Taptic Engine/i, { material: "steelBrushed", use: "Linear motor.", summary: "The part that gives the phone its taps.",
    detail: "A weight slides back and forth along one line, driven by magnets and a coil. It makes the click of a keyboard and the tap of a notification.", connects: "Sits at the bottom right beside the speaker." }],
  [/^Ferrite shield/i, { material: "polyimide", use: "Magnetic sheet.", summary: "Stops charging fields from reaching the battery.",
    detail: "A thin ferrite layer keeps the charging field in the coil and shields the metal behind from heating.", connects: "Sits between the coil and the battery." }],
  [/^Wireless charging coil/i, { material: "copper", use: "Copper coil.", summary: "Receives wireless power.",
    detail: "When a charger's coil sends a changing field, this coil picks it up and turns it into power for the battery. It works with Qi2.", connects: "Sits behind the back glass, inside the magnet ring." }],
  [/^MagSafe magnet array/i, { material: "neodymium", use: "Magnet ring.", summary: "Pulls chargers and cases into place.",
    detail: "A ring of magnets centres the charger perfectly over the coil, which is why wireless charging is faster and cooler than loose pads. The ring has two gaps so the phone can tell which way up it is.", connects: "Sits behind the back glass around the coil." }],
  [/^USB-C receptacle/i, { material: "steelBrushed", use: "Steel connector.", summary: "The socket for the charging cable.",
    detail: "A reversible connector for charging and data, up to 10 Gbit/s on this Pro model.", connects: "Soldered to a flex at the bottom of the phone." }],
  [/^USB-C tail board/i, { material: "solderMask", use: "Small circuit board.", summary: "Joins the USB-C socket to the flex.",
    detail: "A tiny board the socket is soldered to, with the tracks that run to the main board.", connects: "Under the socket at the bottom." }],
  [/^Bottom loudspeaker module/i, { material: "acousticWeave", use: "Speaker.", summary: "The main speaker.",
    detail: "A speaker in a sealed box pushes air through the holes on the bottom edge. With the earpiece, it makes stereo.", connects: "Sits at the bottom right behind the grille." }],
  [/^Bottom microphones/i, { material: "epoxy", use: "Tiny microphones.", summary: "Hear your voice on calls.",
    detail: "Small microphones sit behind the holes on the left. Software compares them to cancel noise.", connects: "Sit behind the left grille." }],
  [/^Bottom antenna flex/i, { material: "polyimide", use: "Antenna flex.", summary: "Carries signals to the bottom edge of the frame.",
    detail: "A thin ribbon joins the frame bands, which act as antennas, to the radio chips.", connects: "Runs along the bottom of the frame." }],
  [/^Top antenna flex/i, { material: "polyimide", use: "Antenna flex.", summary: "Carries signals to the top edge of the frame.",
    detail: "A thin ribbon joins the top bands to the radios, sharing the job with the bottom one.", connects: "Runs along the top." }],
  [/^USB-C flex cable/i, { material: "polyimide", use: "Flex ribbon.", summary: "Links the USB-C module to the board.",
    detail: "A single flex cable assembly joins the charging port to the logic board.", connects: "Runs from the bottom up the left side." }],
  [/^SIM tray socket/i, { material: "steelBrushed", use: "Socket.", summary: "Reads the SIM card.",
    detail: "A small socket with spring contacts touches the gold pads on the SIM.", connects: "Sits behind the SIM tray slot." }],
];

const PHONE_FAULTS: Array<[RegExp, { failure: string; check: string }]> = [
  [/^(Camera-half|Cover-half) frame/i, { failure: "A bent rail stops the phone closing flat or leaves a gap at the glass.", check: "Close the phone and look along the edges for a gap or a rail that sits proud." }],
  [/^Antenna break inserts/i, { failure: "A cracked insert after a drop can cut signal on one band.", check: "Look at each split line for a crack, and test signal on cellular and Wi-Fi." }],
  [/^Inner display bezel/i, { failure: "A lifted edge lets dust under the screen edge.", check: "Look around the screen border for a lifted corner or a dust line." }],
  [/^Hinge cover/i, { failure: "A scuffed or loose cover can let grit into the hinge.", check: "Open and close the phone slowly and listen for a gritty sound." }],
  [/^Hinge end caps/i, { failure: "A missing cap lets dust into the hinge.", check: "Check both ends of the hinge for a cap that is loose or missing." }],
  [/^Hinge gear train/i, { failure: "A worn gear gives a loose or uneven fold.", check: "Open the phone to half-way: the two halves should hold still and move together." }],
  [/^Hinge arms/i, { failure: "A bent arm gives a crooked fold or a screen that does not close flat.", check: "Close the phone and check that the two halves meet evenly all the way along." }],
  [/^Back glass \(camera half\)/i, { failure: "Cracks from drops, usually at the corners.", check: "Look for hairline cracks at the corners and edges." }],
  [/^Flash window glass/i, { failure: "A cracked window lets in water and scatters flash light.", check: "Take a photo with flash and look for a dim or uneven light." }],
  [/^Flash diffuser/i, { failure: "A dirty or yellowed diffuser gives a dim, uneven flash.", check: "Turn on the torch and look for an even, white light." }],
  [/^Flash LED flex/i, { failure: "A broken strip leaves the flash dead.", check: "Turn on the torch from the quick panel and see if it lights." }],
  [/^Flash LED \(white\)/i, { failure: "A dead LED means no flash and no torch.", check: "Turn on the torch from the quick panel." }],
  [/^Inner display glass/i, { failure: "Scratches or a lifted film, and a visible crease line after heavy use.", check: "Look at the screen at a low angle for scratches and a lifted film edge." }],
  [/^Inner foldable OLED/i, { failure: "Lines, dead patches or a green tint along the fold.", check: "Show a white screen and a black screen and check for lines or tinting." }],
  [/^Cover screen glass/i, { failure: "Scratches and cracked corners from drops.", check: "Tilt it under light and look for scratches and cracks." }],
  [/^Cover OLED display/i, { failure: "Dead pixels, lines or a touch that does not respond.", check: "Run a touch test and show white and black screens." }],
  [/^Cover display bezel/i, { failure: "A lifted edge lets dust in around the screen.", check: "Look around the border of the cover screen for a gap." }],
  [/^Cover display flex/i, { failure: "A torn ribbon gives a blank or dead outer screen.", check: "Check the outer screen wakes with a tap or a press of the side key." }],
  [/^Display support plate/i, { failure: "A bent plate shows as a ripple in the screen.", check: "Look at the inner screen at an angle for ripples or a dent." }],
  [/^Fold-zone flexible plate/i, { failure: "A deep crease or dent along the fold.", check: "Open the phone flat and look along the fold for a dent." }],
  [/^Battery cell \((camera|cover) half\)/i, { failure: "A swollen cell raises the screen or the back glass.", check: "Look for a screen that lifts at its edge or a back that bulges." }],
  [/^Battery protection board/i, { failure: "A failed guard board gives a battery that will not charge.", check: "If the phone will not charge, try another cable and charger first." }],
  [/^Main logic board/i, { failure: "A shorted board gives a dead or restarting phone.", check: "Charge the phone and look for the charging screen. No sign means check the board." }],
  [/^Application processor/i, { failure: "A faulty chip gives random restarts or a phone that gets too hot.", check: "Look for random restarts or a phone that gets very hot under light use." }],
  [/^SoC shield frame/i, { failure: "A loose shield gives poor signal or heat build-up.", check: "Check that the shield is flat and clipped in all around." }],
  [/^UFS storage/i, { failure: "A failing chip gives crashes, a phone that will not boot or lost files.", check: "Back up first, then check for storage errors in Device care." }],
  [/^Power management IC/i, { failure: "A failed chip gives a phone that will not charge or turn on.", check: "If the phone is dead, try a known good charger and cable first." }],
  [/^Modem and RF/i, { failure: "No signal or slow data with a good SIM.", check: "Test the SIM in another phone, then check signal bars here." }],
  [/^RF front-end shield/i, { failure: "A dented shield gives signal loss on one band.", check: "Look for a dent or an open corner on the can." }],
  [/^Audio codec/i, { failure: "No sound, or tap-to-pay that will not work.", check: "Play a sound and try a tap-to-pay terminal." }],
  [/^Battery connector/i, { failure: "A half-seated plug gives a phone that will not turn on or charge.", check: "Re-seat the connector if the phone is dead after a repair." }],
  [/^Display flex connector/i, { failure: "A loose connector gives flicker, lines or a blank screen.", check: "Re-seat the connector if the screen flickers after a repair." }],
  [/^Inter-board flex cable/i, { failure: "A damaged cable cuts the outer screen or the right half of the phone.", check: "Open and close the phone and check that both screens stay on." }],
  [/^Vapor chamber \(camera half\)/i, { failure: "A dented chamber lets the phone run hot.", check: "Use the camera for a few minutes and check for a hot spot." }],
  [/^Graphite thermal sheet/i, { failure: "A peeled sheet gives a warm spot.", check: "Check for a warm spot on the back while charging." }],
  [/^(Wide|Ultra-wide|Telephoto) \(.*\) sensor module/i, { failure: "A dead module gives a black picture or a blurry one.", check: "Open the camera and switch between each lens." }],
  [/^(Wide|Ultra-wide|Telephoto) camera .* bezel ring/i, { failure: "A dented ring can pinch the lens glass.", check: "Run a finger round each ring and look for a dent." }],
  [/^(Wide|Ultra-wide|Telephoto) camera .* barrel and mount/i, { failure: "Dust inside the barrel gives soft or hazy photos.", check: "Take a photo of a plain wall and look for specks or haze." }],
  [/^(Wide|Ultra-wide|Telephoto) camera .* lens elements/i, { failure: "A cracked or shifted element makes soft or double photos.", check: "Take a photo of a plain wall and look for blur at the edges." }],
  [/^(Wide|Ultra-wide|Telephoto) camera .* cover glass/i, { failure: "Scratches that cause flare in photos.", check: "Shine a light across the glass and look for scratches." }],
  [/^Camera island glass/i, { failure: "A cracked island plate lets dust in around the lenses.", check: "Look at the island edge for a crack or lifted edge." }],
  [/^Camera island trim/i, { failure: "A lifted trim lets dust under the island.", check: "Look round the island edge for a gap." }],
  [/^Cover selfie camera/i, { failure: "A smudged or dead lens gives blurred selfies or a black picture.", check: "Wipe the lens and open the selfie camera." }],
  [/^Inner display camera/i, { failure: "A blurry or dim picture, or a visible dot in the screen.", check: "Open the camera with the phone open and take a selfie." }],
  [/^Ambient light and proximity/i, { failure: "Brightness that does not adapt, or the screen waking against your cheek.", check: "Cover the top of the outer screen and watch the brightness." }],
  [/^Fingerprint sensor module/i, { failure: "A failed sensor stops fingerprint unlock.", check: "Remove the fingerprint and set it up again." }],
  [/^Power key/i, { failure: "A key that sticks or does not click.", check: "Press the key and check that it clicks every time." }],
  [/^Volume rocker/i, { failure: "A key that sticks or does not respond.", check: "Press each end and check the volume bar moves." }],
  [/^Side key flex/i, { failure: "A torn ribbon gives dead keys or no fingerprint.", check: "Press every key and test the fingerprint reader." }],
  [/^SIM tray/i, { failure: "A bent tray gives \"No SIM\" or a loose card.", check: "Eject the tray, check it for bends and put it back flat." }],
  [/^USB-C port (shell|insulator|contacts)/i, { failure: "Lint or a bent contact that stops charging.", check: "Look inside the port with a light for lint and bent contacts." }],
  [/^USB-C daughterboard/i, { failure: "A worn board gives slow or no charging.", check: "Try a second cable and charger first." }],
  [/^Bottom stereo speaker/i, { failure: "Crackly, quiet or no sound.", check: "Play music at full volume and listen for crackle." }],
  [/^Top stereo speaker/i, { failure: "A muffled or silent earpiece.", check: "Make a call and check the earpiece volume." }],
  [/^Bottom microphone$/i, { failure: "A muffled voice or no sound on calls.", check: "Record a voice note and play it back." }],
  [/^Linear haptic motor/i, { failure: "A weak or buzzing vibration.", check: "Turn on keyboard haptics and type a few letters." }],
  [/^Wireless charging coil \(cover half\)/i, { failure: "A coil that is damaged gives no wireless charging.", check: "Place the phone on a pad and check that it charges." }],
  [/^Ferrite shield sheet \(cover half\)/i, { failure: "A cracked sheet gives slow charging and a warm back.", check: "Check for a warm spot while wireless charging." }],
  [/^Antenna flex/i, { failure: "A bent or torn strip gives weak signal on one band.", check: "Look for weak signal on one network after a repair." }],
  [/^Antenna spring contacts/i, { failure: "A bent spring cuts signal on one band.", check: "Look for a weak signal on one network." }],
  [/^Ultra-wideband antenna/i, { failure: "No result when you look for a nearby tag.", check: "Try finding a tag with SmartThings Find." }],
  [/^Cover-half sub-board/i, { failure: "A fault here gives a dead outer screen or sensor.", check: "Test the outer screen, earpiece and sensors." }],
  [/^Board screws/i, { failure: "A missing screw leaves the board loose.", check: "Count and place every screw back in its position." }],
  [/^Camera image sensors/i, { failure: "A dead sensor gives a black or smeared picture.", check: "Open the Camera app and test each lens in turn." }],
  [/^Camera stabiliser magnets/i, { failure: "A rattle or blurry photos after a drop.", check: "Shake the phone gently and listen for a rattle near the lenses." }],
  [/^Thermal pads/i, { failure: "Dried pads let the phone run hot.", check: "Check if the phone gets very hot under light load." }],
  [/^Antenna contact springs/i, { failure: "A bent spring cuts signal on one band.", check: "Look for weak signal on one network after a repair." }],
  [/^Side button switches/i, { failure: "A worn switch gives a dead or double click.", check: "Press each button and check every press registers." }],
  [/^Ambient light sensor/i, { failure: "Brightness does not adapt to the room.", check: "Cover the top of the screen and see if brightness changes." }],
  [/^Board mounting posts/i, { failure: "A bent post makes the board flex or short.", check: "Look for a board that does not sit flat." }],
  [/^(Main|Ultra wide|Telephoto) camera cover glass/i, { failure: "Scratches or a crack that blur or flare photos.", check: "Shine a light across the glass and look for scratches, then take a photo of a plain wall." }],
  [/^Battery adhesive pull tabs/i, { failure: "A snapped tab leaves the battery stuck.", check: "Pull slowly and evenly. Heat the back first to soften the glue." }],
  [/^Face ID flex cable/i, { failure: "A damaged cable disables Face ID.", check: "Reseat the connector. A message that Face ID is unavailable points here." }],
  [/^Chip shield frames/i, { failure: "A bent frame stops the can seating.", check: "Look for a lifted corner or a can that rocks." }],
  [/^Button flex cables/i, { failure: "A torn cable gives a dead or stuck button.", check: "Press each button and check the connector is seated." }],
  [/^Camera Control sensor/i, { failure: "The slide gesture stops working while the press still clicks.", check: "Try a press, a light press and a slide in the Camera app." }],
  [/^Back glass adhesive gasket/i, { failure: "Lost seal lets in water or dust.", check: "Look for gaps or lifted glue after a repair." }],
  [/^Display adhesive gasket/i, { failure: "Lost seal lets in water or dust.", check: "Look for gaps or lifted glue after a repair." }],
  [/^Power button/i, { failure: "A stuck or mushy press.", check: "Press it slowly and listen for a click." }],
  [/^Camera plateau/i, { failure: "Scratches and chips on the sharp raised edge.", check: "Look along the edge for chips and check the glass around each lens for cracks." }],
  [/^Pentalobe screws/i, { failure: "Stripped heads from the wrong driver.", check: "Look at the heads for burrs or a cross-shaped scar from a bad tool." }],
  [/^(Main|Ultra wide|Telephoto) camera bezel/i, { failure: "Scratches and chips from keys and tables.", check: "Look for chips on the ring and cracks in the glass inside it." }],
  [/^(Main|Ultra wide|Telephoto) camera lens stack/i, { failure: "Dust, smudges or a crack that blurs photos.", check: "Wipe the lens, then take a photo of a plain wall and look for dark spots or haze." }],
  [/^Flash LED$/i, { failure: "The flash does not fire.", check: "Turn on the torch." }],
  [/^Microphone$/i, { failure: "Muffled video audio.", check: "Record a video and listen." }],
  [/^EMI shield cans/i, { failure: "A bent can can short a chip or let noise in.", check: "Look for dents or lifted edges after a drop." }],
  [/^Passive components/i, { failure: "A cracked capacitor after a drop can short a power line.", check: "This is a board-level repair. Look for a phone that restarts or drains fast." }],
  [/^Board test pads/i, { failure: "Corrosion after water damage.", check: "Look for green or white crust on the pads." }],
  [/^Camera sensor boards/i, { failure: "A damaged board gives a black or smeared image.", check: "Open the camera: a black preview points to the board or flex." }],
  [/^Battery label/i, { failure: "None. It is a label, but a swollen cell lifts it.", check: "Look for a bulging label, which means the cell inside is swelling." }],
  [/^Battery tab and connector/i, { failure: "A bent or loose connector cuts power.", check: "Reseat the connector with the phone off." }],
  [/^USB-C contacts/i, { failure: "Lint or bent pins stop charging.", check: "Shine a light in the port and look for lint or bent contacts." }],
  [/^Bottom loudspeaker housing/i, { failure: "Cracks leak sound and make it tinny.", check: "Play music at full volume and listen for rattles." }],
  [/^Speaker magnet/i, { failure: "A weak or damaged magnet makes the sound quiet.", check: "Play music at full volume and compare it with the earpiece." }],
  [/^Speaker diaphragm/i, { failure: "A torn or dusty membrane gives crackly sound.", check: "Play a bass tone and listen for buzzing." }],
  [/^Taptic Engine housing/i, { failure: "Weak or buzzing vibration.", check: "Turn on a haptic setting and feel the tap." }],
  [/^Taptic Engine moving mass/i, { failure: "Weak or buzzing vibration.", check: "Turn on a haptic setting and feel the tap." }],
  [/^Taptic Engine coil/i, { failure: "Weak or buzzing vibration.", check: "Turn on a haptic setting and feel the tap." }],
  [/^Aluminum unibody frame/i, { failure: "Dents from drops and scratching of the finish, especially on the camera plateau's sharp edge.", check: "Look along the rails for dents and check that the glass sits flush." }],
  [/^Antenna break strips/i, { failure: "A cracked or lifting strip can weaken signal.", check: "Check for gaps or cracks along the lines, then test signal." }],
  [/^Camera ring/i, { failure: "Scratches and chips from keys and tables.", check: "Look for chips around the ring and cracks in the glass." }],
  [/^Camera Control button/i, { failure: "Dirt or wear makes it unresponsive.", check: "Clean around it, then test press and slide." }],
  [/^Side button/i, { failure: "A stuck or mushy press.", check: "Press it slowly and listen for a click." }],
  [/^Volume up button/i, { failure: "Gets sticky or stops responding.", check: "Press and hold, and check that it springs back." }],
  [/^Volume down button/i, { failure: "Gets sticky or stops responding.", check: "Press and hold, and check that it springs back." }],
  [/^Action button/i, { failure: "Stops responding or sticks.", check: "Press it and confirm the chosen action runs." }],
  [/^SIM tray$/i, { failure: "A bent tray or dirty contacts show as no service.", check: "Eject it, clean the contacts and reseat the card." }],
  [/^Flash trim ring/i, { failure: "Chips or loosening.", check: "Look for gaps around the ring." }],
  [/^Back glass panel/i, { failure: "Cracks, and slower or failed wireless charging if it is damaged.", check: "Look for cracks and test wireless charging." }],
  [/^Apple logo/i, { failure: "Rarely fails; wear shows as dull patches.", check: "None." }],
  [/^Front cover glass/i, { failure: "Cracks and scratches; deep damage can cause dead touch zones.", check: "Check for cracks and test touch across the screen." }],
  [/^Camera cover glass/i, { failure: "Scratches and cracks blur or flare photos.", check: "Look at the glass in a bright light and take a test photo." }],
  [/^Display panel/i, { failure: "Burn-in, dead lines or dark patches after impact.", check: "Show a plain white and black screen and look for marks." }],
  [/^Display black border/i, { failure: "Peeling at the corners after impact.", check: "Look at the edges for lifting." }],
  [/^Front camera and Face ID windows/i, { failure: "A smudge or crack here can make Face ID fail.", check: "Clean the window and retry Face ID." }],
  [/^Dynamic Island glass cutout/i, { failure: "Rarely fails.", check: "None." }],
  [/^Camera lens barrels/i, { failure: "Dust or cracks cause glare.", check: "Look for dust inside the glass." }],
  [/^Camera lens elements/i, { failure: "Fogging or scratches blur photos.", check: "Wipe the glass and take a photo." }],
  [/^Camera lens blackout rings/i, { failure: "Flare in photos if one is damaged.", check: "Photograph a bright light and check for ghosting." }],
  [/^Flash LED diffuser/i, { failure: "Yellowing or cracks.", check: "Fire the flash and look for an uneven beam." }],
  [/^USB-C port opening and contacts/i, { failure: "Lint, bent pins or worn contacts stop charging.", check: "Shine a light in and look for lint or a bent contact." }],
  [/^Bottom speaker and microphone grilles/i, { failure: "Clogged holes muffle sound.", check: "Brush the holes gently and test sound." }],
  [/^Graphene thermal sheet/i, { failure: "Rarely fails; adhesive can fail after repair.", check: "None." }],
  [/^Display flex cable/i, { failure: "A damaged cable gives lines, flicker or no touch.", check: "Check for creases and reseat the connector." }],
  [/^Face ID bracket/i, { failure: "Misalignment after a drop disables Face ID.", check: "Retry Face ID after a drop." }],
  [/^Front camera/i, { failure: "Blurry or black selfies.", check: "Wipe the glass and open the camera." }],
  [/^Infrared camera/i, { failure: "Face ID stops working.", check: "Retry setup; a repeated failure points to a sensor." }],
  [/^Dot projector/i, { failure: "Face ID stops working.", check: "Retry setup and clean the window." }],
  [/^Flood illuminator/i, { failure: "Face ID fails in the dark.", check: "Test Face ID in a dim room." }],
  [/^Earpiece speaker/i, { failure: "Clogged mesh gives quiet calls.", check: "Test a call and brush the mesh gently." }],
  [/^Logic board \(lower layer\)/i, { failure: "Water or drops cause no power or random restarts.", check: "Check for liquid indicators and test a restart." }],
  [/^Board interposer frame/i, { failure: "A broken joint makes the phone restart or lose parts of its functions.", check: "Look for restarts and lost features after a drop." }],
  [/^Logic board \(upper layer\)/i, { failure: "Drops or heat can break joints.", check: "Run a heavy app and look for restarts." }],
  [/^A19 Pro chip/i, { failure: "Overheating and slowdowns when cooling is damaged.", check: "Check that the phone does not overheat under load." }],
  [/^12 GB LPDDR5X memory/i, { failure: "Random crashes and restarts.", check: "Look for crashes in heavy apps." }],
  [/^NAND flash storage/i, { failure: "Failure to boot or lost files.", check: "Check the storage in settings and back up." }],
  [/^Power management chips/i, { failure: "Failure to charge, or the phone does not turn on.", check: "Test with another cable and charger." }],
  [/^Cellular modem/i, { failure: "No signal or dropped data.", check: "Test with another SIM and in another place." }],
  [/^RF transceiver and front-end modules/i, { failure: "Weak signal.", check: "Compare signal with another phone." }],
  [/^Apple N1 wireless chip/i, { failure: "Wi-Fi or Bluetooth problems.", check: "Forget and reconnect a Wi-Fi or Bluetooth device." }],
  [/^Audio amplifier and codec/i, { failure: "Quiet, crackly or no sound.", check: "Test the speaker with a call and some music." }],
  [/^NFC controller/i, { failure: "Tap-to-pay fails.", check: "Try a payment terminal or an NFC tag." }],
  [/^U2 ultra wideband chip/i, { failure: "Precision Finding stops working.", check: "Try finding an AirTag." }],
  [/^Motion sensors/i, { failure: "Wrong rotation or step counts.", check: "Rotate the phone and check the compass." }],
  [/^Barometer/i, { failure: "Wrong altitude readings.", check: "Compare readings with a weather app." }],
  [/^Board-to-board connectors/i, { failure: "Loose connectors cause missing features.", check: "Reseat the connectors carefully." }],
  [/^Vapor chamber/i, { failure: "A dented chamber loses its cooling, so the phone gets hot and slows.", check: "Check for a dent or a hot spot under load." }],
  [/^Logic board screws/i, { failure: "Loose or stripped screws cause intermittent faults.", check: "Look for stripped heads." }],
  [/^Main camera module/i, { failure: "Blur, dust spots or no image.", check: "Take a photo and check for blur." }],
  [/^Main camera lens barrel/i, { failure: "Dust or cracks make photos soft.", check: "Look for dust under the glass." }],
  [/^Ultra wide camera module/i, { failure: "Soft or foggy photos.", check: "Take a wide photo and check the edges." }],
  [/^Ultra wide lens barrel/i, { failure: "Dust or cracks make photos soft.", check: "Look for dust under the glass." }],
  [/^Telephoto module/i, { failure: "Blurry zoomed photos.", check: "Zoom in and check the focus." }],
  [/^Tetraprism/i, { failure: "Misalignment gives soft zoom photos.", check: "Test the zoom after a drop." }],
  [/^Telephoto lens barrel/i, { failure: "Dust or cracks make photos soft.", check: "Look for dust under the glass." }],
  [/^LiDAR scanner/i, { failure: "Slow focus in the dark.", check: "Test portrait mode in dim light." }],
  [/^Flash LED module/i, { failure: "The flash does not fire.", check: "Turn on the torch." }],
  [/^Rear microphone/i, { failure: "Muffled video audio.", check: "Record a video and listen." }],
  [/^Camera flex cables/i, { failure: "A damaged cable gives a black screen in the camera.", check: "Reseat the connectors." }],
  [/^Battery cell/i, { failure: "Capacity fades with age, and a swollen cell is dangerous.", check: "Check battery health in settings and look for a swollen back." }],
  [/^Battery shield plate/i, { failure: "A bent plate can press on the battery.", check: "Look for dents." }],
  [/^Battery shield screws/i, { failure: "Stripped screws make removal difficult.", check: "Use the right driver." }],
  [/^Taptic Engine/i, { failure: "Weak or buzzing vibration.", check: "Turn on a haptic setting and feel the tap." }],
  [/^Ferrite shield/i, { failure: "Overheating while wireless charging.", check: "Check for heat during wireless charging." }],
  [/^Wireless charging coil/i, { failure: "Wireless charging stops or runs slowly.", check: "Try another charger." }],
  [/^MagSafe magnet array/i, { failure: "A weak hold when the glass is damaged.", check: "Try a magnetic accessory." }],
  [/^USB-C receptacle/i, { failure: "Lint or wear stops charging.", check: "Shine a light into the port." }],
  [/^USB-C tail board/i, { failure: "A broken joint stops charging.", check: "Try another cable." }],
  [/^Bottom loudspeaker module/i, { failure: "Crackly or quiet sound.", check: "Test with music at full volume." }],
  [/^Bottom microphones/i, { failure: "Muffled calls.", check: "Record a voice memo." }],
  [/^Bottom antenna flex/i, { failure: "Weak signal.", check: "Check signal bars." }],
  [/^Top antenna flex/i, { failure: "Weak signal.", check: "Check signal bars." }],
  [/^USB-C flex cable/i, { failure: "A torn cable stops charging.", check: "Check for creases." }],
  [/^SIM tray socket/i, { failure: "No SIM detected.", check: "Reseat the SIM." }],
];


const FALLBACK: Copy = {
  material: "plasticBody",
  use: "Moulded plastic.",
  summary: "A part of the mouse.",
  detail: "This part is part of the mouse's construction.",
  connects: "Fits against the parts around it.",
};

function copyFor(name: string, kind: DeviceKind = "mouse"): Copy {
  if (kind === "smartwatch") {
    for (const [pattern, copy] of WATCH_COPY) {
      if (pattern.test(name)) return copy;
    }
    return FALLBACK;
  }
  if (kind === "phone") {
    for (const [pattern, copy] of PHONE_COPY) {
      if (pattern.test(name)) return copy;
    }
    return FALLBACK;
  }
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
  if (kind === "smartwatch") {
    for (const [pattern, fault] of WATCH_FAULTS) {
      if (pattern.test(name)) return fault;
    }
    return undefined;
  }
  if (kind === "phone") {
    for (const [pattern, fault] of PHONE_FAULTS) {
      if (pattern.test(name)) return fault;
    }
    return undefined;
  }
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
    .map((part, index) => ({
      index,
      lift: meta.teardownBy === "distance" ? Math.hypot(part.off[0], part.off[1], part.off[2]) : part.off[1],
    }))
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

const MODEL_LOADS = new Map<MouseFile, Promise<void>>();

/**
 * Loads a model's data on demand. The import is shared, so the hero, a library
 * still and an explorer opening the same device cannot start three copies of
 * the same multi-megabyte request.
 */
export function loadMouseModelData(file: MouseFile): Promise<void> {
  const existing = MODEL_LOADS.get(file);
  if (existing) return existing;

  const loading = importMouseModelData(file).catch((error) => {
    // A failed import must be retryable; otherwise one flaky request would
    // poison that device for the rest of the session.
    MODEL_LOADS.delete(file);
    throw error;
  });
  MODEL_LOADS.set(file, loading);
  return loading;
}

async function importMouseModelData(file: MouseFile): Promise<void> {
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
    case "iphone17":
      await import("@/mouse/models/iphone17.js");
      break;
    case "applewatchultra2":
      await import("@/mouse/models/applewatchultra2.js");
      break;
    case "applewatchseries9":
      await import("@/mouse/models/applewatchseries9.js");
      break;
    case "zfold7":
      await import("@/mouse/models/zfold7.js");
      break;
  }
}

let warmScheduled = false;

/**
 * Warm the scans the library can open, in the background, after the opening
 * screen has already drawn its first model.
 *
 * Loading is lazy for a good reason, but at an exhibition the visitor has only
 * a few minutes: the fourth device they open should not be the first time the
 * browser has seen its two-megabyte file. This queue starts only after the hero
 * is ready and only on a comfortable connection and a tablet/desktop-sized
 * screen, then fetches one file at a time so the page never competes with itself
 * for bandwidth. Every scan is kept whole — no device, part or triangle is
 * removed; this only moves a later load earlier.
 */
export function warmMouseModels(delayMs = 6000): void {
  if (warmScheduled || typeof window === "undefined") return;
  if (window.matchMedia("(max-width: 899px)").matches) return;

  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (connection?.saveData) return;
  if (connection?.effectiveType && /(^|-)2g$|^3g$/.test(connection.effectiveType)) return;

  warmScheduled = true;
  window.setTimeout(() => {
    if (document.visibilityState !== "visible") return;
    void (async () => {
      for (const info of MOUSE_INFO) {
        await loadMouseModelData(info.file).catch(() => {
          // One unavailable scan must not stop the rest of the queue.
        });
      }
    })();
  }, delayMs);
}

