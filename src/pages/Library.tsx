import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { CardStage } from "@/three/CardStage";
import { CardStill } from "@/three/StillStage";
import { MouseStage } from "@/mouse/MouseStage";
import { MouseStill } from "@/mouse/MouseStill";
import { DeviceGlyph } from "@/components/DeviceGlyph";
import { useSpotlight } from "@/components/Spotlight";
import {
  CATEGORIES,
  DEVICE_LIBRARY,
  getPartsInTeardownOrder,
  type Device,
  type DeviceCategory,
} from "@/lib/devices";
import { SPRING, useMediaQuery, useReducedMotion } from "@/lib/motion";
import { prefetchExplorer } from "@/lib/prefetch";
import { EXCLUSIVE_SLOT_LIMIT, useCanvasSlot } from "@/lib/use-canvas-slot";

/* -------------------------------------------------------------------------- */

/**
 * How long the cursor has to rest on a card before its model is built. Long
 * enough that crossing the shelf opens nothing, short enough to feel immediate.
 */
const HOVER_INTENT = 140;

/**
 * A card on the shelf.
 *
 * What it shows is a still image of the model, captured once by the same stage
 * that would have run it live (see `StillStage`). Only the card under the mouse
 * gets a real scene, and it is created on hover and thrown away — renderer,
 * geometries, materials, textures and WebGL context — the moment the pointer
 * leaves. One card, one context, and the rest of the shelf is a picture.
 *
 * The card is a row, not a tile: the model gets a full plate on the left and
 * the name, the two numbers that identify it and one way in sit on the right.
 * A catalogue of three hundred parts does not need a paragraph per device.
 */
