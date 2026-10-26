/* Temp: which parts of the geometry are actually VISIBLE from outside, and
   where in world space? Same scaffolding as pendrive-leak.tmp.mjs, but the
   rasteriser records the owning part and the world position of each pixel. */

function makeCtx(canvas) {
  const noop = () => {};
  return new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "canvas") return canvas;
        if (prop === "measureText") return () => ({ width: 10 });
        if (prop === "createLinearGradient" || prop === "createRadialGradient" || prop === "createPattern")
          return () => ({ addColorStop: noop });
        if (prop === "getImageData")
          return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h });
        if (prop === "createImageData")
          return (w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h });
        return noop;
      },
      set() {
        return true;
      },
    },
  );
}
function makeCanvas() {
  const canvas = { width: 300, height: 150 };
  canvas.getContext = () => makeCtx(canvas);
  canvas.toDataURL = () => "data:,";
  return canvas;
}
globalThis.window = globalThis;
globalThis.devicePixelRatio = 1;
globalThis.Image = class Image {
  constructor() {
    this.width = 0;
    this.height = 0;
  }
};
globalThis.document = {
  createElement: (tag) => (tag === "canvas" ? makeCanvas() : {}),
  createElementNS: () => makeCanvas(),
  body: {},
};

const { DEVICE_LIBRARY } = await import("./src/lib/devices.ts");
const { SLIDE_MECHANISM } = await import("./src/lib/pendrive.ts");
const { buildPart } = await import("./src/three/build-part.ts");

function trisFor(device, { carried = null } = {}) {
  const out = [];
  for (const part of device.parts) {
    const group = buildPart(part, device);
    group.position.set(
      part.position[0] + (carried && SLIDE_MECHANISM.ids.includes(part.id) ? carried : 0),
      part.position[1],
      part.position[2],
    );
    group.updateMatrixWorld(true);
    group.traverse((node) => {
      if (!node.isMesh || !node.geometry?.attributes?.position) return;
      const pos = node.geometry.attributes.position;
      const idx = node.geometry.index;
      const v = (i) => {
        const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
        const e = node.matrixWorld.elements;
        const [x, y, z] = p;
        return [
          e[0] * x + e[4] * y + e[8] * z + e[12],
          e[1] * x + e[5] * y + e[9] * z + e[13],
          e[2] * x + e[6] * y + e[10] * z + e[14],
        ];
      };
      const count = idx ? idx.count : pos.count;
      for (let i = 0; i < count; i += 3) {
        const a = idx ? idx.getX(i) : i;
        const b = idx ? idx.getX(i + 1) : i + 1;
        const c = idx ? idx.getX(i + 2) : i + 2;
        out.push({ p: [v(a), v(b), v(c)], owner: part.id });
      }
    });
  }
  return out;
}

/** Rasterise; per pixel keep owning part id + perspective-correct world hit. */
function probe(tris, { eye, target, width, height, fov = 34, up = [0, 1, 0] }) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const fwd = norm(sub(target, eye));
  const right = norm(cross(fwd, up));
  const trueUp = cross(right, fwd);
  const fy = 1 / Math.tan((fov * Math.PI) / 360);
  const fx = fy / (width / height);
  const project = (p) => {
    const d = sub(p, eye);
    const z = dot(d, fwd);
    if (z <= 0.05) return null;
    return [(((dot(d, right) * fx) / z) * 0.5 + 0.5) * width, (0.5 - ((dot(d, trueUp) * fy) / z) * 0.5) * height, z];
  };

  const depth = new Float64Array(width * height).fill(Infinity);
  const owner = new Array(width * height).fill(null);
  const hit = new Array(width * height).fill(null);

  for (const tri of tris) {
    const s = tri.p.map(project);
    if (s.some((v) => v === null)) continue;
    const [x0, y0, z0] = s[0];
    const [x1, y1, z1] = s[1];
    const [x2, y2, z2] = s[2];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-9) continue;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area;
        const w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const invZ = w0 / z0 + w1 / z1 + w2 / z2;
        const z = 1 / invZ;
        const idx = y * width + x;
        if (z >= depth[idx]) continue;
        depth[idx] = z;
        owner[idx] = tri.owner;
        // Perspective-correct world position: interpolate world coords weighted
        // by (barycentric / eye-z), then rescale.
        const k0 = w0 / z0 / invZ;
        const k1 = w1 / z1 / invZ;
        const k2 = w2 / z2 / invZ;
        hit[idx] = [
          tri.p[0][0] * k0 + tri.p[1][0] * k1 + tri.p[2][0] * k2,
          tri.p[0][1] * k0 + tri.p[1][1] * k1 + tri.p[2][1] * k2,
          tri.p[0][2] * k0 + tri.p[1][2] * k1 + tri.p[2][2] * k2,
        ];
      }
    }
  }
  return { owner, hit };
}

