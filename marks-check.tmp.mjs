/* Temp: build the board silkscreen for every scanned model and report what was
   printed — footprints, references, and whether each label landed on free mask.
   Also imports viewer.js so a syntax error there fails this run. */
globalThis.window = globalThis;
import { readdirSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { buildBoardMarks } from "./src/mouse/board-marks.js";
import { textWidth } from "./src/mouse/legends.js";

await import("./src/mouse/viewer.js");

const BOARD_RE = /(circuit board|mainboard|logic & charging)/i;
const NOT_ON_BOARD = /cable|strain relief|overmold|usb-a|tongue|connector shell|battery/i;
const sameOff = (a, b) => Boolean(a && b) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
const onBoard = (p, board) =>
  p !== board && sameOff(p.off, board.off) &&
  (p.group === "interior" || p.group === "board") && !NOT_ON_BOARD.test(p.name);

function boxes(model) {
  const bin = new Uint8Array(inflateRawSync(Buffer.from(model.data, "base64")));
  const dv = bin.buffer;
  const base = bin.byteOffset;
  const out = [];
  for (const part of model.parts) {
    const nv = part.nv;
    let Q;
    if (model.bits === 10) {
      const a = new Uint32Array(dv, base + part.p[0], nv);
      Q = new Uint16Array(nv * 3);
      for (let j = 0; j < nv; j++) {
        const w = a[j];
        Q[j * 3] = Math.round(((w & 1023) / 1023) * 65535);
        Q[j * 3 + 1] = Math.round((((w >> 10) & 1023) / 1023) * 65535);
        Q[j * 3 + 2] = Math.round((((w >> 20) & 1023) / 1023) * 65535);
      }
    } else Q = new Uint16Array(dv, base + part.p[0], nv * 3);
    const min = [1e9, 1e9, 1e9];
    const max = [-1e9, -1e9, -1e9];
    for (let j = 0; j < nv; j++) {
      for (let a = 0; a < 3; a++) {
        const v = model.mn[a] + (Q[j * 3 + a] / 65535) * model.sz[a];
        if (v < min[a]) min[a] = v;
        if (v > max[a]) max[a] = v;
      }
    }
    out.push({ name: part.n, group: part.g, off: part.off, box: { min, max } });
  }
  return out;
}

const f = (v) => v.toFixed(1).padStart(6);
for (const file of readdirSync("./src/mouse/models").filter((n) => n.endsWith(".js"))) {
  const id = file.slice(0, -3);
  await import(`./src/mouse/models/${file}`);
  const model = globalThis.EntigoMice[id];
  const parts = boxes(model);
  const board = parts.find((p) => BOARD_RE.test(p.name));
  if (!board) {
    console.log(`\n${id}: no board`);
    continue;
  }
  const items = parts.filter((p) => onBoard(p, board));
  const marks = buildBoardMarks({
    boardBox: board.box,
    items: items.map((p) => ({ name: p.name, box: p.box })),
    code: `${id.toUpperCase()} · 2L`,
  });
  const pos = marks.mesh.positions;
  let min = [1e9, 1e9, 1e9];
  let max = [-1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i += 3) {
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], pos[i + a]);
      max[a] = Math.max(max[a], pos[i + a]);
    }
  }
  const inside =
    min[0] >= board.box.min[0] - 0.6 && max[0] <= board.box.max[0] + 0.6 &&
    min[2] >= board.box.min[2] - 0.6 && max[2] <= board.box.max[2] + 0.6;
  console.log(
    `\n${id}: board "${board.name}"  items=${items.length} ` +
      `[${items.map((i) => i.name).join(" | ") || "none"}]`,
  );
  console.log(
    `  marks: ${(marks.mesh.indices.length / 3).toFixed(0)} tris, ` +
      `y ${f(min[1])}..${f(max[1])} (board top ${f(board.box.max[1])}), ` +
      `on board=${inside}, labels=${marks.labels.length}`,
  );
  for (const l of marks.labels) {
    const w = textWidth(l.text, 2);
    console.log(
      `    ${l.text.padEnd(14)} at x ${f(l.x)} z ${f(l.z)}  ` +
        `inside board x=${l.x > board.box.min[0] && l.x < board.box.max[0]} ` +
        `z=${l.z > board.box.min[2] && l.z < board.box.max[2]} (width ~${w.toFixed(1)})`,
    );
  }
  if (!marks.labels.length) console.log("    NO LABELS");
}
