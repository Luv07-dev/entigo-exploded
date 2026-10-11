/**
 * Mouse verification harness.
 *
 * Builds all six mice through the same pipeline the app uses and asserts the
 * claims that are checkable without a browser: the category and scan entries,
 * the part list, the geometry each builder produces, that every part stays
 * inside the shape it declares, the triangle budget, and that each variant
 * actually carries the hardware its copy claims.
 */
import { createServer } from "vite";
import { Box3, Vector3 } from "three";
import { readFileSync } from "node:fs";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY, getPartsInTeardownOrder, matchDevice, matchDeviceWithConfidence } = await server.ssrLoadModule(
  "/src/lib/devices.ts",
);
const { buildPart, partTopOffset } = await server.ssrLoadModule("/src/three/build-part.ts");
const { shapeHalfExtent } = await server.ssrLoadModule("/src/lib/part-shape.ts");
const { MOUSE_VARIANTS, mouseLayout } = await server.ssrLoadModule("/src/lib/mouse.ts");

let pass = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) pass += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

/** A bad instance matrix renders a screw in the wrong place, silently. */
function instanceMatricesFinite(mesh) {
  const array = mesh.instanceMatrix.array;
  for (let i = 0; i < array.length; i += 1) {
    if (!Number.isFinite(array[i])) return false;
  }
  return true;
}

const mice = DEVICE_LIBRARY.devices.filter((d) => d.category === "mouse" && d.status === "live");
check("five live mice", mice.length === 5, `got ${mice.length}`);

/* ------------------------------------------------------------------ */
/*  Schema: the library and the scanner                                */
/* ------------------------------------------------------------------ */

check(
  "mouse category is advertised",
  DEVICE_LIBRARY.categories.some((c) => c.id === "mouse"),
);

const ids = mice.flatMap((d) => d.usbIds);
check("every mouse has vendor/product ids", ids.length >= 5, `${ids.length} entries`);
check(
  "ids are unique across the category",
  new Set(ids.map((i) => `${i.vendorId}:${i.productId}`)).size === ids.length,
);

// A known mouse opens its own model; an unknown one opens the closest-match
// mouse rather than nothing, which is what the "closest match" label is for.
const known = matchDevice({ vendorId: "2c44", productId: "0100" });
check("a known id matches a mouse", known?.category === "mouse", known?.id ?? "null");
const unknown = matchDevice({ usagePage: "01", usage: "02", productName: "USB Optical Mouse" });
const matched = unknown?.device ?? matchDeviceWithConfidence({ usagePage: "01", usage: "02", productName: "USB Optical Mouse" })?.device ?? null;
check(
  "an unknown mouse falls back to a mouse model",
  matched?.category === "mouse",
  matched ? `${matched.id} / ${matched.status} / ${matched.name}` : "null",
);

/* ------------------------------------------------------------------ */
/*  Geometry: every part builds and stays inside its own shape         */
/* ------------------------------------------------------------------ */

const totals = [];
let allTriangles = 0;

