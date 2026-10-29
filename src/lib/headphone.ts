import type { Device, Part } from "./devices";

/* -------------------------------------------------------------------------- */
/*  Sennheiser HDB 630                                                       */
/* -------------------------------------------------------------------------- */

/**
 * The frame is the published one: 197 × 186 × 89 mm open, 180 × 195 × 51 mm
 * folded, 311 g, a 42 mm dynamic driver per cup. The internal bay is drawn to a
 * plausible production pattern (700 mAh pouch in the left cup, main board in
 * the right, four ANC microphones, a flex through the headband) because
 * Sennheiser has not published a teardown of this model. The UI says so.
 *
 * Every position is a millimetre in device space: X runs left-to-right, Y up,
 * Z front-to-back. The cups' axes are X, so the pads face the centre line and
 * the shells face outward — the same convention the viewers use for every
 * device, and the reason the camera never needs a per-device exception.
 */
const CUP = {
  /** Inner face of the cup shell, where the pad mounts. */
  rim: 68,
  /** Outer face of the shell. */
  back: 92.6,
  /** Centre height of both cups. */
  y: -47,
} as const;

const HDB630_PARTS: Part[] = [
  /* ---- what you touch first --------------------------------------------- */
  {
    id: "hp-pad-left",
    name: "Left ear pad",
    spec: "Protein leatherette · 92 × 84 × 18 mm",
    material: "leatherette",
    materialUse: "Grained protein leatherette over memory foam",
    summary: "Seals the cup against your head and absorbs the first reflections.",
    detail:
      "An oval ring of memory foam wrapped in leatherette, glued to a flexible mounting lip. The lip is what you pull: it stretches over the cup's inner rim, and the six screws that hold the baffle in are underneath it. The seam is stitched, not welded, so it is the first thing to split after a few years of use.",
    connectsTo:
      "Clips over the cup's inner rim. Touches nothing electrical; the acoustic cloth behind the opening is the only thing between it and the driver.",
    features: ["memory-foam core", "stitched seam", "mounting lip", "acoustic cloth"],
    failure: "The leatherette splits along the inner seam and the foam starts to crumble.",
    check: "Press the pad flat: a soft hiss from the seam means the foam has lost its cell structure.",
    position: [-58.5, CUP.y, 0],
    explode: [30, -18, 34],
    teardownOrder: 1,
    shape: { kind: "box", size: [19, 90, 82] },
  },
  {
    id: "hp-pad-right",
    name: "Right ear pad",
    spec: "Protein leatherette · 92 × 84 × 18 mm",
    material: "leatherette",
    materialUse: "Grained protein leatherette over memory foam",
    summary: "The right-hand seal. Same ring, same foam, mirrored.",
    detail:
      "Both pads are identical parts; only the mounting lip is keyed so they cannot be swapped by accident. The right pad also carries the small foam block that presses the touch flex against the inside of its cup, which is why it feels slightly firmer at the top.",
    connectsTo:
      "Clips over the right cup's inner rim. Sits over the baffle and the driver, and presses on the touch flex's foam backing.",
    features: ["memory-foam core", "stitched seam", "mounting lip", "touch-flex backing"],
    position: [58.5, CUP.y, 0],
    explode: [-30, -18, 34],
    teardownOrder: 2,
    shape: { kind: "box", size: [19, 90, 82] },
  },

  /* ---- the shells -------------------------------------------------------- */
  {
    id: "hp-cup-left",
    name: "Left cup shell",
    spec: "Lunar Silver composite · 88 × 80 × 25 mm",
    material: "lunarSilver",
    materialUse: "Silver-finished moulded composite over a damping liner",
    summary: "The closed back of the left cup: the wall that keeps your music in.",
    detail:
      "A single moulding with a 2 mm wall and a soft-touch silver finish. It is closed on purpose: a sealed cup forces the driver's rear wave to work against a fixed volume of air, which is what gives these headphones their bass. A ring of damping felt is pressed against the inside of the wall.",
    connectsTo:
      "The pad clips to its rim; the baffle is screwed into six bosses inside it. The yoke's pivot pin runs through the boss on its outer face.",
    features: ["2 mm wall", "damped rear chamber", "pad mounting rim", "pivot boss"],
    position: [-80, CUP.y, 0],
    explode: [-80, 0, 0],
    teardownOrder: 23,
    shape: { kind: "box", size: [26, 88, 80] },
  },
  {
    id: "hp-cup-right",
    name: "Right cup shell",
    spec: "Lunar Silver composite · 88 × 80 × 25 mm",
    material: "lunarSilver",
    materialUse: "Silver-finished moulded composite over a damping liner",
    summary: "The right cup, and the one with every opening cut into it.",
    detail:
      "Same moulding as the left, but this one is drilled for the USB-C socket, the 2.5 mm jack, the multifunction button and the status LED. Each opening has its own rubber gasket so the sealed volume stays sealed — a missing gasket is audible as a thin, hissy bass.",
    connectsTo:
      "Carries the USB-C port, analog jack, button and LED. The baffle, pad and yoke attach exactly as on the left.",
    features: ["USB-C opening", "2.5 mm jack bore", "button aperture", "pivot boss"],
    position: [80, CUP.y, 0],
    explode: [80, 0, 0],
    teardownOrder: 24,
    shape: { kind: "box", size: [26, 88, 80] },
  },

  /* ---- the band ---------------------------------------------------------- */
  {
    id: "hp-band",
    name: "Headband",
    spec: "Spring steel + Japanese leatherette · 26 mm wide",
    material: "leatherette",
    materialUse: "0.6 mm spring steel wrapped in Japanese protein leatherette",
    summary: "Holds the cups against your ears with a controlled, even clamp.",
    detail:
      "A strip of spring steel, not a plastic arc: it has to bend every time you put the headphones on and still return to the same shape. The black leatherette wrap is bonded to the steel, and the ends are riveted to the silver sliders. The clamp force is set by how far the steel is curved — too little and the bass leaks away, too much and your head aches after an hour.",
    connectsTo:
      "Riveted to both sliders at its ends. The cushion is stitched to its inner face.",
    features: ["spring-steel core", "Japanese leatherette wrap", "riveted ends", "clamp curve"],
    position: [0, 68, 0],
    explode: [0, 78, 0],
    teardownOrder: 25,
    shape: { kind: "box", size: [166, 50, 26] },
  },
  {
    id: "hp-band-cushion",
    name: "Headband cushion",
    spec: "Protein leatherette + memory foam · 24 mm",
    material: "leatherette",
    materialUse: "Grained leatherette over a memory-foam pad",
    summary: "Spreads the clamp force across the top of your head.",
    detail:
      "A curved foam pad with two rows of stitching. It is not glued along its whole length: the ends are free so the foam can slide a little as the band flexes, which is what stops the stitching from pulling out. The centre is deliberately thinner than the ends so the pressure sits on the crown, not the temples.",
    connectsTo:
      "Stitched and bonded to the inner face of the headband. Nothing electrical.",
    features: ["double stitching", "free ends", "thinned crown", "foam core"],
    position: [0, 78, 0],
    explode: [0, 44, 30],
    teardownOrder: 26,
    shape: { kind: "box", size: [92, 16, 24] },
  },

  /* ---- size adjustment and suspension ----------------------------------- */
  {
    id: "hp-slider-left",
    name: "Left slider",
    spec: "Stainless steel · 36 mm travel",
    material: "steelBrushed",
    materialUse: "0.8 mm brushed stainless, laser-cut detents",
    summary: "The telescoping strip that sets how far down the left cup hangs.",
    detail:
      "A stainless strip with three laser-cut notches and a spring pawl inside the band end. Pull the cup down and the pawl clicks into the next notch; the notches are what you feel, not a friction fit. The strip is asymmetric — the inner face is relieved so the headband's wire can pass behind it.",
    connectsTo:
      "Slides inside the headband's end. Its lower end is riveted to the yoke, which carries the cup.",
    features: ["three detents", "spring pawl", "wire relief", "riveted yoke end"],
    position: [-85, 26, 0],
    explode: [-40, 34, 0],
    teardownOrder: 19,
    shape: { kind: "box", size: [9, 38, 18] },
  },
  {
    id: "hp-slider-right",
    name: "Right slider",
    spec: "Stainless steel · 36 mm travel",
    material: "steelBrushed",
    materialUse: "0.8 mm brushed stainless, laser-cut detents",
    summary: "The right-hand size adjustment, and the mirror of the left.",
    detail:
      "Identical to the left slider, but the wire relief is on the other face: the headband flex enters from the left cup, crosses the band and drops down this side on its way to the right cup's main board. The detent spacing is 12 mm on both sides, so the cups always sit level.",
    connectsTo:
      "Slides inside the right end of the band; its lower end carries the right yoke.",
    features: ["three detents", "spring pawl", "wire relief", "riveted yoke end"],
    position: [85, 26, 0],
    explode: [40, 34, 0],
    teardownOrder: 20,
    shape: { kind: "box", size: [9, 38, 18] },
  },
  {
    id: "hp-yoke-left",
    name: "Left yoke",
    spec: "Die-cast steel · 58 mm arm",
    material: "steelBrushed",
    materialUse: "Die-cast steel, brushed and lacquered",
    summary: "The arm that suspends the cup and lets it swivel flat.",
    detail:
      "A single arm from the slider down to a pivot at the cup's centre of mass. That pivot is why the cup can turn to lie flat without changing the clamp: the arm carries the load, the pivot carries the angle. A torx screw holds the pivot pin, and a thin nylon washer between the two metal faces is what gives the swivel its smooth, slightly damped feel.",
    connectsTo:
      "Riveted to the slider at the top. Its lower end pivots on the cup's outer boss with a torx screw and a nylon washer.",
    features: ["centre-of-mass pivot", "nylon washer", "torx pin", "brushed finish"],
    position: [-93.4, -20, 0],
    explode: [-40, 6, 0],
    teardownOrder: 21,
    shape: { kind: "box", size: [11, 60, 14] },
  },
  {
    id: "hp-yoke-right",
    name: "Right yoke",
    spec: "Die-cast steel · 58 mm arm",
    material: "steelBrushed",
    materialUse: "Die-cast steel, brushed and lacquered",
    summary: "The right-hand suspension arm and swivel.",
    detail:
      "The mirror of the left yoke. The only difference is the small cable clip on its inner face, which keeps the headband flex away from the pivot so it cannot be pinched when the cup is turned flat. The clip is a service part: it breaks before the flex does.",
    connectsTo:
      "Riveted to the right slider, pivoting on the right cup's boss. Its cable clip holds the headband flex.",
    features: ["cable clip", "nylon washer", "torx pin", "brushed finish"],
    position: [93.4, -20, 0],
    explode: [40, 6, 0],
    teardownOrder: 22,
    shape: { kind: "box", size: [11, 60, 14] },
  },

  /* ---- the acoustic assembly -------------------------------------------- */
  {
    id: "hp-baffle-left",
    name: "Left driver baffle",
    spec: "ABS · 84 × 80 × 3 mm",
    material: "plasticBody",
    materialUse: "Glass-filled ABS with a foam gasket",
    summary: "The plate that seals the driver into the cup and aims it at your ear.",
    detail:
      "A stiff oval plate with a 42 mm opening, screwed into six bosses. It does two jobs: it holds the driver at the right angle and it divides the cup into a front volume and a rear volume, so the driver's two sides never meet acoustically. The foam gasket around its edge is the seal; a pinched gasket is what makes one cup sound thinner than the other.",
    connectsTo:
      "Screwed to the cup with six T5 screws, under the pad. The driver is bonded and clipped to its rear face; the pad's lip sits over its rim.",
    features: ["42 mm aperture", "foam perimeter gasket", "six screw bosses", "driver angle"],
    position: [-72, CUP.y, 0],
    explode: [18, -8, 26],
    teardownOrder: 4,
    shape: { kind: "box", size: [3, 84, 80] },
  },
  {
    id: "hp-baffle-right",
    name: "Right driver baffle",
    spec: "ABS · 84 × 80 × 3 mm",
    material: "plasticBody",
    materialUse: "Glass-filled ABS with a foam gasket",
    summary: "The right-hand acoustic divider, with a port for the feedback mic.",
    detail:
      "The same plate as the left, plus a 1.5 mm port beside the driver that opens onto the feedback microphone. That port is how the noise-cancelling loop hears what the driver is actually producing inside the cup; blocking it with dust is a common cause of ANC that works on one side only.",
    connectsTo:
      "Screwed to the right cup. Carries the driver and the feedback mic's grommet; the port opens behind the driver.",
    features: ["42 mm aperture", "feedback-mic port", "foam gasket", "six screw bosses"],
    position: [72, CUP.y, 0],
    explode: [-18, -8, 26],
    teardownOrder: 5,
    shape: { kind: "box", size: [3, 84, 80] },
  },
  {
    id: "hp-driver-left",
    name: "Left driver",
    spec: "42 mm dynamic · 470 Ω",
    material: "mylar",
    materialUse: "Mylar diaphragm, neodymium magnet, copper voice coil",
    summary: "Turns the left channel's current into air pressure.",
    detail:
      "A 42 mm moving-coil driver: a Mylar diaphragm with a copper voice coil glued to its centre, sitting in the gap of a neodymium magnet. Current in the coil pushes against the fixed field, the diaphragm moves, and the air in front of it moves with it. The surround is a soft rubber roll that lets the diaphragm travel without tearing.",
    connectsTo:
      "Bonded to the rear of the baffle, sealed with a gasket. Its coil wires land on two terminals that run to the cup's flex.",
    features: ["42 mm diaphragm", "neodymium magnet", "copper voice coil", "rubber surround"],
    failure: "A torn surround or a detached coil lead makes a buzz on bass notes, not silence.",
    check: "Play a 60 Hz tone and listen for a rattle that disappears when you press the cup gently.",
    position: [-78, CUP.y, 0],
    explode: [2, -50, 40],
    teardownOrder: 6,
    shape: { kind: "box", size: [13, 44, 44] },
  },
  {
    id: "hp-driver-right",
    name: "Right driver",
    spec: "42 mm dynamic · 470 Ω",
    material: "mylar",
    materialUse: "Mylar diaphragm, neodymium magnet, copper voice coil",
    summary: "The right channel's motor, matched to the left within a decibel.",
    detail:
      "Physically identical to the left driver, and paired to it at the factory: the two are measured and matched so a mono recording sits in the centre of your head. The rear chamber behind this one is smaller than the left's because the main board lives there, which is why the tuning mesh is slightly different.",
    connectsTo:
      "Bonded to the right baffle. Its leads run to the main board through a short flex.",
    features: ["42 mm diaphragm", "matched pair", "neodymium magnet", "tuning mesh"],
    position: [78, CUP.y, 0],
    explode: [-2, -50, 40],
    teardownOrder: 7,
    shape: { kind: "box", size: [13, 44, 44] },
  },
  {
    id: "hp-driver-mesh",
    name: "Acoustic mesh",
    spec: "Woven cloth · Ø 40 mm × 2",
    material: "acousticWeave",
    materialUse: "Tightly woven polyester, bonded to a ring",
    summary: "Keeps dust and hair out of the driver without blocking the sound.",
    detail:
      "A disc of acoustically transparent cloth stretched over a plastic ring. It looks like a dust filter and is one, but it is also tuned: the weave adds a small, deliberate resistance that smooths the driver's top octave. Replace it with a tissue and the treble changes; leave it out and the driver collects lint until it buzzes.",
    connectsTo:
      "Clips into the baffle's 42 mm opening, in front of the driver. Nothing electrical.",
    features: ["woven cloth", "bonded ring", "tuned resistance", "dust barrier"],
    position: [0, CUP.y, 0],
    explode: [0, -120, 60],
    teardownOrder: 8,
    shape: { kind: "box", size: [142, 44, 44] },
  },

  /* ---- microphones ------------------------------------------------------- */
  {
    id: "hp-mics-left",
    name: "Left ANC microphones",
    spec: "2 × MEMS · 3.5 × 2.6 × 1.0 mm",
    material: "epoxy",
    materialUse: "MEMS silicon mic in a moulded epoxy package",
    summary: "One listens outside the cup, one inside, and the difference is the noise.",
    detail:
      "The feed-forward mic sits on the outside of the cup and hears the noise before it reaches you; the feedback mic sits inside, beside the driver, and hears what is left. The processor inverts one against the other. Each mic has its own rubber grommet and a sealed port — an unsealed port whistles, and a blocked one kills cancellation on that side.",
    connectsTo:
      "Soldered to a small flex that runs to the main board. The feed-forward port opens through the cup wall; the feedback port opens through the baffle.",
    features: ["MEMS package", "sealed acoustic port", "rubber grommet", "feed-forward + feedback"],
    failure: "A blocked port makes the ANC pull to one side or whistle at high frequencies.",
    check: "Cover the outside port: the cancellation should change immediately, not stay the same.",
    position: [-82, -32, 18],
    explode: [-16, 28, 34],
    teardownOrder: 16,
    shape: { kind: "box", size: [18, 44, 44] },
  },
  {
    id: "hp-mics-right",
    name: "Right ANC microphones",
    spec: "2 × MEMS · 3.5 × 2.6 × 1.0 mm",
    material: "epoxy",
    materialUse: "MEMS silicon mic in a moulded epoxy package",
    summary: "The right-hand pair in the cancellation loop, plus the voice mic.",
    detail:
      "This pair also carries the voice pickup: the feed-forward mic is the one that hears you talking, which is why covering the outside of the right cup makes you sound muffled on a call. The two mics are gain-matched at assembly, because a mismatch shows up as the noise image drifting toward one ear.",
    connectsTo:
      "Flex to the main board. Feed-forward port through the cup wall, feedback port through the baffle.",
    features: ["MEMS package", "voice pickup", "gain-matched pair", "sealed ports"],
    position: [82, -32, 18],
    explode: [16, 28, 34],
    teardownOrder: 17,
    shape: { kind: "box", size: [18, 44, 44] },
  },

  /* ---- power and processing --------------------------------------------- */
  {
    id: "hp-battery",
    name: "Battery",
    spec: "Li-po · 700 mAh, 3.7 V, 2.59 Wh",
    material: "pouchCell",
    materialUse: "Aluminium-laminate pouch cell with a protection board",
    summary: "Runs the headphones for up to sixty hours between charges.",
    detail:
      "One lithium-polymer pouch in the left cup, behind the driver. The aluminium laminate is the case; there is no hard shell, so the cell is held in a moulded tray with a little room to swell. A small protection board on top cuts the cell off if it is over-charged, over-discharged or shorted. The cell is not user-replaceable.",
    connectsTo:
      "Double-sided tape in the cup's tray. Its two tabs and a temperature sensor run to the protection board, which connects to the headband flex.",
    features: ["pouch cell", "protection board", "temperature sensor", "swell allowance"],
    failure: "Capacity falls away first; a swollen pouch lifts the baffle and makes the pad sit proud.",
    check: "With the pad off, lay a straight edge across the cell: a visible bulge means replace it.",
    position: [-88.9, CUP.y, 0],
    explode: [-48, -4, 44],
    teardownOrder: 9,
    shape: { kind: "box", size: [4.4, 38, 46] },
  },
  {
    id: "hp-main-pcb",
    name: "Main board",
    spec: "FR-4 · 50 × 44 × 0.8 mm",
    material: "solderMask",
    materialUse: "Four-layer FR-4 with a shielded radio section",
    summary: "The radio, the DAC, the amplifiers and the charge controller.",
    detail:
      "The biggest board in the headphones, in the right cup. A shielded can over one end holds the Bluetooth radio and its crystal; the other end carries the audio amplifier, the USB-C charge controller and the connectors for the button, the mics and the touch flex. The board's edge is scalloped where it passes the pivot so the cup can turn without flexing it.",
    connectsTo:
      "Screwed to the cup floor. The battery arrives on the headband flex; the drivers, mics, button, LED and touch sensor all plug into it.",
    features: ["four-layer board", "RF shield can", "USB-C controller", "scalloped edge"],
    position: [87.3, CUP.y, 0],
    explode: [50, -8, 72],
    teardownOrder: 10,
    shape: { kind: "box", size: [7, 52, 46] },
  },
  {
    id: "hp-touch-sensor",
    name: "Touch sensor",
    spec: "Capacitive flex · 54 × 50 mm",
    material: "polyimide",
    materialUse: "Polyimide flex with printed copper electrodes",
    summary: "Turns the outside of the right cup into a play/pause and volume pad.",
    detail:
      "A transparent capacitive layer bonded to the inside of the right cup, with concentric copper electrodes printed on it. Your finger changes the capacitance of the electrode nearest it, and the controller turns that into a tap or a swipe. It works through the shell, which is why the outside of the cup looks like plain silver and has no buttons on it.",
    connectsTo:
      "Bonded to the inside of the right cup. Its tail plugs into the main board; a foam pad behind it keeps it pressed flat.",
    features: ["printed electrodes", "through-shell sensing", "foam backing", "flex tail"],
    position: [90.2, CUP.y, 0],
    explode: [38, -16, 48],
    teardownOrder: 15,
    shape: { kind: "box", size: [2, 54, 50] },
  },
  {
    id: "hp-headband-flex",
    name: "Headband flex",
    spec: "Polyimide ribbon · 8 mm wide",
    material: "polyimide",
    materialUse: "Polyimide ribbon with a copper ground plane",
    summary: "Carries power and data from the left cup to the right cup.",
    detail:
      "A flat ribbon that runs inside the headband and both sliders, with a copper ground plane on its back to keep the radio's own noise out of the audio lines. It is folded, not coiled, at each end so it can move as the sliders telescope. A pinch here is what makes one cup cut out when the band is stretched.",
    connectsTo:
      "Runs from the battery's protection board in the left cup, through the band, to the main board in the right.",
    features: ["copper ground plane", "folded service loops", "slider strain relief", "8 mm ribbon"],
    failure: "A broken conductor shows as one cup cutting out at a particular slider position.",
    check: "Sweep the sliders through their travel while music plays: a dropout localises the break.",
    position: [0, 72, 0],
    explode: [0, 28, -52],
    teardownOrder: 18,
    shape: { kind: "box", size: [120, 28, 8] },
  },

  /* ---- the openings ------------------------------------------------------ */
  {
    id: "hp-usb-c",
    name: "USB-C port",
    spec: "24-pin receptacle · 8.9 × 3.3 mm",
    material: "metalShell",
    materialUse: "Stamped stainless shell, 24 gold-plated pins",
    summary: "Charges the headphones and carries digital audio in.",
    detail:
      "A 24-pin USB-C socket on a short flex, mounted in the bottom of the right cup behind a rubber gasket. The pins are split into two rows so the plug works either way up. Data goes to the main board's USB audio bridge; power goes through the charge controller. The gasket is the only thing keeping the cup's sealed volume sealed around the opening.",
    connectsTo:
      "Flex tail into the main board. The shell is clamped to the cup with two screws and sealed with a gasket.",
    features: ["24 pins", "reversible plug", "rubber gasket", "flex tail"],
    position: [84, -89, -8],
    explode: [30, -58, -6],
    teardownOrder: 11,
    shape: { kind: "box", size: [10, 8, 6] },
  },
  {
    id: "hp-analog-jack",
    name: "2.5 mm analog jack",
    spec: "3-pole jack · 2.5 mm bore",
    material: "metalShell",
    materialUse: "Nickel-plated brass barrel, gold-flashed contacts",
    summary: "Lets you run the headphones wired, with no radio and no battery.",
    detail:
      "A 2.5 mm three-pole jack, next to the USB-C socket. In wired mode the headphones bypass the radio and the amplifier's input comes straight from your source, so they will play with the battery flat. The cable in the box adapts it to 3.5 mm; the smaller socket is there because it fits the cup without a bulge.",
    connectsTo:
      "Sits in its own bore beside the USB-C port, wired to the main board's analog input.",
    features: ["3-pole", "gold-flashed contacts", "gasket", "battery-free mode"],
    position: [84, -89.5, 8],
    explode: [34, -56, 14],
    teardownOrder: 12,
    shape: { kind: "box", size: [9, 8, 7] },
  },
  {
    id: "hp-button",
    name: "Multifunction button",
    spec: "Tactile switch · 12 × 6 mm",
    material: "plasticBody",
    materialUse: "Moulded POM cap over a metal dome",
    summary: "One physical button: power, pairing and playback.",
    detail:
      "The only moving control on the headphones. A moulded cap pushes a metal dome onto a pair of contacts, and the main board counts the presses: one for play, two for the next track, a long hold for pairing. The dome is what gives it the click — the cap only transmits the force.",
    connectsTo:
      "Clips into the right cup's aperture. A short flex plugs into the main board; a rubber boot behind it keeps the cup sealed.",
    features: ["metal dome", "POM cap", "sealing boot", "press counting"],
    position: [87, -85.5, 22],
    explode: [38, -38, 34],
    teardownOrder: 13,
    shape: { kind: "box", size: [8, 7, 12] },
  },
  {
    id: "hp-led",
    name: "Status LED",
    spec: "0603 · green / red",
    material: "ledLens",
    materialUse: "Epoxy lens over an InGaN die",
    summary: "Says whether the headphones are on, pairing or charging.",
    detail:
      "A two-colour LED behind a light pipe in the right cup. Green means on; flashing green means pairing; red means charging; amber means the battery is low. It is deliberately dim — an LED that is bright enough to read in daylight is far too bright in a dark bedroom.",
    connectsTo:
      "Soldered to the main board and aligned with a light pipe pressed into the cup's aperture.",
    features: ["two colours", "light pipe", "dimmed output", "status patterns"],
    position: [78.5, -89.4, 0],
    explode: [24, -55, 8],
    teardownOrder: 14,
    shape: { kind: "box", size: [2, 2, 2] },
  },

  /* ---- fasteners --------------------------------------------------------- */
  {
    id: "hp-screws",
    name: "Screws",
    spec: "12 × T5 Torx · M2 × 6",
    material: "steelBrushed",
    materialUse: "Blackened steel, Torx drive",
    summary: "Twelve screws hold the two baffles in. That is the whole teardown.",
    detail:
      "Six per cup, hidden under the ear pads, in moulded bosses. Torx rather than Phillips because the heads are small and a Phillips cam-outs long before the torque is right. The screws are not captive, so a dropped one can find its way into the driver magnet — the usual reason a repair ends with a buzz.",
    connectsTo:
      "Through the baffle into the cup's six bosses. The ear pad covers all six.",
    features: ["T5 Torx", "blackened finish", "six per cup", "moulded bosses"],
    position: [0, CUP.y, 0],
    explode: [0, -55, -55],
    teardownOrder: 3,
    shape: { kind: "box", size: [190, 88, 80] },
  },
];

