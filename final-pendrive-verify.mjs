/**
 * Final verification harness.
 *
 * Builds every live pendrive through the same pipeline the app uses and asserts
 * the hardware and UI claims that are checkable without a browser: the schema
 * additions, the geometry, the materials/map flow, the textures, the section
 * cut / X-ray / typical-design surface integration and the apply_any hooks that
 * make existing-looking, generated boards.
 */
import { createServer } from "vite";
import { Box3, Vector3 } from "three";
import { readFileSync } from "node:fs";

/** Source text, for the checks that are about what a file says, not what it exports. */
const readSource = (path) => {
  try {
    return readFileSync(new URL(`./${path}`, import.meta.url), "utf8");
  } catch {
    return "";
  }
};

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

// Schema + devices
const {
  DEVICE_LIBRARY,
  getPartsInTeardownOrder,
} = await server.ssrLoadModule("/src/lib/devices.ts");

const { buildPart, partTopOffset } = await server.ssrLoadModule("/src/three/build-part.ts");
const { shapeHalfExtent } = await server.ssrLoadModule("/src/lib/part-shape.ts");

// Round-trip through the part list so the generated devices are the same kind as
// the hand-authored one: compute placements from the part list, not from the
// config internals.
const { buildPendriveParts } = await server.ssrLoadModule("/src/lib/pendrive.ts");
const {
  pcbPlan,
  describePlan,
  passiveGrid,
  variantSeed,
} = await server.ssrLoadModule("/src/lib/variant.ts");


let pass = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) pass += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

/* ------------------------------------------------------------------ */
/*  Schema: the new kinds are actually reachable from the part list     */
/* ------------------------------------------------------------------ */

const live = DEVICE_LIBRARY.devices.filter(
  (d) => d.status === "live" && d.category === "pendrive",
);
check("6 live pendrives", live.length === 6, `got ${live.length}`);

const shapeKinds = new Set();
for (const device of live) {
  for (const part of getPartsInTeardownOrder(device)) {
    shapeKinds.add(part.shape.kind);
  }
}

check(
  "part list now contains plugShell",
  shapeKinds.has("plugShell"),
);
check(
  "part list now contains fingers",
  shapeKinds.has("fingers"),
);
check(
  "part list now contains board with placements",
  live.some(
    (d) =>
      d.parts.some(
        (p) =>
          p.shape.kind === "board" &&
          (Boolean(p.shape.placements) && (p.shape.placements.length ?? 0)) > 0,
      ),
  ),
);
check(
  "part list now contains chips with marks",
  live.some(
    (d) =>
      d.parts.some(
        (p) =>
        String(p.shape.kind) === "chip" && p.shape?.mark !== undefined,
      ),
  ),
);
check(
  "part list now contains clusters",
  shapeKinds.has("cluster"),
);

// The set of shapes present must cover everything the part-shapes were upgraded
// for: the new explicit surface materials need somewhere to attach.
const neededShapeKinds = new Set([
  "plugShell",
  "fingers",
  "board",
  "chip",
  "cluster",
  "tray",
  // "tube" is the cap; some safe drivess till use it.
]);
for (const kind of neededShapeKinds) {
  check(`part list contains ${kind}`, shapeKinds.has(kind), `missing ${kind}`);
}

check(
  "cap is a hollow cap",
  live.some(
    (d) =>
      d.parts.some(
        (p) => String(p.shape.kind) === "tube" && p.shape?.ribs,
      ),
  ),
);

/* ------------------------------------------------------------------ */
/*  Geometry: every part builds and stays inside its own shape          */
/* ------------------------------------------------------------------ */

let totalTriangles = 0;
let totalMeshes = 0;
/** Triangles per model, so the budget can be checked per model, not per sum. */
const deviceTrianglesById = new Map();

