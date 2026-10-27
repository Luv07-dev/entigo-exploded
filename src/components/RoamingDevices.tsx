import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { MouseStage } from "@/mouse/MouseStage";
import { getDevice, type Device } from "@/lib/devices";
import { loadMouseModelData } from "@/lib/mouse-models";
import { useReducedMotion } from "@/lib/motion";

/**
 * The shelf, alive: one device at a time, drawn by the real viewer.
 *
 * ---------------------------------------------------------------------------
 * Which devices are allowed in the rotation, and why that is not a judgement
 * call
 * ---------------------------------------------------------------------------
 *
 * The scans grade themselves. Every model file carries a `tier` and an index
 * width, and the two agree exactly:
 *
 *   tier "full", 16-bit indices   69,297 - 274,104 triangles
 *   tier "lite", 10-bit indices   16,601 -  28,941 triangles
 *
 * That is a 2.4x to 16x difference in how much of the real object survived the
 * scan, which is precisely the difference between a device that reads as the
 * thing in your hand and one that reads as a stand-in. So the rotation is
 * simply "full tier, and nothing else": nine scans in the library, four of them
 * full. The order alternates headset, keyboard, so consecutive swaps are never
 * two keyboards in a row.
 *
 * Every one of the four was also checked structurally before being listed —
 * materials present on every part, no empty meshes, finite offsets, and more
 * than one distinct explode offset (a scan where every part shares an offset
 * cannot come apart at all). The narrowest is the G413 at nine distinct
 * offsets; the widest is the JBL at thirty-six.
 *
 * Apple AirPods are deliberately absent, at the owner's request.
 *
 * Adding a scan to this list later means checking those two things: its tier in
 * the model file, and that its parts actually separate.
 */
const ROAMING_IDS = [
  "earbuds-live", // buds        69k triangles,  405 kB, 30 parts
  "keyboard-fullsize", // g413    90k triangles,  458 kB, 15 parts
  "headset-tune720", // jbl      129k triangles, 1.0 MB, 45 parts
  "keyboard-compact", // razer   274k triangles, 1.3 MB, 24 parts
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
 *   the whole rotation and you pay for four.
 * - It does not take a slot from the shared canvas pool (`useCanvasSlot`), and
 *   that is deliberate: the pool's limits are checked against every holder at
 *   once, so a panel that held a slot for as long as it was on screen would
 *   starve the home page's own still capture of the one slot it needs, and the
 *   measured panel down the page would sit on its loader forever.
 * - `autoRotate` is what keeps the viewer's frame loop dirty, so under
 *   `prefers-reduced-motion`, where it is 0, the still panel draws its one
 *   frame and idles instead of rendering at 60 Hz for nothing.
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
    const next = devices[(index + 1) % devices.length];
    const file = next?.model?.file;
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
          <MouseStage
            device={device}
            interactive={false}
            autoRotate={reduced ? 0 : 0.18}
            /*
             * A touch further back than the scan's own fit, because this is a
             * window rather than a viewer: the model wants a margin around it.
             */
            distanceScale={1.12}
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
        <span className="label-mono">Full-detail scans</span>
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
          >
            Open in the explorer
          </Link>
        </div>

        {/* Which one of the five you are on. Small, and it never moves. */}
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
