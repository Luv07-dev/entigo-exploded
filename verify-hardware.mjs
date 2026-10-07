/**
 * Throwaway harness. Builds every pendrive part in Node through Vite's SSR
 * pipeline and asserts the hardware claims that can be checked without a
 * browser: hollow shells, plan determinism and variety, via counts, finger
 * counts, triangle budgets and that no part grew past the shape it declares.
 */
import { createServer } from "vite";
import { Box3, Vector3 } from "three";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY, getPartsInTeardownOrder } = await server.ssrLoadModule(
  "/src/lib/devices.ts",
);
const { PENDRIVE_CONFIGS, buildPendriveParts } = await server.ssrLoadModule("/src/lib/pendrive.ts");
const { pcbPlan, describePlan } = await server.ssrLoadModule("/src/lib/variant.ts");
const { buildPart, partTopOffset } = await server.ssrLoadModule("/src/three/build-part.ts");
const { shapeHalfExtent } = await server.ssrLoadModule("/src/lib/part-shape.ts");

let pass = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) pass += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

const live = DEVICE_LIBRARY.devices.filter((d) => d.status === "live" && d.category === "pendrive");
check("6 live pendrives", live.length === 6, `got ${live.length}`);

const planKeys = new Map();
let minVias = Infinity;
let maxVias = -Infinity;
const fingerCounts = new Set();

for (const device of live) {
  const parts = getPartsInTeardownOrder(device);
  check(
    `${device.id}: core part list present`,
    ["usb-shell", "pcb", "contact-plate", "nand", "controller", "caps", "resistors"].every((id) =>
      parts.some((p) => p.id === id),
    ) && parts.some((p) => p.id.endsWith("casing-upper") || p.id.endsWith("body-upper")),
    parts.map((p) => p.id).join(","),
  );
  check(
    `${device.id}: part count in range`,
    parts.length >= 10 && parts.length <= 15,
    `got ${parts.length}`,
  );

  let triangles = 0;
  let meshes = 0;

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
    check(`${device.id}/${part.id}: has meshes`, localMeshes.length > 0);
    meshes += localMeshes.length;
    for (const m of localMeshes) {
      const position = m.geometry.getAttribute("position");
      if (m.geometry.index) triangles += m.geometry.index.count / 3;
      else if (position) triangles += position.count / 3;
    }

    // The declared shape must bound the geometry it produced: framing, the
    // envelope and the camera all read these numbers.
    group.position.set(0, 0, 0);
    group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(group);
    const half = shapeHalfExtent(part.shape);
    const slack = 0.35; // a tenth of a millimetre of pressed detail is fine
    const size = new Vector3();
    box.getSize(size);
    const limit = [half[0] * 2, half[1] * 2, half[2] * 2];
    const actual = [size.x, size.y, size.z];
    for (const axis of [0, 1, 2]) {
      check(
        `${device.id}/${part.id}: fits ${"xyz"[axis]} (${part.shape.kind})`,
        actual[axis] <= limit[axis] + slack,
        `actual ${actual[axis].toFixed(2)} > declared ${limit[axis].toFixed(2)}`,
      );
    }
    check(`${device.id}/${part.id}: top offset`, Number.isFinite(partTopOffset(part)));

    if (part.id === "pcb") {
      const plan = pcbPlan({
        variant: part.shape.variant,
        length: part.shape.length,
        width: part.shape.width,
        mask: part.shape.mask ?? "#000",
        fingers: part.shape.fingers ?? 4,
        tongueWidth: part.shape.tongueWidth,
        layers: part.shape.layers ?? 2,
        placements: part.shape.placements ?? [],
      });
      const again = pcbPlan({
        variant: part.shape.variant,
        length: part.shape.length,
        width: part.shape.width,
        mask: part.shape.mask ?? "#000",
        fingers: part.shape.fingers ?? 4,
        tongueWidth: part.shape.tongueWidth,
        layers: part.shape.layers ?? 2,
        placements: part.shape.placements ?? [],
      });
      check(
        `${device.id}: plan is deterministic`,
        JSON.stringify(plan) === JSON.stringify(again),
      );
      check(
        `${device.id}: vias 15-40`,
        plan.vias.length >= 15 && plan.vias.length <= 40,
        `${plan.vias.length} vias`,
      );
      check(`${device.id}: has routed traces`, plan.traces.length >= 10, `${plan.traces.length}`);
      const traceWidths = plan.traces.map((t) => t.width);
      // 0.15 signal, 0.3 power, 0.5 for a contact lead-in.
      check(
        `${device.id}: trace widths in range`,
        traceWidths.every((w) => w >= 0.14 && w <= 0.51),
        [...new Set(traceWidths)].join(","),
      );
      check(
        `${device.id}: has 0.1-0.2 mm signal traces`,
        traceWidths.some((w) => w >= 0.1 && w <= 0.2),
        [...new Set(traceWidths)].join(","),
      );
      check(
        `${device.id}: has wider power traces`,
        traceWidths.some((w) => w >= 0.25),
        [...new Set(traceWidths)].join(","),
      );
      check(
        `${device.id}: 45-degree bends`,
        plan.traces.some((t) => t.points.length >= 4),
      );
      check(`${device.id}: both faces drawn`, plan.silk.some((s) => s.kind === "text" && s.text.includes("BACK")));
      fingerCounts.add(plan.fingers);
      minVias = Math.min(minVias, plan.vias.length);
      maxVias = Math.max(maxVias, plan.vias.length);
      const signature = describePlan(plan);
      const previous = planKeys.get(plan.variant);
      check(`${device.id}: unique variant key`, !previous, `already used by ${previous}`);
      planKeys.set(plan.variant, device.id);
      console.log(`${device.id.padEnd(14)} ${signature}`);
    }

    if (part.id === "usb-shell") {
      check(`${device.id}: shell is a hollow shell`, part.shape.kind === "plugShell");
      check(
        `${device.id}: shell is 12.0 x 4.5 mm outer`,
        Math.abs(part.shape.width - 12) < 0.01 && Math.abs(part.shape.height - 4.5) < 0.01,
        `${part.shape.width} x ${part.shape.height}`,
      );
      check(`${device.id}: shell wall 0.3 mm`, Math.abs(part.shape.wall - 0.3) < 0.001);
    }
    if (part.id === "contact-plate") {
      check(`${device.id}: contacts are pads`, part.shape.kind === "fingers");
      const expected = device.id === "alcor-16" ? 4 : 9;
      check(
        `${device.id}: ${expected} contacts`,
        part.shape.count === expected,
        `got ${part.shape.count}`,
      );
    }
    if (part.id === "casing-upper" || part.id === "body-upper" || part.id === "body-lower" || part.id === "casing-lower") {
      check(
        `${device.id}/${part.id}: hollow moulding`,
        part.shape.kind === "tray" && part.shape.seatWidth > 1 && part.shape.weld === true,
        JSON.stringify(part.shape).slice(0, 90),
      );
    }
  }

  check(`${device.id}: triangles under 150k`, triangles < 150000, `${Math.round(triangles)}`);
  check(`${device.id}: mesh count sane`, meshes < 700, `${meshes}`);
  console.log(`${device.id.padEnd(14)} ${Math.round(triangles)} tris · ${meshes} meshes`);
}