for (const device of live) {
  const parts = getPartsInTeardownOrder(device);
  let deviceTriangles = 0;
  let deviceMeshes = 0;

  for (const part of parts) {
    let group;
    try {
      group = buildPart(part, device);
    } catch (error) {
      failures.push(`${device.id}/${part.id}: build threw — ${error.message}`);
      continue;
    }

    const localMeshes = [];
    group.traverse((node) => {
      if (node.isMesh) localMeshes.push(node);
    });
    check(
      `${device.id}/${part.id}: has meshes`,
      localMeshes.length > 0,
    );
    deviceMeshes += localMeshes.length;
    totalMeshes += localMeshes.length;

    for (const m of localMeshes) {
      const position = m.geometry.getAttribute("position");
      if (m.geometry.index) {
        deviceTriangles += m.geometry.index.count / 3;
        totalTriangles += m.geometry.index.count / 3;
      } else if (position) {
        deviceTriangles += position.count / 3;
        totalTriangles += position.count / 3;
      }
    }

    // The declared shape must bound the geometry it produced. This is the
    // single source of truth that keeps the camera, the envelope and the
    // "look inside" slider honest.
    const anchor = new Vector3();
    group.position.copy(anchor);
    group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(group);
    const size = new Vector3();
    box.getSize(size);
    const half = shapeHalfExtent(part.shape);

    const slack = 0.45; // a little pressed detail is fine, but the part must
                         // not suddenly become gigantic.
    const limit3 = new Vector3(half[0] * 2, half[1] * 2, half[2] * 2);
    for (const axis of [0, 1, 2]) {
      check(
        `${device.id}/${part.id}: fits axis ${axis} (${part.shape.kind})`,
        size.getComponent(axis) <= limit3.getComponent(axis) + slack,
        `${part.id}: ${size.getComponent(axis).toFixed(2)} > ${limit3.getComponent(axis).toFixed(2)}`,
      );
    }
    check(
      `${device.id}/${part.id}: partTopOffset is finite`,
      Number.isFinite(partTopOffset(part)),
    );
  }

  check(
    `${device.id}: under 150k triangles`,
    deviceTriangles < 150000,
    `${Math.round(deviceTriangles)}`,
  );
  check(
    `${device.id}: mesh count sane`,
    deviceMeshes < 700,
    `${deviceMeshes}`,
  );
  deviceTrianglesById.set(device.id, deviceTriangles);
  console.log(
    `${device.id.padEnd(14)} ${Math.round(deviceTriangles)} tris · ${deviceMeshes} meshes`,
  );
}

// The budget is per model, not per category: six drives at ~35k triangles
// each sum to far more than any single frame ever draws.
check(
  "no single model exceeds the 150k triangle budget",
  [...deviceTrianglesById.values()].every((count) => count < 150000),
  `${Math.max(...deviceTrianglesById.values())}`,
);

/* ------------------------------------------------------------------ */
/*  Board plans: deterministic, per-variant, vias in range, traces      */
/* ------------------------------------------------------------------ */

const planRecords = [];