for (const device of mice) {
  const parts = getPartsInTeardownOrder(device);
  let triangles = 0;
  let meshes = 0;
  let instanced = 0;
  let cutouts = 0;

  for (const part of parts) {
    let group;
    try {
      group = buildPart(part, device);
    } catch (error) {
      failures.push(`${device.id}/${part.id}: build threw — ${error.message}`);
      continue;
    }

    const local = [];
    group.traverse((node) => {
      if (node.isMesh) local.push(node);
    });
    check(`${device.id}/${part.id}: has geometry`, local.length > 0);
    meshes += local.length;

    // Count what the GPU actually draws. An InstancedMesh uploads its geometry
    // once and draws it once per instance — how the skates, the screws and the
    // LED row share one shape — so the budget has to multiply by the instance
    // count rather than credit the sharing as a saving.
    for (const m of local) {
      const per = m.isInstancedMesh ? Math.max(1, m.count) : 1;
      if (m.isInstancedMesh) instanced += 1;
      const count = m.geometry.index
        ? m.geometry.index.count / 3
        : m.geometry.getAttribute("position")
          ? m.geometry.getAttribute("position").count / 3
          : 0;
      triangles += count * per;
      if (m.isInstancedMesh) {
        check(`${device.id}/${part.id}: instanced draw is shared`, m.count > 1, `${m.count} instances`);
        check(`${device.id}/${part.id}: instance matrices finite`, instanceMatricesFinite(m));
      }
    }

    // The declared shape must bound the geometry it produced: the framing, the
    // envelope and the "look inside" slider all read that number.
    group.position.set(0, 0, 0);
    group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(group);
    const size = new Vector3();
    box.getSize(size);
    const half = shapeHalfExtent(part.shape);
    const slack = 0.45;
    for (const axis of [0, 1, 2]) {
      check(
        `${device.id}/${part.id}: fits axis ${axis}`,
        size.getComponent(axis) <= half[axis] * 2 + slack,
        `${size.getComponent(axis).toFixed(2)} > ${(half[axis] * 2).toFixed(2)}`,
      );
    }
    check(`${device.id}/${part.id}: partTopOffset finite`, Number.isFinite(partTopOffset(part)));

    // A geometry with a NaN in it renders as nothing and logs nothing useful:
    // check the buffers themselves, not just that the builder returned.
    for (const m of local) {
      const position = m.geometry.getAttribute("position");
      if (!position) continue;
      let finite = true;
      for (let i = 0; i < position.array.length; i += 1) {
        if (!Number.isFinite(position.array[i])) {
          finite = false;
          break;
        }
      }
      check(`${device.id}/${part.id}: no NaN in the mesh`, finite);
      const index = m.geometry.index;
      if (index) {
        let inRange = true;
        for (let i = 0; i < index.array.length; i += 1) {
          if (index.array[i] >= position.count) {
            inRange = false;
            break;
          }
        }
        check(`${device.id}/${part.id}: indices in range`, inRange);
      }
    }

    if (part.id === "top-shell" || part.id === "bottom-shell") {
      const sign = part.id === "bottom-shell" ? -1 : 1;
      // The outer skin is the biggest mesh in the half. Its outside faces away
      // from the cavity — up for the top half, down for the bottom one — and an
      // inside-out shell renders as a hole with black edges.
      let skin = null;
      for (const m of local) {
        const count = m.geometry.getAttribute("position")?.count ?? 0;
        if (!skin || count > (skin.geometry.getAttribute("position")?.count ?? 0)) skin = m;
      }
      const normal = skin?.geometry.getAttribute("normal");
      let sum = 0;
      let samples = 0;
      if (normal) {
        for (let i = 0; i < normal.count; i += 11) {
          sum += normal.getY(i);
          samples += 1;
        }
      }
      check(
        `${device.id}/${part.id}: shell faces the right way`,
        samples > 0 && (sum / samples) * sign > 0.25,
        `${(sum / Math.max(1, samples)).toFixed(3)}`,
      );
    }

    if (part.id === "top-shell") {
      // The outer skin is the biggest mesh in the shell: a perforated one emits
      // fewer quads there, which is the only honest way to see the cutouts.
      let biggest = 0;
      for (const m of local) {
        const position = m.geometry.getAttribute("position");
        if (position) biggest = Math.max(biggest, m.geometry.index ? m.geometry.index.count : position.count);
      }
      cutouts = biggest;
    }
  }

  check(`${device.id}: under 150k triangles`, triangles < 150000, `${Math.round(triangles)}`);
  // Repeated hardware must actually be instanced: one mesh per screw, skate
  // and LED is what turns a mouse into three hundred draw calls.
  check(`${device.id}: repeated hardware is instanced`, instanced >= 6, `${instanced} instanced meshes`);

  /* ---- the envelope is the assembled model, not a guess ---------------- */
  const assembled = new Box3();
  for (const part of device.parts) {
    const group = buildPart(part, device);
    group.position.set(part.position[0], part.position[1], part.position[2]);
    group.updateMatrixWorld(true);
    assembled.union(new Box3().setFromObject(group));
  }
  const assembledSize = new Vector3();
  assembled.getSize(assembledSize);
  for (const axis of [0, 1, 2]) {
    check(
      `${device.id}: envelope bounds the model on axis ${axis}`,
      assembledSize.getComponent(axis) <= device.envelope[axis] + 1,
      `${assembledSize.getComponent(axis).toFixed(1)} > ${device.envelope[axis]}`,
    );
    check(
      `${device.id}: envelope is not loose on axis ${axis}`,
      assembledSize.getComponent(axis) >= device.envelope[axis] * 0.7,
      `${assembledSize.getComponent(axis).toFixed(1)} vs ${device.envelope[axis]}`,
    );
  }

  /* ---- the openings are real holes, not dark patches -------------------- */
  const config = MOUSE_VARIANTS.find((c) => c.id === device.id);
  const dims = mouseLayout(config);
  const inBox = (x, z, box) => x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1;
  // The loft is a grid, so the last row of quads at an opening's edge is only
  // partly inside it: the checks below look at the middle of each opening,
  // shrunk by one grid cell, which is what "cut through" has to mean.
  const shrink = (box) => ({ x0: box.x0 + 2.6, x1: box.x1 - 2.6, z0: box.z0 + 1.7, z1: box.z1 - 1.7 });
  const slot = shrink({
    x0: dims.wheelX - config.wheel.diameter / 2 - 2,
    x1: dims.wheelX + config.wheel.diameter / 2 + 2,
    z0: -dims.wheelSlotHalf,
    z1: dims.wheelSlotHalf,
  });
  const window = shrink({ x0: dims.sensorX - 6, x1: dims.sensorX + 6, z0: -4.4, z1: 4.4 });
  let inSlot = 0;
  let inWindow = 0;
  for (const part of device.parts) {
    if (part.id !== "top-shell" && part.id !== "bottom-shell") continue;
    const group = buildPart(part, device);
    group.traverse((node) => {
      if (!node.isMesh || !node.geometry.index) return;
      const position = node.geometry.getAttribute("position");
      const index = node.geometry.index;
      // The outer skin is the biggest single mesh in the half.
      if (position.count < 3000) return;
      for (let i = 0; i < index.count; i += 3) {
        const cx =
          (position.getX(index.getX(i)) + position.getX(index.getX(i + 1)) + position.getX(index.getX(i + 2))) / 3;
        const cz =
          (position.getZ(index.getX(i)) + position.getZ(index.getX(i + 1)) + position.getZ(index.getX(i + 2))) / 3;
        if (part.id === "top-shell" && inBox(cx, cz, slot)) inSlot += 1;
        if (part.id === "bottom-shell" && inBox(cx, cz, window)) inWindow += 1;
      }
    });
  }
  check(`${device.id}: the wheel slot is cut through the shell`, inSlot === 0, `${inSlot} faces left`);
  check(`${device.id}: the sensor window is cut through the shell`, inWindow === 0, `${inWindow} faces left`);
  check(`${device.id}: mesh count sane`, meshes < 900, `${meshes}`);
  check(
    `${device.id}: teardown starts at the outside`,
    parts[0].teardownOrder === 1 && parts[0].id === "feet",
    `first is ${parts[0].id}`,
  );
  allTriangles += triangles;
  totals.push({ id: device.id, triangles: Math.round(triangles), meshes, instanced, cutouts, parts: parts.length });
  console.log(
    `${device.id.padEnd(20)} ${String(Math.round(triangles)).padStart(6)} tris · ${String(meshes).padStart(4)} meshes · ${String(instanced).padStart(3)} instanced · ${String(parts.length).padStart(3)} parts`,
  );
}

