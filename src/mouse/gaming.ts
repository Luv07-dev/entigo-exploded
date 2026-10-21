import type { MouseConfig } from "@/lib/mouse";

/**
 * A wired esports mouse.
 *
 * The shape is the gaming loft: a long, low wedge with a raised tail and a
 * pronounced crown, so the palm sits behind the buttons instead of on them.
 * Everything on it is there to keep the click path short — optical switches
 * with no leaf spring, a braided cable clamped inside the nose, and a steel
 * weight tray under the board that can be taken out.
 */
export const gamingMouse: MouseConfig = {
  id: "mouse-gaming",
  maker: "Vantage",
  label: "GX Pro",
  tagline: "A wired esports mouse: optical switches, a braided cable and a removable weight tray.",
  description:
    "A wired esports mouse in graphite with acid-green accents. The shell is a long low wedge with a dished palm and two button plates that meet either side of a wide scroll wheel; two thumb buttons sit above a textured grip on the left flank. Inside, an optical switch pair replaces the mechanical leaf springs, the cable is clamped at the nose so the plug never takes the load, and a steel plate in the base can be removed to drop the weight. A DPI button behind the wheel steps the sensor without software.",
  colour: "graphite and acid green",
  bodyTint: "#1e2126",
  accentTint: "#c8ff3d",
  gripTint: "#2b2f36",
  plateTint: "#24272d",
  pcbTint: "#123028",
  ledTint: "#c8ff3d",
  body: { form: "gaming", length: 126, width: 66, height: 41, taper: 0.46, dish: 2, sectionExp: 3.6 },
  wheel: { model: "gaming-24" },
  anchors: {
    sensor: { length: 0.79, width: 0 },
    wheel: { length: 0.79, width: 0 },
    leftSwitch: { length: 0.67, width: -0.62 },
    rightSwitch: { length: 0.67, width: 0.62 },
    middleSwitch: { length: 0.86, width: 0 },
    controller: { length: 0.15, width: 0 },
    battery: { length: 0.3, width: 0 },
    radio: { length: 0.17, width: 0 },
    chargingPort: { length: 0.98, width: 0, level: -0.05 },
    cableExit: { length: 1, width: 0 },
    feet: [
      { length: 0.11, width: -0.63, level: -1 },
      { length: 0.11, width: 0.63, level: -1 },
      { length: 0.84, width: -0.63, level: -1 },
      { length: 0.84, width: 0.63, level: -1 },
    ],
    bosses: [
      { length: 0.13, width: -0.71 },
      { length: 0.13, width: 0.71 },
      { length: 0.82, width: -0.71 },
      { length: 0.82, width: 0.71 },
    ],
    pcb: { tail: 0.08, nose: 0.94, inset: 4 },
  },
  sensor: { dpi: [100, 26000] },
  switches: { kind: "optical", rating: "100 million clicks, optical (typical)" },
  connection: { wired: true, braided: true, label: "USB-A, braided cable" },
  weightTray: true,
  rgb: true,
  sideButtons: 2,
  dpi: true,
  marks: { word: "VANTAGE", code: "GX-1" },
  usbIds: [
    { vendorId: "2c44", productId: "0500", label: "Vantage GX Pro" },
    { vendorId: "2c44", productId: "0501", label: "Vantage GX Pro (8 kHz)" },
  ],
};
