import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { AnimatePresence, motion, useMotionValueEvent, useSpring } from "motion/react";
import { ExplorerStage } from "@/three/ExplorerStage";
import { RealSizeStage } from "@/three/RealSizeStage";
import { MouseStage } from "@/mouse/MouseStage";
import { MOUSE_MODEL_META } from "@/mouse/models-meta";
import { PartCallout } from "@/three/PartCallout";
import {
  getDevice,
  getPartsInTeardownOrder,
  type Device,
  type Part,
} from "@/lib/devices";
import { SPRING, clamp01, useReducedMotion } from "@/lib/motion";
import { CAP_MECHANISM, SLIDE_MECHANISM } from "@/lib/pendrive";
import type { MechanismState } from "@/three/DeviceModel";
import {
  diagnosisPartId,
  diagnosisStartFor,
  diagnosisTreeFor,
  type DiagnosisResult,
} from "@/lib/diagnose";
import { downloadCanvasPng, downloadPartsCsv, downloadSpecCard } from "@/lib/downloads";
import { buildQuiz } from "@/lib/quiz";
import { gestureFor, type GestureSpec } from "@/lib/gestures";
import { nearestParts } from "@/lib/connections";
import { DriveSearchPanelSlot } from "@/components/DriveSearchPanel";
import { GoogleMark } from "@/components/GoogleMark";

/**
 * Pixels of pointer travel that run the push-slide from shut to open. The pad
 * is 11 mm long on screen, so it cannot be dragged its own length and still
 * feel like a slide: the travel is geared, and the readout under the model is
 * what tells the user the plug has reached either end.
 */
const SLIDE_DRAG_PIXELS = 260;

/** The 1:1 view's calibration, remembered per browser. */
const REAL_SCALE_KEY = "entigo:real-scale";

function storedRealScale(): number {
  if (typeof window === "undefined") return 1;
  const stored = Number(window.localStorage.getItem(REAL_SCALE_KEY));
  return Number.isFinite(stored) && stored >= 0.7 && stored <= 1.3 ? stored : 1;
}

/* -------------------------------------------------------------------------- */
/*  Slider                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Drag the slider and the model follows 1:1. Let go and whatever velocity the
 * hand had is carried into the spring, so the parts keep moving and settle
 * instead of stopping dead. Past either end it rubber-bands and springs back.
 */
function ExplodeControl({
  value,
  onChange,
  onToggleExplode,
  exploded,
}: {
  value: number;
  onChange: (value: number) => void;
  onToggleExplode: () => void;
  exploded: boolean;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const lastX = useRef(0);
  const lastTime = useRef(0);
  const velocity = useRef(0);
  const reduced = useReducedMotion();

  const setFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const next = clamp01((clientX - rect.left) / rect.width);
    const now = performance.now();
    const dt = Math.max(1, now - lastTime.current);
    velocity.current = (clientX - lastX.current) / dt;
    lastX.current = clientX;
    lastTime.current = now;
    onChange(next);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    lastX.current = event.clientX;
    lastTime.current = performance.now();
    velocity.current = 0;
    event.currentTarget.setPointerCapture(event.pointerId);
    setFromClientX(event.clientX);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    setFromClientX(event.clientX);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    event.currentTarget.releasePointerCapture(event.pointerId);
    // Rubber-band: a fast release throws the value a little past the finger.
    if (!reduced && Math.abs(velocity.current) > 0.9) {
      const overshoot = Math.sign(velocity.current) * Math.min(0.08, Math.abs(velocity.current) * 0.06);
      onChange(clamp01(value + overshoot));
    }
  };

  return (
    <div
      className="flex items-center gap-2 rounded-full px-2 py-2 sm:gap-3 sm:px-3"
      style={{
        // Opaque, not frosted: a backdrop filter under a live canvas is
        // re-filtered every frame the model turns, and this bar sits directly
        // over it.
        background: "rgba(10,10,12,0.97)",
        border: "1px solid var(--hairline)",
      }}
    >
      <button
        type="button"
        onClick={onToggleExplode}
        className="mono min-h-9 min-w-[84px] rounded-full px-3 py-2 text-[11px] uppercase tracking-wider transition-colors sm:min-h-0 sm:min-w-[96px] sm:px-3 sm:py-1.5"
        style={{
          border: `1px solid ${exploded ? "var(--accent-live)" : "var(--hairline-strong)"}`,
          color: exploded ? "var(--accent-live)" : "#fff",
        }}
      >
        {exploded ? "Assemble" : "Explode"}
      </button>

      <span
        className="mono hidden text-[10px] uppercase tracking-wider sm:block"
        style={{ color: "var(--text-tertiary)" }}
      >
        Assembled
      </span>

      <div
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative h-8 min-w-[68px] flex-1 cursor-grab select-none sm:h-6 sm:min-w-[120px]"
        style={{ touchAction: "none" }}
        role="slider"
        aria-label="Explosion amount"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        aria-valuetext={`${Math.round(value * 100)} percent exploded`}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") onChange(clamp01(value + 0.05));
          if (event.key === "ArrowLeft") onChange(clamp01(value - 0.05));
        }}
      >
        <div
          className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2"
          style={{ background: "#2c2c2c" }}
        />
        <div
          className="absolute left-0 top-1/2 h-px -translate-y-1/2"
          style={{ width: `${value * 100}%`, background: "var(--accent-live)" }}
        />
        <div
          className="absolute top-1/2 h-5 w-5 rounded-full sm:h-3 sm:w-3"
          style={{
            left: `clamp(10px, ${value * 100}%, calc(100% - 10px))`,
            transform: "translate(-50%, -50%)",
            background: "#fff",
            boxShadow: "0 0 0 1px rgba(0,0,0,0.6)",
          }}
        />
      </div>

      <span
        className="mono tnum w-9 shrink-0 text-right text-[11px]"
        style={{ color: "var(--text-secondary)" }}
      >
        {String(Math.round(value * 100)).padStart(3, "0")}%
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Small pieces                                                              */
/* -------------------------------------------------------------------------- */

function ToolButton({
  active,
  disabled,
  onClick,
  children,
  title,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="mono min-h-9 rounded-md px-3 py-2 text-[10px] uppercase tracking-wider transition-colors disabled:opacity-40 md:min-h-8 md:px-2.5 md:py-1.5"
      style={{
        border: `1px solid ${active ? "var(--accent-live)" : "var(--hairline)"}`,
        background: active ? "rgba(91,157,255,0.1)" : "transparent",
        color: active ? "var(--accent-live)" : "var(--text-secondary)",
      }}
    >
      {children}
    </button>
  );
}