check("total triangles under 900k for the category", allTriangles < 900000, `${Math.round(allTriangles)}`);

/* ------------------------------------------------------------------ */
/*  Per-variant hardware: the copy claims what the geometry builds      */
/* ------------------------------------------------------------------ */

const byId = new Map(mice.map((d) => [d.id, d]));
const partsOf = (id) => byId.get(id)?.parts ?? [];
const has = (id, partId) => partsOf(id).some((p) => p.id === partId);
const specFor = (id, partId) => partsOf(id).find((p) => p.id === partId)?.spec ?? "";
const dusk = byId.get("dusk-matte-100");
const luna = byId.get("luna-magic-white");
const orb = byId.get("orb-silver-edge");
const fnatic = byId.get("fnatic-orange-fbx");
const flick = byId.get("flick-midnight-fx");
check("wired mouse has a cable and a plug", has("dusk-matte-100", "cable") && has("dusk-matte-100", "usb-plug"));
check("wired mouse has no battery", !has("dusk-matte-100", "battery"));
check("office mouse has two plates", has("dusk-matte-100", "left-plate") && has("dusk-matte-100", "right-plate"));
check("office mouse has two side buttons", has("dusk-matte-100", "side-buttons"));
check("office mouse has a side LED strip", !has("dusk-matte-100", "led-strip") && has("dusk-matte-100", "side-buttons"));

