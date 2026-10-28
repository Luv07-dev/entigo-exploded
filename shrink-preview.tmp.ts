import { readFileSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";

const source = PNG.sync.read(readFileSync("previews/mouse-touch-top.png"));
const scale = 360 / Math.max(source.width, source.height);
const width = Math.round(source.width * scale);
const height = Math.round(source.height * scale);
const out = new PNG({ width, height });
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    const sx = Math.min(source.width - 1, Math.floor(x / scale));
    const sy = Math.min(source.height - 1, Math.floor(y / scale));
    const from = (sy * source.width + sx) * 4;
    const to = (y * width + x) * 4;
    out.data[to] = source.data[from];
    out.data[to + 1] = source.data[from + 1];
    out.data[to + 2] = source.data[from + 2];
    out.data[to + 3] = source.data[from + 3];
  }
}
writeFileSync("magic-small.png", PNG.sync.write(out));
console.log(source.width, source.height, "->", width, height);
