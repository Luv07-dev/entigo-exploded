/**
 * Verification for the render budget.
 *
 * The complaints this answers are "the home page lags the whole computer" and
 * "the library page freezes", and both had the same cause: every card ran its
 * own live WebGL scene, every scene drew 60 frames a second whether or not
 * anything moved, and the pages carried full-width blurred layers and loops
 * that never stopped. None of that shows up in a typecheck.
 *
 * So this checks the rules that keep the cost down — one live scene, still
 * images for the rest, demand-driven frames, visibility gating, a pixel-ratio
 * ceiling, no backdrop filters and no forever animations over large areas —
 * plus the one piece of arithmetic that makes the loop stop at all, and the
 * board map generator, which was the real freeze: it pushed a whole 2048 x 2048
 * canvas upload into the canvas once per row, 2048 times over, for every device
 * drawn anywhere in the app.
 *
 * Usage: bun perf-check.mjs
 */
import { createServer } from "vite";
import { readFileSync } from "node:fs";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const readSource = (path) => {
  try {
    return readFileSync(new URL(`./${path}`, import.meta.url), "utf8");
  } catch {
    return "";
  }
};

let pass = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) pass += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

/* ------------------------------------------------------------------ */
/*  The one renderer, and the pool that rations it                     */
/* ------------------------------------------------------------------ */

const { CANVAS_SLOT_LIMIT, EXCLUSIVE_SLOT_LIMIT } = await server.ssrLoadModule(
  "/src/lib/use-canvas-slot.ts",
);

check("the page cap is two contexts", CANVAS_SLOT_LIMIT === 2, `${CANVAS_SLOT_LIMIT}`);
check(
  "an exclusive request is one context",
  EXCLUSIVE_SLOT_LIMIT === 1,
  `${EXCLUSIVE_SLOT_LIMIT}`,
);

const sources = {
  viewer: readSource("src/three/ViewerCanvas.tsx"),
  card: readSource("src/three/CardStage.tsx"),
  still: readSource("src/three/StillStage.tsx"),
  model: readSource("src/three/DeviceModel.tsx"),
  hero: readSource("src/three/HeroStage.tsx"),
  explorer: readSource("src/three/ExplorerStage.tsx"),
  library: readSource("src/pages/Library.tsx"),
  landing: readSource("src/pages/Landing.tsx"),
  textures: readSource("src/three/textures.ts"),
  css: readSource("src/index.css"),
};

const count = (haystack, needle) => haystack.split(needle).length - 1;

/* Every WebGL context in the app goes through one component, so the pool has
   no way to be bypassed. */
const canvasSites = Object.values(sources).reduce((total, text) => total + count(text, "<Canvas\n"), 0);
check("exactly one component creates a Canvas", canvasSites === 1, `${canvasSites}`);

/* ------------------------------------------------------------------ */
/*  Frames only while visible, and only while something changes        */
/* ------------------------------------------------------------------ */

check(
  "the canvas pauses off screen and in a hidden tab",
  sources.viewer.includes("IntersectionObserver") &&
    sources.viewer.includes("document.visibilityState"),
);
check(
  "the loop is demand driven, and stopped when hidden",
  sources.viewer.includes('const frameloop = live ? "demand" : "never";'),
);
check(
  "nothing anywhere asks for a continuous loop",
  !sources.viewer.includes('frameloop="always"') &&
    !Object.values(sources).some((text) => text.includes('frameloop="always"')),
);

/* A demand loop only stops if at least one renderer can tell that everything
   has come to rest. */
const { SPRING, createSpringState, stepSpring, springSettled } = await server.ssrLoadModule(
  "/src/lib/motion.ts",
);
check("a spring that has not started is unsettled", springSettled(createSpringState(0, 1)) === false);
const moving = createSpringState(0, 1);
stepSpring(moving, 1, 1 / 60, SPRING.ui);
check("a stepping spring is unsettled", springSettled(moving) === false, `${moving.value}`);
const resting = createSpringState(0, 1);
for (let i = 0; i < 400; i += 1) stepSpring(resting, 1, 1 / 60, SPRING.ui);
check("a spring at rest is settled", springSettled(resting) === true, `${resting.value}`);
check(
  "the model stops asking for frames when it settles",
  sources.model.includes("if (animating) invalidate();") &&
    sources.model.includes("springSettled(explode)"),
);
check(
  "the hero stops asking for frames when its camera stops",
  sources.hero.includes("if (") && sources.hero.includes("!springSettled(dolly)"),
);
check(
  "the part flight keeps drawing until it lands",
  sources.explorer.includes("invalidate();") && sources.explorer.includes("active.current = false;"),
);
check(
  "coming back on screen asks for a frame again",
  sources.viewer.includes("function DemandWake"),
);

