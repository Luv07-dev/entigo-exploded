import type { Device, Part } from "./devices";

/* -------------------------------------------------------------------------- */
/*  Samsung Galaxy Watch 8                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The case is the published frame: 43.7 × 46.0 × 8.6 mm, 34 g without a strap,
 * a 1.47-inch 480 × 480 AMOLED under sapphire, an Exynos W1000 and a 435 mAh
 * cell. Samsung publishes the outside of this watch and nothing about the
 * inside, so the board shape, the sensor stack and the order of the layers are
 * a reconstruction from its teardown photographs and the component sizes the
 * parts themselves have to be. The UI says so.
 *
 * Device space is millimetres: X runs across the wrist, Y is out of the screen,
 * Z runs along the strap (6 o'clock is +Z, 12 o'clock is -Z). The dial faces
 * +Y, which is also the axis the explode travels along — the watch comes apart
 * like a stack of coins, because that is how it is built.
 */
const CASE = {
  /** Overall plan, across the wrist and along it. */
  width: 43.7,
  length: 46.0,
  /** Corner radius of the cushion case. */
  corner: 13,
  /** Top face of the mid-frame, where the crystal seats. */
  rim: 2.5,
  /** Back face of the mid-frame, where the back cover seats. */
  floor: -3.1,
  /** The aperture the display shows through. */
  opening: 19.2,
} as const;