function LiveCard({
  device,
  index,
  reduced,
}: {
  device: Device;
  index: number;
  reduced: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const [armed, setArmed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const spotlight = useSpotlight<HTMLAnchorElement>();
  const parts = getPartsInTeardownOrder(device);
  const category = CATEGORIES.find((entry) => entry.id === device.category)?.label ?? device.category;

  /*
   * Tilt is pointer-only. On a phone the card fills the row and is already the
   * target of a thumb; rotating it would fight the scroll and the tap ripple.
   * `useMediaQuery` keeps this false through a resize, not just at mount.
   */
  const tiltable = useMediaQuery("(hover: hover) and (pointer: fine)") && !reduced;
  const rotateX = useSpring(0, { stiffness: 170, damping: 22, mass: 0.6 });
  const rotateY = useSpring(0, { stiffness: 170, damping: 22, mass: 0.6 });

  /*
   * The plate drifts against the page as the card crosses the viewport. It is
   * small — fourteen pixels over a full pass — and it is what stops a list of
   * ten large product plates from moving like one flat sheet: the model sits a
   * little deeper than the frame around it, and scrolling makes that legible.
   * The layer is oversized by the same fourteen pixels so no edge is ever
   * pulled inside the frame.
   */
  const cardRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ["start end", "end start"],
  });
  const plateY = useTransform(scrollYProgress, [0, 1], [-14, 14]);

  // The card lifts the moment the cursor arrives, but the scene waits a beat.
  // A canvas cannot be built in less time than it takes to compile its shaders,
  // so crossing the shelf used to build and throw away one whole context per
  // card the pointer swept over. `HOVER_INTENT` is longer than a sweep and far
  // shorter than a read, so a card someone actually stops on still opens at
  // once, and the rest of the shelf costs nothing.
  useEffect(() => {
    if (!hovered) {
      setArmed(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setArmed(true);
      // The same intent delay that arms the live card also warms its explorer
      // visit, so a click does not pay for the route and the scan on its own.
      prefetchExplorer(device);
    }, HOVER_INTENT);
    return () => window.clearTimeout(timer);
  }, [hovered, device]);

  // Armed *and* exclusive: the pool hands this card the canvas only when no
  // capture — and no other card — is holding one.
  const stage = useCanvasSlot({
    limit: EXCLUSIVE_SLOT_LIMIT,
    margin: "0px",
    enabled: armed,
  });

  // The still steps aside only once the live scene has drawn a frame, so the
  // two are never on screen together: the pointer leaving takes the canvas —
  // and `granted` — away, and the picture is simply back.
  const showLive = stage.granted && drawn;

  const onMove = (event: React.PointerEvent<HTMLAnchorElement>) => {
    spotlight.onPointerMove(event);
    if (!tiltable) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    rotateY.set(x * 3.4);
    rotateX.set(-y * 2.6);
  };

  const reset = () => {
    setHovered(false);
    rotateX.set(0);
    rotateY.set(0);
  };

  // Two numbers and a count. The full spec sheet lives in the explorer, where
  // there is room to read it; nobody opens a card to read a dimensions table.
  const facts = [...device.specs.slice(0, 2).map((spec) => spec.value), `${parts.length} parts`];

  return (
    <motion.div
      ref={cardRef}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ type: "spring", ...SPRING.ui }}
      style={tiltable ? { rotateX, rotateY, transformPerspective: 1400 } : undefined}
      className="w-full min-w-0"
    >
      {/* A press or keyboard focus means the explorer is one action away.
          Start the route and the scan now, so the click does not pay for a
          cold page chunk and a two-megabyte model on its own. */}
      <Link
        to={`/explorer/${device.id}`}
        ref={spotlight.ref}
        onPointerMove={onMove}
        onMouseEnter={() => {
          setHovered(true);
          setDrawn(false);
        }}
        onMouseLeave={reset}
        onPointerDown={() => prefetchExplorer(device)}
        onFocus={() => prefetchExplorer(device)}
        className="card spotlight-border group relative grid w-full min-w-0 overflow-hidden md:grid-cols-[1.15fr_0.85fr]"
        style={{
          borderColor: hovered ? "#3d3d3d" : "var(--hairline)",
          transition: "border-color 240ms linear",
        }}
      >
        <div
          ref={stage.hostRef}
          className="relative h-[240px] w-full overflow-hidden md:h-auto md:min-h-[340px]"
        >
          <motion.div
            className="absolute inset-[-14px]"
            style={reduced ? undefined : { y: plateY }}
          >
            <div className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]">
              <div
                className="absolute inset-0"
                style={{
                  opacity: showLive ? 0 : 1,
                  transition: "opacity 180ms linear",
                }}
              >
                {device.model ? (
                  <MouseStill device={device} />
                ) : (
                  <CardStill device={device} label={`${device.parts.length} parts`} />
                )}
              </div>
            </div>
          </motion.div>

          {stage.granted && (
            <div className="absolute inset-0">
              {device.model ? (
                <MouseStage
                  device={device}
                  autoRotate={reduced ? 0 : 0.18}
                  fitToCanvas
                  className="canvas-frame canvas-frame-plain"
                  onReady={() => setDrawn(true)}
                />
              ) : (
                <CardStage
                  device={device}
                  reduced={reduced}
                  className="canvas-frame canvas-frame-plain"
                  onReady={() => setDrawn(true)}
                />
              )}
            </div>
          )}

          <div className="spotlight pointer-events-none absolute inset-0" />
          {/* One pass of a scan head across the plate, on hover only. */}
          <div aria-hidden className="plate-scan pointer-events-none absolute inset-0" />
        </div>

        <div
          className="flex min-w-0 flex-col justify-between gap-5 border-t p-6 md:border-l md:border-t-0 md:p-8"
          style={{ borderColor: "var(--hairline)" }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span
                className="mono tnum text-[10px]"
                style={{ color: "var(--accent-live)" }}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="h-3 w-px" style={{ background: "var(--hairline-strong)" }} />
              <span className="label-mono truncate">{category}</span>
            </div>
            <h2 className="display-3 mt-3 break-words">{device.name}</h2>
          </div>

          {/* A few of the parts, in the order they come off. The right column
              is as tall as the plate beside it, so it carries real content
              instead of leaving the middle of the card empty. */}
          <ul className="flex flex-col gap-1.5">
            {parts.slice(0, 4).map((part) => (
              <li
                key={part.id}
                className="flex items-baseline gap-2.5 text-[12.5px] tracking-tight"
                style={{ color: "var(--text-secondary)" }}
              >
                <span className="mono tnum text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                  {String(part.teardownOrder).padStart(2, "0")}
                </span>
                <span className="min-w-0 truncate">{part.name}</span>
              </li>
            ))}
            {parts.length > 4 && (
              <li className="mono pl-6 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                +{parts.length - 4} more
              </li>
            )}
          </ul>

          <div className="flex flex-col gap-2.5">
            <p
              className="mono flex flex-wrap gap-x-2 gap-y-1 text-[11px] leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {facts.map((fact, position) => (
                <span key={`${fact}-${position}`} className="flex items-center gap-2">
                  {fact}
                  {position < facts.length - 1 && (
                    <span aria-hidden style={{ color: "var(--hairline-strong)" }}>
                      /
                    </span>
                  )}
                </span>
              ))}
            </p>

            <div
              className="mt-auto flex items-center justify-between border-t pt-4"
              style={{ borderColor: "var(--hairline)" }}
            >
              <span className="label-mono">Open model</span>
              <motion.span
                aria-hidden
                className="text-sm"
                style={{ color: "var(--text-secondary)" }}
                animate={{ x: hovered ? 5 : 0, opacity: hovered ? 1 : 0.7 }}
                transition={{ type: "spring", ...SPRING.confirm }}
              >
                →
              </motion.span>
            </div>
          </div>
        </div>

        {/* A specular wash that follows the cursor across the card face. Reads
            as glass over the plate, not as a tint on the type. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          style={{
            background:
              "radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.06), rgba(255,255,255,0) 62%)",
          }}
        />
      </Link>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */

/** A category with no model yet, as a small tile at the end of the shelf. */
function ComingSoonCard({ category }: { category: DeviceCategory }) {
  const spotlight = useSpotlight<HTMLDivElement>();
  const info = CATEGORIES.find((c) => c.id === category);
  if (!info) return null;

  return (
    <div
      ref={spotlight.ref}
      onPointerMove={spotlight.onPointerMove}
      className="card spotlight-border flex flex-col p-5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="label-mono">Planned</span>
        <span className="mono tnum text-[10px]" style={{ color: "var(--text-tertiary)" }}>
          {info.partCount} parts
        </span>
      </div>
      <DeviceGlyph category={category} className="mt-4 h-16 w-full opacity-60" />
      <p className="mt-4 text-sm text-white">{info.label}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export default function Library() {
  const reduced = useReducedMotion();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DeviceCategory | "all">("all");

  const live = useMemo(
    () => DEVICE_LIBRARY.devices.filter((device) => device.status === "live"),
    [],
  );
  const planned = useMemo(
    () => DEVICE_LIBRARY.devices.filter((device) => device.status === "coming-soon"),
    [],
  );

  const visibleLive = useMemo(
    () => live.filter((device) => matches(device, query, filter)),
    [live, query, filter],
  );
  const visiblePlanned = useMemo(
    () => planned.filter((device) => matches(device, query, filter)),
    [planned, query, filter],
  );

  const total = visibleLive.length + visiblePlanned.length;

  // The counters on the filters are of the whole shelf, not of the current
  // search: they tell you where the devices are, which is what a filter is for.
  const categoryCounts = useMemo(() => {
    const counts = new Map<DeviceCategory, number>();
    for (const device of DEVICE_LIBRARY.devices) {
      counts.set(device.category, (counts.get(device.category) ?? 0) + 1);
    }
    return counts;
  }, []);
  const totalDevices = DEVICE_LIBRARY.devices.length;

  return (
    <main className="relative overflow-x-clip">
      {/* Header */}
      <section className="relative">
        <div aria-hidden className="rule-fade" style={{ top: "auto", bottom: 0 }} />
        <div className="shell py-14 md:py-20">
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-8">
              <h1 className="display-2 headline-fade">The device library.</h1>
            </div>
            <div className="md:col-span-4">
              <p className="lead max-w-sm">
                Every part, named and placed. Pick a device and pull it apart.
              </p>
              <Link
                to="/compare"
                className="mono mt-4 inline-flex items-center gap-2 text-[10px] uppercase tracking-widest transition-colors hover:text-white"
                style={{ color: "var(--text-tertiary)" }}
              >
                Compare bench
                <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Shelf */}
      <section className="shell py-8 md:py-14">
        {/*
         * The controls ride with the shelf on a phone. The catalogue is long
         * enough that a category change usually happens halfway down it, and
         * scrolling back to the top to filter was the one thing this page made
         * you do twice. On a desk they stay in flow under the header.
         */}
        <div
          className="sticky top-[var(--nav-height)] z-30 -mx-5 mb-5 border-b px-5 py-3 md:static md:mx-0 md:mb-8 md:border-0 md:px-0 md:py-0"
          style={{ background: "#000", borderColor: "var(--hairline)" }}
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-1.5">
              <FilterButton
                active={filter === "all"}
                onClick={() => setFilter("all")}
                count={totalDevices}
              >
                All
              </FilterButton>
              {CATEGORIES.map((category) => (
                <FilterButton
                  key={category.id}
                  active={filter === category.id}
                  onClick={() => setFilter(category.id)}
                  count={categoryCounts.get(category.id) ?? 0}
                >
                  {category.label}
                </FilterButton>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search devices"
                aria-label="Search devices"
                className="mono w-full rounded-lg bg-black px-3.5 py-2.5 text-xs text-white placeholder:text-[#5a5a5a]"
                style={{ border: "1px solid var(--hairline)", outline: "none" }}
              />
            </div>
          </div>
        </div>

        <div className="mb-3 flex items-baseline justify-between gap-4">
          <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
            {total === 1 ? "1 device" : `${total} devices`}
          </span>
          {(query || filter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
              className="mono text-[10px] uppercase tracking-widest transition-colors hover:text-white"
              style={{ color: "var(--text-tertiary)" }}
            >
              Clear
            </button>
          )}
        </div>

        {total === 0 ? (
          <div
            className="card flex flex-col items-center justify-center gap-3 py-24 text-center"
            style={{ borderStyle: "dashed" }}
          >
            <span className="label-mono">No match</span>
            <p className="body-quiet">Try another category, or clear the search.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-4 md:gap-5">
              {visibleLive.map((device, index) => (
                <LiveCard key={device.id} device={device} index={index} reduced={reduced} />
              ))}
            </div>

            {visiblePlanned.length > 0 && (
              <div className="mt-10">
                <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                  In the workshop
                </span>
                <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                  {visiblePlanned.map((device) => (
                    <ComingSoonCard key={device.id} category={device.category} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}

/* -------------------------------------------------------------------------- */

function FilterButton({
  active,
  onClick,
  count,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="flex min-h-9 items-baseline gap-1.5 rounded-lg px-3 py-2 text-xs transition-colors"
      style={{
        border: `1px solid ${active ? "#4a4a4a" : "var(--hairline)"}`,
        background: active ? "#141414" : "transparent",
        color: active ? "#fff" : "var(--text-secondary)",
      }}
    >
      {children}
      <span
        className="mono tnum text-[10px]"
        style={{ color: active ? "var(--accent-live)" : "var(--text-tertiary)" }}
      >
        {count}
      </span>
    </button>
  );
}

function matches(device: Device, query: string, filter: DeviceCategory | "all"): boolean {
  if (filter !== "all" && device.category !== filter) return false;
  const term = query.trim().toLowerCase();
  if (!term) return true;
  const haystack = [
    device.name,
    device.tagline,
    device.category,
    ...device.specs.map((s) => `${s.label} ${s.value}`),
    ...device.parts.map((p) => `${p.name} ${p.spec}`),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(term);
}
