/* Temp: the device table — ids, categories, part counts and the pendrive's part
   positions, for board-mounted detection and the quiz banks. */
const mod = await import("./src/lib/devices.ts");
const list = mod.getAllDevices ? mod.getAllDevices() : mod.DEVICES ?? mod.devices;
console.log("exports:", Object.keys(mod).join(", "));
console.log("devices:", (list ?? []).length);
for (const d of list ?? []) {
  console.log(`\n=== ${d.id}  category=${d.category}  parts=${d.parts.length}  model=${d.model ?? "-"}`);
  if (d.category === "pendrive" || d.parts.some((p) => p.shape?.kind === "board")) {
    for (const p of d.parts) {
      console.log(
        `   ${p.id.padEnd(18)} pos=[${p.position.map((v) => v.toFixed(1)).join(", ")}]  shape=${p.shape.kind}`,
      );
    }
    const board = d.parts.find((p) => p.shape.kind === "board");
    if (board?.shape.kind === "board") {
      console.log("   placements:", (board.shape.placements ?? []).map((p) => p.id).join(", "));
    }
  }
}
