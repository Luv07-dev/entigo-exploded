/* Temp: rasterise a scanned mouse (built exactly like src/mouse/viewer.js) so the
   cord can be inspected. Writes cord-*.png next to this script. */
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
globalThis.window = globalThis;
const { buildCord } = await import("./src/mouse/cord.js");
const { buildUsbPlug } = await import("./src/mouse/plug.js");

const FILE = process.argv[2] || "g502";
const ID = process.argv[3] || FILE;
const MODE = process.argv[4] || "new"; // "new" (rebuilt cord) or "old" (baked)
const W = 760, H = 420;

/* ---------- model ------------------------------------------------------- */
await import(`./src/mouse/models/${FILE}.js`);
const model = globalThis.EntigoMice[ID];
const raw = atob(model.data);
const ds = new DecompressionStream("deflate-raw");
const dw = ds.writable.getWriter();
dw.write(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
dw.close();
const dv = await new Response(ds.readable).arrayBuffer();

const bits = model.bits || 16;
const mn = model.mn, sz = model.sz;

function unpack(pt) {
  const nv = pt.nv;
  const Q = new Uint16Array(nv * 3);
  if (bits === 10) {
    const a = new Uint32Array(dv, pt.p[0], nv);
    for (let j = 0; j < nv; j++) {
      const w = a[j];
      Q[j * 3] = Math.round((w & 1023) / 1023 * 65535);
      Q[j * 3 + 1] = Math.round(((w >> 10) & 1023) / 1023 * 65535);
      Q[j * 3 + 2] = Math.round(((w >> 20) & 1023) / 1023 * 65535);
    }
  } else {
    Q.set(new Uint16Array(dv.slice(pt.p[0], pt.p[0] + pt.p[1])));
  }
  // positions in model millimetres
  const pos = new Float32Array(nv * 3);
  for (let j = 0; j < nv; j++) {
    pos[j * 3] = mn[0] + Q[j * 3] / 65535 * sz[0];
    pos[j * 3 + 1] = mn[1] + Q[j * 3 + 1] / 65535 * sz[1];
    pos[j * 3 + 2] = mn[2] + Q[j * 3 + 2] / 65535 * sz[2];
  }
  // normals (octahedral, 2 x int8)
  const nb = new Int8Array(dv, pt.q[0], nv * 2);
  const nor = new Float32Array(nv * 3);
  for (let j = 0; j < nv; j++) {
    let u = nb[j * 2] / 127, w = nb[j * 2 + 1] / 127;
    let z = 1 - Math.abs(u) - Math.abs(w);
    let x = u, y = w;
    if (z < 0) {
      x = (1 - Math.abs(w)) * (u >= 0 ? 1 : -1);
      y = (1 - Math.abs(u)) * (w >= 0 ? 1 : -1);
    }
    const l = Math.hypot(x, y, z) || 1;
    nor[j * 3] = x / l; nor[j * 3 + 1] = y / l; nor[j * 3 + 2] = z / l;
  }
  // indices (varint delta)
  const ib = new Uint8Array(dv, pt.i[0], pt.i[1]);
  const idx = new Uint32Array(pt.nt * 3);
  let max = -1, bp = 0;
  for (let k = 0; k < idx.length; k++) {
    let code = 0, sh = 0, b;
    do { b = ib[bp++]; code |= (b & 127) << sh; sh += 7; } while (b & 128);
    const v = max + 1 - code;
    if (v > max) max = v;
    idx[k] = v;
  }
  // bounding box
  const box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
  for (let j = 0; j < nv; j++) for (let a = 0; a < 3; a++) {
    const v = pos[j * 3 + a];
    if (v < box.min[a]) box.min[a] = v;
    if (v > box.max[a]) box.max[a] = v;
  }
  return { pos, nor, idx, box, nv };
}

const parts = model.parts.map((pt) => {
  const m = unpack(pt);
  return { name: pt.n, pos: m.pos, nor: m.nor, idx: m.idx, box: m.box, mat: pt.mat };
});

/* ---------- the same upgrades the viewer applies ------------------------- */
const byName = (n) => parts.find((p) => p.name === n);
function upgrade() {
  const centreX = mn[0] + sz[0] / 2;
  const shell = byName("USB-A connector shell");
  const tongue = byName("USB-A tongue");
  const contacts = byName("USB-A gold contacts");
  if (shell && tongue && contacts && shell.box) {
    const plug = buildUsbPlug({ mouthZ: shell.box.min[2], bottomY: shell.box.min[1], centerX: centreX });
    for (const [p, mesh, mat] of [
      [shell, plug.shell, { c: [0.62, 0.64, 0.68], m: 1, r: 0.42, cc: 0 }],
      [tongue, plug.tongue, { c: [0.05, 0.055, 0.062], m: 0, r: 0.55, cc: 0.12 }],
      [contacts, plug.contacts, { c: [0.788, 0.647, 0.345], m: 1, r: 0.25, cc: 0 }],
    ]) {
      p.pos = mesh.positions; p.nor = mesh.normals; p.idx = mesh.indices;
      p.mat = mat;
      // the box stays: _upgradeCord reads the baked shell's box for the plug end.
    }
  }
  const boot = byName("Cable strain relief");
  const over = byName("USB-A plug overmold");
  const cable = byName("Braided cable") || byName("USB cable");
  if (!boot || !shell || !over || !boot.box || !shell.box || !over.box) return;
  const cord = buildCord({ bootBox: boot.box, shellBox: shell.box, overmoldBox: over.box, centreX });
  boot.pos = cord.boot.positions; boot.nor = cord.boot.normals; boot.idx = cord.boot.indices;
  boot.mat = { c: [0.024, 0.024, 0.027], m: 0, r: 0.72, cc: 0.05 }; boot.box = null;
  over.pos = cord.overmold.positions; over.nor = cord.overmold.normals; over.idx = cord.overmold.indices;
  over.mat = { c: [0.028, 0.029, 0.034], m: 0, r: 0.6, cc: 0.12 }; over.box = null;
  if (cable) {
    cable.pos = cord.cable.positions; cable.nor = cord.cable.normals; cable.idx = cord.cable.indices;
    cable.mat = { c: [0.02, 0.02, 0.023], m: 0, r: 0.78, cc: 0 }; cable.box = null;
  }
  console.log("cord rebuilt:", {
    boot: cord.bounds.boot, over: cord.bounds.overmold, plug: cord.bounds.plug,
  });
}
if (MODE === "new") upgrade();
else console.log("baked cord kept (old look)");

/* ---------- camera (mirrors viewer._vp) ---------------------------------- */
const yaw = process.env.YAW ? Number(process.env.YAW) : model.view ? model.view[0] : -0.62;
const pitch = process.env.PITCH ? Number(process.env.PITCH) : model.view ? model.view[1] : 0.42;
const dist = process.env.DIST ? Number(process.env.DIST) : model.fitDist || 260;
const target = process.env.TGT
  ? process.env.TGT.split(",").map(Number)
  : model.target || [0, 20, 0];
const only = process.env.PARTS ? new Set(process.env.PARTS.split("|")) : null;
const fov = (28 * Math.PI) / 180;
const cp = Math.cos(pitch), sp = Math.sin(pitch);
const cam = [target[0] + dist * cp * Math.sin(yaw), target[1] + dist * sp, target[2] + dist * cp * Math.cos(yaw)];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const fwd = norm(sub(target, cam));
const right = norm(cross(fwd, [0, 1, 0]));
const up = cross(right, fwd);
const tanH = Math.tan(fov / 2), aspect = W / H;
const project = (p) => {
  const d = sub(p, cam);
  const x = dot(d, right), y = dot(d, up), z = dot(d, fwd);
  if (z <= 1) return null;
  return [ (x / (z * tanH * aspect) * 0.5 + 0.5) * W, (0.5 - y / (z * tanH) * 0.5) * H, z ];
};

/* ---------- rasterise ---------------------------------------------------- */
const col = new Float32Array(W * H * 3);
const zbuf = new Float32Array(W * H).fill(Infinity);
const idbuf = new Int32Array(W * H).fill(-1);
const idMap = new Map();
let nextId = 0;
for (let i = 0; i < W * H; i++) { col[i * 3] = 0.045; col[i * 3 + 1] = 0.047; col[i * 3 + 2] = 0.055; }

const lights = [
  { d: norm([0.1, 1, 0.35]), c: [0.9, 0.92, 1.0] },
  { d: norm([-0.9, 0.35, 0.4]), c: [0.5, 0.5, 0.6] },
  { d: norm([0.95, 0.2, -0.3]), c: [0.45, 0.5, 0.62] },
];

function shade(N, V, m) {
  const c = m.c, rough = Math.max(0.05, m.r), metal = m.m;
  let r = c[0] * (0.16 + 0.12 * (N[1] * 0.5 + 0.5));
  let g = c[1] * (0.16 + 0.12 * (N[1] * 0.5 + 0.5));
  let b = c[2] * (0.18 + 0.13 * (N[1] * 0.5 + 0.5));
  for (const L of lights) {
    const ndl = Math.max(0, dot(N, L.d));
    const hv = norm([L.d[0] + V[0], L.d[1] + V[1], L.d[2] + V[2]]);
    const spec = Math.pow(Math.max(0, dot(N, hv)), 4 / (rough * rough * 16)) * (1 - rough) * (0.35 + metal);
    const diff = ndl * (1 - metal) * 0.85;
    r += (c[0] * diff + spec) * L.c[0];
    g += (c[1] * diff + spec) * L.c[1];
    b += (c[2] * diff + spec) * L.c[2];
  }
  const fres = Math.pow(1 - Math.max(0, dot(N, V)), 5);
  r += fres * 0.18; g += fres * 0.18; b += fres * 0.2;
  const tone = (v) => Math.pow(Math.min(1, v * 1.25), 1 / 2.2);
  return [tone(r), tone(g), tone(b)];
}

let tris = 0;
for (const p of parts) {
  if (only && !only.has(p.name)) continue;
  const m = p.mat || { c: [0.5, 0.5, 0.55], m: 0, r: 0.6, cc: 0 };
  for (let t = 0; t < p.idx.length; t += 3) {
    const ia = p.idx[t] * 3, ib = p.idx[t + 1] * 3, ic = p.idx[t + 2] * 3;
    const A = [p.pos[ia], p.pos[ia + 1], p.pos[ia + 2]];
    const B = [p.pos[ib], p.pos[ib + 1], p.pos[ib + 2]];
    const C = [p.pos[ic], p.pos[ic + 1], p.pos[ic + 2]];
    const sa = project(A), sb = project(B), sc = project(C);
    if (!sa || !sb || !sc) continue;
    const n = norm(cross(sub(B, A), sub(C, A)));
    const V = norm(sub(cam, [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3]));
    const sh = shade(dot(n, V) < 0 ? [-n[0], -n[1], -n[2]] : n, V, m);
    const x0 = Math.max(0, Math.floor(Math.min(sa[0], sb[0], sc[0])));
    const x1 = Math.min(W - 1, Math.ceil(Math.max(sa[0], sb[0], sc[0])));
    const y0 = Math.max(0, Math.floor(Math.min(sa[1], sb[1], sc[1])));
    const y1 = Math.min(H - 1, Math.ceil(Math.max(sa[1], sb[1], sc[1])));
    if (x1 < x0 || y1 < y0) continue;
    const area = (sb[0] - sa[0]) * (sc[1] - sa[1]) - (sc[0] - sa[0]) * (sb[1] - sa[1]);
    if (Math.abs(area) < 1e-9) continue;
    tris++;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        let w0 = ((sb[0] - sa[0]) * (py - sa[1]) - (px - sa[0]) * (sb[1] - sa[1])) / area;
        let w1 = ((px - sa[0]) * (sc[1] - sa[1]) - (sc[0] - sa[0]) * (py - sa[1])) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
        const z = w0 * sa[2] + w1 * sb[2] + w2 * sc[2];
        const o = y * W + x;
        if (z >= zbuf[o]) continue;
        zbuf[o] = z;
        if (!idMap.has(p.name)) idMap.set(p.name, nextId++);
        idbuf[o] = idMap.get(p.name);
        col[o * 3] = sh[0]; col[o * 3 + 1] = sh[1]; col[o * 3 + 2] = sh[2];
      }
    }
  }
}

