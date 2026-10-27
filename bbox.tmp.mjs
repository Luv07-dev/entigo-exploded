/* Temp: overall and per-part bounding boxes, to check proportions numerically. */
import { Box3, Vector3, Group } from "three";
const { getDevice } = await import("./src/lib/devices.ts");
const { buildPart } = await import("./src/three/build-part.ts");

for (const id of process.argv.slice(2)) {
  const device = getDevice(id);
  if (!device) {
    console.log("no device", id);
    continue;
  }
  const root = new Group();
  for (const part of device.parts) {
    const g = buildPart(part, device);
    g.position.set(...part.position);
    root.add(g);
  }
  root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(root);
  const s = box.getSize(new Vector3());
  console.log(
    `\n${id}  overall ${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)} mm`,
  );
  for (const child of root.children) {
    const b = new Box3().setFromObject(child);
    const size = b.getSize(new Vector3());
    const ctr = b.getCenter(new Vector3());
    console.log(
      `  ${(child.userData.partId ?? "?").padEnd(18)} size ${size.x
        .toFixed(2)
        .padStart(6)} ${size.y.toFixed(2).padStart(6)} ${size.z.toFixed(2).padStart(6)}` +
        `   at ${ctr.x.toFixed(1).padStart(6)} ${ctr.y.toFixed(1).padStart(6)} ${ctr.z
          .toFixed(1)
          .padStart(6)}`,
    );
  }
}
