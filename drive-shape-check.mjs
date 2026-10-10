/**
 * Assemblability check for the drives that are not the classic body.
 *
 * Every part is placed from its own config numbers, and the one thing that
 * cannot be seen in a typecheck is whether two parts have been placed in the
 * same millimetre. This walks each drive's part list in the assembled state,
 * builds the real geometry, and reports pairs of *components* whose boxes
 * intersect: casings, shells, caps and covers are excluded, because those are
 * containers and are supposed to enclose what is inside them.
 */
import { createServer } from "vite";
import { Box3, Vector3 } from "three";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { PENDRIVE_DEVICES } = await server.ssrLoadModule("/src/lib/pendrive.ts");
const { buildPart } = await server.ssrLoadModule("/src/three/build-part.ts");

/** Parts that enclose other parts rather than sharing space with them. */
const CONTAINERS = new Set([
  // Rings and sleeves: their holes are what other parts pass through, and a
  // box around a ring says nothing about what fits inside it.
  "bezel",
  "front-bezel",
  "metal-frame",
  "retaining-loop",
  "keyring-hole",
  // A cap clip grips the shell from outside; the board runs inside the shell.
  "cap-clip",
  "cap",
  "body-upper",
  "body-lower",
  "outer-shell",
  "usb-shell",
  "usb-c-shell",
  "sliding-cover",
  "card-top",
  "card-bottom",
  "frame-spacer",
  "carriage",
  "carrier",
  "bezel",
  "backplate",
]);

/** The drives added after the classic body. */
const LATER = new Set([
  "cruzer-blade-16",
  "slide-retract-64",
  "exodia-32",
  "bar-plus-64",
  "dual-drive-64",
  "fingerprint-64",
  "card-flat-16",
]);

const wanted = process.argv.slice(2);
const drives = PENDRIVE_DEVICES.filter(
  (d) => LATER.has(d.id) && (wanted.length === 0 || wanted.includes(d.id)),
);

let collisions = 0;

for (const device of drives) {
  const boxes = new Map();
  for (const part of device.parts) {
    const group = buildPart(part, device);
    group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(group);
    box.translate(new Vector3(...part.position));
    boxes.set(part.id, box);
  }

  const ids = device.parts.filter((p) => !CONTAINERS.has(p.id)).map((p) => p.id);
  const found = [];
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      const a = boxes.get(ids[i]);
      const b = boxes.get(ids[j]);
      if (!a.intersectsBox(b)) continue;
      const size = new Vector3();
      a.clone().intersect(b).getSize(size);
      const overlap = size.x * size.y * size.z;
      // Sub-millimetre interpenetration is how an assembly reads as touching
      // rather than floating; a real clash is bigger than that.
      if (overlap < 0.05) continue;
      if (size.x < 0.15 || size.y < 0.15 || size.z < 0.15) continue;
      found.push(`${ids[i]} × ${ids[j]}: ${size.toArray().map((n) => n.toFixed(2)).join(" × ")}`);
    }
  }

  collisions += found.length;
  console.log(`${device.id.padEnd(18)} ${device.parts.length} parts · ${found.length} component clashes`);
  for (const line of found) console.log(`    ${line}`);
}

await server.close();
console.log(`\n${collisions} clashes across ${drives.length} drives`);
process.exitCode = collisions ? 1 : 0;
