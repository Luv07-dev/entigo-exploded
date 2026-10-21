import type { MouseConfig } from "@/lib/mouse";

/**
 * A wireless low-profile mouse.
 *
 * The "touch" in the name is the front deck: the button surface and the wheel
 * sit almost flush with the palm, so the hand rests on one continuous plane
 * instead of on two raised plates. It runs from a LiPo pouch, charges over
 * USB-C at the nose and keeps its nano receiver in a compartment in the base.
 */
export const touchMouse: MouseConfig = {
  id: "mouse-touch",
  maker: "Lumen",
  label: "Touch",
  tagline: "A wireless low-profile mouse: one flush deck, a pouch cell and USB-C charging.",
  description:
    "A wireless mouse in near-black with a soft mint accent. Its shell is a flat, low dome whose button plates sit nearly flush with the palm, with a shallow wheel between them and a USB-C port at the nose. It pairs over Bluetooth, carries a 380 mAh LiPo pouch on a shelf under the board, turns on with a slider in the base and glides on four PTFE skates either side of the sensor window.",
  colour: "near-black and mint",
  bodyTint: "#0e1013",
  accentTint: "#7fe7d4",
  gripTint: "#1b2026",
  plateTint: "#141719",
  pcbTint: "#101f2b",
  ledTint: "#7fe7d4",
  body: { form: "slim", length: 106, width: 58, height: 27, taper: 0.22, dish: 0.8, sectionExp: 4 },
  wheel: { model: "office-20" },
  anchors: {
    sensor: { length: 0.78, width: 0 },
    wheel: { length: 0.78, width: 0 },
    leftSwitch: { length: 0.64, width: -0.58 },
    rightSwitch: { length: 0.64, width: 0.58 },
    middleSwitch: { length: 0.85, width: 0 },
    controller: { length: 0.15, width: 0 },
    battery: { length: 0.42, width: 0 },
    radio: { length: 0.17, width: 0 },
    chargingPort: { length: 0.98, width: 0, level: -0.05 },
    cableExit: { length: 1, width: 0 },
    feet: [
      { length: 0.14, width: -0.58, level: -1 },
      { length: 0.14, width: 0.58, level: -1 },
      { length: 0.84, width: -0.58, level: -1 },
      { length: 0.84, width: 0.58, level: -1 },
    ],
    bosses: [
      { length: 0.16, width: -0.68 },
      { length: 0.16, width: 0.68 },
      { length: 0.82, width: -0.68 },
      { length: 0.82, width: 0.68 },
    ],
    pcb: { tail: 0.08, nose: 0.93, inset: 4 },
  },
  sensor: { dpi: [400, 3200] },
  switches: { kind: "mechanical", rating: "5 million clicks, silent (typical)" },
  connection: { wired: false, label: "Bluetooth 5.1 LE" },
  battery: { kind: "lipo", capacity: "3.7 V pouch, 380 mAh (typical)", tint: "#24413f" },
  usbC: true,
  sideButtons: 0,
  dpi: false,
  marks: { word: "LUMEN", code: "TC-1" },
  usbIds: [
    { vendorId: "2c44", productId: "0600", label: "Lumen Touch" },
    { vendorId: "2c44", productId: "0601", label: "Lumen Touch (Bluetooth)" },
  ],
};
