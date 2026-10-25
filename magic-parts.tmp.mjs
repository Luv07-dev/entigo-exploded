/* Temp: every mesh part name, group and explode offset for magic and mxv. */
globalThis.window = globalThis;

for (const id of ["magic", "mxv"]) {
  await import(`./src/mouse/models/${id}.js`);
  const model = globalThis.EntigoMice[id];
  console.log(`\n=== ${id}  bits=${model.bits}  parts=${model.parts.length}`);
  for (const p of model.parts) {
    console.log(`  ${p.n.padEnd(32)} g=${String(p.g).padEnd(11)} off=[${p.off.join(", ")}]`);
  }
}
