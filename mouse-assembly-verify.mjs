/**
 * Assembly harness.
 *
 * Runs the eight assembly checks over every live mouse and prints one row per
 * rule with the measurement that decides it, then the three dimension views of
 * one model as a sample. It is the command-line face of /debug/mouse-assembly:
 * both call src/lib/mouse-assembly.ts, so the page cannot quietly pass a model
 * the harness fails.
 *
 * Usage: bun mouse-assembly-verify.mjs
 */
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY } = await server.ssrLoadModule("/src/lib/devices.ts");
const { measureLibrary, dimensionViews } = await server.ssrLoadModule("/src/lib/mouse-assembly.ts");

let failed = 0;
for (const report of measureLibrary(DEVICE_LIBRARY.devices)) {
  console.log(`\n${report.pass ? "PASS" : "FAIL"}  ${report.name} (${report.deviceId})`);
  console.log(
    `   declared ${report.declared.join(" × ")} mm · measured ${report.measured.join(" × ")} mm · ${report.parts} parts`,
  );
  for (const check of report.checks) {
    if (!check.pass) failed += 1;
    console.log(`   [${check.pass ? "ok  " : "FAIL"}] ${check.label.padEnd(16)} ${check.detail}`);
  }
}

const device = DEVICE_LIBRARY.devices.find((d) => d.id === "dusk-matte-100");
for (const view of dimensionViews(device)) {
  console.log(
    `\n${view.label}: ${view.overall.join(" × ")} mm drawn, declared ${view.declared.join(" × ")} mm, ${view.rects.length} parts`,
  );
}

await server.close();
if (failed === 0) console.log("\nall rows pass");
else console.log(`\n${failed} rows failing`);
process.exit(failed === 0 ? 0 : 1);
