(globalThis as unknown as { window: { EntigoMice: Record<string, unknown> } }).window = {
  EntigoMice: {},
};
await import("./src/mouse/models/magic.js");

interface Part {
  n: string;
  g: string;
  nv: number;
  p: number[];
}
interface Model {
  data: string;
  bits: number;
  mn: number[];
  sz: number[];
  parts: Part[];
}

const model = (
  globalThis as unknown as { window: { EntigoMice: Record<string, Model> } }
).window.EntigoMice.magic;
const raw = Uint8Array.from(atob(model.data), (c) => c.charCodeAt(0));
const stream = new DecompressionStream("deflate-raw");
const writer = stream.writable.getWriter();
void writer.write(raw);
void writer.close();
const buf = await new Response(stream.readable).arrayBuffer();
const mn = model.mn;
const sz = model.sz;

for (const part of model.parts) {
  let positions: Uint16Array;
  if (model.bits === 10) {
    const src = new Uint32Array(buf, part.p[0], part.nv);
    positions = new Uint16Array(part.nv * 3);
    for (let i = 0; i < part.nv; i += 1) {
      const v = src[i];
      positions[i * 3] = Math.round(((v & 1023) / 1023) * 65535);
      positions[i * 3 + 1] = Math.round((((v >> 10) & 1023) / 1023) * 65535);
      positions[i * 3 + 2] = Math.round((((v >> 20) & 1023) / 1023) * 65535);
    }
  } else {
    positions = new Uint16Array(buf.slice(part.p[0], part.p[0] + part.p[1]));
  }

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < part.nv; i += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      const mm = mn[axis] + (positions[i * 3 + axis] / 65535) * sz[axis];
      if (mm < min[axis]) min[axis] = mm;
      if (mm > max[axis]) max[axis] = mm;
    }
  }
  console.log(
    part.n.padEnd(28),
    part.g.padEnd(9),
    "x",
    min[0].toFixed(1),
    "..",
    max[0].toFixed(1),
    "| y",
    min[1].toFixed(1),
    "..",
    max[1].toFixed(1),
    "| z",
    min[2].toFixed(1),
    "..",
    max[2].toFixed(1),
  );
}