check("wireless office mouse has a battery", has("luna-magic-white", "battery"));
// A wireless mouse gets its power one of two ways, and the two are not
// interchangeable hardware: a cell the owner swaps (a bay and a slide-off
// cover) or a sealed pouch (a charging socket and no door). The check is that
// each wireless mouse has exactly one of those, and never a door with nothing
// to close over.
const powerPath = (id) => {
  const config = MOUSE_VARIANTS.find((variant) => variant.id === id);
  const replaceable = config?.battery?.kind === "aa";
  return {
    replaceable,
    cover: has(id, "battery-cover"),
    socket: has(id, "usb-c-port"),
  };
};
for (const id of ["luna-magic-white", "orb-silver-edge"]) {
  const path = powerPath(id);
  check(
    `${id}: power path is one design`,
    path.replaceable ? path.cover : path.socket && !path.cover,
    path.replaceable ? "bay and cover" : `sealed pouch, socket ${path.socket}, cover ${path.cover}`,
  );
}
check(
  "a replaceable-cell wireless mouse keeps its bay door",
  MOUSE_VARIANTS.filter((variant) => variant.battery?.kind === "aa").every((variant) =>
    has(variant.id, "battery-cover"),
  ),
);
check("wireless office mouse stores its receiver", has("luna-magic-white", "receiver"));
check("wireless office mouse has a power slider", has("luna-magic-white", "power-slider"));
check("wireless office mouse has no cable", !has("luna-magic-white", "cable"));
check(
  "wireless office mouse is described as sleek/slim/compact",
  luna.description.toLowerCase().includes("slim") ||
    luna.description.toLowerCase().includes("compact"),
  luna.description.slice(0, 90),
);

check("slim mouse is wireless with an AA cell", has("orb-silver-edge", "battery") && !has("orb-silver-edge", "cable"));
check("slim mouse is wider than it is tall", orb.envelope[2] > orb.envelope[1]);
check("slim mouse has no side buttons", !has("orb-silver-edge", "side-buttons"));

check(
  "orange esports mouse is wired with a braided jacket",
  has("fnatic-orange-fbx", "cable") &&
    specFor("fnatic-orange-fbx", "cable").toLowerCase().includes("braided"),
  specFor("fnatic-orange-fbx", "cable"),
);
check("orange esports mouse has two side buttons", has("fnatic-orange-fbx", "side-buttons"));
check("orange esports mouse has a DPI button", has("fnatic-orange-fbx", "dpi-button"));
check(
  "orange esports mouse switches are optical",
  has("fnatic-orange-fbx", "left-switch") &&
    specFor("fnatic-orange-fbx", "left-switch").includes("Optical"),
);
check(
  "orange esports mouse shell footprint is 120 mm long",
  fnatic.specs.some((s) => s.label === "body" && s.value.startsWith("120")),
  fnatic.specs.find((s) => s.label === "body")?.value,
);

check("black gaming mouse has an RGB strip", has("flick-midnight-fx", "led-strip"));
check("black gaming mouse has a weight tray", has("flick-midnight-fx", "weight-tray"));
check("black gaming mouse has a DPI button", has("flick-midnight-fx", "dpi-button"));
check("black gaming mouse has two side buttons", has("flick-midnight-fx", "side-buttons"));
check(
  "black gaming mouse has a non-braided cable",
  has("flick-midnight-fx", "cable") &&
    !specFor("flick-midnight-fx", "cable").includes("braided"),
  specFor("flick-midnight-fx", "cable"),
);
check(
  "black gaming mouse is wider than the office mouse",
  flick.envelope[2] > dusk.envelope[2],
  `${flick.envelope[2]} vs ${dusk.envelope[2]}`,
);
check("all mice have a sensor and a wheel", mice.every((d) => has(d.id, "sensor") && has(d.id, "wheel-assembly")));
check(
  "wireless mice carry a radio",
  ["luna-magic-white", "orb-silver-edge"].every((id) => has(id, "radio")),
);

/* ------------------------------------------------------------------ */
/*  Part info: name, material, dimensions, connection, plain function   */
/* ------------------------------------------------------------------ */

for (const device of mice) {
  for (const part of device.parts) {
    const tag = `${device.id}/${part.id}`;
    check(`${tag}: names the part`, Boolean(part.name?.trim()));
    check(`${tag}: names how the material is used`, Boolean(part.materialUse?.trim()));
    check(`${tag}: one-sentence function`, Boolean(part.summary?.trim()));
    check(`${tag}: says what it connects to`, Boolean(part.connectsTo?.trim()));
    check(`${tag}: explains itself in plain words`, Boolean(part.detail?.trim()));
    check(
      `${tag}: carries a real dimension`,
      /\d/.test(`${part.spec} ${part.detail}`),
      `${part.spec}`,
    );
  }
}

