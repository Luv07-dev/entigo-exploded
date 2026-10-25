/* Temp: recover the key layout + legend glyph counts from the scans.
   For each keycap island (a key), find the legend islands over its top face and
   report how many glyph blobs sit on it, plus their footprint — enough to tell
   the real layout (US vs DE) and each key's legend length apart. */
import { inflateRawSync } from "node:zlib";

globalThis.window = globalThis;
const load = async (file) => {
  await import(`./src/mouse/models/${file}.js`);
  return globalThis.EntigoMice[file];
};
const dec = (model, part) => {
  const bin = inflateRawSync(Buffer.from(model.data, "base64"));
  const dv = bin.buffer, off = bin.byteOffset;
  const Q = new Uint16Array(dv, off + part.p[0], part.nv * 3);
  const idx = new Uint32Array(part.nt * 3);
  {
    const ib = new Uint8Array(dv, off + part.i[0], part.i[1]);
    let bp = 0, max = -1;
    for (let k = 0; k < idx.length; k++) {
      let code = 0, sh = 0, b;
      do { b = ib[bp++]; code |= (b & 127) << sh; sh += 7; } while (b & 128);
      const v = max + 1 - code; if (v > max) max = v; idx[k] = v;
    }
  }
  const pts = new Float32Array(part.nv * 3);
  const mn = model.mn, sz = model.sz;
  for (let j = 0; j < part.nv; j++) for (let a = 0; a < 3; a++)
    pts[j * 3 + a] = mn[a] + (Q[j * 3 + a] / 65535) * sz[a];
  return { pts, idx };
};
const weldComponents = (pts, idx) => {
  const key = (i) => `${Math.round(pts[i*3]*50)},${Math.round(pts[i*3+1]*50)},${Math.round(pts[i*3+2]*50)}`;
  const lookup = new Map(), remap = new Uint32Array(pts.length / 3);
  for (let i = 0; i < remap.length; i++) {
    const k = key(i); let w = lookup.get(k);
    if (w == null) { w = lookup.size; lookup.set(k, w); }
    remap[i] = w;
  }
  const parent = new Uint32Array(lookup.size).map((_, i) => i);
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
  for (let t = 0; t < idx.length; t += 3) { uni(remap[idx[t]], remap[idx[t+1]]); uni(remap[idx[t+1]], remap[idx[t+2]]); }
  const groups = new Map();
  for (let i = 0; i < remap.length; i++) {
    const r = find(remap[i]);
    let g = groups.get(r); if (!g) { g = []; groups.set(r, g); }
    g.push(i);
  }
  return [...groups.values()];
};
const bbox = (pts, ids) => {
  const b = { min: [1e9,1e9,1e9], max: [-1e9,-1e9,-1e9] };
  for (const i of ids) for (let a = 0; a < 3; a++) {
    b.min[a] = Math.min(b.min[a], pts[i*3+a]); b.max[a] = Math.max(b.max[a], pts[i*3+a]);
  }
  return b;
};

const survey = async (file, capPat) => {
  const model = await load(file);
  const parts = model.parts;
  const capParts = parts.filter((p) => capPat.test(p.n) && !/legend/i.test(p.n));
  const legendPart = parts.find((p) => /legend/i.test(p.n));
  const caps = [];
  for (const cp of capParts) {
    const { pts, idx } = dec(model, cp);
    for (const isl of weldComponents(pts, idx)) caps.push({ part: cp.n, b: bbox(pts, isl) });
  }
  const { pts: lp, idx: li } = dec(model, legendPart);
  const legs = weldComponents(lp, li).map((isl) => bbox(lp, isl));
  console.log(`\n=== ${file}: ${caps.length} keycaps, ${legs.length} legend islands ===`);
  // rows by cap z-centre
  const zc = caps.map((c) => (c.b.min[2] + c.b.max[2]) / 2).sort((a, b) => a - b);
  const rows = [];
  for (const c of caps) {
    const z = (c.b.min[2] + c.b.max[2]) / 2;
    let r = rows.find((r) => Math.abs(r.z - z) < 7);
    if (!r) { r = { z, caps: [] }; rows.push(r); }
    r.caps.push(c);
  }
  rows.sort((a, b) => a.z - b.z);
  for (const r of rows) {
    r.caps.sort((a, b) => a.b.min[0] - b.b.min[0]);
    const line = r.caps.map((c) => {
      const x0 = c.b.min[0] - 1.2, x1 = c.b.max[0] + 1.2, z0 = c.b.min[2] - 1.2, z1 = c.b.max[2] + 1.2;
      const w = (c.b.max[0] - c.b.min[0]).toFixed(0);
      const n = legs.filter((l) => {
        const lx = (l.min[0]+l.max[0])/2, lz = (l.min[2]+l.max[2])/2;
        return lx > x0 && lx < x1 && lz > z0 && lz < z1 && l.max[1] > c.b.max[1] - 3;
      }).length;
      return `${n}(${w})`;
    }).join(" ");
    console.log(`z=${r.z.toFixed(0).padStart(4)} [${r.caps.length}]: ${line}`);
  }
};

await survey("g413", /^Keycaps/);
await survey("razer", /^Keycaps/);
