/* Temp: rasterise pendrive geometry to PNGs with a tiny software renderer, so
   the reported leaks can be seen and later confirmed fixed. */
import { writeFileSync } from "node:fs";
import { PNG } from "pngjs";

/* ---- canvas/DOM stubs so three's texture helpers can run in node --------- */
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
        if (prop === "putImageData" || prop === "drawImage") return noop;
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

/* ---- tiny rasteriser ----------------------------------------------------- */
function rasterise(tris, { eye, target, width, height, fov = 32, up = [0, 1, 0] }) {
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
  const aspect = width / height;
  const fy = 1 / Math.tan((fov * Math.PI) / 360);
  const fx = fy / aspect;

  const buf = new Float64Array(width * height).fill(Infinity);
  const col = new Uint8Array(width * height * 3);
  const bg = [10, 10, 12];
  for (let i = 0; i < width * height; i += 1) {
    col[i * 3] = bg[0];
    col[i * 3 + 1] = bg[1];
    col[i * 3 + 2] = bg[2];
  }

  const project = (p) => {
    const d = sub(p, eye);
    const z = dot(d, fwd);
    if (z <= 0.05) return null;
    const x = dot(d, right);
    const y = dot(d, trueUp);
    return [(((x * fx) / z) * 0.5 + 0.5) * width, (0.5 - ((y * fy) / z) * 0.5) * height, z];
  };

  const light = norm([-0.4, 0.85, 0.55]);
  for (const tri of tris) {
    const s = tri.p.map(project);
    if (s.some((v) => v === null)) continue;
    const n = norm(cross(sub(tri.p[1], tri.p[0]), sub(tri.p[2], tri.p[0])));
    const shade = 0.34 + 0.66 * Math.abs(dot(n, light));
    const minX = Math.max(0, Math.floor(Math.min(s[0][0], s[1][0], s[2][0])));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(s[0][0], s[1][0], s[2][0])));
    const minY = Math.max(0, Math.floor(Math.min(s[0][1], s[1][1], s[2][1])));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(s[0][1], s[1][1], s[2][1])));
    const [x0, y0, z0] = s[0];
    const [x1, y1, z1] = s[1];
    const [x2, y2, z2] = s[2];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area;
        const w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = 1 / (w0 / z0 + w1 / z1 + w2 / z2);
        const idx = y * width + x;
        if (z >= buf[idx]) continue;
        buf[idx] = z;
        col[idx * 3] = Math.min(255, Math.round(tri.c[0] * shade));
        col[idx * 3 + 1] = Math.min(255, Math.round(tri.c[1] * shade));
        col[idx * 3 + 2] = Math.min(255, Math.round(tri.c[2] * shade));
      }
    }
  }
  return col;
}

function writePng(path, col, width, height) {
  const png = new PNG({ width, height });
  for (let i = 0; i < width * height; i += 1) {
    png.data[i * 4] = col[i * 3];
    png.data[i * 4 + 1] = col[i * 3 + 1];
    png.data[i * 4 + 2] = col[i * 3 + 2];
    png.data[i * 4 + 3] = 255;
  }
  writeFileSync(path, PNG.sync.write(png));
}

/* ---- gather triangles ---------------------------------------------------- */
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
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const mat = mats[0];
      const c = mat?.color
        ? [Math.round(mat.color.r ** 0.4545 * 255), Math.round(mat.color.g ** 0.4545 * 255), Math.round(mat.color.b ** 0.4545 * 255)]
        : [200, 40, 40];
      const pos = node.geometry.attributes.position;
      const idx = node.geometry.index;
      const v = (i) => {
        const p = new Float64Array(3);
        p[0] = pos.getX(i);
        p[1] = pos.getY(i);
        p[2] = pos.getZ(i);
        const e = node.matrixWorld.elements;
        const x = p[0], y = p[1], z = p[2];
        p[0] = e[0] * x + e[4] * y + e[8] * z + e[12];
        p[1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        p[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        return p;
      };
      const count = idx ? idx.count : pos.count;
      for (let i = 0; i < count; i += 3) {
        const a = idx ? idx.getX(i) : i;
        const b = idx ? idx.getX(i + 1) : i + 1;
        const cix = idx ? idx.getX(i + 2) : i + 2;
        out.push({ p: [v(a), v(b), v(cix)], c });
      }
    });
  }
  return out;
}

const byId = (id) => DEVICE_LIBRARY.devices.find((d) => d.id === id);
const W = 720;
const H = 520;

const jobs = [];
const args = process.argv.slice(2);
const want = (name) => args.length === 0 || args.includes(name);

// Nose views of every drive that can lose a cap.
for (const id of ["pendrive", "alcor-16", "cruzer-blade-16", "exodia-32", "ultrafit-32"]) {
  if (!want(`nose-${id}`)) continue;
  const device = byId(id);
  const casing = device.parts.find((p) => /^(body|casing)-/.test(p.id));
  const nose = casing.position[0] - casing.shape.size[0] / 2;
  const target = [nose + 7, -1, 0];
  jobs.push({
    name: `nose-${id}.png`,
    tris: trisFor(device),
    eye: [target[0] - 26, target[1] + 15, target[2] + 24],
    target,
    fov: 34,
  });
}

// The retractable's tail, shut and out.
if (want("tail-slide")) {
  const device = byId("slide-retract-64");
  const casing = device.parts.find((p) => /^(body|casing)-/.test(p.id));
  const back = casing.position[0] + casing.shape.size[0] / 2;
  for (const [name, carried] of [
    ["tail-slide-shut.png", SLIDE_MECHANISM.travel],
    ["tail-slide-mid.png", 2.25],
    ["tail-slide-out.png", -SLIDE_MECHANISM.extend],
  ]) {
    if (!want(name.replace(".png", ""))) continue;
    const target = [back - 8, 2, 0];
    jobs.push({
      name,
      tris: trisFor(device, { carried }),
      eye: [target[0] + 22, target[1] + 14, target[2] + 22],
      target,
      fov: 34,
    });
  }
}

for (const job of jobs) {
  const col = rasterise(job.tris, {
    eye: job.eye,
    target: job.target,
    width: W,
    height: H,
    fov: job.fov,
  });
  writePng(job.name, col, W, H);
  console.log(`wrote ${job.name} (${job.tris.length} tris)`);
}
