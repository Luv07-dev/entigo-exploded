/**
 * A tiny offline previewer for the procedural models.
 *
 * Bun runs this, three gives us the geometry, and the rasteriser below writes a
 * shaded PNG so a model can be looked at without a browser. Not part of the app.
 *
 *   bun scripts/preview.ts headset-airpods-pro-2 0 3q out.png
 */
import { Group, Matrix4, Vector3, type BufferGeometry, type Mesh, type MeshStandardMaterial } from "three";
import { PNG } from "pngjs";
import { writeFileSync } from "node:fs";
import { getDevice } from "@/lib/devices";
import { buildPart } from "@/three/build-part";

const WIDTH = 900;
const HEIGHT = 900;

const args = process.argv.slice(2);
const id = args[0] ?? "headset-airpods-pro-2";
const explode = Number(args[1] ?? 0);
const view = args[2] ?? "3q";
const out = args[3] ?? "preview.png";
const only = args[4];

const device = getDevice(id);
if (!device) {
  console.error("no device", id);
  process.exit(1);
}

const root = new Group();
for (const part of device.parts) {
  if (only && part.id !== only) continue;
  const group = buildPart(part, device);
  const e = explode;
  group.position.set(
    part.position[0] + part.explode[0] * e,
    part.position[1] + part.explode[1] * e,
    part.position[2] + part.explode[2] * e,
  );
  group.userData.partId = part.id;
  root.add(group);
}
root.updateMatrixWorld(true);

const dirs: Record<string, [number, number]> = {
  front: [0, 0.12],
  back: [Math.PI, 0.12],
  side: [Math.PI / 2, 0.12],
  top: [0, 1.35],
  three: [Math.PI / 2, 0.2],
  "3q": [0.72, 0.28],
};
const MAPMODE = view === "map";
const [azimuth, elevation] = MAPMODE ? dirs["3q"] : (dirs[view] ?? dirs["3q"]);

const box = new (await import("three")).Box3().setFromObject(root);
const center = box.getCenter(new Vector3());
const radius = box.getSize(new Vector3()).length() / 2;

const distance = radius / Math.sin((32 * Math.PI) / 360) * 1.18;
const camera = new Vector3(
  center.x + Math.sin(azimuth) * Math.cos(elevation) * distance,
  center.y + Math.sin(elevation) * distance,
  center.z + Math.cos(azimuth) * Math.cos(elevation) * distance,
);
const forward = center.clone().sub(camera).normalize();
const right = forward.clone().cross(new Vector3(0, 1, 0)).normalize();
const up = right.clone().cross(forward).normalize();

const fov = 32;
const focal = HEIGHT / 2 / Math.tan((fov * Math.PI) / 360);

const png = new PNG({ width: WIDTH, height: HEIGHT });
const color = new Float32Array(WIDTH * HEIGHT * 3);
const depth = new Float32Array(WIDTH * HEIGHT).fill(Infinity);
/**
 * In `map` mode every pixel remembers which part won it, so the printed grid
 * reads as "the casing is what you see here" rather than as a shading test.
 * That is the view that shows a part poking out where nothing should.
 */
const owner = new Int32Array(WIDTH * HEIGHT).fill(-1);
const partIndex = new Map<string, number>();
root.children.forEach((child, index) => {
  const id = child.userData.partId as string | undefined;
  if (id && !partIndex.has(id)) partIndex.set(id, index);
});
const OWNER_LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ownerOf = (mesh: Mesh): number => {
  let node: unknown = mesh;
  while (node) {
    const id = (node as { userData?: { partId?: string } }).userData?.partId;
    if (id) return partIndex.get(id) ?? -1;
    node = (node as { parent?: unknown }).parent;
  }
  return -1;
};
// Background: near-black with a soft floor glow, like the explorer.
for (let y = 0; y < HEIGHT; y += 1) {
  for (let x = 0; x < WIDTH; x += 1) {
    const i = (y * WIDTH + x) * 3;
    const glow = Math.max(0, 1 - Math.hypot(x - WIDTH / 2, y - HEIGHT * 0.55) / (WIDTH * 0.7));
    color[i] = 0.001 + glow * 0.004;
    color[i + 1] = 0.0012 + glow * 0.0045;
    color[i + 2] = 0.002 + glow * 0.006;
  }
}

