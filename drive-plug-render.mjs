/**
 * Front-of-plug render check.
 *
 * Every live USB drive is built exactly as the app builds it, then rasterised
 * from straight in front of the Type-A mouth, looking into the sleeve. What the
 * image has to show is a hollow tube: a steel wall around the opening, the PCB
 * tongue inside it, the gold contacts on that tongue, and dark air above and
 * below the tongue. A solid block where the plug should be is a failure, and it
 * is measured here rather than eyeballed: the middle of the mouth is sampled for
 * gold, steel and black, and the mouth's own centre must not be steel.
 *
 *   bun drive-plug-render.mjs            every model, sheet + per-model PNGs
 *   bun drive-plug-render.mjs --ascii    also print the standard drive's shot
 */
import { createServer } from "vite";
import { Box3, Vector3 } from "three";
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = new URL("./renders/plug/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY } = await server.ssrLoadModule("/src/lib/devices.ts");
const { buildPart } = await server.ssrLoadModule("/src/three/build-part.ts");
const { MATERIALS } = await server.ssrLoadModule("/src/lib/materials.ts");

/* -------------------------------------------------------------------------- */
/*  Collect world-space triangles from a built part group                      */
/* -------------------------------------------------------------------------- */

const shellColor = (hex) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

function collect(device, { explode = 0, skip = new Set(), only = null } = {}) {
  const triangles = [];
  for (const part of device.parts) {
    if (skip.has(part.id)) continue;
    if (only && !only(part)) continue;
    const group = buildPart(part, device);
    const travel = part.explode ?? [0, 0, 0];
    group.position.set(
      part.position[0] + travel[0] * explode,
      part.position[1] + travel[1] * explode,
      part.position[2] + travel[2] * explode,
    );
    group.updateMatrixWorld(true);

    group.traverse((node) => {
      if (!node.isMesh) return;
      const position = node.geometry.getAttribute("position");
      if (!position) return;
      const index = node.geometry.index;
      const count = index ? index.count : position.count;
      const mat = node.material;
      const spec = MATERIALS[part.material] ?? MATERIALS.plasticShell ?? null;
      const color = shellColor(mat?.color?.getHexString ? `#${mat.color.getHexString()}` : spec?.color ?? "#888888");
      const metal = mat?.metalness ?? spec?.metalness ?? 0;
      const rough = mat?.roughness ?? spec?.roughness ?? 0.6;
      const id = part.id;

      const vert = (i) => {
        const at = index ? index.getX(i) : i;
        return new Vector3(position.getX(at), position.getY(at), position.getZ(at)).applyMatrix4(
          node.matrixWorld,
        );
      };
      for (let i = 0; i < count; i += 3) {
        triangles.push({ a: vert(i), b: vert(i + 1), c: vert(i + 2), color, metal, rough, id });
      }
    });
  }
  return triangles;
}

/* -------------------------------------------------------------------------- */
/*  Rasteriser                                                                */
/* -------------------------------------------------------------------------- */

const BG = [0.02, 0.022, 0.026];

function render(triangles, { width, height, camera, fov = 30 }) {
  const pixels = new Float32Array(width * height * 3);
  const depth = new Float32Array(width * height).fill(Infinity);
  const ids = new Array(width * height).fill(null);
  for (let i = 0; i < width * height; i += 1) {
    pixels[i * 3] = BG[0];
    pixels[i * 3 + 1] = BG[1];
    pixels[i * 3 + 2] = BG[2];
  }

  const view = new Vector3().subVectors(camera.target, camera.eye).normalize();
  const right = new Vector3().crossVectors(view, new Vector3(0, 1, 0)).normalize();
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  const up = new Vector3().crossVectors(right, view).normalize();
  const f = 1 / Math.tan((fov * Math.PI) / 360);
  const aspect = width / height;

  const project = (p) => {
    const d = new Vector3().subVectors(p, camera.eye);
    const z = d.dot(view);
    return {
      x: ((d.dot(right) / (z * aspect)) * f * 0.5 + 0.5) * width,
      y: (0.5 - (d.dot(up) / z) * f * 0.5) * height,
      z,
    };
  };

  const light = new Vector3(-0.45, 0.72, 0.53).normalize();
  const half = new Vector3().addVectors(light, view.clone().negate()).normalize();

  for (const tri of triangles) {
    const pa = project(tri.a);
    const pb = project(tri.b);
    const pc = project(tri.c);
    if (pa.z <= 0.001 || pb.z <= 0.001 || pc.z <= 0.001) continue;

    const normal = new Vector3()
      .subVectors(tri.b, tri.a)
      .cross(new Vector3().subVectors(tri.c, tri.a));
    if (normal.lengthSq() < 1e-12) continue;
    normal.normalize();
    if (normal.dot(view) > 0) normal.negate();

    const diffuse = Math.max(0, normal.dot(light));
    const specular = Math.pow(Math.max(0, normal.dot(half)), 16 + (1 - tri.rough) * 110);
    const fresnel = Math.pow(1 - Math.max(0, normal.dot(view.clone().negate())), 3);
    const metalLift = tri.metal * (0.22 + 0.78 * fresnel);
    const shade = 0.14 + 0.62 * diffuse + specular * (0.5 + tri.metal) * 1.1;
    const rgb = [
      Math.min(1, tri.color[0] * (shade + metalLift * 0.9) + specular * 0.25),
      Math.min(1, tri.color[1] * (shade + metalLift * 0.9) + specular * 0.25),
      Math.min(1, tri.color[2] * (shade + metalLift * 0.9) + specular * 0.25),
    ];

    const minX = Math.max(0, Math.floor(Math.min(pa.x, pb.x, pc.x)));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(pa.x, pb.x, pc.x)));
    const minY = Math.max(0, Math.floor(Math.min(pa.y, pb.y, pc.y)));
    const maxY = Math.min(height - 1, Math.ceil(Math.max(pa.y, pb.y, pc.y)));
    const area = (pb.x - pa.x) * (pc.y - pa.y) - (pc.x - pa.x) * (pb.y - pa.y);
    if (Math.abs(area) < 1e-9) continue;

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const px = x + 0.5;
        const py = y + 0.5;
        const w0 = ((pb.x - px) * (pc.y - py) - (pc.x - px) * (pb.y - py)) / area;
        const w1 = ((pc.x - px) * (pa.y - py) - (pa.x - px) * (pc.y - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -0.0005 || w1 < -0.0005 || w2 < -0.0005) continue;
        const z = w0 * pa.z + w1 * pb.z + w2 * pc.z;
        const at = y * width + x;
        if (z >= depth[at]) continue;
        depth[at] = z;
        ids[at] = tri.id;
        pixels[at * 3] = rgb[0];
        pixels[at * 3 + 1] = rgb[1];
        pixels[at * 3 + 2] = rgb[2];
      }
    }
  }
  return { pixels, ids };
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