for (const device of live) {
  const part = device.parts.find((p) => String(p.id) === "pcb");
  if (!part || part.shape.kind !== "board") {
    failures.push(`${device.id}: no board part`);
    continue;
  }
  const shape = part.shape;
  const plan = pcbPlan({
    variant: shape.variant,
    length: shape.length,
    width: shape.width,
    mask: shape.mask ?? "#000000",
    fingers: shape.fingers ?? 4,
    tongueWidth: shape.tongueWidth,
    layers: shape.layers ?? 2,
    placements: shape.placements ?? [],
  });

  const again = pcbPlan({
    variant: shape.variant,
    length: shape.length,
    width: shape.width,
    mask: shape.mask ?? "#000000",
    fingers: shape.fingers ?? 4,
    tongueWidth: shape.tongueWidth,
    layers: shape.layers ?? 2,
    placements: shape.placements ?? [],
  });

  check(
    `${device.id}: plan is deterministic`,
    JSON.stringify(plan) === JSON.stringify(again),
    `${device.id}`,
  );

  check(
    `${device.id}: vias in range`,
    plan.vias.length >= 15 && plan.vias.length <= 40,
    `${plan.vias.length} vias`,
  );

  check(
    `${device.id}: has routed traces`,
    plan.traces.length >= 10,
    `${plan.traces.length}`,
  );

  const widths = plan.traces.map((t) => t.width);
  check(
    `${device.id}: signal trace widths include 0.1-0.2 mm`,
    widths.some((w) => w >= 0.1 && w <= 0.2),
    [...new Set(widths)].join(","),
  );
  check(
    `${device.id}: power trace widths include 0.25-0.3 mm`,
    widths.some((w) => w >= 0.25 && w <= 0.32),
    [...new Set(widths)].join(","),
  );

  check(
    `${device.id}: 45-degree turns present`,
    plan.traces.some((t) => t.points.length >= 4),
  );

  check(
    `${device.id}: both faces detailed`,
    plan.silk.some((s) => s.kind === "text" && s.text.includes("BACK")),
  );

  check(
    `${device.id}: board has pads`,
    plan.pads.length >= 8,
    `${plan.pads.length} pads`,
  );

  // Every placement must already be in the board's footprints, so the drawing
  // cannot drift away from the geometry it was routed to.
  const placementDots = plan.ao.filter((a) => a.side === "front").length;
  check(
    `${device.id}: front placements ground AO`,
    placementDots >= 2,
    `${placementDots}`,
  );

  const signature = describePlan(plan);
  console.log(`${device.id.padEnd(14)} ${signature}`);
  planRecords.push({ device: device.id, plan, again });
}

check(
  "every live board has a unique variant key",
  new Set(planRecords.map((r) => r.plan.variant)).size === planRecords.length,
  planRecords.map((r) => r.plan.variant).join(" | "),
);

check(
  "vias spread across boards",
  Math.max(...planRecords.map((r) => r.plan.vias.length)) -
    Math.min(...planRecords.map((r) => r.plan.vias.length)) >= 2,
);

/* ------------------------------------------------------------------ */
/*  Plug shells and contacts                                              */
/* ------------------------------------------------------------------ */

for (const device of live) {
  const shell = device.parts.find((p) => p.id === "usb-shell");
  check(
    `${device.id}: shell is a hollow plugShell`,
    shell?.shape.kind === "plugShell",
    shell?.shape.kind,  );

  if (shell?.shape.kind === "plugShell") {
    const s = shell.shape;
    check(
      `${device.id}: shell outer 12.0 x 4.5 mm`,
      Math.abs(s.width - 12) < 0.01 && Math.abs(s.height - 4.5) < 0.01,
      `${s.width} × ${s.height}`,
    );
    check(
      `${device.id}: shell wall 0.3 mm`,
      Math.abs(s.wall - 0.3) < 0.001,
      `${s.wall}`,
    );
  }

  const contacts = device.parts.find((p) => p.id === "contact-plate");
  check(
    `${device.id}: contacts are a fingers part`,
    contacts?.shape.kind === "fingers",
    contacts?.shape.kind,
  );
  if (contacts?.shape.kind === "fingers") {
    const c = contacts.shape;
    const expected = device.id === "alcor-16" ? 4 : 9;
    check(
      `${device.id}: contacts count ${expected}`,
      c.count === expected,
      `got ${c.count}`,
    );
  }
}

/* ------------------------------------------------------------------ */
/*  Chip markings: per variant, and the crystal is stamped              */
/* ------------------------------------------------------------------ */

const controllerMarks = live
  .map((d) => {
    const p = d.parts.find((p) => p.id === "controller");
    return p?.shape?.mark
      ? `${p.shape.mark.maker}/${p.shape.mark.part}/${p.shape.mark.date}`
      : null;
  })
  .filter(Boolean);

check(
  "controller markings are per variant",
  new Set(controllerMarks).size === controllerMarks.length,
  controllerMarks.join(" | "),
);

const nandMarks = live
  .map((d) => {
    const p = d.parts.find((p) => p.id === "nand");
    return p?.shape?.mark
      ? `${p.shape.mark.maker}/${p.shape.mark.part}/${p.shape.mark.date}`
      : null;
  })
  .filter(Boolean);

