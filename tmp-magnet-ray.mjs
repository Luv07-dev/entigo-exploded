/* Raycast test: is the shifted lid magnet fully covered by the lid shell?
   For each magnet sample point, cast rays up (+y) and forward (+z) and check
   they hit lid geometry. Search dy/dz shifts for full coverage. Read-only. */
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

globalThis.window = globalThis;
eval(readFileSync("src/mouse/models/buds.js", "utf8"));
const model = window.EntigoMice.buds;
const buf = inflateRawSync(Buffer.from(model.data, "base64"));
const dv = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

function vertsOf(pt) {
  const nv = pt.nv;
  const Q = new Uint16Array(dv.slice(pt.p[0], pt.p[0] + pt.p[1]));
  const out = [];
  for (let j = 0; j < nv; j++) {
    out.push([
      model.mn[0] + (Q[j * 3] / 65535) * model.sz[0],
      model.mn[1] + (Q[j * 3 + 1] / 65535) * model.sz[1],
      model.mn[2] + (Q[j * 3 + 2] / 65535) * model.sz[2],
    ]);
  }
  return out;
}
function trisOf(pt, verts) {
  const ib = new Uint8Array(dv, pt.i[0], pt.i[1]);
  const T = new Uint32Array(pt.nt * 3);
  let max = -1, bp = 0;
  for (let k = 0; k < T.length; k++) {
    let code = 0, sh = 0, b;
    do { b = ib[bp++]; code |= (b & 127) << sh; sh += 7; } while (b & 128);
    const v = max + 1 - code;
    if (v > max) max = v;
    T[k] = v;
  }
  const tris = [];
  for (let k = 0; k < T.length; k += 3) tris.push([verts[T[k]], verts[T[k + 1]], verts[T[k + 2]]]);
  return tris;
}

const lidPt = model.parts.find((p) => p.n === "Lid");
const magPt = model.parts.find((p) => p.n === "Lid magnets");
const lidTris = trisOf(lidPt, vertsOf(lidPt));
const magVerts = vertsOf(magPt);

function hit(origin, dir, tris) {
  const [ox, oy, oz] = origin;
  for (const t of tris) {
    const [a, b, c] = t;
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const px = dir[1] * e2[2] - dir[2] * e2[1];
    const py = dir[2] * e2[0] - dir[0] * e2[2];
    const pz = dir[0] * e2[1] - dir[1] * e2[0];
    const det = e1[0] * px + e1[1] * py + e1[2] * pz;
    if (Math.abs(det) < 1e-9) continue;
    const inv = 1 / det;
    const tx = ox - a[0], ty = oy - a[1], tz = oz - a[2];
    const u = (tx * px + ty * py + tz * pz) * inv;
    if (u < -1e-6 || u > 1 + 1e-6) continue;
    const qx = ty * e1[2] - tz * e1[1];
    const qy = tz * e1[0] - tx * e1[2];
    const qz = tx * e1[1] - ty * e1[0];
    const v = (dir[0] * qx + dir[1] * qy + dir[2] * qz) * inv;
    if (v < -1e-6 || u + v > 1 + 1e-6) continue;
    const dist = (e2[0] * qx + e2[1] * qy + e2[2] * qz) * inv;
    if (dist > 1e-4) return dist;
  }
  return null;
}

// Sample points: magnet vertices plus centre of each face grid.
const dirs = {
  up: [0, 1, 0],
  front: [0, 0, 1],
  back: [0, 0, -1],
  left: [-1, 0, 0],
  right: [1, 0, 0],
};

function coverage(dy, dz) {
  const stats = { up: 0, front: 0, back: 0, left: 0, right: 0, total: magVerts.length };
  for (const v of magVerts) {
    const p = [v[0], v[1] + dy, v[2] + dz];
    for (const [name, d] of Object.entries(dirs)) {
      if (!hit(p, d, lidTris)) stats[name] += 1;
    }
  }
  return stats;
}

// Current shift is dy=0, dz=38. Search nearby.
console.log("current (dy=0, dz=38):", JSON.stringify(coverage(0, 38)));
const results = [];
for (let dz = 30; dz <= 40; dz += 1) {
  for (let dy = -6; dy <= 0; dy += 0.25) {
    const s = coverage(dy, dz);
    const exposed = s.up + s.front + s.left + s.right;
    results.push({ dz, dy, s, exposed });
  }
}
console.log("\nfully covered (exposed=0) per dz, with the smallest |dy|:");
for (let dz = 34; dz <= 40; dz += 1) {
  const ok = results.filter((r) => r.dz === dz && r.exposed === 0);
  if (!ok.length) { console.log(` dz=${dz}: none`); continue; }
  const bestLocal = ok.reduce((a, b) => (Math.abs(a.dy) < Math.abs(b.dy) ? a : b));
  console.log(` dz=${dz}: dy in [${ok[ok.length - 1].dy} .. ${ok[0].dy}] (closest to 0: ${bestLocal.dy})`);
}

// For the best candidate, show magnet bbox and lid profile there.
const best = results[0];
console.log("\nbest bbox:", JSON.stringify({
  min: [magVerts[0][0], Math.min(...magVerts.map((v) => v[1])) + best.dy, Math.min(...magVerts.map((v) => v[2])) + best.dz],
  max: [magVerts[0][0], Math.max(...magVerts.map((v) => v[1])) + best.dy, Math.max(...magVerts.map((v) => v[2])) + best.dz],
}));
