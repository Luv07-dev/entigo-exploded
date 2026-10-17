/**
 * Temporary probe for the board normal-map hot spot.
 *
 * `reference` is a literal transcription of src/three/textures.ts, including the
 * expressions, so a candidate that matches it byte for byte is provably the same
 * picture. The last section measures what the misplaced `putImageData` costs:
 * it is called once per row, uploading the whole 2048x2048 buffer each time.
 */
const W = 2048;
const H = 2048;
const strength = 2.2;

function makeHeight(kind) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i += 1) {
    const x = i % W;
    const y = (i / W) | 0;
    let v = 128;
    if (kind === "structured") {
      if ((x % 37 < 6 && y % 53 < 9) || (x % 11 === 0 && y % 7 === 0)) v = 190;
      if ((x + y) % 149 < 2) v = 60;
      v += (Math.random() * 8) | 0;
    } else if (kind === "noise") {
      v = (Math.random() * 256) | 0;
    } else {
      v = (x ^ y) & 1 ? 0 : 255;
    }
    data[i * 4] = v;
    data[i * 4 + 3] = 255;
  }
  return data;
}

/** Exactly what the current source does. */
function reference(height, w, h) {
  const normal = new Uint8ClampedArray(w * h * 4);
  const at = (x, y) => {
    const cx0 = Math.max(0, Math.min(w - 1, x));
    const cy0 = Math.max(0, Math.min(h - 1, y));
    return height[(cy0 * w + cx0) * 4] / 255;
  };
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const index = (y * w + x) * 4;
      normal[index] = Math.round(((-dx / length) * 0.5 + 0.5) * 255);
      normal[index + 1] = Math.round(((-dy / length) * 0.5 + 0.5) * 255);
      normal[index + 2] = Math.round((1 / length / 1) * 127 + 128);
      normal[index + 3] = 255;
    }
  }
  return normal;
}

const OVER_255 = new Float64Array(256);
for (let i = 0; i < 256; i += 1) OVER_255[i] = i / 255;

function candidate(height, w, h, useHypot) {
  const out = new Uint8ClampedArray(w * h * 4);
  const plane = new Uint8Array(w * h);
  for (let i = 0; i < plane.length; i += 1) plane[i] = height[i * 4];
  for (let y = 0; y < h; y += 1) {
    const row = y * w;
    const up = (y > 0 ? y - 1 : 0) * w;
    const down = (y < h - 1 ? y + 1 : h - 1) * w;
    for (let x = 0; x < w; x += 1) {
      const left = x > 0 ? x - 1 : 0;
      const right = x < w - 1 ? x + 1 : w - 1;
      const dx = (OVER_255[plane[row + right]] - OVER_255[plane[row + left]]) * strength;
      const dy = (OVER_255[plane[down + x]] - OVER_255[plane[up + x]]) * strength;
      const length = useHypot ? Math.hypot(dx, dy, 1) : Math.sqrt(dx * dx + dy * dy + 1);
      const index = (row + x) * 4;
      out[index] = Math.round(((-dx / length) * 0.5 + 0.5) * 255);
      out[index + 1] = Math.round(((-dy / length) * 0.5 + 0.5) * 255);
      out[index + 2] = Math.round((1 / length / 1) * 127 + 128);
      out[index + 3] = 255;
    }
  }
  return out;
}

const diff = (a, b) => {
  let count = 0;
  let max = 0;
  for (let i = 0; i < a.length; i += 1) {
    const d = Math.abs(a[i] - b[i]);
    if (d) {
      count += 1;
      if (d > max) max = d;
    }
  }
  return { count, max };
};

for (const kind of ["structured", "noise", "extreme"]) {
  const height = makeHeight(kind);
  const ref = reference(height, W, H);
  console.log(
    `\n--- ${kind} ---`,
    `hypot ${JSON.stringify(diff(ref, candidate(height, W, H, true)))}`,
    `sqrt ${JSON.stringify(diff(ref, candidate(height, W, H, false)))}`,
  );
}

const height = makeHeight("structured");
const time = (label, fn) => {
  fn();
  const t0 = performance.now();
  fn();
  console.log(`${label.padEnd(26)} ${(performance.now() - t0).toFixed(1).padStart(8)} ms`);
};
time("reference (at(), hypot)", () => reference(height, W, H));
time("candidate (table, hypot)", () => candidate(height, W, H, true));
time("candidate (table, sqrt)", () => candidate(height, W, H, false));

/* The misplaced putImageData: one full 2048x2048 upload per row. */
const source = new Uint8ClampedArray(W * H * 4);
const target = new Uint8ClampedArray(W * H * 4);
const t0 = performance.now();
for (let y = 0; y < H; y += 1) target.set(source);
const copyMs = performance.now() - t0;
console.log(
  `\n${H} full-buffer copies (${((H * source.byteLength) / 1e9).toFixed(1)} GB): ${copyMs.toFixed(0)} ms of raw memcpy`,
);
