/**
 * Offscreen renders of the mouse models.
 *
 * There is no browser in this environment, so the checks that ask for a look at
 * the model are done with a small software rasteriser: the real `buildPart`
 * geometries, the real materials, the real explode vectors, projected with a
 * z-buffer and shaded with three lights. It is not the WebGL view, but it is
 * the same geometry, so a shell that renders inside-out, a part that explodes
 * into another one, or a board with no room for its sensor all show up here.
 *
 * Usage: bun mouse-render.mjs [shot ...]
 *   shots: assembled exploded pcb wheel xray section
 */
import { createServer } from "vite";
import { Matrix4, Vector3 } from "three";
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});
const { DEVICE_LIBRARY } = await server.ssrLoadModule("/src/lib/devices.ts");
const { buildPart } = await server.ssrLoadModule("/src/three/build-part.ts");

const OUT = "renders";
mkdirSync(OUT, { recursive: true });

const SCALE = 0.1; // the viewer's millimetres -> scene units
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const mice = DEVICE_LIBRARY.devices.filter((d) => d.category === "mouse");
const byId = (id) => mice.find((d) => d.id === id);

/* -------------------------------------------------------------------------- */
/*  Scene assembly: the viewer's own explode maths                            */
/* -------------------------------------------------------------------------- */

/**
 * Every mesh of a device, in scene units, with the part's explosion offset
 * already applied. Mirrors DeviceModel: the cascade is the shared progress
 * minus the part's stagger, so a part leaves only once its turn comes.
 */
function collect(device, { explode = 0, xray = false, keep = null, clip = null } = {}) {
  const parts = device.parts;
  const stagger = 0.028;
  const span = Math.max(0.25, 1 - stagger * (parts.length - 1));
  const halfWidth = Math.max(1, device.envelope[2] / 2);
  const out = [];

  parts.forEach((part, index) => {
    if (keep && !keep(part)) return;
    const depth = 1 + (part.position[2] / halfWidth) * 0.09;
    const local = clamp01((explode - index * stagger) / span);
    const travel = local * depth;

    const group = buildPart(part, device);
    group.updateMatrixWorld(true);
    const offset = new Vector3(
      (part.position[0] + part.explode[0] * travel) * SCALE,
      (part.position[1] + part.explode[1] * travel) * SCALE,
      (part.position[2] + part.explode[2] * travel) * SCALE,
    );

    group.traverse((node) => {
      if (!node.isMesh) return;
      const material = node.material;
      if (!material) return;
      const geometry = node.geometry;
      const position = geometry.getAttribute("position");
      if (!position) return;
      const index = geometry.index;

      const alpha = xray ? 0.16 : (material.transmission ? 0.72 : 1);
      const color = material.color;
      const emissive = material.emissive;
      const emissiveIntensity = (material.emissiveIntensity ?? 0) * 0.3;
      const metalness = material.metalness ?? 0;
      const roughness = material.roughness ?? 0.5;

      const toScene = (i) => {
        const v = new Vector3(position.getX(i), position.getY(i), position.getZ(i));
        v.applyMatrix4(node.matrixWorld).multiplyScalar(SCALE).add(offset);
        return v;
      };

      const count = index ? index.count : position.count;
      for (let i = 0; i < count; i += 3) {
        const i0 = index ? index.getX(i) : i;
        const i1 = index ? index.getX(i + 1) : i + 1;
        const i2 = index ? index.getX(i + 2) : i + 2;
        let triangle = [toScene(i0), toScene(i1), toScene(i2)];
        if (clip) {
          triangle = clipPolygon(triangle, clip);
          if (triangle.length < 3) continue;
        }
        for (let k = 1; k < triangle.length - 1; k += 1) {
          out.push({
            a: triangle[0],
            b: triangle[k],
            c: triangle[k + 1],
            color: [color.r, color.g, color.b],
            emissive: [emissive.r, emissive.g, emissive.b],
            emissiveIntensity,
            metalness,
            roughness,
            alpha,
            part: part.id,
          });
        }
      }
    });
  });

  return out;
}