function PartRow({
  part,
  index,
  selected,
  hovered,
  hidden,
  removed,
  onHover,
  onSelect,
  onToggleHide,
}: {
  part: Part;
  index: number;
  selected: boolean;
  hovered: boolean;
  hidden: boolean;
  removed: boolean;
  onHover: (id: string | null) => void;
  onSelect: () => void;
  onToggleHide: () => void;
}) {
  return (
    <div
      className="group relative flex items-stretch"
      style={{ borderBottom: "1px solid var(--hairline)" }}
      onMouseEnter={() => onHover(part.id)}
      onMouseLeave={() => onHover(null)}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex flex-1 items-baseline gap-3 px-4 py-3 text-left transition-colors"
        style={{
          background: selected
            ? "rgba(91,157,255,0.08)"
            : hovered
              ? "rgba(255,255,255,0.028)"
              : "transparent",
          opacity: removed ? 0.42 : 1,
        }}
        aria-pressed={selected}
      >
        <span
          className="mono tnum w-5 shrink-0 text-[10px]"
          style={{ color: selected ? "var(--accent-live)" : "var(--text-tertiary)" }}
        >
          {String(index).padStart(2, "0")}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[13px] font-medium tracking-tight text-white">
            {part.name}
          </span>
          <span className="mono truncate text-[10px]" style={{ color: "var(--text-tertiary)" }}>
            {removed ? "removed" : part.spec}
          </span>
        </span>
        {selected && (
          <span className="mono shrink-0 text-[10px]" style={{ color: "var(--accent-live)" }}>
            ●
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={onToggleHide}
        title={hidden ? "Show this part" : "Hide this part"}
        className="mono shrink-0 px-3 text-[10px] uppercase transition-colors"
        style={{ color: hidden ? "var(--accent-live)" : "var(--text-tertiary)" }}
      >
        {hidden ? "show" : "hide"}
      </button>
    </div>
  );
}

/**
 * The Try it card.
 *
 * It is a control, not a caption: a momentary gesture is held down and springs
 * back on release, a toggle stays where it is put. The button's own label says
 * what the next press does, so the card is never asking the visitor to guess
 * whether the device is currently open, unplugged or extended.
 */
function TryItCard({
  gesture,
  active,
  onHold,
  onToggle,
}: {
  gesture: GestureSpec;
  active: boolean;
  onHold: (on: boolean) => void;
  onToggle: () => void;
}) {
  const label =
    active && !gesture.momentary
      ? gesture.kind === "lid"
        ? "Close the lid"
        : "Put it back"
      : gesture.label;

  return (
    <div
      className="absolute left-4 top-14 z-20 w-[236px] rounded-lg px-3 py-3 sm:top-4 md:top-12"
      style={{
        border: "1px solid var(--hairline)",
        // Opaque on purpose: a backdrop filter over a live canvas is re-filtered
        // every frame the model moves.
        background: "rgba(8,9,11,0.94)",
        boxShadow: "0 14px 36px rgba(0,0,0,0.45)",
      }}
    >
      <div className="flex items-baseline justify-between">
        <span className="label-mono">Try it</span>
        <span
          className="mono text-[9px] uppercase tracking-wider"
          style={{ color: "var(--accent-live)" }}
        >
          {gesture.momentary ? "hold" : "toggle"}
        </span>
      </div>
      <button
        type="button"
        aria-pressed={active}
        onPointerDown={
          gesture.momentary
            ? (event) => {
                event.currentTarget.setPointerCapture?.(event.pointerId);
                onHold(true);
              }
            : undefined
        }
        onPointerUp={gesture.momentary ? () => onHold(false) : undefined}
        onPointerCancel={gesture.momentary ? () => onHold(false) : undefined}
        onPointerLeave={gesture.momentary ? () => onHold(false) : undefined}
        onKeyDown={
          gesture.momentary
            ? (event) => {
                if (event.key !== " " && event.key !== "Enter") return;
                event.preventDefault();
                onHold(true);
              }
            : undefined
        }
        onKeyUp={gesture.momentary ? () => onHold(false) : undefined}
        onClick={gesture.momentary ? undefined : onToggle}
        className="mt-2.5 w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-white/5"
        style={{
          border: `1px solid ${active ? "var(--accent-live)" : "var(--hairline-strong)"}`,
          background: active ? "rgba(190,255,120,0.06)" : "transparent",
          touchAction: "none",
        }}
      >
        <span className="text-[13px] font-medium text-white">{label}</span>
      </button>
      <p className="mono mt-2 text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
        {gesture.hint}
      </p>
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="py-3.5" style={{ borderTop: "1px solid var(--hairline)" }}>
      <dt className="label-mono">{label}</dt>
      <dd className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
        {children}
      </dd>
    </div>
  );
}

function PartDetails({
  part,
  device,
  step,
  total,
  links,
  onFocus,
  onClose,
  onPrev,
  onNext,
}: {
  part: Part;
  device: Device;
  step: number;
  total: number;
  /** Parts whose surfaces sit closest to this one in the model. */
  links: Part[];
  onFocus: (id: string) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <motion.div
      key={part.id}
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: "spring", ...SPRING.ui }}
      className="flex h-full flex-col"
    >
      <div
        className="flex items-start justify-between gap-4 p-4"
        style={{ borderBottom: "1px solid var(--hairline)" }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="label-mono">Part</span>
            <span className="mono text-[10px]" style={{ color: "var(--accent-live)" }}>
              {part.id}
            </span>
          </div>
          <h2 className="mt-2 text-[17px] font-medium tracking-tight text-white">{part.name}</h2>
          <p className="mono mt-1 text-[11px]" style={{ color: "var(--text-tertiary)" }}>
            {part.spec}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mono shrink-0 rounded-md px-2 py-1 text-[10px] uppercase"
          style={{ border: "1px solid var(--hairline)", color: "var(--text-secondary)" }}
        >
          Close
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
        <p className="pt-4 text-[13px] leading-relaxed text-white/90">{part.summary}</p>
        <p className="mt-3 text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {part.detail}
        </p>

        {part.features && part.features.length > 0 && (
          <div className="mt-4">
            <span className="label-mono">Look for</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {part.features.map((feature) => (
                <span
                  key={feature}
                  className="mono rounded-full px-2.5 py-1 text-[10px]"
                  style={{ border: "1px solid var(--hairline-strong)", color: "var(--text-secondary)" }}
                >
                  {feature}
                </span>
              ))}
            </div>
          </div>
        )}

        {/*
          * The drawn links on the model, named here. They are computed from the
          * geometry, so the note says exactly that: this is proximity, not a
          * netlist. Clicking a name flies the camera to that part, which turns
          * the list into a way of walking the assembly.
          */}
        {links.length > 0 && (
          <div className="mt-4">
            <span className="label-mono">Touching parts</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {links.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => onFocus(link.id)}
                  className="mono rounded-full px-2.5 py-1 text-[10px] transition-colors hover:bg-white/5"
                  style={{ border: "1px solid rgba(91,157,255,0.4)", color: "#9cc2ff" }}
                >
                  {link.name}
                </button>
              ))}
            </div>
            <p
              className="mono mt-2 text-[10px] leading-relaxed"
              style={{ color: "var(--text-tertiary)" }}
            >
              Nearest surfaces in this model — geometry, not a wiring diagram.
            </p>
          </div>
        )}

        <dl className="mt-4">
          {part.failure && (
            <DetailRow label="What goes wrong">{part.failure}</DetailRow>
          )}
          {part.check && <DetailRow label="Check it">{part.check}</DetailRow>}
          <DetailRow label="Material">{part.materialUse}</DetailRow>
          <DetailRow label="Connects to">{part.connectsTo}</DetailRow>
          <DetailRow label="Teardown order">
            <span className="mono text-xs">
              step {part.teardownOrder} of {total} · removed{" "}
              {ordinal(part.teardownOrder)}
            </span>
          </DetailRow>
          <DetailRow label="Device">{device.name}</DetailRow>
        </dl>

        {/* Isolate lives in the top bar with Solid and X-ray, so the details
            panel carries only the way through the list. */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onPrev}
            className="mono rounded-md px-3 py-2 text-[10px] uppercase tracking-wider"
            style={{ border: "1px solid var(--hairline)", color: "var(--text-secondary)" }}
          >
            ‹ Previous
          </button>
          <button
            type="button"
            onClick={onNext}
            className="mono rounded-md px-3 py-2 text-[10px] uppercase tracking-wider"
            style={{ border: "1px solid var(--hairline)", color: "var(--text-secondary)" }}
          >
            Next ›
          </button>
        </div>

        <p
          className="mono mt-5 rounded-md px-3 py-2 text-[10px] leading-relaxed"
          style={{ border: "1px solid var(--hairline)", color: "var(--text-tertiary)" }}
        >
          typical design — the parts and board layout {device.name} usually
          ships with, rebuilt from its own dimensions. Not a scan of your unit.
        </p>

        <p className="mono mt-3 text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
          step {step} in the list · {total} parts in this model
        </p>
      </div>
    </motion.div>
  );
}

/**
 * The guided teardown's card.
 *
 * A disassembly is a sequence of parts and one thing to look at on each, so
 * that is what this shows: the part that just came off, what it does, how it
 * fails, and the single check worth doing while it is in your hand. It sits on
 * the stage rather than in the rail because the model is the answer — the rail
 * already has the list and the details.
 */
