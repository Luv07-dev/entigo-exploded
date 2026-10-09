import { createServer } from "vite";
import { Box3, Vector3 } from "three";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY } = await server.ssrLoadModule("/src/lib/devices.ts");
const { buildPart } = await server.ssrLoadModule("/src/three/build-part.ts");

const STAGGER = 0.028;

function boxFor(device, part, offset = [0, 0, 0]) {
  const group = buildPart(part, device);
  group.position.set(
    part.position[0] + offset[0],
    part.position[1] + offset[1],
    part.position[2] + offset[2],
  );
  group.updateMatrixWorld(true);
  return new Box3().setFromObject(group);
}

function travelFor(device, part, progress) {
  const index = device.parts.indexOf(part);
  const span = Math.max(0.25, 1 - STAGGER * (device.parts.length - 1));
  const local = Math.max(0, Math.min(1, (progress - index * STAGGER) / span));
  return local;
}

function overlap(a, b) {
  const depth = Math.min(
    Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x),
    Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y),
    Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z),
  );
  return depth > 0 ? depth : 0;
}

for (const device of DEVICE_LIBRARY.devices.filter((d) => d.category === "mouse" && d.status === "live")) {
  const halfWidth = Math.max(1, device.envelope[2] / 2);
  const places = device.parts.map((part) => {
    const depth = 1 + (part.position[2] / halfWidth) * 0.09;
    const travel = travelFor(device, part, 1) * depth;
    return {
      part,
      travel,
      offset: [part.explode[0] * travel, part.explode[1] * travel, part.explode[2] * travel],
    };
  });

  const stuck = places.filter((p) => Math.hypot(...p.offset) < 0.5).map((p) => p.part.id);
  /* Pairs that are nested at rest: do they come apart when the model opens? */
  const restBoxes = new Map(places.map((p) => [p.part.id, boxFor(device, p.part)]));
  const explodedBoxes = new Map(
    places.map((p) => [p.part.id, boxFor(device, p.part, p.offset)]),
  );
  let unresolved = [];
  let worst = 0;
  let worstPair = "";
  for (let i = 0; i < places.length; i += 1) {
    for (let j = i + 1; j < places.length; j += 1) {
      const a = places[i].part.id;
      const b = places[j].part.id;
      const rest = overlap(restBoxes.get(a), restBoxes.get(b));
      if (rest <= 0.2) continue;
      const now = overlap(explodedBoxes.get(a), explodedBoxes.get(b));
      if (now >= rest) unresolved.push(`${a}×${b} ${rest.toFixed(1)}→${now.toFixed(1)}`);
      if (now > worst) {
        worst = now;
        worstPair = `${a} × ${b}`;
      }
    }
  }
  console.log(
    `${device.id.padEnd(20)} stuck ${stuck.length ? stuck.join(",") : "none"} · unresolved ${unresolved.length}${unresolved.length ? ` [${unresolved.slice(0, 4).join("; ")}]` : ""} · worst ${worst.toFixed(2)} (${worstPair || "none"})`,
  );
}

await server.close();