/** Sutherland–Hodgman against one axis-aligned plane: keep n·p + c >= 0. */
function clipPolygon(points, clip) {
  const { normal, constant } = clip;
  const d = (p) => normal.dot(p) + constant;
  const out = [];
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i];
    const next = points[(i + 1) % points.length];
    const dc = d(current);
    const dn = d(next);
    if (dc >= 0) out.push(current);
    if ((dc >= 0) !== (dn >= 0)) {
      const t = dc / (dc - dn);
      out.push(new Vector3().lerpVectors(current, next, t));
    }
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/*  Rasteriser                                                                */
/* -------------------------------------------------------------------------- */

const KEY = { dir: new Vector3(0.42, 0.86, 0.35).normalize(), color: [1, 0.99, 0.96], power: 1.0 };
const FILL = { dir: new Vector3(-0.75, 0.28, -0.42).normalize(), color: [0.7, 0.8, 0.98], power: 0.45 };
const BOUNCE = { dir: new Vector3(0.05, -0.95, -0.2).normalize(), color: [0.4, 0.4, 0.44], power: 0.2 };
const SKY = [0.42, 0.47, 0.56];
const GROUND = [0.05, 0.055, 0.065];

const SS = 2; // supersample

function shade(normal, view, surface) {
  const n = normal;
  const out = [0, 0, 0];
  const up = (n.y + 1) * 0.5;
  const ambient = [0, 1, 2].map((i) => (GROUND[i] * (1 - up) + SKY[i] * up) * 0.5);
  const diffuseFactor = 1 - surface.metalness;
  const r = n.clone().multiplyScalar(2 * n.dot(view)).sub(view);
  const envT = (r.y + 1) * 0.5;
  const env = [0, 1, 2].map((i) => GROUND[i] * (1 - envT) + SKY[i] * envT);

  for (const light of [KEY, FILL, BOUNCE]) {
    const nd = Math.max(0, n.dot(light.dir));
    for (let i = 0; i < 3; i += 1) {
      out[i] += surface.color[i] * light.color[i] * light.power * nd * diffuseFactor;
      out[i] += ambient[i] * surface.color[i] * light.power * 0.35 * diffuseFactor;
    }
    const half = light.dir.clone().add(view).normalize();
    const spec = Math.pow(Math.max(0, n.dot(half)), 8 + (1 - surface.roughness) * 90);
    for (let i = 0; i < 3; i += 1) {
      out[i] += light.color[i] * light.power * spec * (0.12 + surface.metalness * 0.9);
    }
  }

  for (let i = 0; i < 3; i += 1) {
    out[i] += env[i] * surface.metalness * 1.15;
    out[i] += surface.emissive[i] * surface.emissiveIntensity + surface.color[i] * ambient[i] * 0.1;
  }
  return out;
}

function project(point, camera, W, H) {
  const v = point.clone().applyMatrix4(camera.view);
  const w = -v.z;
  const f = 1 / Math.tan((camera.fov * Math.PI) / 360);
  const ndcX = (f * v.x) / camera.aspect / w;
  const ndcY = (f * v.y) / w;
  return { x: (ndcX * 0.5 + 0.5) * W, y: (1 - (ndcY * 0.5 + 0.5)) * H, w };
}

