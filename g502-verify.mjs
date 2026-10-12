/**
 * Verification harness for mouse-g502.js.
 *
 * That file is one statement: the model metadata, then the compressed vertex
 * payload. The metadata sizes the payload — every part declares the byte range
 * it occupies in the inflated buffer — so the two can be checked against each
 * other without a browser:
 *
 *   1. the file parses as JavaScript and leaves a model on window.EntigoMice,
 *   2. `data` is present and not a placeholder,
 *   3. it base64-decodes and inflates, to exactly the byte count the last
 *      part's index range ends at,
 *   4. every part's position/normal/index ranges are contiguous and the right
 *      size for its declared vertex and triangle count.
 *
 * Run: bun g502-verify.mjs [path]   (default mouse-g502.js)
 */
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { runInNewContext } from "node:vm";

let pass = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) pass += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

const target = process.argv[2] ?? "mouse-g502.js";
const source = readFileSync(target, "utf8");

/* 1. The file must be a complete statement. */
const sandbox = { window: {} };
let parsed = true;
try {
  runInNewContext(source, sandbox);
} catch (error) {
  parsed = false;
  failures.push(`${target} does not parse — ${error.message}`);
}
check("file parses as JavaScript", parsed);

const model = sandbox.window?.EntigoMice?.g502;
check("registers window.EntigoMice.g502", Boolean(model));

if (model) {
  check("model id is g502", model.id === "g502", String(model.id));
  check("model has parts", Array.isArray(model.parts) && model.parts.length > 0);
  check("bits is 10", model.bits === 10, String(model.bits));

  /* 2. Payload present, and not the splice marker. */
  check(
    "model.data is a non-empty string",
    typeof model.data === "string" && model.data.length > 0,
    typeof model.data === "string" ? `${model.data.length} chars` : typeof model.data,
  );
  check(
    "model.data is not the @@T@@ marker",
    typeof model.data === "string" && !model.data.includes("@@T@@"),
    typeof model.data === "string" ? model.data.slice(0, 40) : "",
  );

  /* 3. Inflate to the size the metadata implies. */
  const parts = model.parts;
  const declaredBytes = Math.max(...parts.map((p) => p.i[0] + p.i[1]));
  if (typeof model.data === "string" && model.data.length > 0) {
    let buffer = null;
    try {
      buffer = inflateRawSync(Buffer.from(model.data, "base64"));
    } catch (error) {
      failures.push(`model.data does not inflate — ${error.message}`);
    }
    check("payload inflates", buffer !== null);
    if (buffer) {
      check(
        "inflated length matches the declared buffer",
        buffer.length === declaredBytes,
        `${buffer.length} bytes vs ${declaredBytes} declared`,
      );
    }
  }

  /* 4. The declared ranges are consistent and contiguous. */
  let cursor = 0;
  const width = model.bits === 10 ? 4 : 2;
  for (const part of parts) {
    const name = part.n;
    check(`${name}: position range is nv * ${width}`, part.p[1] === part.nv * width, `${part.p[1]} vs ${part.nv * width}`);
    check(`${name}: normal range is nv * 2`, part.q[1] === part.nv * 2, `${part.q[1]} vs ${part.nv * 2}`);
    check(`${name}: normals follow positions`, part.q[0] === part.p[0] + part.p[1], `${part.q[0]} vs ${part.p[0] + part.p[1]}`);
    // The index segment is padded to an even byte count, so it starts at the
    // end of the normals or within a byte or two of it — never before.
    check(
      `${name}: indices follow normals`,
      part.i[0] >= part.q[0] + part.q[1] && part.i[0] <= part.q[0] + part.q[1] + 2,
      `${part.i[0]} vs ${part.q[0] + part.q[1]}`,
    );
    // A varint index stream takes at least one byte per index and at most two
    // for any delta a 16-bit vertex count can hold; segments are padded, so a
    // part may start a byte or two past the previous one but never inside it.
    const indices = part.nt * 3;
    check(`${name}: does not overlap the previous part`, part.p[0] >= cursor, `${part.p[0]} < ${cursor}`);
    check(
      `${name}: index stream is one or two bytes per index`,
      part.i[1] >= indices && part.i[1] <= indices * 2,
      `${part.i[1]} bytes for ${indices} indices`,
    );
    cursor = part.i[0] + part.i[1];
  }
  check("last part ends at the declared buffer end", cursor === declaredBytes, `${cursor} vs ${declaredBytes}`);

  console.log(
    `${target}: ${parts.length} parts · ${parts.reduce((n, p) => n + p.nv, 0)} vertices · ${parts.reduce((n, p) => n + p.nt, 0)} triangles · ${declaredBytes} buffer bytes declared`,
  );
}

console.log(`\n${pass} checks passed, ${failures.length} failed`);
for (const failure of failures.slice(0, 25)) console.log(`  FAIL ${failure}`);
if (failures.length > 25) console.log(`  ... and ${failures.length - 25} more`);
process.exit(failures.length === 0 ? 0 : 1);
