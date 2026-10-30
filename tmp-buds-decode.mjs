/* Decode the buds scan and print bounding boxes (model mm) for the parts that
   matter for the lid magnet / wordmark questions. Read-only diagnostic. */
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

globalThis.window = globalThis;
const src = readFileSync("src/mouse/models/buds.js", "utf8");
eval(src);
const model = window.EntigoMice.buds;

const b64 = model.data;
const buf = inflateRawSync(Buffer.from(b64, "base64"));
const dv = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const bits = model.bits, L = (1 << bits) - 1;

function decode(pt) {
  const nv = pt.nv;
  const Q = new Uint16Array(dv.slice(pt.p[0], pt.p[0] + pt.p[1]));
  const out = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
  for (let j = 0; j < nv; j++) {
    for (let k = 0; k < 3; k++) {
      const v = model.mn[k] + (Q[j * 3 + k] / 65535) * model.sz[k];
      if (v < out.min[k]) out.min[k] = v;
      if (v > out.max[k]) out.max[k] = v;
    }
  }
  return out;
}

const shift = [0, 0, 38]; // SCAN_PART_SHIFTS for buds
const names = model.parts.map((p) => p.n);
console.log("model size", model.size, "mn", model.mn, "sz", model.sz);
for (const pt of model.parts) {
  if (!names.includes(pt.n)) continue;
  const b = decode(pt);
  const s = pt.n === "Lid magnets" ? shift : [0, 0, 0];
  const f = (n) => n.map((x) => x.toFixed(2)).join(", ");
  console.log(
    `${pt.n.padEnd(22)} min(${f(b.min.map((v, k) => v + s[k]))})  max(${f(b.max.map((v, k) => v + s[k]))})  off(${pt.off})`,
  );
}

// Where does the magnet sit relative to the lid's own surface?
const lid = decode(model.parts.find((p) => p.n === "Lid"));
const mag = decode(model.parts.find((p) => p.n === "Lid magnets"));
const magS = { min: mag.min.map((v, k) => v + shift[k]), max: mag.max.map((v, k) => v + shift[k]) };

// Collect lid vertices whose x/z falls inside the magnet footprint (both with
// and without the shift), and report their y span there.
function lidSurfaceAt(foot) {
  const pt = model.parts.find((p) => p.n === "Lid");
  const Q = new Uint16Array(dv.slice(pt.p[0], pt.p[0] + pt.p[1]));
  const ys = [];
  for (let j = 0; j < pt.nv; j++) {
    const x = model.mn[0] + (Q[j * 3] / 65535) * model.sz[0];
    const y = model.mn[1] + (Q[j * 3 + 1] / 65535) * model.sz[1];
    const z = model.mn[2] + (Q[j * 3 + 2] / 65535) * model.sz[2];
    if (x >= foot.min[0] - 1 && x <= foot.max[0] + 1 && z >= foot.min[2] - 1 && z <= foot.max[2] + 1) ys.push(y);
  }
  ys.sort((a, b) => a - b);
  return ys.length
    ? `n=${ys.length} y from ${ys[0].toFixed(2)} to ${ys[ys.length - 1].toFixed(2)}`
    : "no lid vertices in footprint";
}
console.log("\n--- all parts ---");
for (const pt of model.parts) {
  const b = decode(pt);
  const f = (n) => n.map((x) => x.toFixed(2)).join(", ");
  console.log(`${pt.n.padEnd(34)} min(${f(b.min)})  max(${f(b.max)})`);
}
// Lid shell profile along z, over the magnet's x band: outer (top) and inner y.
const lidPt = model.parts.find((p) => p.n === "Lid");
const lidQ = new Uint16Array(dv.slice(lidPt.p[0], lidPt.p[0] + lidPt.p[1]));
const lidVerts = [];
for (let j = 0; j < lidPt.nv; j++) {
  lidVerts.push([
    model.mn[0] + (lidQ[j * 3] / 65535) * model.sz[0],
    model.mn[1] + (lidQ[j * 3 + 1] / 65535) * model.sz[1],
    model.mn[2] + (lidQ[j * 3 + 2] / 65535) * model.sz[2],
  ]);
}
console.log("\nlid y-range per z bucket, x in [-11,11]:");
for (let z0 = 14; z0 <= 25; z0 += 1) {
  const ys = lidVerts.filter((v) => Math.abs(v[0]) <= 11 && v[2] >= z0 && v[2] < z0 + 1).map((v) => v[1]);
  if (!ys.length) continue;
  ys.sort((a, b) => a - b);
  console.log(` z ${z0}..${z0 + 1}: y ${ys[0].toFixed(2)} .. ${ys[ys.length - 1].toFixed(2)}  (n=${ys.length})`);
}
console.log("\nmagnet y 24.82..25.82, z 19.5..22.5 (after +38 shift)");

// Any steel-like block in the base's front wall (the case-side latch)?
for (const nm of ["Case base", "Earbud holder"]) {
  const pt = model.parts.find((p) => p.n === nm);
  const Q = new Uint16Array(dv.slice(pt.p[0], pt.p[0] + pt.p[1]));
  let minY = 1e9, maxY = -1e9, cnt = 0;
  for (let j = 0; j < pt.nv; j++) {
    const x = model.mn[0] + (Q[j * 3] / 65535) * model.sz[0];
    const y = model.mn[1] + (Q[j * 3 + 1] / 65535) * model.sz[1];
    const z = model.mn[2] + (Q[j * 3 + 2] / 65535) * model.sz[2];
    if (Math.abs(x) <= 11 && z >= 18 && z <= 25 && y >= 12) {
      cnt++; minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
  console.log(`${nm} front-top region (|x|<=11, z 18..25, y>=12): n=${cnt} y ${minY.toFixed(2)}..${maxY.toFixed(2)}`);
}