function report(label, samples) {
  if (!samples.length) {
    console.log(`  ${label}: none visible`);
    return;
  }
  const box = [
    Math.min(...samples.map((s) => s[0])),
    Math.max(...samples.map((s) => s[0])),
    Math.min(...samples.map((s) => s[1])),
    Math.max(...samples.map((s) => s[1])),
    Math.min(...samples.map((s) => s[2])),
    Math.max(...samples.map((s) => s[2])),
  ];
  console.log(
    `  ${label}: ${samples.length} px  x ${box[0].toFixed(1)}..${box[1].toFixed(1)}  ` +
      `y ${box[2].toFixed(1)}..${box[3].toFixed(1)}  z ${box[4].toFixed(1)}..${box[5].toFixed(1)}`,
  );
}

const byId = (id) => DEVICE_LIBRARY.devices.find((d) => d.id === id);
const W = 640;
const H = 460;
const only = process.argv.slice(2);

/* ---- noses of the capped drives: every visible PCB pixel ----------------- */
for (const id of ["pendrive", "alcor-16", "cruzer-blade-16", "exodia-32", "ultrafit-32", "ultrafit-128", "phison-64", "phison-256", "slide-retract-64", "dual-drive-64", "fingerprint-64", "card-flat-16", "bar-plus-64"]) {
  if (only.length && !only.includes(id)) continue;
  const device = byId(id);
  const casing = device.parts.find((p) => /^(body|casing|outer|card-top)/.test(p.id));
  const nose = casing.position[0] - (casing.shape.size?.[0] ?? 40) / 2;
  const target = [nose + 8, -1, 0];
  const eye = [target[0] - 24, target[1] + 13, target[2] + 21];
  const { owner, hit } = probe(trisFor(device), { eye, target, width: W, height: H });

  const visible = {};
  for (let i = 0; i < owner.length; i += 1) {
    if (!owner[i] || !hit[i]) continue;
    (visible[owner[i]] ??= []).push(hit[i]);
  }
  console.log(`\n=== ${id} (nose view, target x=${target[0].toFixed(1)})`);
  // The board, the contacts, and anything soldered on: these should only be
  // seen through the plug's own mouth.
  const boardParts = device.parts.filter((p) => p.shape.kind === "board" || /contact|nand|controller|crystal|caps|resistors|led/.test(p.id));
  for (const part of boardParts) {
    const samples = visible[part.id];
    if (samples?.length) report(part.id, samples);
  }
  const casingVisible = device.parts.filter((p) => /^(body|casing|outer|card|metal|carrier|end-plug|spacer)/.test(p.id));
  let total = 0;
  for (const p of casingVisible) total += visible[p.id]?.length ?? 0;
  console.log(`  (casing parts visible: ${total} px)`);
}

/* ---- the retractable's tail, shut: anything past the casing -------------- */
if (!only.length || only.includes("tail")) {
  const device = byId("slide-retract-64");
  const casing = device.parts.find((p) => /^body-/.test(p.id));
  const back = casing.position[0] + casing.shape.size[0] / 2;
  const target = [back - 8, 2, 0];
  const eye = [target[0] + 20, target[1] + 13, target[2] + 20];
  console.log(`\n=== slide-retract-64 tail (casing back x=${back.toFixed(1)}), shut`);
  for (const [label, carried] of [
    ["shut", SLIDE_MECHANISM.travel],
    ["mid", 2.25],
    ["out", -SLIDE_MECHANISM.extend],
  ]) {
    const { owner, hit } = probe(trisFor(device, { carried }), { eye, target, width: W, height: H });
    const outside = {};
    for (let i = 0; i < owner.length; i += 1) {
      if (!owner[i] || !hit[i]) continue;
      // Anything whose hit point sits behind the casing's rear face.
      if (hit[i][0] > back + 0.02) (outside[owner[i]] ??= []).push(hit[i]);
    }
    console.log(`  [${label}] visible beyond casing rear face:`);
    for (const [part, samples] of Object.entries(outside)) report(part, samples);
  }
}
