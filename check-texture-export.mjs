import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FILE = join(__dirname, "src/three/textures.ts");
const lines = readFileSync(FILE, "utf8").split("\n");

const indexed = lines.map((line, i) => [i + 1, line]).filter(([, l]) => l.trim().length > 0);
console.log("total lines:", lines.length, "non-empty:", indexed.length);
console.log("first:", indexed[0]?.[0], `|`, indexed[0]?.[1]);
console.log("last:", indexed[indexed.length - 1]?.[0], `|`, indexed[indexed.length - 1]?.[1]);
console.log("near end:", indexed.slice(-6).map(([n, l]) => `${n}: ${l}`).join("\n"));