function raster(triangles, { width, height, camera, background }) {
  const W = width * SS;
  const H = height * SS;
  camera.view = new Matrix4().lookAt(camera.eye, camera.target, new Vector3(0, 1, 0));
  camera.view.invert();
  camera.aspect = W / H;

  const color = new Float32Array(W * H * 3);
  const depth = new Float32Array(W * H).fill(Infinity);

  for (let y = 0; y < H; y += 1) {
    const t = y / H;
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 3;
      const radial = Math.hypot(x / W - 0.5, y / H - 0.45) ;
      for (let c = 0; c < 3; c += 1) {
        color[i + c] = background[c] * (1 - radial) * 0.9 + background[c] * 0.35 * t;
      }
    }
  }

  const ordered = triangles.slice();
  const centroid = (tri) => {
    const p = tri.a.clone().add(tri.b).add(tri.c).multiplyScalar(1 / 3).applyMatrix4(camera.view);
    return -p.z;
  };
  ordered.sort((p, q) => centroid(q) - centroid(p));

  const lighting = [KEY, FILL, BOUNCE];
  for (const tri of ordered) {
    const pa = project(tri.a, camera, W, H);
    const pb = project(tri.b, camera, W, H);
    const pc = project(tri.c, camera, W, H);
    if (pa.w <= 0.01 || pb.w <= 0.01 || pc.w <= 0.01) continue;

    const minX = Math.max(0, Math.floor(Math.min(pa.x, pb.x, pc.x)));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(pa.x, pb.x, pc.x)));
    const minY = Math.max(0, Math.floor(Math.min(pa.y, pb.y, pc.y)));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(pa.y, pb.y, pc.y)));
    if (maxX < minX || maxY < minY) continue;

    const area = (pb.x - pa.x) * (pc.y - pa.y) - (pc.x - pa.x) * (pb.y - pa.y);
    if (Math.abs(area) < 1e-9) continue;
    const sign = area > 0 ? 1 : -1;

    const normal = new Vector3()
      .subVectors(tri.b, tri.a)
      .cross(new Vector3().subVectors(tri.c, tri.a));
    if (normal.lengthSq() < 1e-12) continue;
    normal.normalize();
    const mid = tri.a.clone().add(tri.b).add(tri.c).multiplyScalar(1 / 3);
    const view = camera.eye.clone().sub(mid).normalize();
    // Two-sided: an open moulding is drawn from both faces.
    if (normal.dot(view) < 0) normal.negate();
    const light = shade(normal, view, tri);

    const iwA = 1 / pa.w;
    const iwB = 1 / pb.w;
    const iwC = 1 / pc.w;
    const alpha = tri.alpha;

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((pb.x - pa.x) * (py - pa.y) - (px - pa.x) * (pb.y - pa.y)) * sign;
        const w1 = ((px - pa.x) * (pc.y - pa.y) - (pc.x - pa.x) * (py - pa.y)) * sign;
        if (w0 < 0 || w1 < 0) continue;
        const w2 = Math.abs(area) - w0 - w1;
        if (w2 < 0) continue;
        const baryA = w2 / Math.abs(area);
        const baryB = w0 / Math.abs(area);
        const baryC = w1 / Math.abs(area);
        const inverse = baryA * iwA + baryB * iwB + baryC * iwC;
        const z = 1 / Math.max(1e-6, inverse);
        const offset = y * W + x;
        if (alpha >= 1) {
          if (z >= depth[offset]) continue;
          depth[offset] = z;
          const i = offset * 3;
          color[i] = light[0];
          color[i + 1] = light[1];
          color[i + 2] = light[2];
        } else {
          const i = offset * 3;
          color[i] = color[i] * (1 - alpha) + light[0] * alpha;
          color[i + 1] = color[i + 1] * (1 - alpha) + light[1] * alpha;
          color[i + 2] = color[i + 2] * (1 - alpha) + light[2] * alpha;
        }
      }
    }
  }

  // Tone map and downsample.
  const out = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < SS; sy += 1) {
        for (let sx = 0; sx < SS; sx += 1) {
          const i = ((y * SS + sy) * W + (x * SS + sx)) * 3;
          for (let c = 0; c < 3; c += 1) acc[c] += color[i + c];
        }
      }
      for (let c = 0; c < 3; c += 1) {
        const value = acc[c] / (SS * SS);
        const mapped = value / (1 + value * 0.72);
        out[(y * width + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(Math.pow(mapped, 1 / 2.2) * 255)));
      }
    }
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/*  PNG                                                                       */
/* -------------------------------------------------------------------------- */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** A coarse luminance preview, so a shot can be looked at in the terminal. */
function ascii(rgb, width, height, columns = 96) {
  const rows = Math.max(1, Math.round((columns * height) / width / 2.1));
  const ramp = " .:-=+*#%@";
  const lines = [];
  for (let r = 0; r < rows; r += 1) {
    let line = "";
    for (let c = 0; c < columns; c += 1) {
      const x = Math.floor(((c + 0.5) / columns) * width);
      const y = Math.floor(((r + 0.5) / rows) * height);
      const i = (y * width + x) * 3;
      const luma = (rgb[i] * 0.3 + rgb[i + 1] * 0.55 + rgb[i + 2] * 0.15) / 255;
      line += ramp[Math.min(ramp.length - 1, Math.round(luma * (ramp.length - 1) * 1.6))];
    }
    lines.push(line);
  }
  return lines.join("\n");
}

