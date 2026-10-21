import type { MouseConfig } from "@/lib/mouse";

/**
 * A wired compact mouse.
 *
 * Short enough to sit in a laptop bag and light enough that the cable is the
 * heaviest thing on the desk. The crown peaks early and falls away towards the
 * nose, which is what lets the buttons be short without the front of the shell
 * digging into the hand.
 */
export const compactMouse: MouseConfig = {
  id: "mouse-compact",
  maker: "Pebble",
  label: "Mini",
  tagline: "A wired compact mouse: a short shell, two buttons and one wheel.",
  description:
    "A wired compact mouse in light grey with a dark base. The shell is a short dome whose highest point sits just behind the middle, so the hand cups it rather than covering it; two button plates and a narrow wheel fill the front, and the fixed cable leaves the nose through a moulded strain relief. There are no side buttons and no battery: the whole lower half is a board seat with the sensor window and four PTFE skates.",
  colour: "light grey",
  bodyTint: "#dfe3e6",
  accentTint: "#2f3236",
  gripTint: "#c7ccd1",
  plateTint: "#d5dade",
  pcbTint: "#20343a",
  ledTint: "#ffffff",
  body: { form: "compact", length: 98, width: 56, height: 32, taper: 0.3, dish: 1.4 },
  wheel: { model: "office-20" },
  anchors: {
    sensor: { length: 0.78, width: 0 },
    wheel: { length: 0.78, width: 0 },
    leftSwitch: { length: 0.64, width: -0.58 },
    rightSwitch: { length: 0.64, width: 0.58 },
    middleSwitch: { length: 0.85, width: 0 },
    controller: { length: 0.14, width: 0 },
    battery: { length: 0.3, width: 0 },
    radio: { length: 0.16, width: 0 },
    chargingPort: { length: 0.97, width: 0, level: -0.05 },
    cableExit: { length: 1, width: 0 },
    feet: [
      { length: 0.14, width: -0.56, level: -1 },
      { length: 0.14, width: 0.56, level: -1 },
      { length: 0.82, width: -0.56, level: -1 },
      { length: 0.82, width: 0.56, level: -1 },
    ],
    bosses: [
      { length: 0.16, width: -0.66 },
      { length: 0.16, width: 0.66 },
      { length: 0.8, width: -0.66 },
      { length: 0.8, width: 0.66 },
    ],
    pcb: { tail: 0.1, nose: 0.92, inset: 3.5 },
  },
  sensor: { dpi: [800, 2400] },
  switches: { kind: "mechanical", rating: "10 million clicks (typical)" },
  connection: { wired: true, label: "USB-A, fixed cable" },
  sideButtons: 0,
  dpi: false,
  marks: { word: "PEBBLE", code: "MN-2" },
  usbIds: [
    { vendorId: "2c44", productId: "0520", label: "Pebble Mini" },
    { vendorId: "2c44", productId: "0521", label: "Pebble Mini (silent)" },
  ],
};
