globalThis.window = globalThis;
const { buildCord } = await import("./src/mouse/cord.js");
const f = (v) => v.toFixed(2).padStart(8);
const show = (n, b) => console.log(`${n.padEnd(24)} x ${f(b.min[0])}..${f(b.max[0])}  y ${f(b.min[1])}..${f(b.max[1])}  z ${f(b.min[2])}..${f(b.max[2])}`);

async function load(file, id) {
  await import(`./src/mouse/models/${file}.js`);
  const model = globalThis.EntigoMice[id];
  const raw = atob(model.data);
  const ds = new DecompressionStream("deflate-raw");
  const w = ds.writable.getWriter();
  w.write(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
  w.close();
  return { model, dv: await new Response(ds.readable).arrayBuffer() };
}

function boxOf(model, dv, pt) {
  const bits = model.bits || 16;
  const { mn, sz } = model;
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
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let j = 0; j < nv; j++) {
    const qx = Q[j * 3], qy = Q[j * 3 + 1], qz = Q[j * 3 + 2];
    if (qx < x0) x0 = qx; if (qx > x1) x1 = qx;
    if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
    if (qz < z0) z0 = qz; if (qz > z1) z1 = qz;
  }
  return {
    min: [mn[0] + x0 / 65535 * sz[0], mn[1] + y0 / 65535 * sz[1], mn[2] + z0 / 65535 * sz[2]],
    max: [mn[0] + x1 / 65535 * sz[0], mn[1] + y1 / 65535 * sz[1], mn[2] + z1 / 65535 * sz[2]],
  };
}

for (const [file, id] of [["g502", "g502"], ["g203", "g203"], ["magic", "magic"], ["mxv", "mxv"]]) {
  const { model, dv } = await load(file, id);
  console.log(`\n===== ${id} ===== mn ${model.mn.map((v) => v.toFixed(1))} sz ${model.sz.map((v) => v.toFixed(1))} view ${model.view} fitDist ${model.fitDist}`);
  const centreX = model.mn[0] + model.sz[0] / 2;
  const boxes = {};
  for (const pt of model.parts) boxes[pt.n] = boxOf(model, dv, pt);
  for (const n of Object.keys(boxes)) if (/shell|cable|plug|overmold|strain|cord|button|scroll|board|base/i.test(n)) show(n, boxes[n]);
  const boot = boxes["Cable strain relief"], shell = boxes["USB-A connector shell"], over = boxes["USB-A plug overmold"];
  const cable = boxes["Braided cable"] || boxes["USB cable"];
  if (!boot || !shell || !over) {
    console.log(`missing parts: boot ${!!boot} shell ${!!shell} over ${!!over}`);
    continue;
  }
  const cord = buildCord({ bootBox: boot, shellBox: shell, overmoldBox: over, centreX });
  console.log(`BOOT     z ${f(cord.bounds.boot.z0)}..${f(cord.bounds.boot.z1)}  y ${f(cord.bounds.boot.y)}`);
  console.log(`OVERMOLD z ${f(cord.bounds.overmold.z0)}..${f(cord.bounds.overmold.z1)}  y ${f(cord.bounds.overmold.y)}`);
  console.log(`PLUG     z ${f(cord.bounds.plug.z0)}..${f(cord.bounds.plug.z1)}  y ${f(cord.bounds.plug.y)}`);
  if (cable) console.log(`BAKED cable ${(cable.max[0] - cable.min[0]).toFixed(2)} x ${(cable.max[1] - cable.min[1]).toFixed(2)} mm, centreX off ${((cable.min[0] + cable.max[0]) / 2 - centreX).toFixed(2)}, z ${f(cable.min[2])}..${f(cable.max[2])}`);
  console.log(`boot centreX off ${((boot.min[0] + boot.max[0]) / 2 - centreX).toFixed(2)}, shell centreX off ${((shell.min[0] + shell.max[0]) / 2 - centreX).toFixed(2)}`);
}
