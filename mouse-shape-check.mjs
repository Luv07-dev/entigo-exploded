/**
 * Silhouette check.
 *
 * Runs the real builders and projects the assembled geometry onto two coarse
 * grids — a side view and a top view — so the six shapes can be compared as
 * pictures rather than as numbers. It is also the check that the six are
 * genuinely different silhouettes: an office dome, a compact case, an upright
 * column, a faceted gaming wedge, a perforated shell and a long low wireless
 * one should not project to the same outline.
 *
 * Usage: bun mouse-shape-check.mjs [device-id ...]
 */
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});
const { DEVICE_LIBRARY } = await server.ssrLoadModule("/src/lib/devices.ts");
const { buildPart } = await server.ssrLoadModule("/src/three/build-part.ts");

const wanted = process.argv.slice(2);
const mice = DEVICE_LIBRARY.devices.filter(
  (d) => d.category === "mouse" && (wanted.length === 0 || wanted.includes(d.id)),
);

/** The parts that make the shape: the casing, the plates and the wheel. */
const SHAPE_PARTS = new Set([
  "top-shell",
  "bottom-shell",
  "left-plate",
  "right-plate",
  "wheel-assembly",
  "feet",
  "side-buttons",
  "thumb-rest",
  "led-strip",
  "battery-cover",
  "cable",
  "usb-plug",
]);

function triangles(device) {
  const points = [];
  for (const part of device.parts) {
    if (!SHAPE_PARTS.has(part.id)) continue;
    const group = buildPart(part, device);
    group.updateMatrixWorld(true);
    const offset = part.position;
    group.traverse((node) => {
      if (!node.isMesh) return;
      const position = node.geometry.getAttribute("position");
      if (!position) return;
      for (let i = 0; i < position.count; i += 1) {
        points.push([
          position.getX(i) + offset[0],
          position.getY(i) + offset[1],
          position.getZ(i) + offset[2],
        ]);
      }
    });
  }
  return points;
}

function grid(points, pick, columns, rows, flipRows) {
  const cells = Array.from({ length: rows }, () => new Array(columns).fill(0));
  let minA = Infinity;
  let maxA = -Infinity;
  let minB = Infinity;
  let maxB = -Infinity;
  for (const point of points) {
    const [a, b] = pick(point);
    minA = Math.min(minA, a);
    maxA = Math.max(maxA, a);
    minB = Math.min(minB, b);
    maxB = Math.max(maxB, b);
  }
  for (const point of points) {
    const [a, b] = pick(point);
    const col = Math.min(columns - 1, Math.max(0, Math.round(((a - minA) / (maxA - minA || 1)) * (columns - 1))));
    const raw = Math.round(((b - minB) / (maxB - minB || 1)) * (rows - 1));
    const row = flipRows ? rows - 1 - raw : raw;
    cells[row][col] = 1;
  }
  return { cells, minA, maxA, minB, maxB };
}

function draw(cells) {
  const ramp = [" ", "."];
  return cells.map((row) => row.map((cell) => ramp[cell]).join("")).join("\n");
}

for (const device of mice) {
  const points = triangles(device);
  const side = grid(points, (p) => [p[0], p[1]], 58, 15, false);
  const top = grid(points, (p) => [p[0], p[2]], 58, 15, false);
  console.log(`\n=== ${device.name}  (${device.id}) ===`);
  console.log(`envelope ${device.envelope.join(" × ")} mm · ${points.length} vertices projected`);
  console.log(`side view  x ${side.minA.toFixed(1)}..${side.maxA.toFixed(1)} mm, y ${side.minB.toFixed(1)}..${side.maxB.toFixed(1)} mm`);
  console.log(draw(side.cells));
  console.log(`top view   x ${top.minA.toFixed(1)}..${top.maxA.toFixed(1)} mm, z ${top.minB.toFixed(1)}..${top.maxB.toFixed(1)} mm`);
  console.log(draw(top.cells));
}

await server.close();
