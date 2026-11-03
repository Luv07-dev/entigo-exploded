import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { StageSwitcher } from "@/three/HeroStage";
import { getDevice } from "@/lib/devices";
import { prefetchExplorer } from "@/lib/prefetch";
import { useReducedMotion } from "@/lib/motion";

/**
 * The shelf, alive: the iPhone, drawn by the real viewer.
 *
 * The iPhone 17 Pro Max is the library's deepest teardown — 106 parts, from the
 * cover glass down to the MagSafe magnets — and the object a visitor recognises
 * before they read a single label. This window shows that one device rather
 * than a rotation: it stays assembled and turns slowly, so the section can be
 * read at a glance instead of waiting for the flagship to come around again.
 *
 * Three things keep it from being expensive:
 *
 * - The canvas exists **only while the panel is on screen**. Off screen the
 *   whole stage unmounts, which destroys the WebGL context rather than parking
 *   an idle one on the page.
 * - Its model file is fetched lazily, when the panel first comes into view, and
 *   it is the same file the library and explorer use, so a visit there does not
 *   download it again.
 * - It does not take a slot from the shared canvas pool (`useCanvasSlot`), and
 *   that is deliberate: the pool's limits are checked against every holder at
 *   once, so a panel that held a slot for as long as it was on screen would
 *   starve the home page's own still capture of the one slot it needs, and the
 *   measured panel down the page would sit on its loader forever.
 *
 * Under `prefers-reduced-motion` the idle turn is off: the panel draws its
 * first frame and stays still instead of rendering at 60 Hz for nothing.
 */
const ROAMING_ID = "phone-iphone-17-pro-max";

export function RoamingDevices() {
  const reduced = useReducedMotion();
  const device = getDevice(ROAMING_ID);
  // A browser without `IntersectionObserver` has nothing to wait for, so the
  // panel starts visible rather than being told so from inside an effect.
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const hostRef = useRef<HTMLDivElement | null>(null);
  // The window shows the device assembled. A ref rather than a number because
  // that is the shape both stages read each frame.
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
      </div>
    </div>
  );
}