function writePng(path, width, height, rgb) {
  if (process.env.PREVIEW) console.log(ascii(rgb, width, height));
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgb.buffer, rgb.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
  return png.length;
}

/* -------------------------------------------------------------------------- */
/*  Camera                                                                    */
/* -------------------------------------------------------------------------- */

function bounds(triangles) {
  const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const tri of triangles) {
    for (const point of [tri.a, tri.b, tri.c]) {
      for (let c = 0; c < 3; c += 1) {
        box.min[c] = Math.min(box.min[c], point.getComponent(c));
        box.max[c] = Math.max(box.max[c], point.getComponent(c));
      }
    }
  }
  const center = new Vector3(
    (box.min[0] + box.max[0]) / 2,
    (box.min[1] + box.max[1]) / 2,
    (box.min[2] + box.max[2]) / 2,
  );
  const radius = Math.max(
    0.001,
    ...[[box.min[0], box.min[1], box.min[2]], [box.max[0], box.max[1], box.max[2]]].map((corner) =>
      new Vector3(...corner).sub(center).length(),
    ),
  );
  return { center, radius };
}

function fitCamera(triangles, { azimuth, elevation, fov = 32, pad = 1.16, distance = null }) {
  const { center, radius } = bounds(triangles);
  const dir = new Vector3(
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.cos(azimuth),
  );
  const dist = distance ?? (radius / Math.sin((fov * Math.PI) / 360)) * pad;
  return { eye: center.clone().add(dir.multiplyScalar(dist)), target: center, fov };
}

const BG = [0.014, 0.015, 0.018];

/* -------------------------------------------------------------------------- */
/*  Shots                                                                     */
/* -------------------------------------------------------------------------- */

const CELL = { width: 400, height: 300 };
const shots = [];
const wanted = process.argv.slice(2);

function add(name, run) {
  shots.push({ name, run, wanted: wanted.length === 0 || wanted.includes(name) });
}

add("assembled", () => {
  const order = [
    "ornix-office-100",
    "ornix-air-220",
    "tavel-vertical-v2",
    "grelt-ember-g4",
    "nimb-feather-48",
    "zyln-nova-w6",
  ];
  const columns = 3;
  const rows = 2;
  const sheet = Buffer.alloc(CELL.width * columns * CELL.height * rows * 3);
  const sheetW = CELL.width * columns;
  const sheetH = CELL.height * rows;

  // One camera distance for every cell, so the mice are compared at the same
  // scale rather than each filling its own frame.
  const scenes = order.map((id) => collect(byId(id), {}));
  const distances = scenes.map((triangles) => {
    const { radius } = bounds(triangles);
    return (radius / Math.sin((32 * Math.PI) / 360)) * 1.18;
  });
  const distance = Math.max(...distances);

  scenes.forEach((triangles, index) => {
    const camera = fitCamera(triangles, { azimuth: 0.72, elevation: 0.42, pad: 1.18, distance });
    const cell = raster(triangles, { width: CELL.width, height: CELL.height, camera, background: BG });
    const cx = (index % columns) * CELL.width;
    const cy = Math.floor(index / columns) * CELL.height;
    for (let y = 0; y < CELL.height; y += 1) {
      const from = y * CELL.width * 3;
      const to = ((cy + y) * sheetW + cx) * 3;        cell.copy(sheet, to, from, from + CELL.width * 3);
    }
    // A hairline between the cells, so six different silhouettes read as six.
    for (let y = 0; y < CELL.height; y += 1) {
      for (const x of [cx, cx + CELL.width - 1]) {
        const at = ((cy + y) * sheetW + x) * 3;
        sheet[at] = 40;
        sheet[at + 1] = 42;
        sheet[at + 2] = 46;
      }
    }
    const single = raster(triangles, { width: 720, height: 540, camera: fitCamera(triangles, { azimuth: 0.72, elevation: 0.42 }), background: BG });
    writePng(`${OUT}/01-${String(index + 1).padStart(2, "0")}-${order[index]}.png`, 720, 540, single);
  });

  writePng(`${OUT}/01-assembled-sheet.png`, sheetW, sheetH, sheet);
  console.log(`assembled: six mice, sheet order ${order.join(", ")}`);
});