/* ------------------------------------------------------------------ */
/*  Pixel ratio                                                        */
/* ------------------------------------------------------------------ */

check(
  "the pixel ratio is clamped to the device, never above the ceiling",
  sources.viewer.includes("Math.min(") &&
    sources.viewer.includes("window.devicePixelRatio || 1") &&
    sources.viewer.includes("dpr={dpr}"),
);
check(
  "the viewer is allowed 2",
  sources.viewer.includes("maxDpr = 2"),
);
check("a card is allowed 1.5", sources.card.includes("maxDpr={1.5}"));
check("the home page panel is allowed 1.5", sources.still.includes("maxDpr={1.5}"));

/* ------------------------------------------------------------------ */
/*  Still images, not live scenes, in the shelf                        */
/* ------------------------------------------------------------------ */

check(
  "a card shows a picture",
  sources.library.includes("<CardStill") && sources.still.includes("<img"),
);
check(
  "the live card scene is created on hover, and only on hover",
  sources.library.includes("enabled: armed") &&
    sources.library.includes("{stage.granted && (") &&
    count(sources.library, "<CardStage") === 1,
);
/* Building a context costs more than a sweep of the cursor is worth, so the
   scene waits for the pointer to settle — and the wait is driven by `hovered`,
   so leaving the card takes it away at once. */