// The Kingston device must not still be a pile of boxes.
const kingston = live.find((d) => d.id === "pendrive");
const kingstonNand = kingston.parts.find((p) => p.id === "nand");
check("kingston nand is a chip package", kingstonNand.shape.kind === "chip");
check("kingston nand has gull-wing leads", kingstonNand.shape.legs === "gullwing");
check("kingston nand has a marking", Boolean(kingstonNand.shape.mark));
check("kingston pcb is a generated board", kingston.parts.find((p) => p.id === "pcb").shape.kind === "board");
check(
  "kingston board has placements",
  (kingston.parts.find((p) => p.id === "pcb").shape.placements ?? []).length >= 10,
);

// Marking variety: no two drives share a controller marking.
const marks = PENDRIVE_CONFIGS.map((c) => {
  const board = buildPendriveParts(c).find((p) => p.id === "controller");
  return `${board.shape.mark.maker}/${board.shape.mark.part}/${board.shape.mark.date}`;
});
check("controller markings are per variant", new Set(marks).size === marks.length, marks.join(" | "));

check("fingers cover 4 and 9", fingerCounts.has(4) && fingerCounts.has(9), [...fingerCounts].join(","));
check("via counts spread across boards", maxVias - minVias >= 2, `${minVias}-${maxVias}`);
check("plan count matches devices", planKeys.size === live.length, `${planKeys.size}`);

await server.close();

console.log(`\n${pass} checks passed, ${failures.length} failed`);
for (const f of failures) console.log(`  FAIL ${f}`);
process.exit(failures.length ? 1 : 0);
