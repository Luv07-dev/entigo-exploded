/**
 * Plug explode check.
 *
 * The exploded view has to pull the sleeve off the tongue, not the tongue out of
 * the sleeve. The tongue is part of the PCB, so it must keep the PCB's travel;
 * the gold contact layer is printed on it, so it has to keep the PCB's travel
 * too (only its cascade lift, the small step every printed layer takes, is its
 * own). The shell is the part that slides, along the drive's long axis, away
 * from the housing.
 *
 *   bun drive-plug-explode-check.mjs
 */
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY } = await server.ssrLoadModule("/src/lib/devices.ts");
await server.close();

const drives = DEVICE_LIBRARY.devices.filter(
  (device) => device.status === "live" && device.category === "pendrive",
);
const rows = [];
let failures = 0;

const travelOf = (part) => part?.explode ?? [0, 0, 0];

for (const device of drives) {
  const shell = device.parts.find((part) => part.shape?.kind === "plugShell");
  if (!shell) {
    rows.push({ id: device.id, shell: "—", tongue: "—", verdict: "no sleeve (card tab)" });
    continue;
  }
  const pcb = device.parts.find((part) => part.id === "pcb");
  const contacts = device.parts.find((part) => part.shape?.kind === "fingers");
  const strayTongue = device.parts.find(
    (part) => part.id !== "pcb" && part.shape?.kind === "board",
  );
  const shellTravel = travelOf(shell);
  const pcbTravel = travelOf(pcb);
  const contactTravel = travelOf(contacts);
  const problems = [];

  // The sleeve must slide out, and slide along one axis only: the drive's length.
  if (Math.abs(shellTravel[0]) < 3) problems.push(`sleeve barely moves (${shellTravel[0]} mm)`);
  if (Math.abs(shellTravel[1]) > 0.01 || Math.abs(shellTravel[2]) > 0.01) {
    problems.push(`sleeve drifts off axis (${shellTravel.join(", ")})`);
  }
  if (strayTongue) problems.push(`${strayTongue.id} leaves the PCB with the sleeve`);
  if (pcb && Math.abs(shellTravel[0] - pcbTravel[0]) < 6) {
    problems.push(`sleeve stays with the board (${shellTravel[0]} vs ${pcbTravel[0]} mm)`);
  }
  // Contacts ride on the tongue: same x, only their own lift in y.
  if (contacts && pcb && Math.abs(contactTravel[0] - pcbTravel[0]) > 0.01) {
    problems.push(`contacts leave the tongue (${contactTravel[0]} vs ${pcbTravel[0]} mm)`);
  }
  if (Math.abs(contactTravel[2]) > 0.01) problems.push("contacts slide sideways");
  if (!pcb) problems.push("no board");
  if (!contacts) problems.push("no contacts");

  if (problems.length) failures += 1;
  rows.push({
    id: device.id,
    shell: `${shellTravel[0]} mm`,
    tongue: pcb ? `with pcb (${pcbTravel[0]} mm)` : "—",
    verdict: problems.length ? `FAIL — ${problems.join(", ")}` : "sleeve off, tongue and contacts stay",
  });
}

const pad = (value, width) => String(value).padEnd(width);
console.log(`${pad("model", 20)}${pad("shell travel", 14)}${pad("tongue", 22)}verdict`);
for (const row of rows) {
  console.log(`${pad(row.id, 20)}${pad(row.shell, 14)}${pad(row.tongue, 22)}${row.verdict}`);
}
const sleeved = rows.filter((row) => row.shell !== "—").length;
console.log(`\n${rows.length} drives · ${sleeved} sleeved · ${failures} failing`);
process.exitCode = failures ? 1 : 0;
