import fs from "node:fs";
import crypto from "node:crypto";

const lines = fs.readFileSync("mouse-g502-data.js", "utf8").split("\n");
const idxs = lines.map((l, i) => (l.startsWith('window.EntigoData["g502"][6]=') ? i : -1)).filter((i) => i >= 0);
const i = idxs[idxs.length - 1];
const m = lines[i].match(/^window\.EntigoData\["g502"\]\[6\]="([^"]*)";$/);
if (!m) throw new Error("slot [6] line malformed");
const text = m[1];

console.log("slot [6] lines at (1-based):", idxs.map((x) => x + 1).join(", "));
console.log("checking line:", i + 1, "| comment above:", lines[i - 1]);
console.log("TOTAL LENGTH:", text.length, "(required 20000)");
const sha = crypto.createHash("sha256").update(text, "utf8").digest("hex");
console.log("WHOLE SHA-256 first16:", sha.slice(0, 16), "(required ea6f38d3fb40c8a1)");
console.log("pure base64:", /^[A-Za-z0-9+/]+={0,2}$/.test(text));

const expected =
  "269f02,03045d,c7844a,2e632f,219956,26c80d,cc2d10,e7ffe4,2b65ce,5c92c7,bec039,e73e07,4269da,063f4d,cca3f3,008310,ececcc,f0a78b,d0ee1c,c65999,b0ebc5,bc311c,e3390d,92565f,c46ea8,63810d,817fd3,119d16,ac5949,8290c9,548d6a,54eb3d,e39446,c96e60,a7674d,03d7fa,6d13ff,0e123b,265c10,248e1d,9848f7,4a297a,ec6a7a,d817bb,6f7ace,8974de,160d79,0c12da,3661a1,1444f8,97a9d1,a2c123,682f23,763219,d46833,0b1730,6d2d99,dd2540,68cd45,c843f4,64749b,c8d56f,c93ada,eb191e,f6586e,e4c2ce,3699cc,19f1e7,c4aeeb,8fdeee,faf1a6,2813d5,46570d,c8adad,b0cd2b,a1ee38,4cf9ca,bfdc8f,dceebf,00c671,dbb152,e33497,ad10c4,97df49,7a0a73,ec0b94,58b582,7474b5,71de2b,cc344a,3f6ef7,91811e,bdcadf,276829,481092,abc980,76b14b,1be031,1c3720,776e2c".split(",");

const blocks = [];
for (let k = 0; k < text.length; k += 200) blocks.push(text.slice(k, k + 200));
console.log("blocks:", blocks.length, "expected values:", expected.length);

const bad = [];
for (let k = 0; k < Math.max(blocks.length, expected.length); k++) {
  const b = blocks[k];
  if (b === undefined) {
    bad.push({ k, note: "missing block", actual: "<none>" });
    continue;
  }
  const h = crypto.createHash("sha256").update(b, "utf8").digest("hex").slice(0, 6);
  if (h !== expected[k]) bad.push({ k, note: `expected ${expected[k]} actual ${h}`, actual: b });
}
if (bad.length === 0) console.log("BLOCKS: ALL MATCH");
else {
  console.log("MISMATCHING BLOCKS:", bad.length);
  for (const b of bad) console.log(`block ${b.k} (${b.note}) len ${b.actual.length}:\n${b.actual}\n---`);
}
