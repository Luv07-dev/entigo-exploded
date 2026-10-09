/**
 * Pendrive feature inventory — the regression guard's "before" record.
 *
 * Lists, for every live pendrive variant, each part with its shape kind, the
 * materials its pieces resolve to, which generated maps are attached, and the
 * feature flags /debug/pendrive exists to compare. Run it before and after a
 * change: every line in the "before" output must still be present (and richer)
 * afterwards.
 *
 * Usage: bun pendrive-features.mjs
 */
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY, getPartsInTeardownOrder } = await server.ssrLoadModule(
  "/src/lib/devices.ts",
);
const { piecesFor } = await server.ssrLoadModule("/src/three/build-part.ts");

const live = DEVICE_LIBRARY.devices.filter(
  (d) => d.status === "live" && d.category === "pendrive",
);

const mapKeys = (maps) =>
  maps
    ? Object.entries(maps)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k]) => k)
        .join("+")
    : "";

for (const device of live) {
  const parts = getPartsInTeardownOrder(device);
  console.log(`\n=== ${device.id} (${parts.length} parts) — ${device.name ?? ""}`);
  for (const part of parts) {
    const shape = part.shape;
    let detail = "";
    if (shape.kind === "plugShell") {
      detail = `${shape.length}×${shape.width}×${shape.height} wall ${shape.wall} dimples=${shape.dimples !== false}`;
    } else if (shape.kind === "fingers") {
      detail = `count ${shape.count} span ${shape.span} stiffener=${shape.stiffener !== false} stagger=${shape.stagger ?? 1.6}`;
    } else if (shape.kind === "board") {
      detail = `${shape.length}×${shape.width}×${shape.thickness} mask ${shape.mask} fingers ${shape.fingers} layers ${shape.layers} placements ${(shape.placements ?? []).length}`;
    } else if (shape.kind === "chip") {
      detail = `${shape.size.join("×")} legs ${shape.legs ?? "gullwing"} pins ${shape.pins ?? "-"} mark ${shape.mark ? `${shape.mark.maker} ${shape.mark.part}` : "none"} dot=${Boolean(shape.dot)}`;
    } else if (shape.kind === "cluster") {
      detail = `${shape.count}× ${shape.body} of ${shape.size.join("×")}`;
    } else if (shape.kind === "tray") {
      detail = `${shape.size.join("×")} h ${shape.height} ribs=${Boolean(shape.ribs)} clips=${shape.clips ?? 0} bosses=${shape.bosses ?? 0} weld=${Boolean(shape.weld)} seat=${shape.seatWidth ?? "-"}`;
    } else if (shape.kind === "tube") {
      detail = `${shape.size.join("×")} ribs=${Boolean(shape.ribs)} bumps=${Boolean(shape.bumps)} dimples=${Boolean(shape.dimples)}`;
    } else if (shape.kind === "box" || shape.kind === "plate") {
      detail = `${(shape.size ?? []).join("×")}`;
    } else if (shape.kind === "cylinder") {
      detail = `r${shape.radius} h${shape.height} hole ${shape.hole ?? 0} axis ${shape.axis ?? "y"}`;
    } else if (shape.kind === "torus") {
      detail = `r${shape.radius} tube ${shape.tube}`;
    }

    let pieceInfo = "";
    try {
      const pieces = piecesFor(shape);
      const materials = [...new Set(pieces.map((p) => p.material ?? "plasticBody"))];
      const maps = [...new Set(pieces.map((p) => mapKeys(p.maps)).filter(Boolean))];
      pieceInfo = ` [${pieces.length} pieces · mats ${materials.join(",")}${maps.length ? ` · maps ${maps.join(",")}` : ""}]`;
    } catch (error) {
      pieceInfo = ` [BUILD THREW: ${error.message}]`;
    }

    console.log(`  ${part.id.padEnd(16)} ${shape.kind.padEnd(11)} ${detail}${pieceInfo}`);
  }
}

await server.close();
