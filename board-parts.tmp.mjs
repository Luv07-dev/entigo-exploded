/* Temp: part boxes for the scanned models, so the board and the parts sitting
   on it can be measured against each other before markings are drawn. */

globalThis.window = globalThis;
import { readdirSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

const OFF_BOARD = /cable|strain|overmold|usb-a|tongue|gold contacts|connector shell/i;

function boxes(model) {
  const bin = new Uint8Array(inflateRawSync(Buffer.from(model.data, "base64")));
  const dv = bin.buffer;
  const base = bin.byteOffset;
  const out = {};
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
    const mn = [1e9, 1e9, 1e9];
    const mx = [-1e9, -1e9, -1e9];
    for (let j = 0; j < nv; j++) {
      for (let a = 0; a < 3; a++) {
        const v = model.mn[a] + (Q[j * 3 + a] / 65535) * model.sz[a];
        if (v < mn[a]) mn[a] = v;
        if (v > mx[a]) mx[a] = v;
      }
    }
    out[part.n] = { min: mn, max: mx, g: part.g, off: part.off };
  }
  return out;
}

const f = (v) => v.toFixed(1).padStart(7);
const show = (n, b) =>
  `  ${n.padEnd(29)} g=${String(b.g).padEnd(10)} x${f(b.min[0])}..${f(b.max[0])} y${f(b.min[1])}..${f(b.max[1])} z${f(b.min[2])}..${f(b.max[2])}`;

const files = readdirSync("./src/mouse/models").filter((f2) => f2.endsWith(".js"));
for (const file of files) {
  const id = file.slice(0, -3);
  await import(`./src/mouse/models/${file}`);
  const model = globalThis.EntigoMice[id];
  const b = boxes(model);
  const boardName = Object.keys(b).find((n) => /circuit board|pcb/i.test(n));
  if (!boardName) {
    console.log(`\n=== ${id}: no board`);
    continue;
  }
  const board = b[boardName];
  console.log(`\n=== ${id} board=${boardName}`);
  console.log(show(boardName, board));
  const same = (p) => p.off && board.off && p.off.every((v, i) => Math.abs(v - board.off[i]) < 1e-6);
  for (const [name, box] of Object.entries(b)) {
    if (name === boardName || !same(box)) continue;
    const keep =
      (box.g === "interior" || box.g === "board") && !OFF_BOARD.test(name);
    const ox = Math.max(0, Math.min(box.max[0], board.max[0]) - Math.max(box.min[0], board.min[0]));
    const oz = Math.max(0, Math.min(box.max[2], board.max[2]) - Math.max(box.min[2], board.min[2]));
    console.log(`${show(name, box)} ${keep ? "KEEP" : "skip"}  overlap x=${ox.toFixed(1)} z=${oz.toFixed(1)}`);
  }
}

