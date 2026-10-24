/* Temp: bounding box of the G413's aluminium top plate, in model millimetres. */
globalThis.window = globalThis;
await import("./src/mouse/models/g413.js");
const model = globalThis.EntigoMice.g413;
const pt = model.parts.find((p) => p.n === "Aluminium top plate");
const nv = pt.nv;
const q = new Uint16Array(new Uint8Array(
  // 10-bit path not used by g413 (bits default 16); positions are stored raw.
  model.data ? [] : [],
).buffer);
// Positions are base64-inflated in the browser; here decode via the model's own
// quantised blocks the same way viewer.js does.
const bin = Uint8Array.from(atob(model.data || ""), (c) => c.charCodeAt(0));
const dv = bin.buffer;
const Q = new Uint16Array(dv.slice(pt.p[0], pt.p[0] + pt.p[1]));
const mn = model.mn, sz = model.sz;
let b = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
for (let j = 0; j < nv; j++) for (let a = 0; a < 3; a++) {
  const v = mn[a] + (Q[j * 3 + a] / 65535) * sz[a];
  b.min[a] = Math.min(b.min[a], v); b.max[a] = Math.max(b.max[a], v);
}
console.log("model mn/sz", mn.map((v) => v.toFixed(2)), sz.map((v) => v.toFixed(2)));
console.log("plate box x", b.min[0].toFixed(2), b.max[0].toFixed(2),
            " y", b.min[1].toFixed(2), b.max[1].toFixed(2),
            " z", b.min[2].toFixed(2), b.max[2].toFixed(2));
// Where does the keycap field start? Deepest z of the keycaps tells us how much
// back bezel there is.
const caps = model.parts.find((p) => p.n === "Keycaps");
const Q2 = new Uint16Array(dv.slice(caps.p[0], caps.p[0] + caps.p[1]));
let cmin = [1e9, 1e9, 1e9], cmax = [-1e9, -1e9, -1e9];
for (let j = 0; j < caps.nv; j++) for (let a = 0; a < 3; a++) {
  const v = mn[a] + (Q2[j * 3 + a] / 65535) * sz[a];
  cmin[a] = Math.min(cmin[a], v); cmax[a] = Math.max(cmax[a], v);
}
console.log("keycaps z", cmin[2].toFixed(2), cmax[2].toFixed(2), " x", cmin[0].toFixed(2), cmax[0].toFixed(2));
