import fs from "node:fs";
import crypto from "node:crypto";

const src = fs.readFileSync("mouse-magic-data.js", "utf8");
const m = src.match(/window\.EntigoData\["magic"\]\[0\]="([^"]*)"/);
if (!m) { console.log("NO_MATCH"); process.exit(1); }
const text = m[1];

const sha = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex");

console.log("length:", text.length);
console.log("whole sha256 first16:", sha(text).slice(0, 16));

const expected = "d325ef,fcac8a,6a9090,2ccbfc,e91d6d,725248,c1cd71,397776,fb4e87,b27f41,1e0582,08f856,ad5a4f,5e0d19,ce423f,d0e322,7b949a,1eb8e7,5a62f3,15592f,12b43b,aa4537,50ff0e,d3955b,6e6aa4,a1b322,68d0cd,fdc92c,d4a0f7,cac3f4,8a64c1,db792e,f10db9,799c52,bb1ecb,a66efc,5b3fd3,a3c8b9,2d9287,6fc8d5,6f2af2,0adc3e,72b22c,baa26e,6a987d,fc2867,d7bfa4,91f425,ce1a2e,210e6d,efea60,3ea8af,72f78e,6b3834,18440f,8d60de,c55b52,5ce5b4,f2a1da,166f7b,5280a1,9ac960,19c248,58ba47,d27f23,9d6a19,a4aa10,26580f,2833dc,ff0c72,3ad415,67e357,8eaa93,90bf0c,6cd289,813db3,49271d,08729f,1e61b3,743e2e,13f7ae,a0b477,0b753c,a920dc,f67e40,5a9531,7cca6f,94dd54,6c80ab,64e2cc,e98f22,722557,aadad4,a49f99,41ac7a,52ff54,3edb1a,9430f6,489405,24a4ed".split(",");

const nBlocks = Math.ceil(text.length / 200);
let mismatches = [];
for (let i = 0; i < nBlocks; i++) {
  const block = text.slice(i * 200, i * 200 + 200);
  const got = sha(block).slice(0, 6);
  const want = expected[i];
  if (got !== want) mismatches.push({ i, want: want ?? "(none)", got, block });
}

console.log("expected blocks:", expected.length, "actual blocks:", nBlocks);
if (mismatches.length === 0 && text.length === 20000) {
  console.log("ALL MATCH");
} else {
  console.log("MISMATCH COUNT:", mismatches.length);
  for (const mm of mismatches) {
    console.log(`block ${mm.i} (expected ${mm.want}, actual ${mm.got}, len ${mm.block.length}):`);
    console.log(mm.block);
  }
}
