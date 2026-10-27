/* Checks the rebuilt rounded box: exact bounding box, unit normals, no NaN,
   and how far the fillet actually deviates from a perfect quarter circle. */
const { roundedBoxGeometry } = await import("./src/three/build-part.ts");

let bad = 0;
const cases = [
  [1.5, 1.5, 1.5, 0.24, 3],
  [9, 2.4, 7.5, 0.2, 3],
  [44, 5.6, 28, 1.4, 3],
  [34, 22, 4, 2.6, 4],
  [10.4, 6.4, 2.6, 1.1, 3],
  [20, 10, 1.5, 0.1, 3],
  [5, 1, 5, 0.12, 3],
  [2, 0.05, 0.02, 0.006, 1],
  [4.6, 2.2, 4, 0.3, 2],
  [1, 1, 1, 0, 3],
];

for (const [sx, sy, sz, r, seg] of cases) {
  const g = roundedBoxGeometry([sx, sy, sz], r, seg);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  let nan = 0;
  let normBad = 0;
  for (let i = 0; i < pos.count; i++) {
    for (let a = 0; a < 3; a++) {
      const val = pos.array[i * 3 + a];
      if (!Number.isFinite(val)) nan++;
      min[a] = Math.min(min[a], val);
      max[a] = Math.max(max[a], val);
    }
    const n = Math.hypot(nor.array[i * 3], nor.array[i * 3 + 1], nor.array[i * 3 + 2]);
    if (Math.abs(n - 1) > 1e-6) normBad++;
  }
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const ok =
    Math.abs(size[0] - sx) < 1e-6 &&
    Math.abs(size[1] - sy) < 1e-6 &&
    Math.abs(size[2] - sz) < 1e-6 &&
    nan === 0 &&
    normBad === 0;
  if (!ok) bad++;
  console.log(
    `${ok ? "ok  " : "FAIL"} [${sx},${sy},${sz}] r=${r} seg=${seg} -> ` +
      `size ${size.map((v) => v.toFixed(6)).join(" x ")}  verts=${pos.count} ` +
      `tris=${g.index.count / 3}  nan=${nan} nonunit=${normBad}`,
  );
}

// Sample the fillet cross-section of a mid-size body and report the worst
// radial error against the ideal quarter circle.
{
  const r = 0.5;
  const g = roundedBoxGeometry([10, 6, 4], r, 3);
  const pos = g.attributes.position;
  let worst = 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // fillet between +x and +y faces, mid z
    if (x > 5 - r - 1e-6 && y > 3 - r - 1e-6 && Math.abs(z) < 1e-6) {
      const d = Math.hypot(x - (5 - r), y - (3 - r));
      worst = Math.max(worst, Math.abs(d - r));
    }
  }
  console.log(`fillet radial error on [10,6,4] r=0.5: ${worst.toExponential(2)} mm`);
}

console.log(bad === 0 ? "\nALL PASS" : `\n${bad} FAILURES`);
