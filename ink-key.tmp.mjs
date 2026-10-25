/* Temp: ASCII of the baked legend ink inside one key's footprint. */
import { inflateRawSync } from "node:zlib";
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
const [file, sx, sz, sw] = process.argv.slice(2);
const model = await load(file);
const { pts, idx } = dec(model, model.parts.find((p) => /legend/i.test(p.n)));
const cx = Number(sx), cz = Number(sz), hw = Number(sw) / 2;
const x0 = cx - hw, x1 = cx + hw, z0 = cz - 8.5, z1 = cz + 8.5;
const cw = 0.12, ch = 0.25;
const W = Math.ceil((x1 - x0) / cw), H = Math.ceil((z1 - z0) / ch);
const g = Array.from({ length: H }, () => Array(W).fill(" "));
const inside = (i) => Math.abs(pts[i * 3] - cx) <= hw && Math.abs(pts[i * 3 + 2] - cz) <= 8.5;
for (let t = 0; t < idx.length; t += 3) {
  const ids = [idx[t], idx[t + 1], idx[t + 2]];
  if (!ids.every(inside)) continue;
  const P = ids.map((i) => [pts[i * 3], pts[i * 3 + 2]]);
  const a = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]);
  if (Math.abs(a) < 1e-9) continue;
  const ax = Math.min(...P.map((p) => p[0])), bx = Math.max(...P.map((p) => p[0]));
  const az = Math.min(...P.map((p) => p[1])), bz = Math.max(...P.map((p) => p[1]));
  for (let zz = az; zz <= bz; zz += 0.05) for (let xx = ax; xx <= bx; xx += 0.05) {
    const b0 = ((P[1][0] - xx) * (P[2][1] - zz) - (P[2][0] - xx) * (P[1][1] - zz)) / a;
    const b1 = ((P[2][0] - xx) * (P[0][1] - zz) - (P[0][0] - xx) * (P[2][1] - zz)) / a;
    if (b0 < -0.02 || b1 < -0.02 || 1 - b0 - b1 < -0.02) continue;
    const gx = Math.round((xx - x0) / cw), gz = Math.round((zz - z0) / ch);
    if (gz >= 0 && gz < H && gx >= 0 && gx < W) g[gz][gx] = "#";
  }
}
console.log(`${file} ${cx},${cz}`);
console.log(g.map((r) => r.join("").replace(/\s+$/, "")).join("\n"));
