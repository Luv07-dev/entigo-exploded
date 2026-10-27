/* Temp: render a preview and print it as ASCII, so the shape can be judged
   without a browser.

   The model is lit for a dark page, so raw values are useless in a terminal —
   almost every cell lands in the bottom two characters of the ramp. Two things
   fix that: the background is known and near-black, so anything above it is
   model and gets its own percentile stretch; and character cells are roughly
   twice as tall as they are wide, so the row count is halved to keep circles
   circular.

   bun ascii.tmp.mjs <device> <explode> <view> [cols] [rows]          */
import { PNG } from "pngjs";
import { readFileSync, existsSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

const [id = "pendrive", explode = "0", view = "3q", colsArg = "112", rowsArg = ""] =
  process.argv.slice(2);
const file = `/tmp/ascii-${id}-${explode}-${view}.png`;

if (process.env.RERENDER || !existsSync(file)) rmSync(file, { force: true });
if (!existsSync(file)) {
  const r = spawnSync("bun", ["scripts/preview.ts", id, explode, view, file], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (r.status !== 0 || !existsSync(file)) {
    console.error(r.stderr || r.stdout);
    process.exit(r.status ?? 1);
  }
}

const png = PNG.sync.read(readFileSync(file));
const cols = Number(colsArg);
const rows = rowsArg
  ? Number(rowsArg)
  : Math.max(8, Math.round((cols * png.height) / png.width / 2.05));

/** Sample one character cell: brightest channel wins, so highlights survive. */
const cell = (rx, ry) => {
  const x0 = Math.floor((rx / cols) * png.width);
  const x1 = Math.max(x0 + 1, Math.floor(((rx + 1) / cols) * png.width));
  const y0 = Math.floor((ry / rows) * png.height);
  const y1 = Math.max(y0 + 1, Math.floor(((ry + 1) / rows) * png.height));
  let max = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * png.width + x) * 4;
      max = Math.max(max, Math.max(png.data[i], png.data[i + 1], png.data[i + 2]));
    }
  }
  return max;
};

const grid = [];
const model = [];
for (let ry = 0; ry < rows; ry += 1) {
  const line = [];
  for (let rx = 0; rx < cols; rx += 1) {
    const v = cell(rx, ry);
    line.push(v);
    if (v > 14) model.push(v);
  }
  grid.push(line);
}

model.sort((a, b) => a - b);
const lo = model.length ? model[Math.floor(model.length * 0.02)] : 0;
const hi = model.length ? model[Math.floor(model.length * 0.97)] : 255;
const span = Math.max(1, hi - lo);
const ramp = " .:-=+*#%@";

let minX = cols;
let maxX = -1;
let minY = rows;
let maxY = -1;
for (let ry = 0; ry < rows; ry += 1) {
  for (let rx = 0; rx < cols; rx += 1) {
    if (grid[ry][rx] > 14) {
      minX = Math.min(minX, rx);
      maxX = Math.max(maxX, rx);
      minY = Math.min(minY, ry);
      maxY = Math.max(maxY, ry);
    }
  }
}
console.log(
  `model cells x ${minX}..${maxX} of ${cols}, y ${minY}..${maxY} of ${rows}` +
    `  stretch [${lo}..${hi}] over ${model.length} cells`,
);

const out = [];
for (let ry = 0; ry < rows; ry += 1) {
  let line = "";
  for (let rx = 0; rx < cols; rx += 1) {
    const v = grid[ry][rx];
    if (v <= 14) {
      line += " ";
      continue;
    }
    const t = Math.max(0, Math.min(1, (v - lo) / span));
    line += ramp[Math.min(ramp.length - 1, 1 + Math.floor(t * (ramp.length - 1)))];
  }
  out.push(line.replace(/\s+$/, " "));
}
console.log(out.join("\n"));
