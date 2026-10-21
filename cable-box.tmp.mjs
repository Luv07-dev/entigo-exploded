import fs from "node:fs";
import zlib from "node:zlib";

globalThis.window = {};

function decode(id) {
  const src = fs.readFileSync(`src/mouse/models/${id}.js`, "utf8");
  new Function(src)();
  const m = globalThis.window.EntigoMice[id];
  const buf = zlib.inflateRawSync(Buffer.from(m.data, "base64"));
  const dv = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const bits = m.bits || 16;
  const out = [];
  for (const pt of m.parts) {
    const nv = pt.nv;
    let Q;
    if (bits === 10) {
      const a = new Uint32Array(dv, pt.p[0], nv);
      Q = new Uint16Array(nv * 3);
      for (let j = 0; j < nv; j++) {
        const w = a[j];
        Q[j * 3] = Math.round(((w & 1023) / 1023) * 65535);
        Q[j * 3 + 1] = Math.round((((w >> 10) & 1023) / 1023) * 65535);
        Q[j * 3 + 2] = Math.round((((w >> 20) & 1023) / 1023) * 65535);
      }
    } else Q = new Uint16Array(dv.slice(pt.p[0], pt.p[0] + pt.p[1]));
    const pts = new Float32Array(nv * 3);
    for (let j = 0; j < nv; j++) {
      pts[j * 3] = m.mn[0] + (Q[j * 3] / 65535) * m.sz[0];
      pts[j * 3 + 1] = m.mn[1] + (Q[j * 3 + 1] / 65535) * m.sz[1];
      pts[j * 3 + 2] = m.mn[2] + (Q[j * 3 + 2] / 65535) * m.sz[2];
    }
    out.push({ n: pt.n, g: pt.g, pts });
  }
  return { m, parts: out };
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

for (const id of ["g502", "g203"]) {
  const { m, parts } = decode(id);
  const yaw = m.view ? m.view[0] : 0;
  const pitch = m.view ? m.view[1] : 0;
  const D = m.fitDist || 260;
  const target = m.target || [0, 20, 0];
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const eye = [target[0] + D * cp * Math.sin(yaw), target[1] + D * sp, target[2] + D * cp * Math.cos(yaw)];
  const z = norm([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = norm(cross([0, 1, 0], z));
  const proj = (p) => {
    const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
    const cz = dot(z, v);
    return { nx: dot(x, v) / -cz, ny: 0, depth: -cz };
  };
  const stats = (pred) => {
    let sx = 0, n = 0, lo = 1e9, hi = -1e9;
    for (const part of parts) {
      if (!pred(part)) continue;
      for (let j = 0; j < part.pts.length; j += 3) {
        const p = proj([part.pts[j], part.pts[j + 1], part.pts[j + 2]]);
        if (p.depth <= 1) continue;
        sx += p.nx; n++;
        if (p.nx < lo) lo = p.nx;
        if (p.nx > hi) hi = p.nx;
      }
    }
    return { mean: sx / n, n, lo, hi };
  };
  const body = stats((p) => /shell|base/i.test(p.g) && !/cable/i.test(p.n));
  const cable = stats((p) => /cable|strain|connector|tongue|contacts/i.test(p.n));
  console.log(id, "yaw", yaw, "pitch", pitch, "D", D);
  console.log("  body", JSON.stringify(body));
  console.log("  cable", JSON.stringify(cable));
  // required dx to move the cable's mean onto the body's silhouette centre
  const mid = (body.lo + body.hi) / 2;
  const need = (mid - cable.mean);
  console.log("  cable mean offset", cable.mean.toFixed(4), "body mid", mid.toFixed(4));
  // d nx/dx at the cable's depth
  console.log("  x basis", x.map((v) => v.toFixed(3)).join(","), "=> dx per nx", (1 / (x[0] / D)).toFixed(1));
}
