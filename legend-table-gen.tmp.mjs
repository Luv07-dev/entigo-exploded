/* Temp: rebuild the label tables from the scans, using the baked legend ink's
   own centre for every key (not the cap's centre), plus its printed height. */
import { inflateRawSync } from "node:zlib";

globalThis.window = globalThis;

const G413 = [
  ["ESC", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "DRUCK", "ROLLEN", "PAUSE"],
  ["^", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "ß", "´", "⌫", "INS", "HOME", "PGUP", "NUM", "/", "*", "-"],
  ["⇥", "Q", "W", "E", "R", "T", "Z", "U", "I", "O", "P", "Ü", "+", "DEL", "END", "PGDN", "7", "8", "9"],
  ["↵", "+"],
  ["CAPS", "A", "S", "D", "F", "G", "H", "J", "K", "L", "Ö", "Ä", "#", "4", "5", "6"],
  ["⇧", "<", "Y", "X", "C", "V", "B", "N", "M", ",", ".", "-", "⇧", "↑", "1", "2", "3"],
  ["↵"],
  ["STRG", "WIN", "ALT", "", "ALTGR", "FN", "≡", "STRG", "←", "↓", "→", "0", "."],
];

const RAZER = [
  ["ESC", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "BACKSPACE"],
  ["TAB", "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"],
  ["CAPS", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "ENTER"],
  ["SHIFT", "Z", "X", "C", "V", "B", "N", "M", ",", ".", "/", "SHIFT"],
  ["CTRL", "WIN", "ALT", "", "ALT", "FN", "≡", "CTRL"],
];

const load = async (f) => { await import(`./src/mouse/models/${f}.js`); return globalThis.EntigoMice[f]; };
const dec = (m, part) => {
  const bin = inflateRawSync(Buffer.from(m.data, "base64"));
  const dv = bin.buffer, off = bin.byteOffset;
  const Q = new Uint16Array(dv, off + part.p[0], part.nv * 3);
  const idx = new Uint32Array(part.nt * 3);
  const ib = new Uint8Array(dv, off + part.i[0], part.i[1]);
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
const weld = (pts, idx) => {
  const key = (i) => `${Math.round(pts[i * 3] * 50)},${Math.round(pts[i * 3 + 1] * 50)},${Math.round(pts[i * 3 + 2] * 50)}`;
  const lookup = new Map(), remap = new Uint32Array(pts.length / 3);
  for (let i = 0; i < remap.length; i++) {
    const k = key(i); let w = lookup.get(k);
    if (w == null) { w = lookup.size; lookup.set(k, w); }
    remap[i] = w;
  }
  const par = new Uint32Array(lookup.size).map((_, i) => i);
  const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a; };
  for (let t = 0; t < idx.length; t += 3) { uni(remap[idx[t]], remap[idx[t + 1]]); uni(remap[idx[t + 1]], remap[idx[t + 2]]); }
  const g = new Map();
  for (let i = 0; i < remap.length; i++) { const r = find(remap[i]); let a = g.get(r); if (!a) { a = []; g.set(r, a); } a.push(i); }
  return [...g.values()];
};

const rowsFor = async (file, labels) => {
  const model = await load(file);
  const ink = dec(model, model.parts.find((p) => /legend/i.test(p.n))).pts;
  const caps = [];
  for (const cp of model.parts.filter((p) => /^Keycaps/.test(p.n))) {
    const { pts, idx } = dec(model, cp);
    for (const ids of weld(pts, idx)) {
      let x0 = 1e9, x1 = -1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const i of ids) {
        x0 = Math.min(x0, pts[i * 3]); x1 = Math.max(x1, pts[i * 3]);
        y1 = Math.max(y1, pts[i * 3 + 1]);
        z0 = Math.min(z0, pts[i * 3 + 2]); z1 = Math.max(z1, pts[i * 3 + 2]);
      }
      caps.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, top: y1 });
    }
  }
  caps.sort((a, b) => a.z - b.z || a.x - b.x);
  const rows = [];
  for (const c of caps) {
    let row = rows.find((r) => Math.abs(r.z - c.z) < 5.5);
    if (!row) { row = { z: c.z, caps: [] }; rows.push(row); }
    row.caps.push(c);
  }
  rows.sort((a, b) => a.z - b.z);
  console.log(`const ${file.toUpperCase()} = [`);
  rows.forEach((row, i) => {
    row.caps.sort((a, b) => a.x - b.x);
    // One offset per row, not per key: the print sits a little above the cap's
    // centre on every key of a row, and a stray neighbour's ink must not drag a
    // single letter sideways.
    const dxs = [], dzs = [];
    for (const c of row.caps) {
      let ix0 = 1e9, ix1 = -1e9, iz0 = 1e9, iz1 = -1e9;
      for (let k = 0; k < ink.length; k += 3) {
        if (Math.abs(ink[k] - c.x) > c.w / 2 - 1.5 || Math.abs(ink[k + 2] - c.z) > c.d / 2 - 1.5) continue;
        ix0 = Math.min(ix0, ink[k]); ix1 = Math.max(ix1, ink[k]);
        iz0 = Math.min(iz0, ink[k + 2]); iz1 = Math.max(iz1, ink[k + 2]);
      }
      if (ix0 < 1e8) { dxs.push((ix0 + ix1) / 2 - c.x); dzs.push((iz0 + iz1) / 2 - c.z); }
    }
    const med = (a) => a.slice().sort((p, q) => p - q)[Math.floor(a.length / 2)] || 0;
    const dx = med(dxs), dz = med(dzs);
    const cells = row.caps.map((c, j) => {
      const text = labels[i]?.[j] ?? "?";
      // The ink that belongs to this cap: its own footprint, inset a little so
      // no neighbour's letters can leak in.
      let ix0 = 1e9, ix1 = -1e9, iz0 = 1e9, iz1 = -1e9, plane = -1e9;
      for (let k = 0; k < ink.length; k += 3) {
        if (Math.abs(ink[k] - c.x) > c.w / 2 - 1.5 || Math.abs(ink[k + 2] - c.z) > c.d / 2 - 1.5) continue;
        ix0 = Math.min(ix0, ink[k]); ix1 = Math.max(ix1, ink[k]);
        iz0 = Math.min(iz0, ink[k + 2]); iz1 = Math.max(iz1, ink[k + 2]);
        plane = Math.max(plane, ink[k + 1]);
      }
      const ok = ix0 < 1e8;
      const cx = c.x + dx;
      const cz = c.z + dz;
      const y = ok ? plane : c.top - 0.55;
      return `[${cx.toFixed(1)},${cz.toFixed(1)},${c.w.toFixed(1)},${y.toFixed(2)},${text === "" ? "null" : JSON.stringify(text)}]`;
    });
    console.log("  [" + cells.join(",") + "],");
  });
  console.log("];");
};

await rowsFor("g413", G413);
await rowsFor("razer", RAZER);