const lights = [
  { dir: new Vector3(0.4, 0.8, 0.6).normalize(), intensity: 1.25, color: [1, 0.98, 0.95] },
  { dir: new Vector3(-0.8, 0.35, 0.2).normalize(), intensity: 0.5, color: [0.72, 0.8, 1] },
  { dir: new Vector3(0.1, -0.2, -0.9).normalize(), intensity: 0.35, color: [0.9, 0.92, 1] },
];

function project(p: Vector3): [number, number, number] {
  const rel = p.clone().sub(camera);
  const z = rel.dot(forward);
  const x = rel.dot(right);
  const y = rel.dot(up);
  return [WIDTH / 2 + (x / z) * focal, HEIGHT / 2 - (y / z) * focal, z];
}

type Tri = { a: Vector3; b: Vector3; c: Vector3; na: Vector3; nb: Vector3; nc: Vector3 };

function triangles(mesh: Mesh): Tri[] {
  const geometry = mesh.geometry as BufferGeometry;
  let position = geometry.getAttribute("position");
  if (!position) return [];
  let normal = geometry.getAttribute("normal");
  if (!normal) {
    geometry.computeVertexNormals();
    normal = geometry.getAttribute("normal");
  }
  const index = geometry.getIndex();
  const matrix = mesh.matrixWorld as Matrix4;
  const out: Tri[] = [];
  const count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;
    const a = new Vector3(position.getX(ia), position.getY(ia), position.getZ(ia)).applyMatrix4(matrix);
    const b = new Vector3(position.getX(ib), position.getY(ib), position.getZ(ib)).applyMatrix4(matrix);
    const c = new Vector3(position.getX(ic), position.getY(ic), position.getZ(ic)).applyMatrix4(matrix);
    const na = new Vector3(normal.getX(ia), normal.getY(ia), normal.getZ(ia)).transformDirection(matrix);
    const nb = new Vector3(normal.getX(ib), normal.getY(ib), normal.getZ(ib)).transformDirection(matrix);
    const nc = new Vector3(normal.getX(ic), normal.getY(ic), normal.getZ(ic)).transformDirection(matrix);
    out.push({ a, b, c, na, nb, nc });
  }
  return out;
}