function TeardownCard({
  parts,
  cursor,
  onBack,
  onNext,
  onExit,
  onFocus,
}: {
  parts: Part[];
  cursor: number;
  onBack: () => void;
  onNext: () => void;
  onExit: () => void;
  onFocus: (id: string) => void;
}) {
  const removed = cursor > 0 ? parts[Math.min(cursor, parts.length) - 1] : null;
  const next = cursor < parts.length ? parts[cursor] : null;
  const subject = removed ?? next;
  const done = cursor >= parts.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ type: "spring", ...SPRING.ui }}
      className="absolute inset-x-3 bottom-3 z-20 flex max-h-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl lg:inset-x-auto lg:bottom-24 lg:left-4 lg:w-[330px]"
      style={{
        border: "1px solid var(--hairline)",
        background: "rgba(8,9,11,0.96)",
        boxShadow: "0 24px 60px rgba(0,0,0,0.6)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div
        className="flex shrink-0 items-center justify-between px-3 py-2"
        style={{ borderBottom: "1px solid var(--hairline)" }}
      >
        <div className="flex items-center gap-2">
          <span className="live-dot" />
          <span className="label-mono" style={{ color: "var(--text-secondary)" }}>
            Guided teardown
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="mono tnum text-[10px] text-white">
            {Math.min(cursor, parts.length)} / {parts.length}
          </span>
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit the guided teardown"
            className="mono px-1 text-[13px] text-white/60 transition-colors hover:text-white"
          >
            ×
          </button>
        </div>
      </div>

      <div className="h-px w-full" style={{ background: "var(--hairline)" }}>
        <div
          className="h-px"
          style={{
            width: `${parts.length ? (Math.min(cursor, parts.length) / parts.length) * 100 : 0}%`,
            background: "var(--accent-live)",
            transition: "width 260ms ease",
          }}
        />
      </div>

      <div className="flex min-h-0 flex-col gap-2 overflow-y-auto px-3.5 py-3">
        {subject ? (
          <>
            <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
              {removed ? "in your hand" : "first off"}
            </span>
            <button
              type="button"
              onClick={() => onFocus(subject.id)}
              className="text-left text-[14px] font-medium tracking-tight text-white transition-colors hover:text-[var(--accent-live)]"
            >
              {subject.name}
            </button>
            <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
              {subject.spec}
            </span>
            <p className="text-[12px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {subject.summary}
            </p>
            {subject.failure && (
              <div className="mt-1">
                <span className="label-mono" style={{ color: "#ff9d7a" }}>
                  What goes wrong
                </span>
                <p
                  className="mt-1 text-[12px] leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {subject.failure}
                </p>
              </div>
            )}
            {subject.check && (
              <p className="mono mt-1 text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
                Check: {subject.check}
              </p>
            )}
          </>
        ) : (
          <p className="text-[12px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Every part is back in place. Raise the slider to explode the model, or
            pick a part from the list.
          </p>
        )}
      </div>

      <div
        className="flex shrink-0 items-center gap-1.5 px-3 py-2"
        style={{ borderTop: "1px solid var(--hairline)" }}
      >
        <ToolButton disabled={cursor <= 0} onClick={onBack}>
          ‹ Back
        </ToolButton>
        <ToolButton active disabled={done} onClick={onNext}>
          {done ? "Done" : "Remove next ›"}
        </ToolButton>
        <button
          type="button"
          onClick={onExit}
          className="mono ml-auto rounded-md px-2 py-1.5 text-[10px] uppercase tracking-wider transition-colors"
          style={{ color: "var(--text-tertiary)" }}
        >
          Close
        </button>
      </div>
    </motion.div>
  );
}

function ordinal(value: number): string {
  const rest = value % 100;
  if (rest >= 11 && rest <= 13) return `${value}th`;
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}

/* -------------------------------------------------------------------------- */
/*  Mobile bottom sheet                                                       */
/* -------------------------------------------------------------------------- */

const SHEET_COLLAPSED = 84;
const SHEET_HALF = 320;
const SHEET_FULL = 600;

/**
 * The sheet's three heights, measured against the live viewport.
 *
 * A part list of a few hundred rows needs the screen, not a 180 px slot.
 * Reserving a fixed 460 px above the sheet left a 180 px sheet on a small
 * phone, which is why the list felt impossible to read. The full stop now
 * gives the sheet everything above the toolbar, the slider and a slim strip
 * of stage, so opening a part reads like a page; the half stop keeps the
 * model in view for the walk through the list.
 */
function sheetLimits() {
  const viewport =
    typeof window === "undefined"
      ? 800
      : (window.visualViewport?.height ?? window.innerHeight);
  const full = Math.min(SHEET_FULL, Math.max(200, viewport - 380));
  const half = Math.min(SHEET_HALF, Math.max(220, Math.round(full * 0.6)));
  return { collapsed: SHEET_COLLAPSED, half, full };
}

/**
 * Three snap heights, dragged 1:1 with the finger and released into a spring.
 * The release velocity decides which snap wins, so a flick carries.
 */