export const HDB630: Device = {
  id: "headphone-hdb630",
  name: "Sennheiser HDB 630",
  category: "headset",
  status: "live",
  tagline: "Matte silver cups, a black leatherette band, and a 42 mm driver in each side.",
  description:
    "Sennheiser's closed-back wireless headphones in Lunar Silver: matte silver cups, silver-painted yokes and sliders, black pads and a Japanese-leatherette headband. Inside are one 42 mm dynamic driver per cup, a 700 mAh pouch cell in the left, the radio and amplifiers in the right, and four MEMS microphones in the noise-cancelling loop. The frame is modelled from the published 197 × 186 × 89 mm size, the 311 g mass and the 180 × 195 × 51 mm folded footprint. Sennheiser has not published a teardown of this model, so the electronics bay is a typical production build rather than a scan of your pair.",
  specs: [
    { label: "driver", value: "42 mm dynamic" },
    { label: "finish", value: "Lunar Silver" },
    { label: "weight", value: "311 g" },
    { label: "size", value: "197 × 186 × 89 mm" },
    { label: "battery", value: "700 mAh · 60 h" },
    { label: "folded", value: "180 × 195 × 51 mm" },
    { label: "parts", value: "26" },
  ],
  envelope: [197, 186, 89],
  parts: HDB630_PARTS,
  usbIds: [],
};
