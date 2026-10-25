/* Temp: top-down orthographic PNG of a keyboard, for inspecting legend and
   badge placement. Writes kb-top-<id>.png. */
import { inflateRawSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { buildKeyboardLegends, KEYBOARD_LEGENDS } from "./src/mouse/legends.js";
import { buildLogitechDetails } from "./src/mouse/keyboard-details.js";

globalThis.window = globalThis;
const file = process.argv[2] || "g413";
await import(`./src/mouse/models/${file}.js`);
const model = globalThis.EntigoMice[file];
const bin = new Uint8Array(inflateRawSync(Buffer.from(model.data, "base64")));
const dv = bin.buffer, off = bin.byteOffset;

function dec(part) {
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
    pts[j * 3 + a] = model.mn[a] + (Q[j * 3 + a] / 65535) * model.sz[a];
  return { pts, idx };
}
const box = (part) => {
  const { pts } = dec(part);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let j = 0; j < pts.length; j += 3) for (let a = 0; a < 3; a++) {
    mn[a] = Math.min(mn[a], pts[j + a]); mx[a] = Math.max(mx[a], pts[j + a]);
  }
  return { min: mn, max: mx };
};

const groups = [];
const push = (part, col) => {
  const { pts, idx } = dec(part);
  groups.push({ col, pts, idx });
};
for (const p of model.parts) {
  if (/^Keycaps/.test(p.n)) push(p, [0.16, 0.16, 0.17]);
  else if (p.n === "Aluminium top plate") push(p, [0.34, 0.34, 0.35]);
  else if (/^Keycap legends$/.test(p.n)) { /* replaced below */ }
}
const lg = buildKeyboardLegends(KEYBOARD_LEGENDS[file], file);
groups.push({ col: file === "g413" ? [1, 1, 1] : [0.28, 1, 0.42], pts: lg.positions, idx: lg.indices });

const plate = model.parts.find((p) => p.n === "Aluminium top plate");
const b = plate ? box(plate) : null;
if (file === "g413") {
  const d = buildLogitechDetails({
    x: b.max[0] - 10, y: b.max[1] + 0.02, z: b.min[2] + 10, radius: 6.5,
    ledX: b.max[0] - 37.6, ledZ: b.min[2] + 8.7,
  });
  groups.push({ col: [1, 1, 1], pts: d.badge.positions, idx: d.badge.indices });
  groups.push({ col: [0.05, 0.06, 0.06], pts: d.bezels.positions, idx: d.bezels.indices });
  groups.push({ col: [1, 0.15, 0.1], pts: d.lenses.positions, idx: d.lenses.indices });
}

// top-down: x right, z down (front of the board at the bottom)
const caps = model.parts.filter((p) => /^Keycaps/.test(p.n));
const cb = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
for (const p of caps) {
  const q = box(p);
  for (let a = 0; a < 3; a++) { cb.min[a] = Math.min(cb.min[a], q.min[a]); cb.max[a] = Math.max(cb.max[a], q.max[a]); }
}
const pad = 8;
const x0 = Math.min(cb.min[0], b ? b.min[0] : 1e9) - pad, x1 = Math.max(cb.max[0], b ? b.max[0] : -1e9) + pad;
const z0 = Math.min(cb.min[2], b ? b.min[2] : 1e9) - pad, z1 = Math.max(cb.max[2], b ? b.max[2] : -1e9) + pad;
const W = Number(process.argv[3] || 900), H = Math.round((W * (z1 - z0)) / (x1 - x0));
const sx = W / (x1 - x0), sz = H / (z1 - z0);
const zb = new Float64Array(W * H).fill(-1e9);
const img = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) { img[i * 3] = 8; img[i * 3 + 1] = 8; img[i * 3 + 2] = 10; }

for (const g of groups) {
  const { pts, idx, col } = g;
  for (let t = 0; t < idx.length; t += 3) {
    const P = [0, 1, 2].map((k) => {
      const v = idx[t + k];
      return [(pts[v * 3] - x0) * sx, (pts[v * 3 + 2] - z0) * sz, pts[v * 3 + 1]];
    });
    const minx = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0])));
    const maxx = Math.min(W - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
    const miny = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1])));
    const maxy = Math.min(H - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
    if (maxx < minx || maxy < miny) continue;
    const area = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const b0 = ((P[1][0] - x) * (P[2][1] - y) - (P[2][0] - x) * (P[1][1] - y)) / area;
      const b1 = ((P[2][0] - x) * (P[0][1] - y) - (P[0][0] - x) * (P[2][1] - y)) / area;
      if (b0 < 0 || b1 < 0 || 1 - b0 - b1 < 0) continue;
      const z = b0 * P[0][2] + b1 * P[1][2] + (1 - b0 - b1) * P[2][2];
      const i = y * W + x;
      if (z > zb[i] + 0.001) {
        zb[i] = z;
        img[i * 3] = Math.round(col[0] * 255);
        img[i * 3 + 1] = Math.round(col[1] * 255);
        img[i * 3 + 2] = Math.round(col[2] * 255);
      }
    }
  }
}

// PNG
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0;
  Buffer.from(img.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
}
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc = (buf) => {
  let c = -1;
  for (const b2 of buf) c = crcTable[(c ^ b2) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
writeFileSync(`kb-top-${file}.png`, png);
console.log("wrote", `kb-top-${file}.png`, W, H, "x", x0.toFixed(1), x1.toFixed(1), "z", z0.toFixed(1), z1.toFixed(1));
