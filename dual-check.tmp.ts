import { PENDRIVE_DEVICES } from "./src/lib/pendrive";
import { shapeHalfExtent } from "./src/lib/part-shape";

const device = PENDRIVE_DEVICES.find((d) => d.id === "dual-drive-64")!;
const byId = (id: string) => device.parts.find((p) => p.id === id);
const box = (id: string) => {
  const p = byId(id);
  if (!p) return null;
  const h = shapeHalfExtent(p.shape);
  return {
    x0: p.position[0] - h[0], x1: p.position[0] + h[0],
    y0: p.position[1] - h[1], y1: p.position[1] + h[1],
    z0: p.position[2] - h[2], z1: p.position[2] + h[2],
  };
};
for (const id of ["swivel-cover", "pivot", "metal-frame", "pcb", "usb-c-shell", "usb-c-tongue", "spacer", "usb-shell", "nand", "controller"]) {
  const b = box(id);
  console.log(id.padEnd(14), b ? `x ${b.x0.toFixed(1)}..${b.x1.toFixed(1)}  y ${b.y0.toFixed(1)}..${b.y1.toFixed(1)}  z ${b.z0.toFixed(1)}..${b.z1.toFixed(1)}` : "missing");
}
const frame = box("metal-frame")!;
const board = box("pcb")!;
const cover = byId("swivel-cover")!;
const shape: any = cover.shape;
console.log("envelope", device.envelope.join(" × "), "mm");
console.log("total length from plugs:", (box("usb-shell")!.x0).toFixed(1), "to", box("usb-c-shell")!.x1.toFixed(1));
console.log("cover pivot local", shape.pivot, "lanyard radius", shape.lanyard, "cover y", cover.position[1]);
console.log("board inside frame:", board.x1 <= frame.x1 + 0.01, "board z inside:", board.z0 >= frame.z0 && board.z1 <= frame.z1);
for (const id of ["nand", "controller", "crystal", "esd-diode", "caps", "resistors"]) {
  const b = box(id);
  if (b) console.log(`  ${id}: inside y`, b.y0 >= -3.45 && b.y1 <= 3.45, "inside z", b.z0 >= -6.4 && b.z1 <= 6.4);
}
