import { DEVICE_LIBRARY, getDevice } from "@/lib/devices";
import { buildPart } from "@/three/build-part";

const only = process.argv[2];
let bad = 0;

for (const d of DEVICE_LIBRARY.devices) {
  if (d.status !== "live") continue;
  if (only && d.id !== only) continue;
  const device = getDevice(d.id);
  for (const part of device.parts) {
    let group;
    try {
      group = buildPart(part, device);
    } catch (error) {
      console.log(`BUILD FAIL ${device.id}/${part.id}: ${error && error.message}`);
      bad += 1;
      continue;
    }
    let meshes = 0;
    let tris = 0;
    let nanPos = 0;
    let degen = 0;
    let badNormal = 0;
    let inverted = 0;
    group.traverse((node) => {
      if (!node.isMesh) return;
      meshes += 1;
      const geo = node.geometry;
      const pos = geo.getAttribute("position");
      const nor = geo.getAttribute("normal");
      if (!pos) return;
      const index = geo.getIndex();
      // Vertices, not index entries: an indexed BoxGeometry has 24 vertices and
      // 36 index slots, so walking index.count would read off the end of the
      // position array and report every vertex as NaN.
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) nanPos += 1;
      }
      if (!nor) return;
      for (let i = 0; i < nor.count; i += 1) {
        const nx = nor.getX(i);
        const ny = nor.getY(i);
        const nz = nor.getZ(i);
        const len = Math.hypot(nx, ny, nz);
        if (!Number.isFinite(len) || len < 0.5 || len > 1.5) badNormal += 1;
      }
      const slots = index ? index.count : pos.count;
      for (let i = 0; i + 2 < slots; i += 3) {
        const a = index ? index.getX(i) : i;
        const b = index ? index.getX(i + 1) : i + 1;
        const c = index ? index.getX(i + 2) : i + 2;
        tris += 1;
        const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
        const bx = pos.getX(b), by = pos.getY(b), bz = pos.getZ(b);
        const cx = pos.getX(c), cy = pos.getY(c), cz = pos.getZ(c);
        const ux = bx - ax, uy = by - ay, uz = bz - az;
        const vx = cx - ax, vy = cy - ay, vz = cz - az;
        const fx = uy * vz - uz * vy;
        const fy = uz * vx - ux * vz;
        const fz = ux * vy - uy * vx;
        const area = Math.hypot(fx, fy, fz);
        if (area < 1e-9) {
          degen += 1;
          continue;
        }
        // Winding vs the stored normal: a flipped face renders black.
        const nx = nor.getX(a), ny = nor.getY(a), nz = nor.getZ(a);
        if (fx * nx + fy * ny + fz * nz < 0) inverted += 1;
      }
    });
    const flags = [];
    if (nanPos) flags.push(`NaN verts ${nanPos}`);
    if (badNormal) flags.push(`bad normals ${badNormal}`);
    if (inverted) flags.push(`flipped faces ${inverted}/${tris}`);
    if (degen) flags.push(`degenerate ${degen}/${tris}`);
    if (meshes === 0) flags.push("NO MESH");
    if (flags.length) {
      bad += 1;
      console.log(`${device.id.padEnd(20)} ${part.id.padEnd(20)} ${flags.join(" · ")}`);
    }
  }
}
console.log(bad ? `\n${bad} part(s) with findings` : "\nall parts clean");
