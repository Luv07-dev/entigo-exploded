import { Box3, Vector3 } from "three";
import { DEVICE_LIBRARY, getDevice, getPartsInTeardownOrder } from "@/lib/devices";
import { buildPart } from "@/three/build-part";

const only = process.argv[2];

function boxOf(device, part, explode = 0) {
  const g = buildPart(part, device);
  g.position.set(
    part.position[0] + part.explode[0] * explode,
    part.position[1] + part.explode[1] * explode,
    part.position[2] + part.explode[2] * explode,
  );
  g.updateMatrixWorld(true);
  const b = new Box3().setFromObject(g);
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose?.();
    if (o.material) o.material.dispose?.();
  });
  return b;
}

const f = (n) => (Number.isFinite(n) ? n.toFixed(2).padStart(7) : "   ---");

for (const d of DEVICE_LIBRARY.devices) {
  if (d.status !== "live") continue;
  if (only && d.id !== only) continue;
  const dev = getDevice(d.id);
  const boxes = new Map();
  let env = new Box3();
  for (const p of dev.parts) {
    const b = boxOf(dev, p);
    boxes.set(p.id, b);
    env.union(b);
  }
  console.log(`\n=== ${dev.id} (${dev.category}) ${dev.parts.length} parts`);
  console.log(`  envelope ${env.min.toArray().map(f).join(",")} .. ${env.max.toArray().map(f).join(",")}  size ${env.getSize(new Vector3()).toArray().map(f).join(" x ")}`);
  for (const p of dev.parts) {
    const b = boxes.get(p.id);
    const sz = b.getSize(new Vector3());
    const outside = [
      b.min.x - env.min.x,
      b.min.y - env.min.y,
      b.min.z - env.min.z,
      env.max.x - b.max.x,
      env.max.y - b.max.y,
      env.max.z - b.max.z,
    ].filter((v) => v < -0.05).length;
    console.log(
      `  ${p.id.padEnd(22)} ${p.shape.kind.padEnd(13)} pos[${f(p.position[0])} ${f(p.position[1])} ${f(p.position[2])}] ` +
        `size[${f(sz.x)} ${f(sz.y)} ${f(sz.z)}] min[${f(b.min.x)} ${f(b.min.y)} ${f(b.min.z)}] max[${f(b.max.x)} ${f(b.max.y)} ${f(b.max.z)}]` +
        (outside ? `  <== OUTSIDE env on ${outside} sides` : ""),
    );
  }
}