function BottomSheet({
  children,
  snapTo,
  title,
  meta,
}: {
  children: React.ReactNode;
  snapTo: number;
  title: string;
  meta: string;
}) {
  const [limits, setLimits] = useState(sheetLimits);
  const height = useSpring(SHEET_COLLAPSED, { stiffness: 300, damping: 34, mass: 1 });
  const drag = useRef<{ startY: number; startHeight: number; lastY: number; lastTime: number; velocity: number } | null>(
    null,
  );
  const [expanded, setExpanded] = useState(false);

  // The chevron and `aria-expanded` follow the drawer's actual height, whether
  // it got there by a snap, a drag or a tap. Keeping this out of an effect
  // lets the snap effect below change only the spring.
  useMotionValueEvent(height, "change", (latest) => {
    const open = latest > limits.collapsed + 16;
    setExpanded((current) => (current === open ? current : open));
  });

  // A phone's visual viewport changes when the URL bar hides or the handset
  // turns. Re-measure both rather than leaving a sheet taller than the space
  // between the toolbar and the chrome.
  useEffect(() => {
    const measure = () => setLimits(sheetLimits());
    measure();
    window.addEventListener("resize", measure);
    const visual = window.visualViewport;
    visual?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      visual?.removeEventListener("resize", measure);
    };
  }, []);

  // Opening is the one thing that should force the sheet up. Leaving
  // `expanded` out of these dependencies is deliberate: once a part is open,
  // the sheet must still be collapsible by hand without the next render
  // snapping it back to full.
  useEffect(() => {
    height.set(snapTo > 0 ? limits.full : limits.collapsed);
  }, [snapTo, limits.full, limits.collapsed, height]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      startY: event.clientY,
      startHeight: height.get(),
      lastY: event.clientY,
      lastTime: performance.now(),
      velocity: 0,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    const now = performance.now();
    const dt = Math.max(1, now - state.lastTime);
    state.velocity = (event.clientY - state.lastY) / dt;
    state.lastY = event.clientY;
    state.lastTime = now;
    const next = state.startHeight - (event.clientY - state.startY);
    height.jump(
      Math.max(limits.collapsed - 24, Math.min(limits.full + 12, next)),
    );
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    drag.current = null;
    if (!state) return;
    event.currentTarget.releasePointerCapture(event.pointerId);

    const flickedUp = state.velocity < -0.5;
    const flickedDown = state.velocity > 0.5;
    const current = height.get();

    let target: number;
    if (flickedUp) target = current > limits.half ? limits.full : limits.half;
    else if (flickedDown) target = current < limits.half ? limits.collapsed : limits.half;
    else {
      const options = [limits.collapsed, limits.half, limits.full];
      target = options.reduce((best, option) =>
        Math.abs(option - current) < Math.abs(best - current) ? option : best,
      );
    }

    height.set(target);
  };

  // A visible way out of the handle gesture: dragging is discoverable on a
  // trackpad and much less so under a thumb. The chevron opens to the halfway
  // stop or puts the sheet away without changing which panel is showing.
  const toggleExpanded = () => {
    const open = height.get() > limits.collapsed + 40;
    height.set(open ? limits.collapsed : limits.half);
  };

  return (
    <motion.div
      style={{ height, maxHeight: limits.full }}
      className="pointer-events-auto flex flex-col overflow-hidden lg:hidden"
    >
      <div
        className="shrink-0"
        style={{ background: "var(--surface-raised)", borderTop: "1px solid var(--hairline-strong)" }}
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="flex cursor-grab flex-col items-center pt-3"
          style={{ touchAction: "none" }}
          role="button"
          aria-label="Resize panel"
        >
          <span
            style={{ width: 40, height: 4, borderRadius: 999, background: "#3a3a3a" }}
          />
        </div>
        <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-3">
          {/* The whole title row opens the sheet, not just the 28 px chevron:
              under a thumb the label is the obvious thing to press. */}
          <button
            type="button"
            onClick={toggleExpanded}
            aria-expanded={expanded}
            aria-controls="explorer-sheet-content"
            className="flex min-h-8 min-w-0 flex-1 items-center justify-between gap-3 text-left"
          >
            <span className="label-mono truncate">{title}</span>
            <span className="mono shrink-0 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
              {meta}
            </span>
          </button>
          <button
            type="button"
            onClick={toggleExpanded}
            aria-expanded={expanded}
            aria-controls="explorer-sheet-content"
            aria-label={expanded ? "Collapse the parts panel" : "Expand the parts panel"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[12px] text-white/60 transition-colors hover:bg-white/5 hover:text-white"
            style={{ border: "1px solid var(--hairline)" }}
          >
            <span aria-hidden>{expanded ? "⌄" : "⌃"}</span>
          </button>
        </div>
      </div>
      <div
        id="explorer-sheet-content"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        style={{ background: "#000" }}
      >
        {children}
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Turns the slider's 0..1 into a cut position along the drive, in millimetres.
 * It runs from just inside the tail to just inside the nose, so both ends of the
 * slider do something: at either extreme most of the drive is still standing.
 */
function sectionAmount(device: Device, t: number): number {
  const half = Math.max(6, device.envelope[0] / 2);
  return half * (1 - 2 * t) * 0.92;
}

export default function Explorer() {
  const { deviceId } = useParams<{ deviceId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const device = getDevice(deviceId);

  const [explode, setExplode] = useState(0);
  const explodeRef = useRef(0);
  const [mode, setMode] = useState<"normal" | "xray">("normal");
  const [lidOpen, setLidOpen] = useState(false);
  /*
   * The Try it control: a device's one genuine physical action. `scanLinks` is
   * the selected scan part's nearest neighbours, reported by the viewer.
   */
  const [gestureOn, setGestureOn] = useState(false);
  const [scanLinks, setScanLinks] = useState<string[]>([]);
  // Exploding the model shuts the lid; it does not spring open again on its own.
  useEffect(() => {
    if (explode > 0.02) setLidOpen(false);
  }, [explode]);
  const [isolate, setIsolate] = useState(false);
  /*
   * The section cut, as a position along the drive in millimetres, or null for
   * an uncut model. It is the one control that shows what is inside without
   * taking anything apart, so it is a toggle plus a slider rather than a mode.
   */
  const [section, setSection] = useState<number | null>(null);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [teardown, setTeardown] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const [sheetSnap, setSheetSnap] = useState(0);
  /* The phone's part list is hundreds of rows; this narrows it as you type. */
  const [partFilter, setPartFilter] = useState("");
  const [googleOpen, setGoogleOpen] = useState(false);
  /*
   * The two hand-worked parts. The model is authored with the plug out and the
   * cap on, so those are the starting positions, and both reset with the device
   * rather than leaking from one drive to the next.
   */
  const [plugSlide, setPlugSlide] = useState(1);
  const plugSlideRef = useRef(1);
  const [capOff, setCapOff] = useState(false);
  /*
   * The other three tools: the drive at one to one, the fault-finding tree, and
   * the export menu. The 1:1 view keeps its calibration in local storage — a
   * user calibrates once against a card, not once per visit.
   */
  const [realSize, setRealSize] = useState(false);
  const [calibration, setCalibration] = useState(storedRealScale);
  const [diagnosisId, setDiagnosisId] = useState<string | null>(null);
  const [diagnosisTrail, setDiagnosisTrail] = useState<string[]>([]);
  const [exportOpen, setExportOpen] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  /*
   * The device's own quiz. The questions come from the model — its facts, its
   * parts, its faults and its spec rows — so they are built once per device and
   * never change under a half-finished attempt. The session state is only where
   * you are, what you picked, and the score.
   */
  const quizQuestions = useMemo(
    () => (device && device.status === "live" ? buildQuiz(device) : []),
    [device],
  );
  /*
   * The fault-finding tree is the category's own: a set of earbuds is diagnosed
   * by symptoms the flash drive's tree has no question for, and asking about a
   * cap that a headset does not have would be worse than not offering the panel.
   */
  const diagnosisTree = useMemo(() => diagnosisTreeFor(device), [device]);  const [quizOpen, setQuizOpen] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizPick, setQuizPick] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  /**
   * Where the floating menus open: directly under their own toolbar button.
   *
   * On desktop the popup is positioned relative to the button's viewport
   * rectangle. On a narrow screen the toolbar is itself a horizontal scroll
   * container, so we offset by the rail's current scroll so the menu tracks the
   * button as the rail scrolls.
   */
  const [exportAnchor, setExportAnchor] = useState<{ left: number; top: number } | null>(null);
  const exportButtonRef = useRef<HTMLSpanElement | null>(null);
  const [quizAnchor, setQuizAnchor] = useState<{ left: number; top: number } | null>(null);
  const quizButtonRef = useRef<HTMLSpanElement | null>(null);
  const stageHostRef = useRef<HTMLDivElement | null>(null);

  /**
   * The two tools that only mean anything for a drive with a plug and a body:
   * the 1:1 view is a top-down draught of a flash drive's footprint, so a
   * headset has no version of it to show.
   */
  const driveLike = !device?.model && device?.category === "pendrive";
  const hasSlide = useMemo(
    () => Boolean(device?.parts.some((part) => part.id === "slider-button")),
    [device],
  );
  const hasCap = useMemo(
    () => Boolean(device?.parts.some((part) => part.id === "cap")),
    [device],
  );
  const gesture = useMemo(() => gestureFor(device), [device]);
  const gestureValue = gesture?.kind === "lid" ? (lidOpen ? 1 : 0) : gestureOn ? 1 : 0;
  /*
   * A scan runs its gesture in its own WebGL viewer, by part name; a hand-built
   * model runs it in the scene, by part id. The page supplies the same 0..1
   * value to whichever renderer the device uses.
   */
  const modelGesture = useMemo(() => {
    if (!device || device.model || !gesture || gesture.kind === "lid") return null;
    return {
      ids: gesture.parts,
      axis: gesture.axis,
      distance: gesture.distance ?? 0,
      spread: gesture.kind === "spread",
      value: gestureValue,
    };
  }, [device, gesture, gestureValue]);

  /*
   * The selected part's neighbours.
   *
   * A scan reports them from the vertex boxes its viewer holds; a procedural
   * model is measured here from the part envelopes. Either way hidden and
   * already-removed parts are excluded, so a line never ends in mid-air.
   */
  const linkedParts = useMemo<Part[]>(() => {
    if (!device || !selectedId) return [];
    if (device.model) {
      return scanLinks
        .map((id) => device.parts.find((part) => part.id === id))
        .filter((part): part is Part => Boolean(part));
    }
    return nearestParts(device, selectedId, 3, new Set([...hiddenIds, ...removedIds]));
  }, [device, selectedId, scanLinks, hiddenIds, removedIds]);
  // A stable identity: the link component resets its buffers when this array
  // changes, and a new array on every hover would blink the lines off.
  const linkedIds = useMemo(() => linkedParts.map((part) => part.id), [linkedParts]);

  useEffect(() => {
    plugSlideRef.current = 1;
    setPlugSlide(1);
    setCapOff(false);
    setRealSize(false);
    setDiagnosisId(null);
    setDiagnosisTrail([]);
    setExportOpen(false);
    setQuizOpen(false);
    setQuizIndex(0);
    setQuizPick(null);
    setQuizScore(0);
    setGestureOn(false);
    setScanLinks([]);
  }, [device?.id]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(REAL_SCALE_KEY, String(calibration));
      } catch {
        // Quota-limited or blocked storage is not a reason to break the page.
      }
    }
  }, [calibration]);

  const scrollableToolbar = typeof window !== "undefined" && window.innerWidth < 640;

  /**
   * Open the menu under the Export button, or close it. The anchor is measured
   * at click time rather than on render, because the button's position moves as
   * the toolbar wraps and unwraps across widths.
   */
  const toggleExport = () => {
    if (exportOpen) {
      setExportOpen(false);
      return;
    }
    setQuizOpen(false);
    const rect = exportButtonRef.current?.getBoundingClientRect();
    const width = 248;
    setExportAnchor(
      rect
        ? {
            left: scrollableToolbar
              ? Math.max(8, Math.min(window.innerWidth - width - 8, rect.left))
              : Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
            top: rect.bottom + 6,
          }
        : null,
    );
    setExportOpen(true);
  };

  /** Open the quiz beneath its toolbar button, or put it away. */
  const toggleQuiz = () => {
    if (quizOpen) {
      setQuizOpen(false);
      return;
    }
    const rect = quizButtonRef.current?.getBoundingClientRect();
    const width = 330;
    setQuizAnchor(
      rect
        ? {
            left: scrollableToolbar
              ? Math.max(8, Math.min(window.innerWidth - width - 8, rect.left))
              : Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
            top: rect.bottom + 6,
          }
        : null,
    );
    setDiagnosisId(null);
    setExportOpen(false);
    setQuizOpen(true);
  };

  useEffect(() => {
    if (!scrollableToolbar) return;
    const rail = stageHostRef.current?.parentElement;
    if (!rail) return;
    let frame: number;
    const scheduleRefresh = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (exportOpen) {
          const buttonRect = exportButtonRef.current?.getBoundingClientRect();
          if (buttonRect) {
            const width = 248;
            setExportAnchor(
              { left: Math.max(8, Math.min(window.innerWidth - width - 8, buttonRect.left)), top: buttonRect.bottom + 6 },
            );
          }
        }
        if (quizOpen) {
          const buttonRect = quizButtonRef.current?.getBoundingClientRect();
          if (buttonRect) {
            const width = 330;
            setQuizAnchor(
              { left: Math.max(8, Math.min(window.innerWidth - width - 8, buttonRect.left)), top: buttonRect.bottom + 6 },
            );
          }
        }
      });
    };
    rail.addEventListener("scroll", scheduleRefresh, { passive: true });
    return () => rail.removeEventListener("scroll", scheduleRefresh);
  }, [scrollableToolbar, exportOpen, quizOpen]);

  // The confirmation under the toolbar is a glance, not a log entry.
  useEffect(() => {
    if (!exported) return;
    const timer = window.setTimeout(() => setExported(null), 3200);
    return () => window.clearTimeout(timer);
  }, [exported]);

  const setSlideValue = useCallback((value: number) => {
    const next = clamp01(value);
    plugSlideRef.current = next;
    setPlugSlide(next);
  }, []);

  /**
   * A popup anchored to a button's viewport rectangle can be left behind when
   * the list behind it scrolls. Re-measure the anchor once the popup is opening
   * and once the list scrolls, so the menu follows the button.
   */


  const mechanism = useMemo<MechanismState | undefined>(() => {
    if (!device || device.model) return undefined;
    if (!hasSlide && !hasCap) return undefined;
    return {
      slide: hasSlide ? plugSlide : 1,
      slideIds: hasSlide ? SLIDE_MECHANISM.ids : [],
      slideRetract: SLIDE_MECHANISM.travel,
      slideExtend: SLIDE_MECHANISM.extend,
      cap: hasCap ? (capOff ? 1 : 0) : 0,
      capIds: hasCap ? CAP_MECHANISM.ids : [],
      // Straight off the nose. A lift on the same spring put the cap's floor
      // through the plug's shell halfway through the pull; a cap comes off
      // along the axis it went on. 14 mm is a cap's length past the plug's
      // nose: it clears the shell and still sits inside the frame the camera
      // was set to.
      capOffset: [-14, 0, 0],
    };
  }, [device, hasSlide, hasCap, plugSlide, capOff]);

  const orderedParts = useMemo(() => (device ? getPartsInTeardownOrder(device) : []), [device]);
  const selectedPart = useMemo(
    () => orderedParts.find((part) => part.id === selectedId) ?? null,
    [orderedParts, selectedId],
  );
  const selectedIndex = selectedPart ? orderedParts.findIndex((p) => p.id === selectedPart.id) + 1 : 0;

  const setExplodeValue = useCallback((value: number) => {
    const next = clamp01(value);
    explodeRef.current = next;
    setExplode(next);
  }, []);

  // Selecting is done from a deep link too, so a hero callout can open a part.
  // The sheet is opened here rather than only in the list row: tapping a part
  // on the model is the other way in, and on a phone it should reveal the same
  // details instead of highlighting a part with nowhere to read about it.
  const focusPart = useCallback((id: string) => {
    setSelectedId(id);
    setFocusNonce((n) => n + 1);
    setSheetSnap(1);
    // The scan reports the new part's links a frame later; clearing here keeps
    // the previous part's list from being shown beside the new part's name.
    setScanLinks([]);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    setSheetSnap(0);
    setScanLinks([]);
  }, []);

  useEffect(() => {
    const requested = searchParams.get("part");
    if (requested && device && orderedParts.some((part) => part.id === requested)) {
      focusPart(requested);
      setExplodeValue(0.55);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, device, orderedParts, focusPart, setExplodeValue, setSearchParams]);

  // Teardown: the removed set is the first `cursor` parts in real order.
  useEffect(() => {
    if (!teardown) return;
    setRemovedIds(new Set(orderedParts.slice(0, cursor).map((part) => part.id)));
  }, [cursor, teardown, orderedParts]);

  if (!device || device.status !== "live") {
    return (
      <main className="shell flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <span className="label-mono">Device not modelled yet</span>
        <h1 className="display-3">
          {device ? device.name : "Unknown device"} is not in the library.
        </h1>
        <p className="body-quiet max-w-md">
          This model is still on the roadmap. The USB flash drive is finished and
          fully explorable today.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Link to="/explorer/pendrive" className="btn btn-primary">
            Open the pendrive
          </Link>
          <Link to="/library" className="btn btn-ghost">
            Back to the library
          </Link>
        </div>
      </main>
    );
  }

  const toggleExplode = () => {
    const next = explode > 0.5 ? 0 : 1;
    setExplodeValue(next);
    if (next === 0) {
      setTeardown(false);
      setRemovedIds(new Set());
      setCursor(0);
    }
  };

  const startTeardown = () => {
    setTeardown(true);
    setCursor(0);
    setExplodeValue(1);
  };

  const stepTeardown = (delta: number) => {
    setTeardown(true);
    setCursor((prev) => Math.max(0, Math.min(orderedParts.length, prev + delta)));
  };

  const exitTeardown = () => {
    setTeardown(false);
    setRemovedIds(new Set());
    setCursor(0);
    setExplodeValue(0.35);
  };

  const hiddenCount = hiddenIds.size;

  const diagnosis = diagnosisId && diagnosisTree ? diagnosisTree[diagnosisId] ?? null : null;
  const diagnosisStart = diagnosisStartFor(device);

  /* Where the quiz is, and what it is asking. */
  const quizQuestion =
    quizIndex < quizQuestions.length ? (quizQuestions[quizIndex] ?? null) : null;
  const answerQuiz = (optionIndex: number) => {
    if (quizPick !== null || !quizQuestion) return;
    setQuizPick(optionIndex);
    if (optionIndex === quizQuestion.answer) setQuizScore((score) => score + 1);
  };
  const nextQuiz = () => {
    setQuizPick(null);
    setQuizIndex((index) => index + 1);
  };
  const restartQuiz = () => {
    setQuizIndex(0);
    setQuizPick(null);
    setQuizScore(0);
  };
  const diagnosisResult: DiagnosisResult | null =
    diagnosis?.kind === "result" ? diagnosis : null;
  const diagnosisPart = diagnosisResult ? diagnosisPartId(diagnosisResult, device) : null;
  const diagnosisPartData = diagnosisPart
    ? orderedParts.find((part) => part.id === diagnosisPart) ?? null
    : null;
  const diagnosisPartName = diagnosisPart
    ? diagnosisPartData?.name ?? diagnosisPart
    : null;

  const shownParts = useMemo(() => {
    const term = partFilter.trim().toLowerCase();
    if (!term) return orderedParts;
    return orderedParts.filter((part) =>
      `${part.name} ${part.spec} ${part.id}`.toLowerCase().includes(term),
    );
  }, [orderedParts, partFilter]);

  const partList = (
    <div>
      {shownParts.length === 0 && (
        <p className="body-quiet px-4 py-6 text-xs">No part matches “{partFilter}”.</p>
      )}
      {shownParts.map((part) => (
        <PartRow
          key={part.id}
          part={part}
          index={part.teardownOrder}
          selected={selectedId === part.id}
          hovered={hoveredId === part.id}
          hidden={hiddenIds.has(part.id)}
          removed={removedIds.has(part.id)}
          onHover={setHoveredId}
          onSelect={() => {
            if (selectedId === part.id) {
              setSelectedId(null);
              return;
            }
            focusPart(part.id);
            setSheetSnap(1);
          }}
          onToggleHide={() => {
            setHiddenIds((prev) => {
              const next = new Set(prev);
              if (next.has(part.id)) next.delete(part.id);
              else next.add(part.id);
              return next;
            });
          }}
        />
      ))}
    </div>
  );

  const details = selectedPart ? (
    <PartDetails
      part={selectedPart}
      device={device}
      step={selectedIndex}
      total={orderedParts.length}
      links={linkedParts}
      onFocus={focusPart}
      onClose={clearSelection}
      onPrev={() => {
        const prev = orderedParts[(selectedIndex - 2 + orderedParts.length) % orderedParts.length];
        focusPart(prev.id);
      }}
      onNext={() => {
        const next = orderedParts[selectedIndex % orderedParts.length];
        focusPart(next.id);
      }}
    />
  ) : (
    <div className="flex h-full items-center justify-center p-6">
      <p className="body-quiet max-w-[220px] text-center text-xs">
        Pick a part from the list, or click it on the model, to see what it is
        made of and what it does.
      </p>
    </div>
  );

  return (
    <main className="explorer-shell relative flex flex-col overflow-hidden bg-black">
      {/* Toolbar */}
      <div
        className="relative z-30 flex shrink-0 flex-wrap items-center gap-1.5 px-3 py-2 md:flex-nowrap md:gap-2 md:px-4"
        style={{ borderBottom: "1px solid var(--hairline)" }}
      >
        <span className="mono hidden shrink-0 text-[11px] text-white sm:block">{device.name}</span>
        <span className="mono hidden shrink-0 text-[10px] sm:block" style={{ color: "var(--text-tertiary)" }}>
          {orderedParts.length} parts
        </span>
        <span className="hidden h-4 w-px shrink-0 sm:block" style={{ background: "var(--hairline)" }} />

        <div className="flex shrink-0 items-center gap-1.5 max-lg:contents">
          <ToolButton active={mode === "normal"} onClick={() => setMode("normal")}>
            Solid
          </ToolButton>
          <ToolButton
            active={mode === "xray"}
            onClick={() => setMode(mode === "xray" ? "normal" : "xray")}
            title="See through the casing"
          >
            X-ray
          </ToolButton>
          {device.model && MOUSE_MODEL_META[device.model.file].openable && (
            <ToolButton
              active={lidOpen}
              onClick={() => {
                if (!lidOpen) setExplodeValue(0);
                setLidOpen((prev) => !prev);
              }}
              title="Swing the lid open to see the product inside"
            >
              {lidOpen ? "Close lid" : "Open lid"}
            </ToolButton>
          )}
          {/*
            * Isolate lives in the toolbar beside Solid and X-ray rather than
            * only at the bottom of the details sheet, where it is below the
            * fold and easy to miss. It stays live while a part is isolated so
            * the same button puts everything back.
            */}
          <ToolButton
            active={isolate}
            disabled={!selectedId && !isolate}
            onClick={() => setIsolate((prev) => !prev)}
            title={
              selectedId
                ? "Show only the selected part"
                : "Pick a part from the list, then isolate it"
            }
          >
            {isolate ? "Stop isolating" : "Isolate this part"}
          </ToolButton>
          {!device.model && (
            <>
          <ToolButton
            active={section !== null}
            onClick={() => setSection(section === null ? 0.42 : null)}
            title="Slice through the shell and look inside"
          >
            Section
          </ToolButton>
          {section !== null && (
            <div className="flex shrink-0 items-center gap-2 pl-1">
              <input
                type="range"
                min={4}
                max={96}
                value={Math.round(section * 100)}
                onChange={(event) => setSection(clamp01(Number(event.target.value) / 100))}
                className="h-1 w-24 cursor-pointer accent-white"
                aria-label="Section cut position"
              />
              <span className="mono tnum w-9 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                {String(Math.round(section * 100)).padStart(2, "0")}%
              </span>
            </div>
          )}
            </>
          )}
          <ToolButton
            disabled={hiddenCount === 0}
            onClick={() => setHiddenIds(new Set())}
            title="Bring back every hidden part"
          >
            Show all{hiddenCount ? ` (${hiddenCount})` : ""}
          </ToolButton>
        </div>

        <span className="hidden h-4 w-px shrink-0 md:block" style={{ background: "var(--hairline)" }} />

        <div className="flex shrink-0 items-center gap-1.5 max-lg:contents">
          {driveLike && (
            <ToolButton
              active={realSize}
              onClick={() => setRealSize((prev) => !prev)}
              title="Show the drive at its real size, from above"
            >
              1:1
            </ToolButton>
          )}
          {diagnosisTree && (
            <ToolButton
              active={diagnosisId !== null}
              onClick={() => {
                // The two panels share the corner of the stage.
                setQuizOpen(false);
                setDiagnosisId((prev) => (prev ? null : diagnosisStart));
              }}
              title="Work out which part is at fault"
            >
              Diagnose
            </ToolButton>
          )}
          {/*
            * The quiz sits with the other tools rather than in the details
            * sheet: it is a view of the device like any other, and every live
            * device has its own set of questions.
            */}
          <span ref={quizButtonRef} className="flex shrink-0">
            <ToolButton
              active={quizOpen}
              onClick={toggleQuiz}
              title="Test what you know about this device"
            >
              Quiz
            </ToolButton>
          </span>
          <span ref={exportButtonRef} className="flex shrink-0">
            <ToolButton
              active={exportOpen}
              onClick={toggleExport}
              title="Save this view or the part list"
            >
              Export
            </ToolButton>
          </span>
        </div>

        <span className="hidden h-4 w-px shrink-0 md:block" style={{ background: "var(--hairline)" }} />

        <div className="flex shrink-0 items-center gap-1.5 max-lg:contents">
          <ToolButton
            active={teardown}
            onClick={() => (teardown ? exitTeardown() : startTeardown())}
            title="Walk through a real disassembly, one part at a time"
          >
            {teardown ? "Exit teardown" : "Guided teardown"}
          </ToolButton>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 max-lg:contents">
          <ToolButton
            onClick={() => {
              setExplodeValue(0);
              setMode("normal");
              setIsolate(false);
              setSection(null);
              setHiddenIds(new Set());
              setRemovedIds(new Set());
              setTeardown(false);
              setCursor(0);
              setSelectedId(null);
              setSlideValue(1);
              setCapOff(false);
            }}
          >
            Reset
          </ToolButton>
        </div>
      </div>

      {/*
        * The export menu lives outside the toolbar on purpose. The toolbar
        * scrolls horizontally on a narrow screen, and an `overflow-x: auto` box
        * is also a scroll container vertically: a dropdown mounted inside it is
        * clipped to a 40 px strip.
        */}
      {exportOpen && (
        <>
          <button
            type="button"
            aria-label="Close the export menu"
            onClick={() => setExportOpen(false)}
            className="fixed inset-0 z-30 cursor-default"
            tabIndex={-1}
          />
          <div
            className="fixed z-40 w-[248px] overflow-hidden rounded-lg"
            style={{
              left: exportAnchor?.left ?? 12,
              top: exportAnchor?.top ?? 56,
              border: "1px solid var(--hairline-strong, var(--hairline))",
              background: "rgba(8,9,11,0.98)",
              boxShadow: "0 18px 40px rgba(0,0,0,0.65)",
            }}
          >
            <button
              type="button"
              onClick={() => {
                const canvas = stageHostRef.current?.querySelector("canvas") ?? null;
                const saved = downloadCanvasPng(canvas, device);
                setExported(saved ? "View saved as a PNG" : "No frame to save yet — try again in a moment");
                setExportOpen(false);
              }}
              className="flex w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left transition-colors hover:bg-white/5"
            >
              <span className="text-[12px] text-white">Save this view</span>
              <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                PNG · what is on screen now
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                const canvas = stageHostRef.current?.querySelector("canvas") ?? null;
                const saved = downloadSpecCard(canvas, device);
                setExported(saved ? "Spec card saved as a PNG" : "No frame to save yet — try again in a moment");
                setExportOpen(false);
              }}
              className="flex w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left transition-colors hover:bg-white/5"
              style={{ borderTop: "1px solid var(--hairline)" }}
            >
              <span className="text-[12px] text-white">Spec card</span>
              <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                PNG · name, size and what fails — made to post
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                downloadPartsCsv(device);
                setExported("Part list saved as CSV");
                setExportOpen(false);
              }}
              className="flex w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left transition-colors hover:bg-white/5"
              style={{ borderTop: "1px solid var(--hairline)" }}
            >
              <span className="text-[12px] text-white">Part list</span>
              <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                CSV · {orderedParts.length} rows, teardown order
              </span>
            </button>
          </div>
        </>
      )}

      <AnimatePresence>
        {teardown && (
          <div className="relative z-30 px-3 py-1.5 md:px-4" style={{ borderBottom: "1px solid var(--hairline)", background: "#050505" }}>
            <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
              {cursor === 0
                ? "Nothing removed yet — the card on the model walks you through it."
                : `Removed so far: ${orderedParts
                    .slice(0, cursor)
                    .map((part) => part.name)
                    .join(", ")}`}
            </span>
          </div>
        )}
      </AnimatePresence>

      {/* Body */}
      <div className="relative flex min-h-0 flex-1">
        <div ref={stageHostRef} className="relative min-w-0 flex-1">
          {realSize && driveLike ? (
            <RealSizeStage device={device} scale={calibration} />
          ) : device.model ? (
            <MouseStage
              device={device}
              explode={explodeRef}
              // So "Save this view" can read the frame back on a mouse too.
              preserve
              zoomControls={!teardown}
              selectedId={selectedId}
              hoveredId={hoveredId}
              xray={mode === "xray"}
              open={lidOpen && explode < 0.02 ? 1 : 0}
              gesture={gesture}
              gestureValue={gestureValue}
              isolate={isolate}
              hiddenIds={hiddenIds}
              removedIds={removedIds}
              onHoverPart={setHoveredId}
              onSelectPart={(id) => focusPart(id)}
              onPointerMissed={clearSelection}
              onLinksChange={setScanLinks}
            />
          ) : (
            <ExplorerStage
              device={device}
              explode={explodeRef}
              selectedId={selectedId}
              hoveredId={hoveredId}
              mode={mode}
              isolate={isolate}
              hiddenIds={hiddenIds}
              removedIds={removedIds}
              links={linkedIds}
              focusNonce={focusNonce}
              section={section === null ? null : sectionAmount(device, section)}
              preserveBuffer
              zoomControls={!teardown}
              mechanism={mechanism}
              gesture={modelGesture}
              dragId={hasSlide ? "slider-button" : null}
              onPartDrag={(_id, dx) =>
                setSlideValue(plugSlideRef.current + dx / SLIDE_DRAG_PIXELS)
              }
              onHoverPart={setHoveredId}
              onSelectPart={(id) => focusPart(id)}
              onPointerMissed={clearSelection}
              renderCallout={(part) => <PartCallout part={part} />}
            />
          )}

          {/*
            * Try it: the one thing this device does by hand.
            *
            * The gesture is not an animation played at the visitor. It moves
            * parts the model keeps separate — the click plate, the cable plug,
            * the case lid — and springs back when the
            * action is momentary, so the object answers the pointer rather than
            * performing beside it.
            */}
          {gesture && !realSize && !isolate && (
            <TryItCard
              gesture={gesture}
              active={gesture.kind === "lid" ? lidOpen : gestureOn}
              onHold={setGestureOn}
              onToggle={() => {
                if (gesture.kind === "lid") {
                  // Exploding the model has to shut the lid first, the same
                  // rule the toolbar's own lid button follows.
                  if (!lidOpen) setExplodeValue(0);
                  setLidOpen((prev) => !prev);
                } else {
                  setGestureOn((prev) => !prev);
                }
              }}
            />
          )}

          {/*
            * The drive's own moving parts, where the drive is. A cap is a
            * press, the push-slide is a slider that can also be worked by
            * dragging the thumb button on the model itself.
            */}
          {mechanism && !realSize && (
            <div
              className="absolute left-4 top-14 z-20 flex flex-col items-start gap-2 rounded-lg px-3 py-2.5 sm:top-4 md:top-12"
              style={{
                border: "1px solid var(--hairline)",
                background: "rgba(8,9,11,0.82)",
                backdropFilter: "blur(10px)",
              }}
            >
              <span className="label-mono">Try it</span>
              {hasCap && (
                <ToolButton
                  active={capOff}
                  onClick={() => setCapOff((prev) => !prev)}
                  title={capOff ? "Put the cap back on the plug" : "Pull the cap off the plug"}
                >
                  {capOff ? "Refit the cap" : "Remove the cap"}
                </ToolButton>
              )}
              {hasSlide && (
                <>
                  <label className="flex items-center gap-2.5">
                    <span
                      className="mono text-[10px] uppercase tracking-wider"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Plug
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(plugSlide * 100)}
                      onChange={(event) => setSlideValue(Number(event.target.value) / 100)}
                      className="h-1 w-28 cursor-pointer accent-white"
                      aria-label="Slide the plug in and out"
                    />
                    <span
                      className="mono tnum w-8 text-[10px]"
                      style={{ color: "var(--text-tertiary)" }}
                    >
                      {plugSlide > 0.995 ? "out" : plugSlide < 0.005 ? "in" : `${Math.round(plugSlide * 100)}%`}
                    </span>
                  </label>
                  <span
                    className="mono text-[9px] uppercase tracking-wider"
                    style={{ color: "var(--text-tertiary)" }}
                  >
                    or drag the button on top
                  </span>
                </>
              )}
            </div>
          )}

          {/* On the model, not in the toolbar: the one action that leaves the
              drive's own data stays visible at every width, white against the
              dark stage, with the mark doing the branding instead of a word. */}
          <button
            type="button"
            onClick={() => setGoogleOpen(true)}
            aria-label="Search this drive on Google"
            title="Search this drive without leaving the page"
            className="press absolute right-4 top-4 z-20 flex h-9 items-center gap-2 rounded-full bg-white pl-3 pr-4 text-[12.5px] font-medium text-black shadow-[0_8px_28px_rgba(0,0,0,0.5)] transition-colors hover:bg-white/90"
          >
            <GoogleMark size={16} />
            <span>Search</span>
          </button>

          <div
            className="mono pointer-events-none absolute left-4 top-4 hidden text-[10px] uppercase tracking-widest lg:block"
            style={{ color: "var(--text-tertiary)" }}
          >
            {realSize
              ? "1:1 · no orbit · dashed card is the calibration"
              : "drag to orbit · scroll to zoom · right-drag to pan"}
          </div>

          {!realSize && !teardown && (
            <div
              className="mono pointer-events-none absolute inset-x-0 bottom-16 z-10 whitespace-nowrap text-center text-[9px] uppercase tracking-widest lg:hidden"
              style={{ color: "var(--text-tertiary)" }}
            >
              Pinch to zoom · drag to orbit
            </div>
          )}

          {/* 1:1 calibration. The model is already at 96 dpi; this corrects a
              screen that reports CSS pixels at some other physical size. */}
          {realSize && driveLike && (
            <div className="absolute inset-x-0 bottom-4 z-20 flex justify-center px-4">
              <div
                className="flex w-full max-w-lg flex-col gap-2 rounded-lg px-3 py-2.5"
                style={{
                  border: "1px solid var(--hairline)",
                  background: "rgba(8,9,11,0.9)",
                  backdropFilter: "blur(10px)",
                }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="mono shrink-0 text-[10px] uppercase tracking-wider"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Calibrate
                  </span>
                  <input
                    type="range"
                    min={70}
                    max={130}
                    value={Math.round(calibration * 100)}
                    onChange={(event) => setCalibration(Number(event.target.value) / 100)}
                    className="h-1 w-full cursor-pointer accent-white"
                    aria-label="Real-size calibration"
                  />
                  <span className="mono tnum w-10 shrink-0 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                    {Math.round(calibration * 100)}%
                  </span>
                  <ToolButton onClick={() => setRealSize(false)}>Back to 3D</ToolButton>
                </div>
                <p className="mono text-[9px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
                  Hold a bank card against the dashed outline and adjust until they
                  match. Saved in this browser.
                </p>
              </div>
            </div>
          )}

          {/* Fault-finding: a short tree of the questions a support desk asks,
              ending on a part of this device that the camera can fly to. */}
          {diagnosis && (
            <div
              className="absolute right-4 top-16 z-30 flex max-h-[min(70%,520px)] w-[310px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl"
              style={{
                border: "1px solid var(--hairline)",
                background: "rgba(8,9,11,0.96)",
                boxShadow: "0 24px 60px rgba(0,0,0,0.6)",
                backdropFilter: "blur(12px)",
              }}
            >
              <div
                className="flex shrink-0 items-center justify-between px-3 py-2"
                style={{ borderBottom: "1px solid var(--hairline)" }}
              >
                <span className="label-mono" style={{ color: "var(--text-secondary)" }}>
                  Fault-finding
                </span>
                <button
                  type="button"
                  onClick={() => setDiagnosisId(null)}
                  aria-label="Close fault-finding"
                  className="mono px-1 text-[13px] text-white/60 transition-colors hover:text-white"
                >
                  ×
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
                {diagnosis.kind === "question" ? (
                  <div className="flex flex-col gap-2.5">
                    <p className="text-[13px] leading-snug text-white">{diagnosis.question}</p>
                    {diagnosis.hint && (
                      <p className="mono text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
                        {diagnosis.hint}
                      </p>
                    )}
                    <div className="mt-1 flex flex-col gap-1.5">
                      {diagnosis.options.map((option) => (
                        <button
                          key={option.next}
                          type="button"
                          onClick={() => {
                            setDiagnosisTrail((trail) => [...trail, diagnosisId ?? diagnosisStart]);
                            setDiagnosisId(option.next);
                          }}
                          className="rounded-md px-2.5 py-2 text-left text-[12px] text-white/90 transition-colors hover:bg-white/10"
                          style={{ border: "1px solid var(--hairline)" }}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <span className="label-mono" style={{ color: "var(--accent-live)" }}>
                      Likely cause
                    </span>
                    <p className="text-[13px] font-medium leading-snug text-white">
                      {diagnosisResult?.title}
                    </p>
                    <p className="text-[12px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                      {diagnosisResult?.body}
                    </p>
                    <ul className="mt-1 flex flex-col gap-1.5">
                      {diagnosisResult?.checks.map((check) => (
                        <li key={check} className="flex gap-2 text-[11.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                          <span style={{ color: "var(--text-tertiary)" }}>—</span>
                          <span>{check}</span>
                        </li>
                      ))}
                    </ul>
                    {diagnosisPartData?.failure && (
                      <div
                        className="mt-1 rounded-md p-2.5"
                        style={{ border: "1px solid var(--hairline)", background: "rgba(255,255,255,0.02)" }}
                      >
                        <span className="label-mono" style={{ color: "#ff9d7a" }}>
                          What goes wrong there
                        </span>
                        <p
                          className="mt-1.5 text-[11.5px] leading-relaxed"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {diagnosisPartData.failure}
                        </p>
                        {diagnosisPartData.check && (
                          <p
                            className="mono mt-1.5 text-[10px] leading-relaxed"
                            style={{ color: "var(--text-tertiary)" }}
                          >
                            Check: {diagnosisPartData.check}
                          </p>
                        )}
                      </div>
                    )}
                    {diagnosisPart && diagnosisPartName && (
                      <button
                        type="button"
                        onClick={() => {
                          setRealSize(false);
                          focusPart(diagnosisPart);
                          setSheetSnap(1);
                          setDiagnosisId(null);
                        }}
                        className="btn btn-primary btn-sm mt-1 self-start"
                      >
                        Show the {diagnosisPartName.toLowerCase()}
                      </button>
                    )}
                  </div>
                )}
              </div>
              <div
                className="flex shrink-0 items-center justify-between gap-2 px-3 py-2"
                style={{ borderTop: "1px solid var(--hairline)" }}
              >
                <button
                  type="button"
                  disabled={diagnosisTrail.length === 0}
                  onClick={() => {
                    const trail = [...diagnosisTrail];
                    const previous = trail.pop();
                    setDiagnosisTrail(trail);
                    setDiagnosisId(previous ?? diagnosisStart);
                  }}
                  className="mono text-[10px] uppercase tracking-wider text-white/60 transition-colors hover:text-white disabled:opacity-30"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDiagnosisTrail([]);
                    setDiagnosisId(diagnosisStart);
                  }}
                  className="mono text-[10px] uppercase tracking-wider text-white/60 transition-colors hover:text-white"
                >
                  Start over
                </button>
              </div>
            </div>
          )}

          {/* The device's own quiz, on the stage beside the model. */}
          {quizOpen && quizQuestions.length > 0 && (
            <div
              className="fixed z-40 flex max-h-[calc(100vh-7rem)] w-[330px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl"
              style={{
                left: quizAnchor?.left ?? 12,
                top: quizAnchor?.top ?? 56,
                border: "1px solid var(--hairline)",
                background: "rgba(8,9,11,0.96)",
                boxShadow: "0 24px 60px rgba(0,0,0,0.6)",
                backdropFilter: "blur(12px)",
              }}
            >
              <div
                className="flex shrink-0 items-center justify-between px-3 py-2"
                style={{ borderBottom: "1px solid var(--hairline)" }}
              >
                <span className="label-mono" style={{ color: "var(--text-secondary)" }}>
                  Quiz · {quizQuestions.length} questions
                </span>
                <button
                  type="button"
                  onClick={() => setQuizOpen(false)}
                  aria-label="Close the quiz"
                  className="mono px-1 text-[13px] text-white/60 transition-colors hover:text-white"
                >
                  ×
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5">
                {!quizQuestion ? (
                  <div className="flex flex-col gap-2.5">
                    <span className="label-mono" style={{ color: "var(--accent-live)" }}>
                      Score
                    </span>
                    <p className="text-[15px] font-medium text-white">
                      {quizScore} of {quizQuestions.length} correct
                    </p>
                    <p
                      className="text-[12px] leading-relaxed"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {quizScore === quizQuestions.length
                        ? "Every one — you know this device."
                        : quizScore >= Math.ceil(quizQuestions.length * 0.7)
                          ? "Solid run. The misses are worth another look in the parts list."
                          : "Worth another pass — open the parts it named and read their panels."}
                    </p>
                    <button
                      type="button"
                      onClick={restartQuiz}
                      className="btn btn-primary btn-sm mt-1 self-start"
                    >
                      Take it again
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                      Question {quizIndex + 1} of {quizQuestions.length}
                    </span>
                    <p className="text-[13px] leading-snug text-white">{quizQuestion.prompt}</p>
                    <div className="mt-1 flex flex-col gap-1.5">
                      {quizQuestion.options.map((option, optionIndex) => {
                        const chosen = quizPick === optionIndex;
                        const correct = optionIndex === quizQuestion.answer;
                        const revealed = quizPick !== null;
                        const border =
                          revealed && correct
                            ? "var(--accent-live)"
                            : revealed && chosen
                              ? "#ff7a6b"
                              : "var(--hairline)";
                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={revealed}
                            onClick={() => answerQuiz(optionIndex)}
                            className="rounded-md px-2.5 py-2 text-left text-[12px] transition-colors disabled:cursor-default hover:bg-white/10"
                            style={{
                              border: `1px solid ${border}`,
                              background:
                                revealed && correct
                                  ? "rgba(91,157,255,0.1)"
                                  : revealed && chosen
                                    ? "rgba(255,122,107,0.1)"
                                    : "transparent",
                              color:
                                revealed && !correct && !chosen
                                  ? "var(--text-tertiary)"
                                  : "#fff",
                            }}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                    {quizPick !== null && (
                      <>
                        <p
                          className="text-[12px] leading-relaxed"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <span style={{ color: quizPick === quizQuestion.answer ? "var(--accent-live)" : "#ff7a6b" }}>
                            {quizPick === quizQuestion.answer ? "Right — " : "Not quite — "}
                          </span>
                          {quizQuestion.why}
                        </p>
                        <button
                          type="button"
                          onClick={nextQuiz}
                          className="btn btn-primary btn-sm mt-1 self-start"
                        >
                          {quizIndex + 1 === quizQuestions.length
                            ? "See the score"
                            : "Next question"}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div
                className="flex shrink-0 items-center justify-between gap-2 px-3 py-2"
                style={{ borderTop: "1px solid var(--hairline)" }}
              >
                <span
                  className="mono text-[10px] uppercase tracking-wider"
                  style={{ color: "var(--text-tertiary)" }}
                >
                  score {quizScore} / {quizQuestions.length}
                </span>
                <button
                  type="button"
                  onClick={restartQuiz}
                  className="mono text-[10px] uppercase tracking-wider text-white/60 transition-colors hover:text-white"
                >
                  Start over
                </button>
              </div>
            </div>
          )}

          {exported && (
            <div
              role="status"
              className="mono pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-full px-3 py-1.5 text-[10px] text-white"
              style={{ background: "rgba(8,9,11,0.92)", border: "1px solid var(--hairline)" }}
            >
              {exported}
            </div>
          )}

          {/* The guided teardown's own card, on the stage beside the model. */}
          <AnimatePresence>
            {teardown && (
              <TeardownCard
                parts={orderedParts}
                cursor={cursor}
                onBack={() => stepTeardown(-1)}
                onNext={() => stepTeardown(1)}
                onExit={exitTeardown}
                onFocus={(id) => {
                  focusPart(id);
                  setSheetSnap(1);
                }}
              />
            )}
          </AnimatePresence>

          {/* Slider */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden p-4 lg:block">
            <div className="pointer-events-auto mx-auto w-full max-w-2xl">
              {!teardown && (
                <ExplodeControl
                  value={explode}
                  onChange={setExplodeValue}
                  onToggleExplode={toggleExplode}
                  exploded={explode > 0.5}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right rail */}
        <aside
          className="hidden w-[340px] shrink-0 flex-col xl:w-[380px] lg:flex"
          style={{ borderLeft: "1px solid var(--hairline)" }}
        >
          <div className="flex shrink-0 items-baseline justify-between px-4 py-3" style={{ borderBottom: "1px solid var(--hairline)" }}>
            <span className="label-mono">Parts · teardown order</span>
            <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
              {orderedParts.length}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{partList}</div>

          <div
            className="flex min-h-[46%] flex-col"
            style={{ borderTop: "1px solid var(--hairline)" }}
          >
            {details}
          </div>
        </aside>
      </div>

      {/* Mobile: slider above the sheet */}
      <div
        className="shrink-0 p-3 lg:hidden"
        style={{ borderTop: "1px solid var(--hairline)" }}
      >
        {!teardown && (
          <ExplodeControl
            value={explode}
            onChange={setExplodeValue}
            onToggleExplode={toggleExplode}
            exploded={explode > 0.5}
          />
        )}
      </div>

      <BottomSheet
        snapTo={sheetSnap}
        title={selectedPart && sheetSnap > 0 ? "Part details" : "Parts · teardown order"}
        meta={`${orderedParts.length} parts`}
      >
        {selectedPart && sheetSnap > 0 ? (
          <PartDetails
            part={selectedPart}
            device={device}
            step={selectedIndex}
            total={orderedParts.length}
            links={linkedParts}
            onFocus={focusPart}
            onClose={() => {
              clearSelection();
              setSheetSnap(0);
            }}
            onPrev={() => {
              const prev = orderedParts[(selectedIndex - 2 + orderedParts.length) % orderedParts.length];
              focusPart(prev.id);
            }}
            onNext={() => {
              const next = orderedParts[selectedIndex % orderedParts.length];
              focusPart(next.id);
            }}
          />
        ) : (
          <>
            <div
              className="sticky top-0 z-10 px-3 py-2.5"
              style={{ background: "#000", borderBottom: "1px solid var(--hairline)" }}
            >
              <input
                value={partFilter}
                onChange={(event) => setPartFilter(event.target.value)}
                placeholder={`Filter ${orderedParts.length} parts`}
                aria-label="Filter the parts list"
                inputMode="search"
                className="mono w-full rounded-md bg-black px-3 py-2 text-[12px] text-white placeholder:text-[#5a5a5a]"
                style={{ border: "1px solid var(--hairline)", outline: "none" }}
              />
            </div>
            {partList}
          </>
        )}
      </BottomSheet>

      <DriveSearchPanelSlot
        open={googleOpen}
        device={device}
        onClose={() => setGoogleOpen(false)}
      />
    </main>
  );
}
