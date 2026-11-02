import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { StageSwitcher } from "@/three/HeroStage";
import { getDevice, type Device } from "@/lib/devices";
import { loadMouseModelData } from "@/lib/mouse-models";
import { prefetchExplorer } from "@/lib/prefetch";
import { useReducedMotion } from "@/lib/motion";

/**
 * The shelf, alive: one device at a time, drawn by the real viewer.
 *
 * ---------------------------------------------------------------------------
 * The rotation
 * ---------------------------------------------------------------------------
 *
 * Four devices, one of each kind the library has — earbuds, a keyboard, a flash
 * drive, a mouse — so consecutive swaps never repeat a category and the window
 * is never a shelf of near-identical things. Earbuds, keyboard, drive, mouse is
 * also small, wide, small, medium, which keeps the swap itself readable.
 *
 * Three of them are scanned models, drawn by the standalone viewer in
 * `src/mouse`. The Samsung BAR Plus is not: it is hand-authored from its config
 * in `pendrive.ts`, so its parts are real geometry generated in code rather
 * than a scanned mesh, and the standalone viewer cannot draw it at all. Both
 * paths live in `StageSwitcher`, which is why the panel is a stage in its
 * `panel` variant rather than a `MouseStage` directly.
 *
 * The three scans differ a great deal in density — 28,941, 69,297 and 274,104
 * triangles — so this is deliberately not the "full tier only" list the panel
 * started as. The Magic Mouse is the lightest scan in the library, and the one
 * to look at first if any of these ever reads as thin next to the others.
 */
const ROAMING_IDS = [
  "earbuds-live", // buds        69k triangles,  405 kB, 30 parts
  "keyboard-compact", // razer   274k triangles, 1.3 MB, 24 parts
  "bar-plus-64", // bar plus    hand-authored, 10 parts
  "mouse-touch", // magic       29k triangles, 138 kB, 18 parts
] as const;

/** How long each device holds the window. Slow enough to be ignored. */
const ROTATE_MS = 9000;

/**
 * A device every nine seconds, and only while you are looking at it.
 *
 * Four things keep this from being the expensive idea it looks like:
 *
 * - The canvas exists **only while the panel is on screen**. Off screen the
 *   whole stage unmounts, which destroys the WebGL context rather than parking
 *   an idle one on the page.
 * - Only the current device's model file is ever fetched, lazily, at the moment
 *   its turn comes — and the *next* one is fetched quietly while the current
 *   one holds, so a swap is never a cold load and the loader never appears
 *   between two devices. Glance at the panel and you pay for one model; watch
 *   the whole rotation and you pay for three. The drive has no model file: it is
 *   built in code, and costs nothing but frames while it is on screen.
 * - It does not take a slot from the shared canvas pool (`useCanvasSlot`), and
 *   that is deliberate: the pool's limits are checked against every holder at
 *   once, so a panel that held a slot for as long as it was on screen would
 *   starve the home page's own still capture of the one slot it needs, and the
 *   measured panel down the page would sit on its loader forever.
 * - The idle turn is what keeps either stage asking for frames, so under
 *   `prefers-reduced-motion`, where it is off, the panel draws its first frame
 *   and then idles instead of rendering at 60 Hz for nothing.
 *
 * Under `prefers-reduced-motion` it also does not rotate through the shelf: it
 * shows the first device, still, and stays there.
 */
export function RoamingDevices() {
  const reduced = useReducedMotion();
  const devices = useMemo(
    () => ROAMING_IDS.map((id) => getDevice(id)).filter((d): d is Device => Boolean(d)),
    [],
  );
  const [index, setIndex] = useState(0);
  // A browser without `IntersectionObserver` has nothing to wait for, so the
  // panel starts visible rather than being told so from inside an effect.
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const hostRef = useRef<HTMLDivElement | null>(null);
  // The window shows every device assembled. A ref rather than a number
  // because that is the shape both stages read each frame.
  const assembled = useRef(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) =>
      setVisible(entries.some((entry) => entry.isIntersecting)),
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || reduced || devices.length < 2) return;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % devices.length),
      ROTATE_MS,
    );
    return () => window.clearInterval(timer);
  }, [visible, reduced, devices.length]);

  useEffect(() => {
    if (!visible || reduced || devices.length < 2) return;
    // The next entry with a model file. The BAR Plus is built in code, so
    // looking only at the immediate next device would leave the Magic Mouse
    // after it to load cold on its turn.
    const ahead = [...devices.slice(index + 1), ...devices.slice(0, index)];
    const file = ahead.find((entry) => entry.model?.file)?.model?.file;
    if (!file) return;
    // A beat after the current device starts drawing, so the prefetch never
    // competes with the model the user is actually waiting for.
    const timer = window.setTimeout(() => {
      void loadMouseModelData(file).catch(() => {
        // Not an error worth surfacing: the swap itself will ask again, and
        // the stage has its own loader and its own failure message.
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [visible, reduced, index, devices]);

  const device = devices[index];
  if (!device) return null;

  return (
    <div
      ref={hostRef}
      className="card roaming-canvas relative mt-12 overflow-hidden md:mt-16"
    >
      <div className="relative h-[280px] w-full sm:h-[340px] md:h-[400px]">
        {visible && (
          <StageSwitcher
            device={device}
            explode={assembled}
            reduced={reduced}
            variant="panel"
          />
        )}
      </div>

      {/* The model is drawn over the full plate, so the caption needs its own
          floor to stay legible against a bright casing. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44"
        style={{
          background:
            "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.74) 60%, rgba(0,0,0,0.92) 100%)",
        }}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 p-6 md:p-7">
        <span className="live-dot" />
        <span className="label-mono">Live model</span>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-6 md:p-7">
        <div className="min-w-0">
          <p className="label-mono">
            {device.category} · {device.parts.length} parts
          </p>
          <p className="mt-2 truncate text-base font-medium tracking-tight text-white md:text-lg">
            {device.name}
          </p>
          <Link
            to={`/explorer/${device.id}`}
            className="btn btn-ghost pointer-events-auto mt-4"
            onPointerEnter={() => prefetchExplorer(device)}
            onPointerDown={() => prefetchExplorer(device)}
            onFocus={() => prefetchExplorer(device)}
          >
            Open in the explorer
          </Link>
        </div>

        {/* Which one of the four you are on. Small, and it never moves. */}
        <div aria-hidden className="flex shrink-0 gap-1.5 pb-1">
          {devices.map((entry, position) => (
            <span
              key={entry.id}
              className="h-1 w-1 rounded-full transition-colors duration-500"
              style={{
                background:
                  position === index ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.2)",
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
