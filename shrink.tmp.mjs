import { PNG } from "pngjs";
import { readFileSync, writeFileSync } from "node:fs";

const [src, dst, factorArg] = process.argv.slice(2);
const factor = Number(factorArg || 2);
const png = PNG.sync.read(readFileSync(src));
const w = Math.max(1, Math.floor(png.width / factor));
const h = Math.max(1, Math.floor(png.height / factor));
const out = new PNG({ width: w, height: h });
for (let y = 0; y < h; y += 1) {
  for (let x = 0; x < w; x += 1) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let dy = 0; dy < factor; dy += 1) {
      for (let dx = 0; dx < factor; dx += 1) {
        const sx = Math.min(png.width - 1, x * factor + dx);
        const sy = Math.min(png.height - 1, y * factor + dy);
        const i = (sy * png.width + sx) * 4;
        r += png.data[i]; g += png.data[i + 1]; b += png.data[i + 2]; a += png.data[i + 3];
      }
    }
    const n = factor * factor;
    const o = (y * w + x) * 4;
    out.data[o] = Math.round(r / n);
    out.data[o + 1] = Math.round(g / n);
    out.data[o + 2] = Math.round(b / n);
    out.data[o + 3] = Math.round(a / n);
  }
}
writeFileSync(dst, PNG.sync.write(out));
console.log(`${src} -> ${dst} (${w}x${h})`);