add("exploded", () => {
  const device = byId("zyln-nova-w6");
  const triangles = collect(device, { explode: 1 });
  const camera = fitCamera(triangles, { azimuth: 0.62, elevation: 0.36, pad: 1.1 });
  writePng(`${OUT}/02-exploded-zyln-nova-w6.png`, 1000, 700, raster(triangles, { width: 1000, height: 700, camera, background: BG }));
  const { center, radius } = bounds(triangles);
  console.log(`exploded: ${triangles.length} triangles, spread radius ${radius.toFixed(2)} units around (${center.toArray().map((n) => n.toFixed(2)).join(", ")})`);
});

add("pcb", () => {
  const device = byId("grelt-ember-g4");
  const keep = new Set(["pcb", "sensor", "left-switch", "right-switch", "middle-switch", "radio", "wordmark"]);
  const triangles = collect(device, { keep: (part) => keep.has(part.id) });
  const camera = fitCamera(triangles, { azimuth: 0.9, elevation: 0.6, pad: 1.05 });
  writePng(`${OUT}/03-pcb-sensor-switches.png`, 900, 620, raster(triangles, { width: 900, height: 620, camera, background: BG }));
  console.log(`pcb: ${triangles.length} triangles across ${keep.size} part kinds`);
});

add("wheel", () => {
  const device = byId("zyln-nova-w6");
  const keep = new Set(["wheel-assembly", "middle-switch"]);
  const triangles = collect(device, { keep: (part) => keep.has(part.id) });
  const camera = fitCamera(triangles, { azimuth: 1.0, elevation: 0.5, pad: 1.02 });
  writePng(`${OUT}/04-scroll-wheel.png`, 800, 620, raster(triangles, { width: 800, height: 620, camera, background: BG }));
  console.log(`wheel: ${triangles.length} triangles`);
});

add("xray", () => {
  const device = byId("ornix-air-220");
  const triangles = collect(device, { xray: true });
  const camera = fitCamera(triangles, { azimuth: 0.7, elevation: 0.44, pad: 1.16 });
  writePng(`${OUT}/05-xray-ornix-air-220.png`, 900, 620, raster(triangles, { width: 900, height: 620, camera, background: BG }));
  console.log(`xray: ${triangles.length} triangles`);
});

add("section", () => {
  const device = byId("ornix-office-100");
  const half = Math.max(6, device.envelope[0] / 2);
  for (const [label, t] of [["42", 0.42], ["50", 0.5]]) {
    for (const side of ["tail", "nose"]) {
      // The app keeps x <= at; "nose" keeps x >= at instead, which is the same
      // slice taken from the other end.
      const at = half * (1 - 2 * t) * 0.92 * SCALE;
      const clip =
        side === "tail"
          ? { normal: new Vector3(-1, 0, 0), constant: at }
          : { normal: new Vector3(1, 0, 0), constant: -at };
      const triangles = collect(device, { clip });
      const camera = fitCamera(collect(device, {}), { azimuth: 0.66, elevation: 0.34, pad: 1.14 });
      writePng(
        `${OUT}/06-section-${label}pct-keep-${side}.png`,
        900,
        620,
        raster(triangles, { width: 900, height: 620, camera, background: BG }),
      );
      const { center, radius } = bounds(triangles);
      console.log(`section ${label}% keep-${side}: ${triangles.length} triangles, extent radius ${radius.toFixed(2)} around x=${center.x.toFixed(2)}`);
    }
  }
});

for (const shot of shots) {
  if (!shot.wanted) continue;
  console.log(`\n--- ${shot.name} ---`);
  shot.run();
}

await server.close();