/* ---------- png ---------------------------------------------------------- */
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
const rows = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) {
  rows[y * (W * 3 + 1)] = 0;
  for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 3;
    rows[y * (W * 3 + 1) + 1 + x * 3] = Math.round(col[o] * 255);
    rows[y * (W * 3 + 1) + 2 + x * 3] = Math.round(col[o + 1] * 255);
    rows[y * (W * 3 + 1) + 3 + x * 3] = Math.round(col[o + 2] * 255);
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(rows)),
  chunk("IEND", Buffer.alloc(0)),
]);
const out = `cord-${ID}-${MODE}.png`;
writeFileSync(out, png);
console.log(`wrote ${out}  (${tris} triangles drawn)`);

/* ---------- ascii preview (read_files will not show a png here) ---------- */
const AW = Number(process.env.AW) || 150;
const AH = Number(process.env.AH) || 42;
const ramp = process.env.IDS ? "123456789abcdefghijklmnop" : " .:-=+*#%@";
const cw = W / AW, ch = H / AH;
const lines = [];
for (let cy = 0; cy < AH; cy++) {
  let line = "";
  for (let cx = 0; cx < AW; cx++) {
    let sum = 0, n = 0, hit = 0;
    for (let y = Math.floor(cy * ch); y < Math.min(H, (cy + 1) * ch); y += 1) {
      for (let x = Math.floor(cx * cw); x < Math.min(W, (cx + 1) * cw); x += 1) {
        const o = (y * W + x) * 3;
        const lum = col[o] * 0.3 + col[o + 1] * 0.6 + col[o + 2] * 0.1;
        sum += lum; n += 1;
        if (zbuf[y * W + x] < Infinity) hit += 1;
      }
    }
    if (!n || !hit) { line += " "; continue; }
    if (process.env.IDS) {
      // most common part id in the cell, so overlaps read as whichever is nearest
      const tally = new Map();
      for (let y = Math.floor(cy * ch); y < Math.min(H, (cy + 1) * ch); y += 1) {
        for (let x = Math.floor(cx * cw); x < Math.min(W, (cx + 1) * cw); x += 1) {
          const id = idbuf[y * W + x];
          if (id < 0) continue;
          tally.set(id, (tally.get(id) || 0) + 1);
        }
      }
      let best = -1, bestN = -1;
      for (const [id, n2] of tally) if (n2 > bestN) { best = id; bestN = n2; }
      line += best < 0 ? " " : ramp[best % ramp.length];
      continue;
    }
    const v = sum / n;
    line += ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(v * (ramp.length - 1))))];
  }
  lines.push(line);
}
console.log(lines.join("\n"));
if (process.env.IDS) {
  console.log("\nlegend:");
  for (const [name, id] of [...idMap].sort((a, b) => a[1] - b[1])) console.log(`  ${ramp[id % ramp.length]}  ${name}`);
}