const WATCH: Part[] = [
  {
    id: "w8-strap-upper",
    name: "Upper strap",
    spec: "Silicone · Dynamic Lug · 20 mm · 8 holes",
    material: "silicone",
    tint: "#1f2024",
    materialUse: "Silicone, moulded over a fabric core",
    summary: "The 12 o'clock half of the band, and the half you pull through the buckle.",
    detail:
      "A single silicone moulding with a slight taper: 20 mm at the connector, 18 mm at the tail, and a rounded edge so it does not cut into the wrist. It does not hang from a spring bar: the rigid Dynamic Lug connector on its end slides 4 mm into a channel under the case and locks with a button press, which is why there are no lugs on the outside. The connector sits below the case's mid-plane, so the band leaves under the case edge and turns down towards the wrist instead of sticking straight out. The eight round holes are punched, not moulded, which leaves a clean edge and lets the buckle's tang sit all the way through.",
    connectsTo:
      "Its connector slides into the 12 o'clock channel on the case and locks with the band button. There is no spring bar; the case's channel is part of the water seal.",
    features: ["Dynamic Lug", "quick-release catch", "round holes", "tapered tail"],
    failure: "The connector's latch wears and the band starts to rock in the case.",
    check: "Fit the band and pull: any movement at the case means the connector is not latched.",
    position: [0, -1.8, -55],
    explode: [0, 2, -28],
    teardownOrder: 1,
    shape: { kind: "box", size: [21, 9, 70] },
  },
  {
    id: "w8-strap-lower",
    name: "Lower strap",
    spec: "Silicone · Dynamic Lug · 20 mm",
    material: "silicone",
    tint: "#1f2024",
    materialUse: "Silicone, moulded over a fabric core",
    summary: "The 6 o'clock half, and the half the buckle is pinned to.",
    detail:
      "The same silicone moulding as the upper band, minus the holes, with a slot at the end for the buckle's hinge bar. Its tail is cut square rather than tapered because it never has to pass through anything, and a moulded keeper near the buckle holds the tail flat. The inside is textured with a shallow diamond pattern: that is not decoration, it is what stops a wet band sliding around on the wrist.",
    connectsTo:
      "Its connector locks into the 6 o'clock channel on the case; the buckle is pinned through the slot at its far end.",
    features: ["Dynamic Lug", "quick-release catch", "hinge slot", "keeper"],
    failure: "The buckle slot tears out after years of being pulled tight.",
    check: "Flex the end of the band at the slot: a whitened crease is the start of a tear.",
    position: [0, -1.8, 53],
    explode: [0, 2, 28],
    teardownOrder: 2,
    shape: { kind: "box", size: [21, 9, 70] },
  },
  {
    id: "w8-buckle",
    name: "Buckle",
    spec: "Anodized aluminium frame · steel tang · 20 mm",
    material: "anodizedAluminium",
    tint: "#2c2e33",
    materialUse: "Stamped and anodized aluminium frame with a stainless tang",
    summary: "The frame and pin that hold the band at the size you set.",
    detail:
      "A stamped aluminium frame with a rolled edge, a separate hinge bar and a steel tang. The tang is what carries the load: it passes through one of the punched holes and the frame takes the rest of the pull across the full width of the band. The hinge bar is the part that wears, which is why it is a removable pin rather than a rivet.",
    connectsTo:
      "The hinge bar runs through the lower strap's end slot; the tang passes through a hole in the upper strap.",
    features: ["rounded frame", "hinge bar", "tang", "anodized finish"],
    failure: "The hinge bar walks out and the buckle drops off the end of the band.",
    check: "Push the hinge bar sideways: any movement means the frame's ears have opened.",
    position: [0, -4.55, 84],
    explode: [0, -14, 26],
    teardownOrder: 3,
    shape: { kind: "box", size: [20, 9, 16] },
  },
  {
    id: "w8-crystal",
    name: "Sapphire crystal",
    spec: "Sapphire · Ø37.8 mm · 0.7 mm dome",
    material: "sapphireGlass",
    materialUse: "Single-crystal sapphire, anti-reflective coated",
    summary: "The scratch-proof window over the display.",
    detail:
      "A disc of synthetic sapphire, harder than the glass on any phone, with a 2.5D edge: the rim is polished back into a shallow curve so the case can wrap it without a sharp step to catch on a sleeve. The underside carries an anti-reflective coating, because a watch is looked at against the sky and an uncoated crystal turns into a mirror at exactly the wrong angle. It is glued into the case with a bead of adhesive that is also the first water seal.",
    connectsTo:
      "Bonded to the mid-frame's rim over the display, with a bead of adhesive that doubles as the top water seal.",
    features: ["synthetic sapphire", "2.5D edge", "AR coating", "adhesive bead"],
    failure: "A hard knock chips the 2.5D edge, and the chip becomes a crack across the dial.",
    check: "Look along the rim at a low angle: a bright line at the edge is a chip, not a reflection.",
    position: [0, 3.04, 0],
    explode: [0, 66, 0],
    teardownOrder: 4,
    shape: { kind: "cylinder", radius: 18.9, height: 0.7 },
  },
  {
    id: "w8-display",
    name: "Display and digitizer",
    spec: "1.47\" AMOLED · 480 × 480 · 0.6 mm stack",
    material: "plasticShell",
    tint: "#07080a",
    materialUse: "AMOLED on polyimide, capacitive touch layer on top",
    summary: "The round screen and the touch layer that reads your finger.",
    detail:
      "A circular AMOLED panel: the pixels emit their own light, so there is no backlight and a black watch face draws almost nothing. The touch sensor is a transparent grid laminated onto its face, and the whole stack sits on a polyimide flex that folds down to the board. At 480 × 480 across 37 mm it is about 327 pixels per inch — fine enough that a watch hand looks drawn rather than stepped.",
    connectsTo:
      "Its flex folds behind the panel and plugs into the main board. The crystal sits directly above it on a layer of optical adhesive.",
    features: ["480 × 480 AMOLED", "on-cell touch", "polyimide flex", "30 Hz to 60 Hz"],
    failure: "A delaminated corner shows as a dark blotch that spreads when the watch is warm.",
    check: "Press the glass over each corner: a purple patch that blooms is delamination.",
    position: [0, 2.44, 0],
    explode: [0, 52, 0],
    teardownOrder: 5,
    shape: { kind: "cylinder", radius: 18.4, height: 0.6 },
  },
  {
    id: "w8-board",
    name: "Main board",
    spec: "HDI PCB · 30 × 26 mm · Exynos W1000, 2 GB + 32 GB",
    material: "solderMask",
    materialUse: "Eight-layer HDI fibreglass, W1000 and memory under shields",
    summary: "Every signal in the watch passes through this one board.",
    detail:
      "The board is the shape the case left it: a rounded rectangle with the corners cut away for the lugs. On it sit the Exynos W1000 — five cores on a 3 nm process, which is why the watch can run a full operating system on a 435 mAh cell — its LPDDR4 and eMMC in a package beside it, the power-management chip, the radio front end and the connectors for the display, the sensor and the coil. The two metal cans are shields, not chips: they keep the LTE and Wi-Fi radios from hearing each other.",
    connectsTo:
      "Screwed to the mid-frame and joined by flexes to the display, the BioActive sensor, the coil, the buttons and the antenna.",
    features: ["8-layer HDI", "Exynos W1000", "2 GB RAM + 32 GB", "RF shields"],
    failure: "A cracked solder joint under the W1000 shows as a watch that reboots when it is tapped.",
    check: "Flex the case gently while it boots: a reboot points at the board, not the battery.",
    position: [0, 1.5, 0],
    explode: [0, 38, 0],
    teardownOrder: 6,
    shape: { kind: "plate", size: [30, 26], thickness: 0.8, corner: 7 },
  },
  {
    id: "w8-battery",
    name: "Battery",
    spec: "Li-ion pouch · 435 mAh · 27 × 22 × 3.4 mm",
    material: "pouchCell",
    tint: "#6f747b",
    materialUse: "Aluminium-laminate pouch cell, 3.88 V nominal",
    summary: "The cell that runs the watch for a day and a half.",
    detail:
      "A pouch cell fills whatever volume the case leaves, which is why it is a rounded slab rather than a cylinder. The foil laminate is the package and one of the electrodes at once: the cell is wrapped, evacuated and sealed at the edges, and the two tabs leave through a folded seam at the top. The black strip is tape holding the cell to the frame — it is also the pull tab a technician uses, because levering on the pouch itself is how these cells get punctured.",
    connectsTo:
      "Its tabs are soldered to the board through a protection circuit; the back of the pouch faces the charging coil.",
    features: ["435 mAh", "3.88 V nominal", "aluminium laminate", "pull tab"],
    failure: "The cell swells with age and pushes the back cover off its seal.",
    check: "Lay a straight edge across the back: a rock means the pouch has grown.",
    position: [0, -0.85, 1],
    explode: [0, 24, 0],
    teardownOrder: 7,
    shape: { kind: "box", size: [27, 3.4, 22] },
  },
  {
    id: "w8-sensor",
    name: "BioActive sensor",
    spec: "PPG + ECG + BIA · Ø24 mm · 1.5 mm stack",
    material: "plasticShell",
    tint: "#111316",
    materialUse: "Optical module, titanium electrode ring and body-composition pads",
    summary: "Shines light into your skin and measures what comes back.",
    detail:
      "Three jobs in one stack. The optical part fires green, red and infrared LEDs into the capillaries under the skin and reads the reflected light on photodiodes: the green light sees the pulse, the red and infrared see how much oxygen is on the haemoglobin. The ECG side is electrical, not optical — two electrodes, one on the back and one on the crown, complete a circuit through your arms. The BIA pads pass a tiny current between them to estimate body composition. None of it can see *inside* the chip; it reads the surface of the skin and nothing else.",
    connectsTo:
      "Seated in the back cover's central boss, pressed against the skin, and connected to the board by a flex that also carries the coil.",
    features: ["green / red / IR LEDs", "photodiode array", "ECG electrode", "BIA pads"],
    failure: "Sweat or sunscreen film on the lens drops the heart-rate reading to dashes.",
    check: "Wipe the lens and take a reading on the inside of the wrist: still blank means the LED has failed.",
    position: [0, -3.55, 1],
    explode: [0, -32, 0],
    teardownOrder: 8,
    shape: { kind: "cylinder", radius: 12, height: 1.5 },
  },
  {
    id: "w8-coil",
    name: "Wireless charging coil",
    spec: "WPC receiver · Ø33 mm · litz copper on ferrite",
    material: "copper",
    materialUse: "Litz wire winding on a ferrite sheet, with an alignment magnet",
    summary: "Takes power from a charging pad through the back of the case.",
    detail:
      "A flat spiral of fine enamelled copper, wound as litz so the high-frequency current stays near the surface of every strand instead of crowding into one. Behind it is a ferrite sheet: without it the coil's field would drive eddy currents in the aluminium case and the battery's foil, heating the watch instead of charging it. A ring of magnets pulls the pad into line, which is why the charger snaps on rather than having to be positioned.",
    connectsTo:
      "Sits between the battery and the back cover, wired to the charging circuit on the board; the sensor passes through its centre.",
    features: ["litz winding", "ferrite shield", "alignment magnets", "WPC receiver"],
    failure: "A cracked ferrite makes the watch charge slowly and get warm.",
    check: "Charge on a pad and feel the back after ten minutes: more than warm means the shield is cracked.",
    position: [0, -2.95, 1],
    explode: [0, -22, 0],
    teardownOrder: 9,
    shape: { kind: "torus", radius: 14, tube: 1.4 },
  },
  {
    id: "w8-back",
    name: "Back cover",
    spec: "Hard black plastic + metal ring · Ø42.0 mm · 1.3 mm cover, 0.9 mm sensor boss",
    material: "plasticShell",
    tint: "#111318",
    materialUse: "Hard black polymer with a polished aluminium sensor ring",
    summary: "The sealed back of the case, and the surface that touches your skin.",
    detail:
      "A single moulded plate in hard black plastic — not metal, which is why it feels slightly warmer and less slick than the case. The BioActive pod is a small raised boss with a dark window and a polished metal collar around it; that collar is the ECG electrode. The plate is bonded to the mid-frame along its whole edge, so there are no screws or pads breaking up the surface.",
    connectsTo:
      "Bonded to the mid-frame under the case's bottom taper. The sensor sits inside the central boss, and the coil presses against its inner face.",
    features: ["hard polymer", "sensor boss", "ECG collar", "bonded seal"],
    failure: "The adhesive seal fails and the watch fogs after a swim.",
    check: "Look for a water line under the crystal after a swim: that is the seal, not the glass.",
    position: [0, -3.7, 0],
    explode: [0, -48, 0],
    teardownOrder: 10,
    shape: { kind: "cylinder", radius: 21.0, height: 1.6 },
  },
  {
    id: "w8-buttons",
    name: "Side keys",
    spec: "Aluminium · Home / Power and Back · 10.2 and 9.4 mm long",
    material: "anodizedAluminium",
    tint: "#43464b",
    materialUse: "Machined aluminium caps on rubber domes",
    summary: "The two keys on the right: home and power, and back.",
    detail:
      "Two separate caps, not one rocker. The upper key is the home key and the power key at once — a short press wakes the watch, a long press opens the power menu — and the lower one is back. Each cap sits on a rubber dome over a tact switch, with a tiny O-ring around its shaft: the case is drilled straight through, so the seal has to travel with the key. The gap around each cap is under a tenth of a millimetre, which is why they feel solid rather than loose.",
    connectsTo:
      "The shafts pass through the case wall and press on switches on a flex that joins the board.",
    features: ["two caps", "rubber domes", "shaft O-rings", "tact switches"],
    failure: "Grit under a cap makes the key mushy and eventually holds it down.",
    check: "Press each key: a click that does not come back is a dome that has collapsed.",
    position: [21.2, 0.0, -1],
    explode: [28, 0, 0],
    teardownOrder: 11,
    shape: { kind: "box", size: [3.4, 4.4, 22] },
  },
  {
    id: "w8-haptic",
    name: "Haptic motor",
    spec: "Linear resonance actuator · 8 × 6 × 4.2 mm",
    material: "steelBrushed",
    tint: "#5a5d62",
    materialUse: "Moving mass on a spring, driven by a copper coil",
    summary: "The part that taps your wrist instead of buzzing.",
    detail:
      "A linear actuator, not the spinning motor in a phone from ten years ago: a small mass hangs on a leaf spring and a coil drives it back and forth at the spring's own resonant frequency. Because it moves in one axis and stops instantly, it can tap rather than buzz — which is how a watch makes a different feel for a timer, a message and a turn of the bezel without any of them being a rattle.",
    connectsTo:
      "Glued to the mid-frame at the 6 o'clock end and wired to the board; its mass has to be free to move, so nothing may rest against it.",
    features: ["linear resonant actuator", "leaf spring", "copper drive coil", "8 ms attack"],
    failure: "The mass touches the housing and every alert becomes a dry rattle.",
    check: "Trigger a timer: a rattle rather than a tap means the mount has come loose.",
    position: [0, 1.1, 17.8],
    explode: [0, 30, 36],
    teardownOrder: 12,
    shape: { kind: "box", size: [8, 4.2, 6] },
  },
  {
    id: "w8-speaker",
    name: "Speaker",
    spec: "9 × 7 × 4.4 mm · 2 W peak",
    material: "plasticShell",
    tint: "#1a1c1f",
    materialUse: "Moulded box, micro-driver and a water-eject port",
    summary: "Plays calls and alarms, and pumps water out of its own port.",
    detail:
      "A sealed micro-driver in its own moulded box: the back volume is tiny, so the driver has to be stiff and the box has to be airtight or the bass cancels itself. The port is also the water-ejection path — the watch plays a tone that pushes air through it hard enough to blow out a drop, which is why a wet watch makes that chirping sound after a swim.",
    connectsTo:
      "Clamped to the case at the 12 o'clock end, its port lined up with the drilled grille, and wired to the board.",
    features: ["sealed back volume", "2 W peak", "water-eject port", "grille mesh"],
    failure: "The grille mesh clogs with sunscreen and the speaker goes quiet.",
    check: "Play the water-eject tone: a weak chirp means the mesh is blocked.",
    position: [0, 0.3, -17.8],
    explode: [0, 26, -36],
    teardownOrder: 13,
    shape: { kind: "box", size: [9, 4.4, 7] },
  },
  {
    id: "w8-mic",
    name: "Microphone",
    spec: "MEMS · 2.6 × 2.0 × 3.2 mm",
    material: "metalShell",
    tint: "#8e9298",
    materialUse: "MEMS die in a stamped can with a sealed acoustic port",
    summary: "Picks up your voice, and the noise around it.",
    detail:
      "The MEMS capsule is a silicon diaphragm a fraction of a millimetre across, bonded to an ASIC in the same can. It sits on a rubber boot that seals its port to a hole in the case, because a leak around a microphone is indistinguishable from wind. The watch uses two of these to cancel noise: one facing your mouth and one facing away, and the difference between them is what the other end hears.",
    connectsTo:
      "Sealed to the case wall over its port and soldered to a flex that reaches the board.",
    features: ["MEMS capsule", "acoustic boot", "sealed port", "noise reference"],
    failure: "A missing boot makes every call sound like it is in a wind tunnel.",
    check: "Record a voice memo and tap the case: a hollow ring is a leaking boot.",
    position: [-18, 0.7, -6],
    explode: [-26, 12, -16],
    teardownOrder: 14,
    shape: { kind: "box", size: [3.4, 2.2, 3.4] },
  },
  {
    id: "w8-nfc",
    name: "NFC and antenna flex",
    spec: "Polyimide flex · Ø32 mm loop · copper",
    material: "polyimide",
    materialUse: "Copper loop on amber polyimide, with the NFC chip's matching network",
    summary: "The loop that lets the watch pay and pair by touch.",
    detail:
      "A thin loop of copper printed on polyimide, tucked against the back cover. It is an antenna, so its shape is the circuit: the number of turns and the gap to the metal back cover set its resonant frequency, which is why it is a flat ring rather than a coil and why bending it changes how well it works. The same flex carries the matching capacitors and the connector to the board.",
    connectsTo:
      "Adhesive-backed to the inside of the back cover, plugged into the board by a short tail.",
    features: ["copper loop", "polyimide carrier", "matching network", "13.56 MHz"],
    failure: "A creased loop detunes and contactless payment stops working at a distance.",
    check: "Tap a known tag: a payment that only works touching the reader is a detuned loop.",
    position: [0, -2.76, -3],
    explode: [0, -16, -34],
    teardownOrder: 15,
    shape: { kind: "plate", size: [36, 34], thickness: 0.3, corner: 9.5 },
  },
  {
    id: "w8-case",
    name: "Mid-frame",
    spec: "Anodized aluminium · 43.7 × 46.0 × 5.9 mm cushion",
    material: "anodizedAluminium",
    materialUse: "Machined 6000-series aluminium, bead-blasted and anodized",
    summary: "The one piece every other part is mounted to and sealed against.",
    detail:
      "A single machined block, not a shell snapped together: the cushion body, the two Dynamic Lug openings at 12 and 6, the button housings and the speaker grille are all cut into it, and both the crystal and the back cover are bonded to its two faces. The 43.7 mm is across the flats: the plan is a cushion, not a circle, with four softly flattened sides and corners that stand slightly fuller than a circle, and the two band decks carry the 46 mm length. There are no spring bars; each band's flat tongue slides 4 mm into a channel under a deck and clips shut, which is what keeps the watch close to the wrist.",
    connectsTo:
      "The crystal is bonded under the bezel, the back cover is bonded under its taper, and the board, battery, coil and both band tongues all mount to it.",
    features: ["cushion case", "Dynamic Lug channels", "speaker grille", "5ATM seal"],
    failure: "A dropped watch dents the case edge and the band tongue no longer seats squarely.",
    check: "Fit a new band and pull: movement at the case means the tongue or its catch has worn.",
    position: [0, -0.38, 0],
    explode: [0, -14, 0],
    teardownOrder: 16,
    shape: { kind: "plate", size: [43.7, 46.0], thickness: 5.9, corner: 13 },
  },
];

export const GALAXY_WATCH_8: Device = {
  id: "watch-galaxy-8",
  name: "Galaxy Watch 8",
  category: "smartwatch",
  status: "live",
  tagline: "A sapphire disc, a pouch cell and a sensor that reads your blood.",
  description:
    "Samsung's 44 mm Watch 8 in graphite: a 1.47-inch AMOLED under sapphire, sealed into a machined aluminium case with a 435 mAh cell and the BioActive sensor stack behind it. The outside is drawn to Samsung's published frame. The inside is a reconstruction from teardown photographs — the board shape and the exact flex routing are ours, and the model shows the typical build of the model, not a scan of any one watch.",
  specs: [
    { label: "case", value: "43.7 × 46.0 × 8.6 mm" },
    { label: "weight", value: "34 g without strap" },
    { label: "display", value: "1.47\" 480 × 480 AMOLED" },
    { label: "battery", value: "435 mAh" },
    { label: "chip", value: "Exynos W1000, 3 nm" },
    { label: "parts", value: "16 modelled" },
  ],
  envelope: [43.7, 8.6, 46.0],
  parts: WATCH,
  usbIds: [],
};
