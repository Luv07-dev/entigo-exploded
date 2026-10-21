import type { MouseConfig } from "@/lib/mouse";

/**
 * A wireless upright mouse.
 *
 * The column is the point: the palm sits high and flat, the buttons are on the
 * near face rather than the top, and the thumb falls onto a broad overmoulded
 * rest instead of gripping the side. It is a two-button mouse with a wheel, two
 * thumb buttons and a DPI step, charged over USB-C from a pouch cell.
 */
export const verticalMouse: MouseConfig = {
  id: "mouse-vertical",
  maker: "Ergo",
  label: "Lift V",
  tagline: "A wireless upright mouse: a tall column, a thumb rest and a pouch cell.",
  description:
    "A wireless upright mouse in warm graphite with a brushed aluminium accent. The shell rises into a tall plateau so the hand stays in a handshake position, with the button plates and wheel on the front face and a broad soft-touch thumb rest down the left flank. It pairs over Bluetooth, its 700 mAh pouch cell charges over USB-C, and the DPI button sits behind the wheel within reach of the index finger.",
  colour: "warm graphite and aluminium",
  bodyTint: "#2b2a2f",
  accentTint: "#a9b4c2",
  gripTint: "#40414a",
  plateTint: "#33343a",
  pcbTint: "#1c2f2a",
  ledTint: "#eef2f6",
  body: {
    form: "vertical",
    length: 112,
    width: 70,
    height: 82,
    taper: 0.34,
    dish: 1.2,
    sectionExp: 2.8,
  },
  wheel: { model: "standard-24" },
  anchors: {
    sensor: { length: 0.42, width: 0 },
    wheel: { length: 0.44, width: 0 },
    leftSwitch: { length: 0.42, width: -0.6 },
    rightSwitch: { length: 0.42, width: 0.6 },
    middleSwitch: { length: 0.56, width: 0 },
    controller: { length: 0.2, width: 0 },
    battery: { length: 0.36, width: 0 },
    radio: { length: 0.18, width: 0 },
    chargingPort: { length: 0.97, width: 0, level: -0.05 },
    cableExit: { length: 1, width: 0 },
    feet: [
      { length: 0.14, width: -0.6, level: -1 },
      { length: 0.14, width: 0.6, level: -1 },
      { length: 0.86, width: -0.6, level: -1 },
      { length: 0.86, width: 0.6, level: -1 },
    ],
    bosses: [
      { length: 0.14, width: -0.7 },
      { length: 0.14, width: 0.7 },
      { length: 0.84, width: -0.7 },
      { length: 0.84, width: 0.7 },
    ],
    pcb: { tail: 0.06, nose: 0.86, inset: 4 },
  },
  sensor: { dpi: [400, 4000] },
  switches: { kind: "mechanical", rating: "20 million clicks (typical)" },
  connection: { wired: false, label: "Bluetooth 5.1 LE" },
  battery: { kind: "lipo", capacity: "3.7 V pouch, 700 mAh (typical)", tint: "#2f3b53" },
  usbC: true,
  sideButtons: 2,
  dpi: true,
  thumbRest: true,
  marks: { word: "ERGO", code: "LV-1" },
  usbIds: [
    { vendorId: "2c44", productId: "0700", label: "Ergo Lift V" },
    { vendorId: "2c44", productId: "0701", label: "Ergo Lift V (Bluetooth)" },
  ],
};
