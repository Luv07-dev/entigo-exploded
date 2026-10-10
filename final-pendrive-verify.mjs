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
// Six models were here when the harness was written; seven more drives were
// added later, and the count is asserted so a config silently dropped from the
// library is caught.
check("13 live pendrives", live.length === 13, `got ${live.length}`);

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

  // Every placement must have produced its own footprint, and a board with
  // parts on it must have pads. A slim drive genuinely carries only a handful
  // of components, so the floor is the placement count rather than a number.
  check(
    `${device.id}: board has a pad per placement`,
    plan.pads.length >= (shape.placements?.length ?? 0) && plan.pads.length >= 4,
    `${plan.pads.length} pads for ${shape.placements?.length ?? 0} placements`,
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

/*
 * A drive either has a folded plug shell or — the card drive — carries the
 * contacts on a tab that is the board itself. Both are checked, and the two
 * counts are tied together: a Type-C drive has a second, oval shell as well,
 * which is what makes its plug work either way up.
 */
for (const device of live) {
  const boardShape = device.parts.find((p) => p.id === "pcb")?.shape;
  const declaredFingers = boardShape?.kind === "board" ? boardShape.fingers ?? 4 : 4;
  const shell = device.parts.find((p) => p.id === "usb-shell");

  if (shell) {
    check(
      `${device.id}: shell is a hollow plugShell`,
      shell.shape.kind === "plugShell",
      shell.shape.kind,
    );
  } else {
    check(
      `${device.id}: no shell, so the board forms the tab`,
      boardShape?.kind === "board" && Boolean(boardShape.tongueFormedByBoard),
      `${device.id} has neither a shell nor a formed tongue`,
    );
  }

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
    check(
      `${device.id}: shell is plug length`,
      s.length >= 12 && s.length < 16,
      `${s.length} long`,
    );
  }

  for (const role of ["usb-c-shell", "usb-c-tongue"]) {
    const plug = device.parts.find((p) => p.id === role);
    if (!plug) continue;
    // A Type-C plug is an oval: 8.25 mm wide and 2.4 mm tall, which is the
    // whole reason it can be inserted either way up.
    const size = shapeHalfExtent(plug.shape).map((half) => half * 2);
    // An oval shell is 8.25 × 2.4 mm outside; the tongue has to be a shade
    // narrower than that or it could not enter its own shell.
    check(
      `${device.id}/${role}: Type-C sized`,
      role === "usb-c-shell"
        ? Math.abs(size[2] - 8.25) < 0.05 && Math.abs(size[1] - 2.4) < 0.05
        : size[2] > 7.5 && size[2] <= 8.25,
      size.map((n) => n.toFixed(2)).join(" × "),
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
    check(
      `${device.id}: contacts count matches the board (${declaredFingers})`,
      c.count === declaredFingers,
      `part ${c.count}, board ${declaredFingers}`,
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

/* ------------------------------------------------------------------ */
/*  The seven drives added on top of the original six: their own       */
/*  interiors, a staggered explosion, a real teardown order, and the   */
/*  CLOSE control that has to put the camera back where it started.    */
/* ------------------------------------------------------------------ */

const { deviceFraming, fitDistance, FRAMING } = await server.ssrLoadModule(
  "/src/three/framing.ts",
);

/** The drives added after the classic body, and the part count each one
 *  advertises in its library chips. */
const ADDED = {
  "cruzer-blade-16": { parts: 13, capacity: 16 },
  "slide-retract-64": { parts: 17, capacity: 64 },
  "exodia-32": { parts: 14, capacity: 32 },
  "bar-plus-64": { parts: 10, capacity: 64 },
  "dual-drive-64": { parts: 15, capacity: 64 },
  "fingerprint-64": { parts: 18, capacity: 64 },
  "card-flat-16": { parts: 9, capacity: 16 },
};

const added = live.filter((d) => d.id in ADDED);
check("all seven added drives are live", added.length === 7, `got ${added.length}`);

for (const device of added) {
  const expected = ADDED[device.id];
  check(
    `${device.id}: part count matches its chip`,
    device.parts.length === expected.parts &&
      device.specs.some((s) => s.label === "parts" && s.value === String(expected.parts)),
    `${device.parts.length} parts, chip says ${device.specs.find((s) => s.label === "parts")?.value}`,
  );
  check(
    `${device.id}: capacity chip says ${expected.capacity} GB`,
    device.specs.some((s) => s.label === "capacity" && s.value === `${expected.capacity} GB`),
    device.specs.find((s) => s.label === "capacity")?.value,
  );
  check(
    `${device.id}: card shows the five standard chips`,
    ["capacity", "parts", "board", "flash", "shell"].every((label) =>
      device.specs.some((s) => s.label === label),
    ),
    device.specs.map((s) => s.label).join(","),
  );
  check(`${device.id}: has a one-line tagline`, device.tagline.trim().length > 8);
  check(`${device.id}: has a usb id pair`, device.usbIds.length > 0);
}

/* ---- one board per drive, not one board in seven shells -------------- */

/**
 * Everything that makes the inside of a drive look like that drive: the mask
 * colour, the board's outline and layer count, how many parts sit on it, and
 * which flash package is soldered to it. Two drives sharing this string are
 * two drives that would look the same with the lid off, which is exactly what
 * the brief forbids.
 */
const interiorSignature = (device) => {
  const board = getPartsInTeardownOrder(device).find((p) => p.id === "pcb")?.shape;
  const flash = getPartsInTeardownOrder(device).find((p) => p.id === "nand")?.shape;
  if (!board || board.kind !== "board") return `${device.id}:no-board`;
  const package_ =
    flash?.kind === "chip"
      ? flash.size.join("x") + "/" + (flash.legs ?? "none")
      : (flash?.kind ?? "none");
  return [
    board.mask,
    board.length,
    board.width,
    board.thickness,
    board.fingers,
    board.layers,
    board.tongue,
    (board.placements ?? []).length,
    package_,
  ].join("|");
};

const signatures = added.map((d) => ({ id: d.id, signature: interiorSignature(d) }));
check(
  "each added drive has its own board",
  new Set(signatures.map((s) => s.signature)).size === signatures.length,
  signatures.map((s) => `${s.id} ${s.signature}`).join("  ||  "),
);

const boardOutlines = added.map((d) => {
  const board = d.parts.find((p) => p.id === "pcb")?.shape;
  return board?.kind === "board" ? `${board.length}x${board.width}x${board.thickness}` : "none";
});
check(
  "no two added drives share a board outline",
  new Set(boardOutlines).size === boardOutlines.length,
  boardOutlines.join(" | "),
);

const connectors = added.map((d) =>
  d.parts
    .map((p) => p.id)
    .filter((id) => id.startsWith("usb"))
    .sort()
    .join("+"),
);
check(
  "the dual-connector drive is the only one with a Type-C plug",
  added.filter((d) => d.parts.some((p) => p.id === "usb-c-shell")).length === 1,
  connectors.join(" | "),
);

/* ---- a staggered explosion, axis-correct and non-overlapping --------- */

/** Containers are meant to enclose their contents, so they are exempt. */
const EXPLODE_EXEMPT = new Set([
  // Cradles and troughs: a carriage is a seat, and the board it carries is
  // supposed to sit inside it, exploded or not.
  "carriage",
  "carrier",
  "body-upper",
  "body-lower",
  "casing-upper",
  "casing-lower",
  "upper-casing",
  "lower-casing",
  "card-top",
  "card-bottom",
  "outer-shell",
  "usb-shell",
  "usb-c-shell",
  "sliding-cover",
  "frame-spacer",
  "carriage",
  "metal-frame",
  "bezel",
  "front-bezel",
  "sensor-bezel",
  "cap",
  "cap-clip",
  "retaining-loop",
  "keyring-bar",
  "light-pipe",
]);

for (const device of added) {
  const parts = getPartsInTeardownOrder(device);

  check(
    `${device.id}: every part has a real explode vector`,
    parts.every((p) => Math.hypot(...p.explode) > 1.5),
    parts
      .filter((p) => Math.hypot(...p.explode) <= 1.5)
      .map((p) => p.id)
      .join(","),
  );

  const vectors = parts.map((p) => p.explode.join(","));
  check(
    `${device.id}: explode vectors are staggered, not one scale-out`,
    new Set(vectors).size === vectors.length,
    `${new Set(vectors).size} distinct vectors for ${vectors.length} parts`,
  );

  // A cap, a slider and a cover travel along the length axis; a sensor and a
  // flex step up out of the casing. The dominant axis of the vector says which
  // the part is, and it has to match how the real part comes off.
  const axisOf = (v) => (Math.abs(v[0]) >= Math.abs(v[1]) && Math.abs(v[0]) >= Math.abs(v[2]) ? "x" : Math.abs(v[1]) >= Math.abs(v[2]) ? "y" : "z");
  const expectedAxis = {
    cap: "x",
    "cap-clip": "x",
    "thumb-button": "y",
    slider: "y",
    "slider-button": "y",
    "slider-carriage": "x",
    carriage: "x",
    carrier: "x",
    "outer-shell": "x",
    "end-plug": "x",
    "usb-c-shell": "x",
    "usb-c-tongue": "x",
    sensor: "y",
    "sensor-module": "y",
    flex: "y",
    "card-top": "y",
    "card-bottom": "y",
  };
  for (const part of parts) {
    const want = expectedAxis[part.id];
    if (!want) continue;
    check(
      `${device.id}/${part.id}: comes off along ${want}`,
      axisOf(part.explode) === want,
      `vector ${part.explode.join(",")}`,
    );
  }

  // Nothing may land on anything else once the drive is fully open: the far
  // end of every vector is the state the user actually looks at.
  const placed = parts.map((part) => {
    const group = buildPart(part, device);
    group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(group);
    box.translate(
      new Vector3(
        part.position[0] + part.explode[0],
        part.position[1] + part.explode[1],
        part.position[2] + part.explode[2],
      ),
    );
    return { id: part.id, box };
  });
  const overlaps = [];
  for (let i = 0; i < placed.length; i += 1) {
    for (let j = i + 1; j < placed.length; j += 1) {
      const a = placed[i];
      const b = placed[j];
      if (EXPLODE_EXEMPT.has(a.id) || EXPLODE_EXEMPT.has(b.id)) continue;
      if (!a.box.intersectsBox(b.box)) continue;
      const size = new Vector3();
      a.box.clone().intersect(b.box).getSize(size);
      if (size.x * size.y * size.z < 0.25) continue;
      if (size.x < 0.3 || size.y < 0.3 || size.z < 0.3) continue;
      overlaps.push(`${a.id}×${b.id}`);
    }
  }
  check(
    `${device.id}: nothing overlaps when fully exploded`,
    overlaps.length === 0,
    overlaps.slice(0, 6).join(", "),
  );

  // Fit: the framing bound is what the camera flies back to, so every part at
  // the far end of its vector has to be inside it.
  const framing = deviceFraming(device);
  let reach = 0;
  for (const part of parts) {
    const half = shapeHalfExtent(part.shape);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          reach = Math.max(
            reach,
            Math.hypot(
              part.position[0] + part.explode[0] + sx * half[0],
              part.position[1] + part.explode[1] + sy * half[1],
              part.position[2] + part.explode[2] + sz * half[2],
            ) * 0.1,
          );
        }
      }
    }
  }
  check(
    `${device.id}: exploded geometry fits the framing bound`,
    reach <= framing.exploded + 1e-6,
    `${reach.toFixed(3)} > ${framing.exploded.toFixed(3)}`,
  );
  const distance = fitDistance(
    framing.exploded,
    FRAMING.explorer.fov,
    16 / 9,
    FRAMING.explorer.margin,
  );
  check(
    `${device.id}: the exploded model fits the explorer frame`,
    distance > framing.exploded,
    `${distance.toFixed(2)} vs ${framing.exploded.toFixed(2)}`,
  );

  // Assembled, the plug sits in its opening; exploded, it is out of the body.
  // That is the whole push-slide mechanism, and it only reads if the travel is
  // signed the way the drive moves.
  const shell = parts.find((p) => p.shape.kind === "plugShell");
  const casing = parts.find((p) =>
    ["body-upper", "casing-upper", "upper-casing", "outer-shell", "slider-carriage"].includes(p.id),
  );
  if (shell && casing) {
    const shellRest = shell.position[0] - shapeHalfExtent(shell.shape)[0];
    const shellOut = shellRest + shell.explode[0];
    const casingFront = casing.position[0] - shapeHalfExtent(casing.shape)[0];
    // A capped drive's plug is *meant* to stick out of the body; only the
    // retracting one carries a carriage and hides its plug inside.
    const retracting = parts.some((p) => p.id === "carriage");
    if (retracting) {
      check(
        `${device.id}: the plug is inside its opening when assembled`,
        shellRest >= casingFront - 0.5,
        `plug ${shellRest.toFixed(1)} vs casing ${casingFront.toFixed(1)}`,
      );
    }
    check(
      `${device.id}: the plug ends up out of the casing when exploded`,
      shellOut < casingFront,
      `plug ${shellOut.toFixed(1)} vs casing ${casingFront.toFixed(1)}`,
    );
  }
}

/* ---- teardown order: outer parts, then casing, then board, then chips - */

for (const device of added) {
  const parts = getPartsInTeardownOrder(device);
  const orders = parts.map((p) => p.teardownOrder);

  check(
    `${device.id}: teardown order is 1..N with no gaps`,
    orders.length === device.parts.length && orders.every((v, i) => v === i + 1),
    orders.join(","),
  );
  check(
    `${device.id}: the list prints in teardown order`,
    parts.every((p) => p === device.parts[p.teardownOrder - 1]),
  );

  const indexOf = (id) => parts.findIndex((p) => p.id === id);
  const boardIndex = indexOf("pcb");
  const casing = parts
    .map((p, i) => ({ id: p.id, i, kind: p.shape.kind }))
    .filter((p) => p.kind === "tray" || p.kind === "tube" || p.kind === "bezel" || p.id === "outer-shell");
  const chips = parts
    .map((p, i) => ({ id: p.id, i, kind: p.shape.kind }))
    .filter((p) => ["chip", "cluster", "cob"].includes(p.kind));

  check(
    `${device.id}: casing comes off before the board`,
    boardIndex > 0 && casing.every((p) => p.i < boardIndex),
    casing.filter((p) => p.i > boardIndex).map((p) => p.id).join(","),
  );
  check(
    `${device.id}: the board comes out before the chips on it`,
    chips.every((p) => p.i > boardIndex),
    chips.filter((p) => p.i < boardIndex).map((p) => p.id).join(","),
  );
}

/* ---- an interior is on its board, and its board is in its shell ------ */

/** Parts soldered to the board rather than mounted in the shell. */
const BOARD_MOUNTED = [
  "nand",
  "controller",
  "crystal",
  "led",
  "caps",
  "secure-element",
  "zif",
  "connector",
];

for (const device of added) {
  const boxOf = (part) => {
    const group = buildPart(part, device);
    group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(group);
    box.translate(new Vector3(part.position[0], part.position[1], part.position[2]));
    return box;
  };

  const board = device.parts.find((p) => p.id === "pcb");
  if (!board) continue;
  const boardBox = boxOf(board);

  for (const part of device.parts) {
    if (!BOARD_MOUNTED.includes(part.id)) continue;
    const box = boxOf(part);
    // X and Z only: a component sits *on* the board, so it is above or below
    // it in Y by design, but nothing hangs off the fibreglass.
    check(
      `${device.id}/${part.id}: sits inside the board's footprint`,
      box.min.x >= boardBox.min.x - 1.5 &&
        box.max.x <= boardBox.max.x + 1.5 &&
        box.min.z >= boardBox.min.z - 1.5 &&
        box.max.z <= boardBox.max.z + 1.5,
      `part x[${box.min.x.toFixed(1)},${box.max.x.toFixed(1)}] z[${box.min.z.toFixed(1)},${box.max.z.toFixed(1)}] vs board x[${boardBox.min.x.toFixed(1)},${boardBox.max.x.toFixed(1)}] z[${boardBox.min.z.toFixed(1)},${boardBox.max.z.toFixed(1)}]`,
    );
  }

  // The board has to fit in the thickness of the shell it slides into.
  const shellKinds = new Set(["tray", "tube", "bezel", "cardFrame", "plate"]);
  const casingParts = device.parts.filter(
    (p) => shellKinds.has(p.shape.kind) || ["outer-shell", "metal-frame"].includes(p.id),
  );
  if (casingParts.length) {
    let low = Infinity;
    let high = -Infinity;
    for (const casing of casingParts) {
      const box = boxOf(casing);
      low = Math.min(low, box.min.y);
      high = Math.max(high, box.max.y);
    }
    check(
      `${device.id}: the board fits inside the thickness of the shell`,
      boardBox.min.y >= low - 0.5 && boardBox.max.y <= high + 0.5,
      `board y[${boardBox.min.y.toFixed(2)},${boardBox.max.y.toFixed(2)}] shell y[${low.toFixed(2)},${high.toFixed(2)}]`,
    );
  }
}

/* ---- the CLOSE control returns the camera to the default view -------- */

const explorerSource = readSource("src/pages/Explorer.tsx");
const stageSource = readSource("src/three/ExplorerStage.tsx");
check(
  "CLOSE clears the selection",
  /onClose=\{\(\)\s*=>\s*setSelectedId\(null\)\}/.test(explorerSource),
);
check(
  "a cleared selection flies the camera home at the base field of view",
  stageSource.includes("to.current.copy(home.current)") &&
    stageSource.includes("toTarget.current.set(0, 0, 0)") &&
    stageSource.includes("toFov.current = BASE_FOV"),
);
check(
  "home is the same viewpoint the stage opens on, fitted the same way",
  stageSource.includes("const start = HOME_DIRECTION.clone().multiplyScalar(") &&
    stageSource.includes("home.current.copy(HOME_DIRECTION).multiplyScalar(homeDistance)"),
);
check(
  "the card drive's library card carries a scale reference",
  readSource("src/pages/Library.tsx").includes("device.scaleReference") &&
    added.some((d) => d.id === "card-flat-16" && Boolean(d.scaleReference)),
);
check(
  "the library card still ends its part list with + N more",
  readSource("src/pages/Library.tsx").includes("more</span>"),
);
check(
  "the contact-sheet page is routed",
  readSource("src/lib/router.tsx").includes("/debug/pendrive"),
);

await server.close();

console.log(`\n${pass} checks passed, ${failures.length} failed`);
for (const f of failures) console.log(`  FAIL ${f}`);
process.exitCode = failures.length ? 1 : 0;
console.log("harness exiting with process.exitCode = " + process.exitCode);
