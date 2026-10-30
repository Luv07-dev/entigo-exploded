/* Final check for candidate magnet placements: 14 directions + clearance. */
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

globalThis.window = globalThis;
eval(readFileSync("src/mouse/models/buds.js", "utf8"));
const model = window.EntigoMice.buds;
const buf = inflateRawSync(Buffer.from(model.data, "base64"));
const dv = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

function vertsOf(pt) {
  const Q = new Uint16Array(dv.slice(pt.p[0], pt.p[0] + pt.p[1]));
  const out = [];
  for (let j = 0; j < pt.nv; j++) {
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
const lidTris = trisOf(model.parts.find((p) => p.n === "Lid"), vertsOf(model.parts.find((p) => p.n === "Lid")));
const magVerts = vertsOf(model.parts.find((p) => p.n === "Lid magnets"));

function hitDist(origin, dir) {
  const [ox, oy, oz] = origin;
  let best = null;
  for (const [a, b, c] of lidTris) {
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
    if (dist > 1e-4 && (best === null || dist < best)) best = dist;
  }
  return best;
}

const dirs = [
  ["up", [0, 1, 0]], ["down", [0, -1, 0]], ["front", [0, 0, 1]], ["back", [0, 0, -1]],
  ["left", [-1, 0, 0]], ["right", [1, 0, 0]],
  ["up-front", [0, 0.7, 0.7]], ["up-back", [0, 0.7, -0.7]],
  ["up-left", [-0.7, 0.7, 0]], ["up-right", [0.7, 0.7, 0]],
  ["up-front-left", [-0.57, 0.57, 0.57]], ["up-front-right", [0.57, 0.57, 0.57]],
  ["front-up-low", [0, 0.25, 0.97]], ["front-low", [0, -0.25, 0.97]],
];

const candidates = [
  [0, 34], [0, 35], [0, 36], [-1, 37], [-2.25, 38],
];
for (const [dy, dz] of candidates) {
  const exp = {};
  let minUpClear = Infinity;
  for (const [name, d] of dirs) exp[name] = 0;
  for (const v of magVerts) {
    const p = [v[0], v[1] + dy, v[2] + dz];
    for (const [name, d] of dirs) {
      if (hitDist(p, d) === null) exp[name] += 1;
    }
    const up = hitDist(p, [0, 1, 0]);
    if (up !== null) minUpClear = Math.min(minUpClear, up);
  }
  const exposed = Object.entries(exp).filter(([, n]) => n > 0);
  const ys = magVerts.map((v) => v[1] + dy), zs = magVerts.map((v) => v[2] + dz);
  console.log(
    `dy=${dy} dz=${dz} bbox y[${Math.min(...ys).toFixed(2)}..${Math.max(...ys).toFixed(2)}] z[${Math.min(...zs).toFixed(2)}..${Math.max(...zs).toFixed(2)}] -> ` +
    (exposed.length ? `EXPOSED: ${exposed.map(([k, n]) => `${k}:${n}`).join(" ")}` : "all 14 directions covered") +
    ` | min upward clearance ${minUpClear === Infinity ? "n/a" : minUpClear.toFixed(2)}`,
  );
}
