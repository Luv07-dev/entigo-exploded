import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FILE = join(__dirname, "src/three/textures.ts");
const src = readFileSync(FILE, "utf8");

const needle = "anotracks[0]\n    ) {";
const replacement = "anotracks[0]\n    )\n    {\n      if (!anotracks[0].targets.length) continue;";
const next = src.replace(needle, replacement);

if (next === src) {
  console.error("needle not found");
  process.exit(1);
}

writeFileSync(FILE, next);
console.log("patched src/three/textures.ts");
