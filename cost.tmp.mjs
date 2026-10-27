/* Temp: vertex / triangle budget for every procedural device, so geometry
   changes can be priced before and after. */
const mod = await import("./src/lib/devices.ts");
const raw = mod.getAllDevices?.() ?? mod.DEVICES ?? mod.devices ?? mod.DEVICE_LIBRARY?.devices ?? [];
const list = Array.isArray(raw) ? raw : Object.values(raw);
const { buildPart } = await import("./src/three/build-part.ts");

let grandV = 0;
let grandT = 0;
for (const d of list ?? []) {
  if (d.model) {
    console.log(`${d.id.padEnd(26)} (scanned model — skipped)`);
    continue;
  }
  let v = 0;
  let t = 0;
  for (const part of d.parts) {
    const g = buildPart(part, d);
    g.traverse((o) => {
      const geo = o.geometry;
      if (!geo?.attributes?.position) return;
      const n = geo.attributes.position.count;
      v += n;
      t += geo.index ? geo.index.count / 3 : n / 3;
    });
  }
  grandV += v;
  grandT += t;
  console.log(`${d.id.padEnd(26)} verts=${String(v).padStart(7)}  tris=${String(t).padStart(7)}`);
}
console.log(`\nTOTAL verts=${grandV}  tris=${grandT}`);