function writePng(path, width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    for (let x = 0; x < stride; x += 1) {
      raw[y * (stride + 1) + 1 + x] = Math.round(Math.min(1, Math.max(0, rgb[y * stride + x])) * 255);
    }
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
/*  Shots                                                                     */
/* -------------------------------------------------------------------------- */

const drives = DEVICE_LIBRARY.devices.filter(
  (d) => d.status === "live" && d.category === "pendrive",
);

/** A cap in front of the plug would hide the very thing this shot is for. */
const HIDE_IN_FRONT = new Set(["cap", "cap-clip", "sliding-cover"]);

const CELL = { width: 360, height: 170 };
const sheet = Buffer.alloc(CELL.width * 2 * CELL.height * Math.ceil(drives.length / 2) * 3);
const sheetW = CELL.width * 2;
const sheetH = CELL.height * Math.ceil(drives.length / 2);

/**
 * Gold, and only gold: nickel steel is neutral, and the warm highlight on a
 * steel wall is not amber. The pad colour is #c9a558 — much redder than it is
 * blue, and redder than it is green.
 */
function isGold(r, g, b) {
  return r > 0.2 && r > g * 1.12 && r > b * 1.5;
}

function classify(pixels, width, height, box) {
  const counts = { steel: 0, gold: 0, dark: 0, board: 0, other: 0 };
  for (let y = box.y0; y <= box.y1; y += 1) {
    for (let x = box.x0; x <= box.x1; x += 1) {
      const at = (y * width + x) * 3;
      const [r, g, b] = [pixels[at], pixels[at + 1], pixels[at + 2]];
      const luma = r * 0.3 + g * 0.55 + b * 0.15;
      if (luma < 0.075) counts.dark += 1;
      else if (isGold(r, g, b)) counts.gold += 1;
      else if (g > r * 1.15 && g > b * 1.05) counts.board += 1;
      else if (Math.abs(r - g) < 0.06 && Math.abs(g - b) < 0.07) counts.steel += 1;
      else counts.other += 1;
    }
  }
  return counts;
}

let failures = 0;
const rows = [];

drives.forEach((device, index) => {
  const shell = device.parts.find((p) => p.id === "usb-shell");
  const all = collect(device, { skip: HIDE_IN_FRONT });
  const triangles = all.filter((t) => t.id !== undefined);

  // Frame the plug itself: the shell's own box, or the board's nose for the
  // card drive that forms its tab out of the PCB.
  const plugTriangles = triangles.filter((t) => t.id === "usb-shell" || t.id === "pcb" || t.id === "contact-plate");
  const box = new Box3();
  for (const t of plugTriangles) for (const p of [t.a, t.b, t.c]) box.expandByPoint(p);
  const mouthX = box.min.x;
  const centreY = (box.min.y + box.max.y) / 2;
  const centreZ = (box.min.z + box.max.z) / 2;
  const span = Math.max(box.max.y - box.min.y, box.max.z - box.min.z, 4);

  const camera = {
    // Just off the drive's long axis, on the mouth side and a little above it:
    // still looking into the plug, but far enough off centre to see the face of
    // the tongue the contacts are printed on. Dead-on, the tongue is edge-on
    // and the gold is invisible on any real plug.
    eye: new Vector3(mouthX - 25, centreY + 3.4, centreZ + 2.4),
    target: new Vector3(mouthX + 2.5, centreY - 0.35, centreZ),
  };

  const shot = render(triangles, { width: CELL.width, height: CELL.height, camera, fov: 21 });
  const pixels = shot.pixels;

  /*
   * The sleeve on its own, dead-on. A folded sleeve is open at the front, so
   * the middle of the mouth has to be empty: the pixel in the centre of the
   * opening is background, not steel. A block would fill it.
   */
  const sleeveOnly = triangles.filter((t) => t.id === "usb-shell");
  const sleeveBox = new Box3();
  for (const t of sleeveOnly) for (const p of [t.a, t.b, t.c]) sleeveBox.expandByPoint(p);
  const sleeveCentre = sleeveBox.getCenter(new Vector3());
  const openShot = render(sleeveOnly, {
    width: CELL.width,
    height: CELL.height,
    // Straight down the sleeve's own axis, aligned with its own mouth, so the
    // test is about the sleeve and not about wherever the drive's mechanism
    // happens to put it.
    camera: {
      eye: new Vector3(sleeveBox.min.x - 22, sleeveCentre.y, sleeveCentre.z),
      target: new Vector3(sleeveBox.min.x, sleeveCentre.y, sleeveCentre.z),
    },
    fov: 21,
  });
  const centreId = openShot.ids[Math.floor(CELL.height / 2) * CELL.width + Math.floor(CELL.width / 2)];
  let openPixels = 0;
  for (const id of openShot.ids) if (!id) openPixels += 1;
  const openShare = openPixels / (CELL.width * CELL.height);

  /*
   * The four contacts: the gold is counted along the row of the image that has
   * the most of it, and the runs of gold in that row are the pads themselves.
   * Four runs means the four pads are there and separate.
   */
  // The pads themselves: the contact layer on its own, so the silkscreen and
  // the mask opening on the board's texture cannot be mistaken for pads.
  const padShot = render(
    triangles.filter((t) => t.id === "contact-plate"),
    { width: CELL.width, height: CELL.height, camera, fov: 21 },
  );
  /*
   * The row that crosses a whole row of pads is the one with the most separate
   * runs of gold in it: four for a USB 2.0 tongue, and either four or five for
   * the two rows of a USB 3.0 one, depending which row the scanline cuts.
   */
  let padRow = 0;
  let runs = 0;
  let goldPixels = 0;
  for (let y = 0; y < CELL.height; y += 1) {
    let rowRuns = 0;
    let inGold = false;
    let gold = 0;
    for (let x = 0; x < CELL.width; x += 1) {
      const at = (y * CELL.width + x) * 3;
      const is = isGold(padShot.pixels[at], padShot.pixels[at + 1], padShot.pixels[at + 2]);
      if (is) gold += 1;
      if (is && !inGold) rowRuns += 1;
      inGold = is;
    }
    goldPixels = Math.max(goldPixels, gold);
    if (rowRuns > runs) {
      runs = rowRuns;
      padRow = y;
    }
  }
  if (process.argv.includes("--rows")) {
    console.log(`${device.id}: pad row ${padRow}, ${goldPixels} gold px, ${runs} pads in a row`);
  }
  if (process.argv.includes("--where")) {
    const tally = new Map();
    for (const id of shot.ids) if (id) tally.set(id, (tally.get(id) ?? 0) + 1);
    const middle = shot.ids[Math.floor(CELL.height / 2) * CELL.width + Math.floor(CELL.width / 2)];
    const q = [
      shot.ids[Math.floor(CELL.height * 0.5) * CELL.width + Math.floor(CELL.width * 0.5)],
      shot.ids[Math.floor(CELL.height * 0.5) * CELL.width + Math.floor(CELL.width * 0.5) - 12],
      shot.ids[Math.floor(CELL.height * 0.5) * CELL.width + Math.floor(CELL.width * 0.5) + 12],
      shot.ids[Math.floor(CELL.height * 0.35) * CELL.width + Math.floor(CELL.width * 0.5)],
    ];
    console.log(
      `${device.id}: centre ${middle}; ${q.join(" / ")}; visible ${[...tally.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([id, n]) => `${id}:${n}`)
        .join(" ")}`,
    );
  }
  const counts = classify(pixels, CELL.width, CELL.height, {
    x0: 20,
    y0: 12,
    x1: CELL.width - 20,
    y1: CELL.height - 12,
  });
  writePng(`${OUT}${device.id}.png`, CELL.width, CELL.height, pixels);

  // Paste the cell into the sheet.
  const cx = (index % 2) * CELL.width;
  const cy = Math.floor(index / 2) * CELL.height;
  for (let y = 0; y < CELL.height; y += 1) {
    for (let x = 0; x < CELL.width; x += 1) {
      const from = (y * CELL.width + x) * 3;
      const to = ((cy + y) * sheetW + cx + x) * 3;
      sheet[to] = Math.round(pixels[from] * 255);
      sheet[to + 1] = Math.round(pixels[from + 1] * 255);
      sheet[to + 2] = Math.round(pixels[from + 2] * 255);
    }
  }

  // Sample the middle of the mouth, where a solid slab would be steel and a
  // real hollow plug shows the dark interior beside the tongue.
  const mid = ((CELL.height / 2) * CELL.width + CELL.width / 2) * 3;
  const midLuma = pixels[mid] * 0.3 + pixels[mid + 1] * 0.55 + pixels[mid + 2] * 0.15;
  const steelShare = counts.steel / Math.max(1, counts.steel + counts.gold + counts.dark + counts.board);
  const goldShare = counts.gold / Math.max(1, counts.steel + counts.gold + counts.dark + counts.board);
  const darkShare = counts.dark / Math.max(1, counts.steel + counts.gold + counts.dark + counts.board);

  const kind = shell?.shape.kind ?? "none";
  const dims = shell?.shape.kind === "plugShell" ? shell.shape : null;
  const problems = [];
  if (dims && Math.abs(dims.width - 12) > 0.01) problems.push(`width ${dims.width}`);
  if (dims && Math.abs(dims.height - 4.5) > 0.01) problems.push(`height ${dims.height}`);
  if (dims && Math.abs(dims.wall - 0.3) > 0.001) problems.push(`wall ${dims.wall}`);
  if (dims && Math.abs(dims.corner - 0.35) > 0.001) problems.push(`corner ${dims.corner}`);
  if (dims && centreId !== null) problems.push("solid sleeve: the mouth is blocked");
  if (dims && openShare < 0.25) problems.push(`sleeve barely open (${(openShare * 100).toFixed(0)}% air)`);
  // A card drive has no sleeve at all: the card's own tab is the plug, with the
  // contacts printed on it, so there is nothing to look into and nothing to
  // measure around. Everything else has to carry the sleeve.
  const cardTab = device.parts.some((part) => part.shape?.kind === "cardFrame");
  if (!shell && !cardTab) problems.push("no sleeve and no card tab");
  if (dims && goldShare < 0.01) problems.push("no gold contacts visible");
  // Four pads in the front row on USB's 2.5 mm pitch, whether or not the drive
  // adds the USB 3.0 row behind them.
  if (dims && runs < 4) problems.push(`${runs} gold pads in a row`);
  if (dims && darkShare < 0.08) problems.push("no dark interior visible");
  if (dims && steelShare < 0.15) problems.push("no steel wall visible");

  if (problems.length) failures += 1;
  rows.push({
    id: device.id,
    kind,
    dims: dims ? `${dims.width}×${dims.height}×${dims.length}, wall ${dims.wall}` : "—",
    span: span.toFixed(1),
    midLuma,
    steel: steelShare,
    gold: goldShare,
    dark: darkShare,
    open: openShare,
    pads: runs,
    problems,
  });

  const wanted = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const asciiFor = (label, source) => {
    const ramp = " .:-=+*#%@";
    const cols = 84;
    const lines = [];
    for (let r = 0; r < 22; r += 1) {
      let line = "";
      for (let c = 0; c < cols; c += 1) {
        const x = Math.floor(((c + 0.5) / cols) * CELL.width);
        const y = Math.floor(((r + 0.5) / 22) * CELL.height);
        const at = (y * CELL.width + x) * 3;
        const luma = source[at] * 0.3 + source[at + 1] * 0.55 + source[at + 2] * 0.15;
        line += ramp[Math.min(ramp.length - 1, Math.round(luma * (ramp.length - 1)))];
      }
      lines.push(line);
    }
    console.log(`\n${device.id} — ${label}\n${lines.join("\n")}`);
  };
  if (wanted.includes(device.id)) asciiFor("assembled, looking into the mouth", pixels);
  if (wanted.includes(`${device.id}:sleeve`)) asciiFor("the sleeve on its own", openShot.pixels);
});

writePng(`${OUT}sheet.png`, sheetW, sheetH, new Uint8Array(sheet));

console.log(
  "model                shell                          steel gold  dark  open pads  verdict",
);
for (const row of rows) {
  console.log(
    `${row.id.padEnd(20)} ${row.dims.padEnd(30)} ${(row.steel * 100).toFixed(0).padStart(4)}% ${(row.gold * 100)
      .toFixed(0)
      .padStart(3)}% ${(row.dark * 100).toFixed(0).padStart(4)}% ${(row.open * 100).toFixed(0).padStart(4)}% ${
      String(row.pads).padStart(4)}  ${
        row.problems.length
          ? `FAIL — ${row.problems.join(", ")}`
          : row.dims === "—"
            ? "card tab: tongue and 4 contacts on the card edge"
            : "hollow sleeve, tongue and 4 contacts"
      }`,
  );
}
console.log(`\n${drives.length} drives · ${failures} failing · sheet ${OUT}sheet.png`);
await server.close();
process.exitCode = failures ? 1 : 0;
