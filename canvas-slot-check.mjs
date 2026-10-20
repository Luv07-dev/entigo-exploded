/**
 * Verification for the shared canvas-slot pool.
 *
 * The library page mounts one WebGL canvas per device card, and there are
 * nineteen live devices: nineteen contexts, nineteen scene builds and nineteen
 * shadow passes at once, which is what made the page stop responding. The pool
 * in src/lib/use-canvas-slot.tsx is the fix, and this checks the arithmetic of
 * it — who gets a slot, who is refused, and that the refusal is retried the
 * moment a slot is handed back. None of that is visible in a typecheck, and
 * none of it can be seen in a screenshot.
 *
 * Usage: bun canvas-slot-check.mjs
 */
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const {
  CANVAS_SLOT_LIMIT,
  canvasSlotsInUse,
  claimCanvasSlot,
  releaseCanvasSlot,
  onCanvasSlotFree,
} = await server.ssrLoadModule("/src/lib/use-canvas-slot.tsx");

let pass = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) pass += 1;
  else failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
}

check("the pool is small on purpose", CANVAS_SLOT_LIMIT <= 3, `limit ${CANVAS_SLOT_LIMIT}`);
check("a fresh page holds nothing", canvasSlotsInUse() === 0, `${canvasSlotsInUse()}`);

const a = Symbol("card-a");
const b = Symbol("card-b");
const c = Symbol("card-c");
const d = Symbol("card-d");

check("the first card gets a slot", claimCanvasSlot(a) === true);
check("the second card gets a slot", claimCanvasSlot(b) === true);
check("the pool is full", canvasSlotsInUse() === CANVAS_SLOT_LIMIT, `${canvasSlotsInUse()}`);
check("the third card is refused", claimCanvasSlot(c) === false);
check("a refusal does not take a slot", canvasSlotsInUse() === CANVAS_SLOT_LIMIT);

check("claiming twice is not a second slot", claimCanvasSlot(a) === true);
check("and still counts once", canvasSlotsInUse() === CANVAS_SLOT_LIMIT);

/* The refused card has to be woken when a slot frees up, or the shelf goes
   blank below the first screenful. */
let woken = 0;
const off = onCanvasSlotFree(() => {
  woken += 1;
});

check("a refused card is not woken for free", woken === 0);
releaseCanvasSlot(b);
check("handing a slot back wakes the waiters", woken === 1, `woken ${woken}`);
check("the slot is really free", canvasSlotsInUse() === CANVAS_SLOT_LIMIT - 1, `${canvasSlotsInUse()}`);
check("and the refused card can claim it", claimCanvasSlot(c) === true);

off();
releaseCanvasSlot(a);
check("an unsubscribed waiter is not called", woken === 1, `woken ${woken}`);
const before = canvasSlotsInUse();
releaseCanvasSlot(d);
check(
  "releasing an unheld token changes nothing",
  canvasSlotsInUse() === before,
  `${before} then ${canvasSlotsInUse()}`,
);

check("the pool empties when every card scrolls away", (releaseCanvasSlot(c), canvasSlotsInUse() === 0));

/* A smaller pool must be honoured too, since that is the knob to turn down on
   a machine that is still struggling. */
const e = Symbol("card-e");
check("a pool of one holds one", claimCanvasSlot(e, 1) === true && claimCanvasSlot(d, 1) === false);
releaseCanvasSlot(e);

await server.close();

console.log(`${pass} checks passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ${failure}`);
process.exitCode = failures.length ? 1 : 0;
