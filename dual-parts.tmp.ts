import { PENDRIVE_DEVICES } from "./src/lib/pendrive";
import { shapeHalfExtent } from "./src/lib/part-shape";

const device = PENDRIVE_DEVICES.find((d) => d.id === "dual-drive-64")!;
for (const p of device.parts) {
  const h = shapeHalfExtent(p.shape);
  console.log(
    p.id.padEnd(16),
    p.material.padEnd(14),
    (p.tint ?? "-").padEnd(10),
    `x ${(p.position[0] - h[0]).toFixed(1)}..${(p.position[0] + h[0]).toFixed(1)}`,
    `y ${(p.position[1] - h[1]).toFixed(1)}..${(p.position[1] + h[1]).toFixed(1)}`,
    `z ${(p.position[2] - h[2]).toFixed(1)}..${(p.position[2] + h[2]).toFixed(1)}`,
    p.shape.kind,
  );
}
console.log("total parts", device.parts.length);