root.traverse((node) => {
  const mesh = node as Mesh;
  if (!mesh.isMesh) return;
  if (!mesh.visible) return;
  const material = mesh.material as MeshStandardMaterial;
  if (!material) return;
  const base = material.color ? [material.color.r, material.color.g, material.color.b] : [0.6, 0.6, 0.6];
  const emissive = material.emissiveIntensity > 0.2 && material.emissive ? [material.emissive.r, material.emissive.g, material.emissive.b] : [0, 0, 0];
  const metal = material.metalness ?? 0;
  const rough = material.roughness ?? 0.5;
  const opacity = material.opacity ?? 1;
  if (opacity < 0.05) return;
  const currentPart = ownerOf(mesh);
  for (const tri of triangles(mesh)) {
    const pa = project(tri.a);
    const pb = project(tri.b);
    const pc = project(tri.c);
    if (pa[2] < 0.1 || pb[2] < 0.1 || pc[2] < 0.1) continue;
    // Face normal, ensure it faces the camera for a double-sided read.
    const face = tri.b.clone().sub(tri.a).cross(tri.c.clone().sub(tri.a)).normalize();
    const toCam = camera.clone().sub(tri.a).normalize();
    const flip = face.dot(toCam) < 0;
    const ne = [flip ? -1 : 1, flip ? -1 : 1, flip ? -1 : 1];

    const shade = (n: Vector3) => {
      let sum = 0.16;
      for (const light of lights) {
        const lambert = Math.max(0, n.dot(light.dir)) * light.intensity * ne[0];
        sum += Math.max(0, lambert);
      }
      // Cheap glossy rim for the mouldings.
      const fresnel = Math.pow(1 - Math.abs(n.dot(toCam)), 3) * (0.55 - rough * 0.3);
      return sum + fresnel;
    };

    const sa = shade(tri.na.clone().multiplyScalar(ne[0]));
    const sb = shade(tri.nb.clone().multiplyScalar(ne[0]));
    const sc = shade(tri.nc.clone().multiplyScalar(ne[0]));

    let minX = Math.max(0, Math.floor(Math.min(pa[0], pb[0], pc[0])));
    let maxX = Math.min(WIDTH - 1, Math.ceil(Math.max(pa[0], pb[0], pc[0])));
    let minY = Math.max(0, Math.floor(Math.min(pa[1], pb[1], pc[1])));
    let maxY = Math.min(HEIGHT - 1, Math.ceil(Math.max(pa[1], pb[1], pc[1])));
    if (minX > maxX || minY > maxY) continue;

    const denom = (pb[1] - pc[1]) * (pa[0] - pc[0]) + (pc[0] - pb[0]) * (pa[1] - pc[1]);
    if (Math.abs(denom) < 1e-9) continue;

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((pb[1] - pc[1]) * (px - pc[0]) + (pc[0] - pb[0]) * (py - pc[1])) / denom;
        const w1 = ((pc[1] - pa[1]) * (px - pc[0]) + (pa[0] - pc[0]) * (py - pc[1])) / denom;
        const w2 = 1 - w0 - w1;
        if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue;
        const z = w0 * pa[2] + w1 * pb[2] + w2 * pc[2];
        const index = y * WIDTH + x;
        if (z >= depth[index]) continue;
        depth[index] = z;
        if (MAPMODE) owner[index] = currentPart;
        const s = w0 * sa + w1 * sb + w2 * sc;
        const tint = metal > 0.7 ? 0.85 : 1;
        const idx = index * 3;
        const alpha = Math.min(1, opacity);
        color[idx] = color[idx] * (1 - alpha) + (base[0] * s * tint + emissive[0]) * alpha;
        color[idx + 1] = color[idx + 1] * (1 - alpha) + (base[1] * s * tint + emissive[1]) * alpha;
        color[idx + 2] = color[idx + 2] * (1 - alpha) + (base[2] * s * tint + emissive[2]) * alpha;
      }
    }
  }
});

for (let i = 0; i < WIDTH * HEIGHT; i += 1) {
  for (let c = 0; c < 3; c += 1) {
    const v = color[i * 3 + c];
    // Filmic-ish shoulder, then sRGB.
    const mapped = v / (v + 0.9) * 1.55;
    const srgb = Math.pow(Math.max(0, Math.min(1, mapped)), 1 / 2.2);
    png.data[i * 4 + c] = Math.round(srgb * 255);
  }
  png.data[i * 4 + 3] = 255;
}

writeFileSync(out, PNG.sync.write(png));
console.log("wrote", out, "parts:", root.children.length, "radius:", radius.toFixed(1));

if (MAPMODE) {
  // Which part is under each cell, one character per cell, with the key below.
  const cols = Number(process.env.COLS ?? 132);
  const rows = Number(process.env.ROWS ?? 52);
  const seen = new Set<number>();
  let out2 = "";
  for (let ry = 0; ry < rows; ry += 1) {
    let line = "";
    for (let rx = 0; rx < cols; rx += 1) {
      const x0 = Math.floor((rx * WIDTH) / cols);
      const x1 = Math.max(x0 + 1, Math.floor(((rx + 1) * WIDTH) / cols));
      const y0 = Math.floor((ry * HEIGHT) / rows);
      const y1 = Math.max(y0 + 1, Math.floor(((ry + 1) * HEIGHT) / rows));
      let best = -1;
      let bestZ = Infinity;
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const i = y * WIDTH + x;
          if (owner[i] < 0) continue;
          if (depth[i] < bestZ) {
            bestZ = depth[i];
            best = owner[i];
          }
        }
      }
      if (best < 0) {
        line += " ";
      } else {
        seen.add(best);
        line += OWNER_LETTERS[best % OWNER_LETTERS.length] ?? "?";
      }
    }
    out2 += `${line.replace(/\s+$/, "")}\n`;
  }
  console.log(out2);
  console.log(
    [...seen]
      .sort((a, b) => a - b)
      .map((i) => `${OWNER_LETTERS[i % OWNER_LETTERS.length]} = ${root.children[i]?.userData.partId ?? "?"}`)
      .join("\n"),
  );
  process.exit(0);
}