check(
  "and only after the cursor settles on the card",
  sources.library.includes("const HOVER_INTENT = ") &&
    /if \(!hovered\)\s*\{[\s\S]{0,120}setArmed\(true\)/.test(sources.library) &&
    sources.library.includes("window.clearTimeout(timer)"),
);
check(
  "the live card asks for the canvas exclusively",
  sources.library.includes("limit: EXCLUSIVE_SLOT_LIMIT"),
);
check(
  "the still is captured by a real stage and cached once",
  sources.still.includes("const STILLS = new Map") &&
    sources.still.includes("limit: EXCLUSIVE_SLOT_LIMIT") &&
    count(sources.still, "<CardStage") === 1 &&
    sources.still.includes("hovered={false}") &&
    /<CardStage[\s\S]{0,200}capture={capture}/.test(sources.still),
);
check(
  "the capture canvas is unmounted once the picture exists",    sources.still.includes("if (url !== null) return undefined;") &&
    sources.still.includes("capture && granted ? ("),
);
check(
  "the pictures are object URLs, revoked when the shelf moves on",
  sources.viewer.includes("URL.createObjectURL") &&
    sources.still.includes("URL.revokeObjectURL"),
);
check(
  "the capture asks for a fixed handful of frames",
  sources.viewer.includes("function CaptureFrames") &&
    sources.viewer.includes("gl.domElement.toBlob"),
);
check(
  "the model can be photographed at rest, not mid-cascade",
  sources.model.includes("snap?: boolean") && sources.model.includes("staggeredProgress"),
);
check(
  "the capture buffer is only preserved when capturing",
  sources.viewer.includes("preserveDrawingBuffer: Boolean(capture)"),
);

/* ------------------------------------------------------------------ */
/*  Shadows and post-processing                                        */
/* ------------------------------------------------------------------ */

check("cards drop the contact-shadow pass", sources.card.includes("shadows={false}"));
check("previews drop it too", count(sources.still, "shadows={false}") >= 1);
check("the hero keeps a cheaper one", sources.hero.includes("shadowResolution={128}"));
check(
  "no bloom, SSAO or any other post-processing pass was added",
  !Object.values(sources).some((text) => /EffectComposer|UnrealBloom|SSAO|postprocessing/.test(text)),
);

/* ------------------------------------------------------------------ */
/*  The home page runs one scene                                       */
/* ------------------------------------------------------------------ */

check("the home page mounts one hero stage", count(sources.landing, "<HeroStage") === 1);
check(
  "its second model panel is a still image",
  sources.landing.includes("<PanelStill"),
);
check(
  "no other canvas pool is claimed on the home page",
  !sources.landing.includes("useCanvasSlot"),
);

/* ------------------------------------------------------------------ */
/*  Blur, backdrop filters and loops that never stop                    */
/* ------------------------------------------------------------------ */

check(
  "no component asks for a backdrop filter",
  !Object.values(sources).some((text) =>
    /backdropFilter|backdrop-filter|backdrop-blur/.test(text.replace(/\/\*[\s\S]*?\*\//g, "")),
  ),
);
/* Comments are stripped first, so this reads declarations and not prose about
   the blur that was removed. */
const cssRules = sources.css.replace(/\/\*[\s\S]*?\*\//g, "");
check(
  "the stylesheet has no blurred layer left",
  !/filter:\s*blur\(/.test(cssRules),
  (cssRules.match(/filter:\s*blur\([^)]*\)/g) ?? []).join(" | "),
);
check(
  "and no component blurs a layer inline either",
  !Object.values(sources)
    .filter((text) => text !== sources.css)
    .some((text) => /filter:\s*"?blur\(/.test(text)),
);
check(
  "the wide glow and the drifting marquee are gone",
  !sources.css.includes("entigo-drift") && !sources.css.includes("entigo-marquee"),
);

/*
 * The parts strip under the hero is the one permanent animation over a large
 * area, and it is deliberately cheap: one transform-only keyframe on the
 * compositor, `will-change: transform` declared, no blur or filter, and two
 * identical copies of the list so translating by -50% lands exactly on the
 * second copy and the loop has no seam. It is pure CSS, so it cannot be paused
 * by the 3D scene loading, and nothing here reads the scroll position.
 */
check(
  "the parts strip animates transform only",
  /animation:\s*marquee\s+\d+(?:\.\d+)?s\s+linear\s+infinite/.test(cssRules) &&
    cssRules.includes("will-change: transform") &&
    /@keyframes\s+marquee[\s\S]{0,200}?translateX\(-50%\)/.test(cssRules),
);
check(
  "the strip holds two copies of the list",
  sources.landing.includes('className="marquee-copy"') &&
    /\[0,\s*1\]\.map/.test(sources.landing),
);

/* The animations that remain either sit on a few square pixels, are transient,
   or both: the loading pulse on a label, the status dot, and the sweep line
   that only exists while a chooser is open. The strip is the exception above,
   covered by its own checks. */
const infiniteRules = sources.css
  .split("\n")
  .filter((line) => line.includes("infinite"))
  .map((line) => line.trim())
  .filter((line) => !line.includes("marquee"));
check(
  "no other forever animation is left over a large area",
  infiniteRules.length <= 3,
  infiniteRules.join(" | "),
);
check(
  "no timer loop was introduced",
  !Object.values(sources).some((text) => text.includes("setInterval")),
);

/* ------------------------------------------------------------------ */
/*  The board maps: the loop, and the upload that was inside it         */
/* ------------------------------------------------------------------ */

/*
 * A board is 2048 x 2048, so this loop is four million pixels of finite
 * difference generated on the main thread for every device that is drawn —
 * once per card as the library is scrolled. It was also uploading the whole
 * 2048 x 2048 buffer into the canvas once per ROW: 2048 uploads, 34 GB of
 * canvas writes, for one board. That, and not the frame loop, is what froze the
 * library and stalled the machine while the home page built its drive.
 *
 * The check below pins both halves: the map is byte-for-byte the picture the
 * straightforward loop always drew — so this is a speed change and nothing
 * else — and the upload happens once.
 */

const { boardNormalMap } = await server.ssrLoadModule("/src/three/textures.ts");

/** The straightforward version, kept here as the definition of correct. */
function referenceNormalMap(height, width, tall, strength = 2.2) {
  const normal = new Uint8ClampedArray(width * tall * 4);
  const at = (x, y) => {
    const cx = Math.max(0, Math.min(width - 1, x));
    const cy = Math.max(0, Math.min(tall - 1, y));
    return height[(cy * width + cx) * 4] / 255;
  };
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const index = (y * width + x) * 4;
      normal[index] = Math.round(((-dx / length) * 0.5 + 0.5) * 255);
      normal[index + 1] = Math.round(((-dy / length) * 0.5 + 0.5) * 255);
      normal[index + 2] = Math.round((1 / length / 1) * 127 + 128);
      normal[index + 3] = 255;
    }
  }
  return normal;
}

/** Deterministic height data, so a failure is reproducible. */
function makeHeight(width, tall, seed) {
  const data = new Uint8ClampedArray(width * tall * 4);
  let state = seed >>> 0 || 1;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  for (let i = 0; i < width * tall; i += 1) {
    const x = i % width;
    const y = Math.floor(i / width);
    let value = 128;
    if ((x % 37 < 6 && y % 53 < 9) || x % 11 === 0) value = 190;
    if ((x + y) % 149 < 2) value = 60;
    value += Math.floor(next() * 8);
    data[i * 4] = value;
    data[i * 4 + 3] = 255;
  }
  return data;
}

function differingBytes(a, b) {
  let count = 0;
  let worst = 0;
  for (let i = 0; i < a.length; i += 1) {
    const delta = Math.abs(a[i] - b[i]);
    if (delta) {
      count += 1;
      if (delta > worst) worst = delta;
    }
  }
  return { count, worst };
}

for (const [label, width, tall, seed] of [
  ["a structured board", 512, 384, 7],
  ["raw noise", 256, 256, 99],
]) {
  const plane = makeHeight(width, tall, seed);
  const delta = differingBytes(
    referenceNormalMap(plane, width, tall),
    boardNormalMap(plane, width, tall),
  );
  check(
    `${label}: the normal map is the same picture`,
    delta.count === 0,
    `${delta.count} bytes differ, worst ${delta.worst}`,
  );
}

/* Best of five, alternating is not possible here, so the fastest run of each is
   used: the JIT warms up over the first calls and a single sample swings by a
   factor of two on a busy machine. */
const elapsed = (fn) => {
  fn();
  let best = Infinity;
  for (let i = 0; i < 5; i += 1) {
    const started = performance.now();
    fn();
    best = Math.min(best, performance.now() - started);
  }
  return best;
};

const big = makeHeight(2048, 2048, 3);
const straightforward = elapsed(() => referenceNormalMap(big, 2048, 2048));
const generated = elapsed(() => boardNormalMap(big, 2048, 2048));
check(
  "and it is generated at least half again as fast",
  generated * 1.5 <= straightforward,
  `${generated.toFixed(0)} ms vs ${straightforward.toFixed(0)} ms`,
);
console.log(
  `board normal map 2048x2048: ${generated.toFixed(0)} ms, was ${straightforward.toFixed(0)} ms`,
);

/* The upload is the half a timing test cannot see: it is a canvas call, not
   arithmetic. One per board, and never from inside the pixel loop. */
const pcbBody = sources.textures
  .slice(sources.textures.indexOf("export function pcbMaps"))
  .split("\nexport ")[0];
check("the board's height-to-normal loop is the tested one", pcbBody.includes("boardNormalMap(height.data"));
check(
  "the board's normal map is uploaded to the canvas once",
  count(pcbBody, "putImageData") === 1,
  `${count(pcbBody, "putImageData")} uploads`,
);
check(
  "and not from inside the pixel loop",
  !/\}\s*normalCtx\.putImageData/.test(sources.textures),
);
/* Every upload sits at function-body indentation. Anything nested one level
   deeper would be inside a row loop, which is the freeze being ruled out. */
const uploadLines = sources.textures
  .split("\n")
  .filter((line) => line.includes("putImageData"));
check(
  "every upload is outside the pixel loops",
  uploadLines.length === 2 && uploadLines.every((line) => /^ {2}\w+\.putImageData\(/.test(line)),
  uploadLines.map((line) => line.trim()).join(" | "),
);

await server.close();

console.log(`${pass} checks passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ${failure}`);
process.exitCode = failures.length ? 1 : 0;
