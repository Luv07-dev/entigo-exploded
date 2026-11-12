import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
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
import { SPRING, useReducedMotion } from "@/lib/motion";
import { prefetchExplorer } from "@/lib/prefetch";
import { EXCLUSIVE_SLOT_LIMIT, useCanvasSlot } from "@/lib/use-canvas-slot";

/* -------------------------------------------------------------------------- */

/**
 * How long the cursor has to rest on a card before its model is built. Long
 * enough that crossing the shelf opens nothing, short enough to feel immediate.
 */
const HOVER_INTENT = 140;

/**
 * A bank card drawn beside the model at the same scale, for the one drive whose
 * whole selling point is how little it takes up: the outline is a wallet card's
 * footprint, and the solid shape inside it is the drive, which is three times
 * as thick and still fits in the same slot.
 */
function ScaleReference({ device }: { device: Device }) {
  const reference = device.scaleReference;
  if (!reference) return null;

  const [length, , width] = device.envelope;
  const card = { length: 85.6, width: 54 };
  const spanX = Math.max(card.length, length) * 1.14;
  const spanY = card.width * 1.5;

  return (
    <div className="pointer-events-none absolute bottom-16 left-4 w-[120px] sm:bottom-5 sm:left-5 sm:w-[150px]">
      <svg
        viewBox={`${-spanX / 2} ${-spanY / 2} ${spanX} ${spanY}`}
        className="w-full"
        role="img"
        aria-label={`${reference.label}: ${reference.note}`}
      >
        <rect
          x={-card.length / 2}
          y={-card.width / 2}
          width={card.length}
          height={card.width}
          rx={3.2}
          fill="rgba(255,255,255,0.02)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth={0.7}
          strokeDasharray="3.4 2.6"
        />
        <rect
          x={-length / 2}
          y={-width / 2}
          width={length}
          height={width}
          rx={3.2}
          fill="rgba(255,255,255,0.09)"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth={0.9}
        />
      </svg>
      <p className="label-mono mt-2" style={{ color: "var(--text-secondary)" }}>
        {reference.label}
      </p>
      <p className="mono mt-1 text-[10px] leading-snug" style={{ color: "var(--text-tertiary)" }}>
        {reference.note}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */

/**
 * A card on the shelf.
 *
 * What it shows is a still image of the model, captured once by the same stage
 * that would have run it live (see `StillStage`). Only the card under the mouse
 * gets a real scene, and it is created on hover and thrown away — renderer,
 * geometries, materials, textures and WebGL context — the moment the pointer
 * leaves. One card, one context, and the rest of the shelf is a picture.
 */
function LiveCard({ device, reduced }: { device: Device; reduced: boolean }) {
  const [hovered, setHovered] = useState(false);
  const [armed, setArmed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const spotlight = useSpotlight<HTMLAnchorElement>();
  const parts = getPartsInTeardownOrder(device);

  // The card lifts the moment the cursor arrives, but the scene waits a beat.
  // A canvas cannot be built in less than the time it takes to compile its
  // shaders, so crossing the shelf used to build and throw away one whole
  // context per card the pointer swept over. `HOVER_INTENT` is longer than a
  // sweep and far shorter than a read, so a card someone actually stops on
  // still opens at once, and the rest of the shelf costs nothing.
  useEffect(() => {
    if (!hovered) {
      setArmed(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setArmed(true);
      // The same intent delay that arms the live card also warms its explorer
      // visit. Waiting here, rather than on every pointerenter, is what stops a
      // cursor crossing the shelf from pulling every multi-megabyte scan down
      // at once.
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

  return (
    <motion.div
      initial={false}
      animate={{ y: hovered ? -4 : 0 }}
      transition={{ type: "spring", ...SPRING.ui }}
      className="w-full min-w-0"
      onMouseEnter={() => {
        setHovered(true);
        setDrawn(false);
      }}
      onMouseLeave={() => setHovered(false)}
    >
      {/* A press or keyboard focus means the explorer is one action away.
          Start the route and the scan now, so the click does not pay for a
          cold page chunk and a two-megabyte model on its own. The slower
          hover-intent path above warms both for a mouse that rests here. */}
      <Link
        to={`/explorer/${device.id}`}
        ref={spotlight.ref}
        onPointerMove={spotlight.onPointerMove}
        onPointerDown={() => prefetchExplorer(device)}
        onFocus={() => prefetchExplorer(device)}
        className="card spotlight-border group relative flex w-full min-w-0 flex-col overflow-hidden"
        style={{
          borderColor: hovered ? "#3d3d3d" : "var(--hairline)",
          transition: "border-color 200ms linear",
        }}
      >
        <div
          ref={stage.hostRef}
          className="relative h-[260px] w-full overflow-hidden md:h-[300px] xl:h-[320px]"
        >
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

          <div className="pointer-events-none absolute left-5 top-5 flex items-center gap-2">
            <span className="live-dot" />
            <span className="label-mono" style={{ color: "var(--text-secondary)" }}>
              Live model
            </span>
          </div>

          <ScaleReference device={device} />

          <div className="pointer-events-none absolute bottom-5 right-5">
            <span className="code-chip">
              {hovered ? "rotating" : "open in 3D"}
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col p-5 md:p-6" style={{ borderTop: "1px solid var(--hairline)" }}>
          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0">
              <h2 className="display-3 break-words">{device.name}</h2>
              <p className="body-quiet mt-2 max-w-md">{device.tagline}</p>
            </div>
            <span
              className="mono text-xs transition-transform duration-200 group-hover:translate-x-1"
              style={{ color: "var(--text-tertiary)" }}
            >
              →
            </span>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {device.specs.map((spec) => (
              <span key={spec.label} className="code-chip">
                <span style={{ color: "var(--text-tertiary)" }}>{spec.label}</span> {spec.value}
              </span>
            ))}
          </div>

          <div
            className="mono mt-6 flex flex-wrap gap-x-4 gap-y-1 text-[11px]"
            style={{ color: "var(--text-tertiary)" }}
          >
            {parts.slice(0, 5).map((part) => (
              <span key={part.id}>{part.name}</span>
            ))}
            <span>+ {parts.length - 5} more</span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */

function ComingSoonCard({ category }: { category: DeviceCategory }) {
  const spotlight = useSpotlight<HTMLDivElement>();
  const info = CATEGORIES.find((c) => c.id === category);
  if (!info) return null;

  return (
    <div
      ref={spotlight.ref}
      onPointerMove={spotlight.onPointerMove}
      className="card spotlight-border flex flex-col overflow-hidden"
    >
      <div className="relative flex h-[220px] items-center justify-center overflow-hidden px-10 sm:h-[260px]">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 60% at 50% 50%, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0) 70%)",
          }}
        />
        <DeviceGlyph category={category} className="h-full w-full opacity-80" />
        <div className="absolute left-5 top-5">
          <span className="label-mono">Coming soon</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 md:p-6" style={{ borderTop: "1px solid var(--hairline)" }}>
        <h2 className="text-base font-medium tracking-tight text-white">{info.label}</h2>
        <p className="body-quiet mt-2">{info.blurb}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <span className="code-chip">
            <span style={{ color: "var(--text-tertiary)" }}>parts</span> {info.partCount}
          </span>
          <span className="code-chip">not modelled</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export default function Library() {
  const reduced = useReducedMotion();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DeviceCategory | "all">("all");

  const live = DEVICE_LIBRARY.devices.filter((d) => d.status === "live");
  const planned = DEVICE_LIBRARY.devices.filter((d) => d.status === "coming-soon");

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
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <h1 className="display-2 headline-fade">
                The device library.
                <br />
                Pull one open.
              </h1>
            </div>
            <div className="md:col-span-5 md:pt-2">
              <p className="lead">
                The flash drives are drawn procedurally from real component dimensions; the mice,
                keyboards, earbuds and headphones are detailed models loaded when you open them.
                Thirteen flash drives, four mice, two keyboards, two earbud sets, two over-ear
                headphones and the Galaxy Watch 8 are finished. Webcams and controllers are the
                next section.
              </p>
              <Link to="/compare" className="btn btn-ghost btn-sm mt-5">
                Put two on the compare bench
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* Grid */}
      <section className="shell py-8 md:py-14">
        {/*
         * The controls ride with the shelf on a phone. The catalogue is long
         * enough that a category change usually happens halfway down it, and
         * scrolling back to the top to filter was the one thing this page made
         * you do twice. On a desk there is room for them under the header, so
         * they stay in flow where they belong to the introduction.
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

        <div className="mb-4 flex items-baseline justify-between gap-4">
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
            <p className="body-quiet max-w-sm">
              Nothing in the library matches that search yet. Try a category, or
              clear the search box.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleLive.map((device) => (
              <div key={device.id} className="min-w-0">
                <LiveCard device={device} reduced={reduced} />
              </div>
            ))}
            {visiblePlanned.map((device) => (
              <ComingSoonCard key={device.id} category={device.category} />
            ))}
          </div>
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