// An ASCII read of the same buffer, for a terminal-only look at the silhouette.
//
// Raw values are useless here: a model lit for a dark page has almost no
// contrast once it reaches a terminal ramp. So the samples are normalised to
// their own range first — the dimmest occupied cell becomes the bottom of the
// ramp and the brightest becomes the top — which is what makes a silhouette,
// a parting line and a bevel readable at a glance.
const ramp = " .:-=+*#%@";
const COLS = Number(process.env.COLS ?? 132);
const ROWS = Number(process.env.ROWS ?? 62);
const SAMPLES: number[] = [];
const cell = (rx: number, ry: number) => {
  let sum = 0;
  let n = 0;
  const x0 = Math.floor((rx * WIDTH) / COLS);
  const x1 = Math.floor(((rx + 1) * WIDTH) / COLS);
  const y0 = Math.floor((ry * HEIGHT) / ROWS);
  const y1 = Math.floor(((ry + 1) * HEIGHT) / ROWS);
  for (let y = y0; y < y1; y += 3) {
    for (let x = x0; x < x1; x += 3) {
      const i = (y * WIDTH + x) * 3;
      sum += 0.2126 * color[i] + 0.7152 * color[i + 1] + 0.0722 * color[i + 2];
      n += 1;
    }
  }
  return n ? sum / n : 0;
};
const grid: number[][] = [];
for (let ry = 0; ry < ROWS; ry += 1) {
  const row: number[] = [];
  for (let rx = 0; rx < COLS; rx += 1) {
    const v = cell(rx, ry);
    row.push(v);
    if (v > 0.009) SAMPLES.push(v);
  }
  grid.push(row);
}
SAMPLES.sort((a, b) => a - b);
// Where the model actually lands on the canvas, so a framing mistake shows up
// as numbers instead of as a lopsided drawing.
{
  let minX = COLS;
  let maxX = -1;
  let minY = ROWS;
  let maxY = -1;
  for (let ry = 0; ry < ROWS; ry += 1) {
    for (let rx = 0; rx < COLS; rx += 1) {
      if (grid[ry][rx] > 0.0075) {
        minX = Math.min(minX, rx);
        maxX = Math.max(maxX, rx);
        minY = Math.min(minY, ry);
        maxY = Math.max(maxY, ry);
      }
    }
  }
  console.log(
    `silhouette cells x ${minX}..${maxX} of ${COLS}, y ${minY}..${maxY} of ${ROWS}` +
      ` (centre is ${COLS / 2},${ROWS / 2})`,
  );
}
const lo = SAMPLES.length ? SAMPLES[Math.floor(SAMPLES.length * 0.04)] : 0;
const hi = SAMPLES.length ? SAMPLES[Math.floor(SAMPLES.length * 0.985)] : 1;
const span = Math.max(1e-6, hi - lo);
let art = "";
for (let ry = 0; ry < ROWS; ry += 1) {
  let line = "";
  for (let rx = 0; rx < COLS; rx += 1) {
    const t = Math.max(0, Math.min(1, (grid[ry][rx] - lo) / span));
    line += ramp[Math.min(ramp.length - 1, Math.floor(t * ramp.length))];
  }
  art += `${line.replace(/\s+$/, "")}\n`;
}
console.log(art);
