/**
 * Assembles mouse-g502.js: the metadata it already carries, plus the model's
 * compressed payload, in the one statement the file is meant to be.
 *
 * The payload is ~250 KB of base64 and cannot be retyped by hand — a single
 * wrong character corrupts the whole vertex buffer — so it enters the file as
 * bytes on disk, never as chat text. This script is how that happens:
 *
 *   bun g502-assemble.mjs                      # payload from g502-payload*.txt
 *   bun g502-assemble.mjs payload.txt          # payload from a named file
 *   bun g502-assemble.mjs https://…/data.txt   # or fetched
 *
 * The source file may be the bare base64 blob, or the whole generated file —
 * in which case the `{data:"…"}` body is taken out of it. Whitespace and the
 * old `@@T@@` splice marker are dropped; anything that is not base64 stops the
 * assembly instead of being written.
 *
 * It rewrites mouse-g502.js and then runs g502-verify.mjs, so a payload that
 * does not inflate to the byte count the metadata declares is reported as a
 * failure rather than shipped.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

const HEADER = "/* Entigo mouse model: g502 (auto-generated) */";
const TARGET = "mouse-g502.js";
const API = '(window.EntigoMice=window.EntigoMice||{})["g502"]=Object.assign(';

const argv = process.argv.slice(2);
const flags = new Set(argv.filter((a) => a.startsWith("--")));
const positional = argv.filter((a) => !a.startsWith("--"));
const outPath = valueOf("--out") ?? TARGET;

function valueOf(flag) {
  const index = argv.indexOf(flag);
  return index >= 0 ? argv[index + 1] : null;
}

function fail(message) {
  console.error(`g502-assemble: ${message}`);
  process.exit(1);
}

/* ---------------------------------------------------------------- payload */

function readPayload() {
  const given = positional[0];
  if (given && /^https?:\/\//.test(given)) {
    const response = spawnSync("curl", ["-fsSL", given], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (response.status !== 0) fail(`could not fetch ${given}`);
    return { text: response.stdout, from: given };
  }
  if (given) {
    if (!existsSync(given)) fail(`${given} does not exist`);
    return { text: readFileSync(given, "utf8"), from: given };
  }

  const chunks = readdirSync(".").filter((f) => /^g502-payload.*\.txt$/.test(f)).sort();
  const single = chunks.filter((f) => f === "g502-payload.txt");
  const use = single.length > 0 ? single : chunks;
  if (use.length === 0) {
    fail(
      [
        "no payload found.",
        "Save the base64 body as g502-payload.txt in the project root (or pass a path/URL), then run this again.",
      ].join("\n             "),
    );
  }
  return { text: use.map((f) => readFileSync(f, "utf8")).join(""), from: use.join(" + ") };
}

/** The payload as it appears inside a whole generated file, if that is what it is. */
function extractBlob(text) {
  const marker = '{data:"';
  const start = text.indexOf(marker);
  if (start >= 0) {
    const end = text.lastIndexOf('"}');
    if (end > start) text = text.slice(start + marker.length, end);
  }
  return text.replaceAll("@@T@@", "").replace(/\s+/g, "");
}

const { text: rawPayload, from } = readPayload();
const payload = extractBlob(rawPayload);

if (payload.length === 0) fail(`${from} contained no payload`);
if (!/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) {
  const bad = payload.search(/[^A-Za-z0-9+/=]/);
  fail(`${from} is not base64 (first bad character at ${bad}: ${JSON.stringify(payload[bad])})`);
}

const decoded = Buffer.from(payload, "base64");
// Buffer.from drops characters it does not recognise, so a round trip is what
// proves nothing was silently discarded.
if (decoded.toString("base64").replace(/=+$/, "") !== payload.replace(/=+$/, "")) {
  fail(`${from} did not survive a base64 round trip`);
}

/* --------------------------------------------------------------- metadata */

const current = readFileSync(outPath, "utf8");
const open = current.indexOf(API);
if (open < 0) fail(`${outPath} does not contain the g502 model statement`);
const metaStart = open + API.length;

// The metadata object ends where the payload object begins. Taking the slice
// rather than re-serialising keeps the numbers exactly as they were generated.
const metaEnd = current.lastIndexOf("},{data:");
if (metaEnd < 0) fail(`${outPath} has no payload slot to fill`);
const metadata = current.slice(metaStart, metaEnd + 1);

if (!metadata.trimStart().startsWith("{") || !metadata.trimEnd().endsWith("}")) {
  fail(`${outPath} metadata slice is not an object`);
}
try {
  const meta = JSON.parse(metadata);
  if (meta.id !== "g502") fail(`metadata id is ${meta.id}, expected g502`);
  console.log(`metadata: ${meta.parts.length} parts · declared buffer ${Math.max(...meta.parts.map((p) => p.i[0] + p.i[1]))} bytes`);
} catch (error) {
  fail(`metadata slice is not valid JSON — ${error.message}`);
}

/* ----------------------------------------------------------------- output */

const source = `${HEADER}\n${API}${metadata},{data:"${payload}"});\n`;
writeFileSync(outPath, source);
console.log(`wrote ${outPath}: ${Buffer.byteLength(source)} bytes · payload ${payload.length} base64 chars → ${decoded.length} compressed bytes · from ${from}`);

if (flags.has("--no-verify")) process.exit(0);

const verified = spawnSync(process.execPath, ["g502-verify.mjs", outPath], { stdio: "inherit" });
process.exit(verified.status ?? 1);
