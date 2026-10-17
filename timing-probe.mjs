import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY, getPartsInTeardownOrder } = await server.ssrLoadModule("/src/lib/devices.ts");
const { buildPart } = await server.ssrLoadModule("/src/three/build-part.ts");

const live = DEVICE_LIBRARY.devices.filter((d) => d.status === "live");

let total = 0;
for (const device of live) {
  const t0 = performance.now();
  let meshes = 0;
  for (const part of getPartsInTeardownOrder(device)) {
    const group = buildPart(part, device);
    group.traverse((n) => {
      if (n.isMesh) meshes += 1;
    });
  }
  const ms = performance.now() - t0;
  total += ms;
  console.log(`${device.id.padEnd(18)} ${ms.toFixed(1).padStart(7)} ms  ${meshes} meshes`);
}
console.log(`TOTAL ${total.toFixed(1)} ms for ${live.length} devices`);

await server.close();
