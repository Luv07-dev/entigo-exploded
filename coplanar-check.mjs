import { createServer } from "vite";
import { Group, Vector3 } from "three";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY } = await server.ssrLoadModule("/src/lib/devices.ts");
const { buildPart } = await server.ssrLoadModule("/src/three/build-part.ts");

const CELL = 1.5; // mm — coincident faces share a cell

function collect(device) {
  const tris = [];
  for (const part of device.parts) {
    const group = buildPart(part, device);
    group.position.set(...part.position);
    group.updateMatrixWorld(true);
    group.traverse((node) => {
      if (!node.isMesh) return;
      const pos = node.geometry.getAttribute("position");
      const index = node.geometry.index;
      const count = index ? index.count : pos.count;
      const v = new Vector3();
      const vert = (i) =>
        v
          .clone()
          .fromBufferAttribute(pos, index ? index.getX(i) : i)
          .applyMatrix4(node.matrixWorld);
      const step = count > 20000 ? 3 : 1;
      for (let i = 0; i + 2 < count; i += 3 * step) {
        const a = vert(i);
        const b = vert(i + 1);
        const c = vert(i + 2);
        const n = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
        const len = n.length();
        if (len < 1e-9) continue;
        n.divideScalar(len);
        const centre = new Vector3().add(a).add(b).add(c).divideScalar(3);
        tris.push({ a, b, c, n, centre, id: part.id });
      }
    });
  }
  return tris;
}

function cells(t) {
  const x = Math.floor(t.centre.x / CELL);
  const y = Math.floor(t.centre.y / CELL);
  const z = Math.floor(t.centre.z / CELL);
  const out = [];
  for (let dx = -1; dx <= 1; dx += 1)
    for (let dy = -1; dy <= 1; dy += 1)
      for (let dz = -1; dz <= 1; dz += 1) out.push(`${x + dx},${y + dy},${z + dz}`);
  return out;
}

function triOverlap(a, b) {
  // Coincident surfaces, measured as the real 2D area the two triangles share
  // when projected onto the plane they both lie on.
  const eps = 0.03;
  const dist = (p) => Math.abs(b.n.dot(p) - b.n.dot(b.a));
  if (dist(a.a) > eps || dist(a.b) > eps || dist(a.c) > eps) return 0;
  if (a.n.dot(b.n) < 0.55) return 0; // same-facing surfaces on one plane = z-fighting
  const u = new Vector3(1, 0, 0);
  if (Math.abs(b.n.x) > 0.8) u.set(0, 1, 0);
  const ex = new Vector3().crossVectors(b.n, u).normalize();
  const ey = new Vector3().crossVectors(b.n, ex).normalize();
  const proj = (p) => [p.dot(ex), p.dot(ey)];
  const triA = [proj(a.a), proj(a.b), proj(a.c)];
  let poly = [proj(b.a), proj(b.b), proj(b.c)];
  const area = (pts) => {
    let sum = 0;
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      sum += p[0] * q[1] - q[0] * p[1];
    }
    return Math.abs(sum) / 2;
  };
  // Sutherland-Hodgman: clip b's triangle by a's three edges.
  for (let i = 0; i < 3 && poly.length; i += 1) {
    const p = triA[i];
    const q = triA[(i + 1) % 3];
    const inside = (pt) => (q[0] - p[0]) * (pt[1] - p[1]) - (q[1] - p[1]) * (pt[0] - p[0]) >= 0;
    const next = [];
    for (let j = 0; j < poly.length; j += 1) {
      const cur = poly[j];
      const prev = poly[(j + poly.length - 1) % poly.length];
      if (inside(cur)) {
        if (!inside(prev)) next.push(intersect(prev, cur, p, q));
        next.push(cur);
      } else if (inside(prev)) {
        next.push(intersect(prev, cur, p, q));
      }
    }
    poly = next;
  }
  return poly.length >= 3 ? area(poly) : 0;
}

function intersect(p1, p2, p3, p4) {
  const d = (p, q) => [q[0] - p[0], q[1] - p[1]];
  const r = d(p1, p2);
  const s = d(p3, p4);
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return p2;
  const t = ((p3[0] - p1[0]) * s[1] - (p3[1] - p1[1]) * s[0]) / den;
  return [p1[0] + t * r[0], p1[1] + t * r[1]];
}

for (const device of DEVICE_LIBRARY.devices.filter((d) => d.status === "live")) {
  const tris = collect(device);
  const buckets = new Map();
  for (const t of tris) {
    for (const key of cells(t)) {
      let bucket = buckets.get(key);
      if (!bucket) buckets.set(key, (bucket = []));
      bucket.push(t);
    }
  }
  const pairs = new Map();
  for (const bucket of buckets.values()) {
    if (bucket.length > 90) continue; // interior cells, not a seam
    for (let i = 0; i < bucket.length; i += 1) {
      for (let j = i + 1; j < bucket.length; j += 1) {
        const a = bucket[i];
        const b = bucket[j];
        if (a.id === b.id) continue;
        const area = triOverlap(a, b);
        if (!area) continue;
        const key = [a.id, b.id].sort().join("~");
        pairs.set(key, (pairs.get(key) ?? 0) + area);
      }
    }
  }
  const loud = [...pairs.entries()]
    .filter(([, area]) => area > 1.2)
    .sort((x, y) => y[1] - x[1])
    .map(([key, area]) => `${key} ${area.toFixed(1)}mm2`);
  console.log(`${device.id.padEnd(16)} ${loud.length ? loud.join("  ") : "clean"}`);
}

await server.close();
