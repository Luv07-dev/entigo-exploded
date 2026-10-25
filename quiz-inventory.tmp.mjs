const mod = await import("./src/lib/devices.ts");
const list = mod.DEVICE_LIBRARY.devices;
console.log(`total ${list.length}`);
for (const d of list) {
  console.log(
    `\n${d.id}  |  ${d.name}  |  ${d.category}  |  ${d.status}  |  parts=${d.parts.length}  |  model=${d.model ?? "-"}`,
  );
  console.log(`  parts: ${d.parts.map((p) => `${p.id}=${p.name}`).join(", ")}`);
}