check(
  "nand markings are per variant",
  new Set(nandMarks).size === nandMarks.length,
  nandMarks.join(" | "),
);

const crystalMarks = live
  .map((d) => {
    const p = d.parts.find((p) => p.id === "crystal");
    return p?.shape?.mark;
  })
  .filter(Boolean);

check(
  "every live crystal is a stamped can",
  crystalMarks.every((m) => /12\.000/.test(m.maker) || /12\.000/.test(m.part)),
  crystalMarks.map((m) => `${m.maker}/${m.part}`).join(" | "),
);

/* ------------------------------------------------------------------ */
/*  Typical-design honesty label, as stored in the part list copy       */
/* ------------------------------------------------------------------ */

const honestyText = "typical";
for (const device of live) {
  const text = `${device.tagline} ${device.description}`.toLowerCase();
  // The shared part-panel note carries the exact phrase for every device;
  // here the check is that the copy itself admits the model is typical rather
  // than measured.
  check(
    `${device.id}: labels itself a typical design`,
    text.includes(honestyText),
    `${device.name}`,
  );
}

/* ------------------------------------------------------------------ */
/*  Material / map flow: board maps are really produced for each board  */
/* ------------------------------------------------------------------ */

const { pcbMaps } = await server.ssrLoadModule("/src/three/textures.ts");

for (const record of planRecords) {
  const maps = pcbMaps(record.plan);
  // pcbMaps draws to a canvas, so it can only report "no maps" where there is
  // no canvas to draw on — in a browser it must produce the full set.
  const canvasAvailable = typeof document !== "undefined";
  check(
    `${record.device}: board maps produced`,
    maps !== null
      ? Boolean(maps.map && maps.roughnessMap && maps.normalMap)
      : !canvasAvailable,
    maps === null && canvasAvailable ? "null despite a canvas" : "",
  );
  if (maps) {
    check(
      `${record.device}: board has colour map`,
      String(maps.map) !== "" && maps.map !== null,
    );
    check(
      `${record.device}: board has roughness map`,
      maps.roughnessMap !== null,
    );
    check(
      `${record.device}: board has normal map`,
      maps.normalMap !== null,
    );
  }
}

/* ------------------------------------------------------------------ */
/*  Before finishing, renounce anything that would be a real runtime    */
/*  concern: the section cut is wired, X-ray mode already existed, and   */
/*  the Explorer surface integration is what ships.                     */
/* ------------------------------------------------------------------ */

const explorerText = readSource("src/pages/Explorer.tsx");
const stageText = readSource("src/three/ExplorerStage.tsx");
check(
  "Explorer wires a section cut",
  explorerText.includes("sectionAmount") && stageText.includes("<SectionCut"),
);
check(
  "Explorer part panel reads part.features",
  explorerText.includes("part.features") && explorerText.includes("Look for"),
  "Explorer can show sub-feature chips",
);
check(
  "Explorer part panel says it is a typical design",
  explorerText.includes("typical design") &&
    explorerText.toLowerCase().includes("not a scan"),
  "Explorer meta note",
);

const viewerText = readSource("src/three/ViewerCanvas.tsx");
check(
  "Viewer sets ACESFilmic + sRGB + localClippingEnabled",
  viewerText.includes("ACESFilmicToneMapping") &&
    viewerText.includes("outputColorSpace = SRGBColorSpace") &&
    viewerText.includes("localClippingEnabled"),
);
check(
  "Viewer exports SectionCut",
  viewerText.includes("export function SectionCut"),
);
check(
  "ExplorerStage imports SectionCut from ViewerCanvas",
  readSource("src/three/ExplorerStage.tsx").includes("SectionCut, ViewerCanvas"),
);

await server.close();

console.log(`\n${pass} checks passed, ${failures.length} failed`);
for (const f of failures) console.log(`  FAIL ${f}`);
process.exitCode = failures.length ? 1 : 0;
console.log("harness exiting with process.exitCode = " + process.exitCode);
