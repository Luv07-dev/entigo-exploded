import { getDevice } from "@/lib/devices";
import { shapeHalfExtent } from "@/lib/part-shape";
const id = process.argv[2];
const d = getDevice(id);
if (!d) { console.log("no device"); process.exit(1); }
console.log(d.id, d.parts.length, "parts; envelope", d.envelope);
for (const p of d.parts) {
  const h = shapeHalfExtent(p.shape);
  console.log(
    String(p.id).padEnd(24), p.shape.kind.padEnd(14),
    "pos", p.position.map(n=>n.toFixed(2).padStart(7)).join(" "),
    "half", h.map(n=>n.toFixed(2).padStart(6)).join(" "),
    "expl", p.explode.map(n=>n.toFixed(1).padStart(6)).join(" "),
  );
}
