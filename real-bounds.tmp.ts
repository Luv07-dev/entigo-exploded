import { PENDRIVE_DEVICES } from "./src/lib/pendrive";
import { piecesFor } from "./src/three/build-part";
import { Box3, Matrix4 } from "three";

const id = process.argv[2] ?? "dual-drive-64";
const device = PENDRIVE_DEVICES.find((d) => d.id === id);
if (!device) {
  console.log("no device", id, PENDRIVE_DEVICES.map((d) => d.id));
  process.exit(0);
}
console.log(device.label, "envelope", device.envelope.join(" x "));
const total = new Box3();
for (const part of device.parts) {
  const p = new Box3();
  for (const piece of piecesFor(part.shape)) {
    piece.geometry.computeBoundingBox();
    const b = piece.geometry.boundingBox!.clone();
    const m = new Matrix4();
    if (piece.rotation) {
      const [rx, ry, rz] = piece.rotation.map((a) => (a * Math.PI) / 180) as [number, number, number];
      m.makeRotationFromEuler({ x: rx, y: ry, z: rz, order: "XYZ" } as never);
    }
    if (piece.position) {
      const t = new Matrix4().makeTranslation(piece.position[0], piece.position[1], piece.position[2]);
      m.premultiply(t);
    }
    b.applyMatrix4(m);
    p.union(b);
  }
  const off = part.position;
  const box = new Box3(
    { x: p.min.x + off[0], y: p.min.y + off[1], z: p.min.z + off[2] } as never,
    { x: p.max.x + off[0], y: p.max.y + off[1], z: p.max.z + off[2] } as never,
  );
  total.union(box);
  console.log(
    part.id.padEnd(16),
    `x ${box.min.x.toFixed(2)}..${box.max.x.toFixed(2)}`,
    `y ${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)}`,
    `z ${box.min.z.toFixed(2)}..${box.max.z.toFixed(2)}`,
    part.shape.kind,
  );
}
console.log(
  "real bounds",
  `x ${total.min.x.toFixed(2)}..${total.max.x.toFixed(2)}`,
  `y ${total.min.y.toFixed(2)}..${total.max.y.toFixed(2)}`,
  `z ${total.min.z.toFixed(2)}..${total.max.z.toFixed(2)}`,
);
