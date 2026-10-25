/* Temp: orthographic ASCII render of a keyboard crop, caps + generated legends,
   so the legend placement can be inspected without a browser. */
import { inflateRawSync } from "node:zlib";
import { buildKeyboardLegends, KEYBOARD_LEGENDS } from "./src/mouse/legends.js";

globalThis.window = globalThis;
const load = async (f) => { await import(`./src/mouse/models/${f}.js`); return globalThis.EntigoMice[f]; };
const dec = (m, part) => {
  const bin = inflateRawSync(Buffer.from(m.data, "base64"));
  const dv = bin.buffer, off = bin.byteOffset;
  const Q = new Uint16Array(dv, off + part.p[0], part.nv * 3);
  const ib = new Uint8Array(dv, off + part.i[0], part.i[1]);
  const idx = new Uint32Array(part.nt * 3);
  let bp = 0, max = -1;
  for (let k = 0; k < idx.length; k++) {
    let code = 0, sh = 0, b;
    do { b = ib[bp++]; code |= (b & 127) << sh; sh += 7; } while (b & 128);
    const v = max + 1 - code; if (v > max) max = v; idx[k] = v;
  }
  const pts = new Float32Array(part.nv * 3);
  for (let j = 0; j < part.nv; j++) for (let a = 0; a < 3; a++)
    pts[j * 3 + a] = m.mn[a] + (Q[j * 3 + a] / 65535) * m.sz[a];
  return { pts, idx };
};

const [file, ax, bx, az, bz] = process.argv.slice(2);
const model = await load(file);
const legendMesh = buildKeyboardLegends(KEYBOARD_LEGENDS[file], file);
const tris = [];
for (const cp of model.parts.filter((p) => /^Keycaps/.test(p.n))) {
  const { pts, idx } = dec(model, cp);
  for (let t = 0; t < idx.length; t += 3) {
    const P = [0, 1, 2].map((k) => idx[t + k]);
    tris.push([0, 1, 2].map((k) => [pts[P[k] * 3], pts[P[k] * 3 + 1], pts[P[k] * 3 + 2]]));
  }
}
const lp = legendMesh.positions, li = legendMesh.indices;
for (let t = 0; t < li.length; t += 3) {
  tris.push([0, 1, 2].map((k) => [lp[li[t + k] * 3], lp[li[t + k] * 3 + 1], lp[li[t + k] * 3 + 2]]));
}

const x0 = Number(ax), x1 = Number(bx), z0 = Number(az), z1 = Number(bz);
const pitch = 0.55;
const sp = Math.sin(pitch), cp = Math.cos(pitch);
const sx = (p) => p[0];
const sy = (p) => p[2] * sp - p[1] * cp;
const depth = (p) => p[2] * cp + p[1] * sp;
const W = 260, H = Math.round((W * ((z1 - z0) * sp + 18 * cp)) / (x1 - x0) / 2.1);
const scaleX = W / (x1 - x0);
const scaleY = H / ((z1 - z0) * sp + 18 * cp);
const img = Array.from({ length: H }, () => new Array(W).fill(" "));
const zb = new Float64Array(W * H).fill(-1e9);
const shade = (p0, p1, p2) => {
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  const L = [0.3, 0.8, -0.5];
  const d = Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / l);
  return d;
};
for (const [A, B, C] of tris) {
  const P = [A, B, C].map((p) => [
    (sx(p) - x0) * scaleX,
    (sy(p) - (z0 * sp - 18 * cp)) * scaleY,
    depth(p),
  ]);
  const minx = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0])));
  const maxx = Math.min(W - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
  const miny = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1])));
  const maxy = Math.min(H - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
  if (maxx < 0 || maxy < 0 || minx >= W || miny >= H) continue;
  const area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
  if (Math.abs(area) < 1e-6) continue;
  const d = shade(A, B, C);
  const ch = d > 0.75 ? "#" : d > 0.45 ? "+" : d > 0.25 ? "-" : ".";
  for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
    const b0 = ((P[1][0] - x) * (P[2][1] - y) - (P[2][0] - x) * (P[1][1] - y)) / area;
    const b1 = ((P[2][0] - x) * (P[0][1] - y) - (P[0][0] - x) * (P[2][1] - y)) / area;
    if (b0 < 0 || b1 < 0 || 1 - b0 - b1 < 0) continue;
    const z = b0 * P[0][2] + b1 * P[1][2] + (1 - b0 - b1) * P[2][2];
    const i = y * W + x;
    if (z > zb[i]) { zb[i] = z; img[y][x] = ch; }
  }
}
console.log(img.map((r) => r.join("").replace(/\s+$/, "")).join("\n"));