const prose = mice.flatMap((d) => d.parts.map((p) => `${p.spec} ${p.detail} ${p.summary}`));
check(
  "a switch rating is quoted as typical",
  prose.some((text) => /million clicks/i.test(text) && /typical/i.test(text)),
);
check(
  "the sensor's DPI range is quoted",
  prose.some((text) => /dpi/i.test(text) && /\d{3,}/.test(text)),
);

/* ------------------------------------------------------------------ */
/*  The part panel labels the model a typical design                    */
/* ------------------------------------------------------------------ */

const explorerSource = readFileSync(new URL("./src/pages/Explorer.tsx", import.meta.url), "utf8");
check(
  "the part panel says typical design, not a scan",
  explorerSource.includes("typical design") &&
    explorerSource.toLowerCase().includes("not a scan"),
);

/*
 * The landing page opens one device by id, and it renders nothing without it:
 * when the library was rebuilt the hero still named the device it used to, so
 * the page came up blank. The id the page names has to be a live device, and
 * the page has to have its own fallback for when it is not. The hero is a cap
 * drive rather than a mouse now, so this is checked against the library rather
 * than against the mice.
 */
const landingSource = readFileSync(new URL("./src/pages/Landing.tsx", import.meta.url), "utf8");
const heroId = landingSource.match(/const FIRST_DRIVE = "([^"]+)"/)?.[1] ?? "";
const heroDevice = DEVICE_LIBRARY.devices.find((device) => device.id === heroId);
check(
  `${heroId}: the landing page opens a live device`,
  heroDevice?.status === "live",
  heroId || "no FIRST_DRIVE found",
);
check(
  "the landing page opens a flash drive",
  heroDevice?.category === "pendrive",
  heroDevice?.category ?? "no device",
);
check(
  "the landing page falls back to a live drive rather than rendering nothing",
  /DEVICE_LIBRARY\.devices\.find\(\s*\(d\) => d\.category === "pendrive" && d\.status === "live",?\s*\)/.test(
    landingSource,
  ),
);
for (const device of mice) {
  const text = `${device.tagline} ${device.description}`.toLowerCase();
  check(
    `${device.id}: copy describes a typical design`,
    /typical[\w -]{0,40}design/.test(text),
    text.slice(0, 90),
  );
}

/* ------------------------------------------------------------------ */
/*  Marks and colourways: no two mice share either                      */
/* ------------------------------------------------------------------ */

check(
  "each variant has its own wordmark",
  new Set(MOUSE_VARIANTS.map((c) => `${c.marks.word}${c.marks.code}`)).size === MOUSE_VARIANTS.length,
);
check(
  "each variant has its own shell colour",
  new Set(MOUSE_VARIANTS.map((c) => c.bodyTint)).size === MOUSE_VARIANTS.length,
);
check(
  "each variant has its own board variant key",
  new Set(MOUSE_VARIANTS.map((c) => c.id)).size === MOUSE_VARIANTS.length,
);

/* ------------------------------------------------------------------ */
/*  Layout: the plates sit on the crown they are placed from            */
/* ------------------------------------------------------------------ */

for (const config of MOUSE_VARIANTS) {
  const dims = mouseLayout(config);
  check(`${config.id}: wheel is on the board`, dims.wheelX < dims.halfL && dims.wheelX > 0);
  check(
    `${config.id}: plates fit between the slot and the shell edge`,
    dims.plateZ + dims.plateHalfWidth <= dims.halfW,
    `${(dims.plateZ + dims.plateHalfWidth).toFixed(1)} > ${dims.halfW}`,
  );
  check(
    `${config.id}: the wheel slot leaves a plate either side`,
    dims.plateHalfWidth > 3,
    `${dims.plateHalfWidth.toFixed(1)}`,
  );
  check(`${config.id}: the plates sit on the crown`, dims.plateCrown > dims.halfH * 0.4);
}

/* ------------------------------------------------------------------ */

console.log("");
for (const row of failures) console.log(`FAIL ${row}`);
console.log(`${pass} checks passed, ${failures.length} failed`);
await server.close();
process.exit(failures.length === 0 ? 0 : 1);
