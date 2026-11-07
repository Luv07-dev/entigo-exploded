import { lazy, Suspense, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { ExplodeTarget } from "./DeviceModel";
import { MouseStage } from "@/mouse/MouseStage";
import type { Device } from "@/lib/devices";
import { LogoLoader } from "@/components/LogoLoader";
import { HERO_VIEW, IDLE_SPIN, type StageView } from "./hero-shared";

const ProceduralHeroStage = lazy(() => import("./HeroProceduralStage"));

/**
 * How far back the hero sits from a scanned model.
 *
 * The procedural path fits the device's own bounding sphere through
 * `fitDistance`; the standalone viewer does not — it uses the `fitDist` baked
 * into the scan, which was tuned for the explorer's wide stage and leaves the
 * case filling the hero's portrait column edge to edge.
 *
 * Solving that same sphere fit for the buds gives the number: the envelope is
 * hypot(50, 27.8, 50.2) / 2 = 38.06 mm, and at fov 28 in a column of about
 * 0.76 aspect that needs 206 mm, x the usual 1.02 margin = 210 mm, against the
 * 150 mm the scan asks for. 210 / 150 = 1.4.
 */
const HERO_DISTANCE_SCALE = 1.4;

/**
 * How far back the home page's roaming window sits from a scanned model.
 *
 * The hero needed 1.4 because its column is a tall portrait, so the fit has to
 * widen for the narrow axis. The roaming panel is a wide, short plate — about
 * 3:1 — which is the case the scan's own `fitDist` was tuned for. Solving the
 * same sphere fit for the buds at 3:1 gives 160 mm against the 150 mm the scan
 * asks for.
 */
const PANEL_DISTANCE_SCALE = 1.07;

export interface HeroStageProps {
  device: Device;
  explode: ExplodeTarget;
  reduced: boolean;
  className?: string;
  onSelectPart?: (id: string) => void;
  /**
   * `hero` is the home page's own stage. `panel` is the same device drawn into
   * the roaming window further down that page: a wide, short plate that is
   * looked at rather than driven.
   *
   * The panel drops the hero's glow, because it has its own black plate and a
   * caption over it, and it drops interaction, because its job is to be a shop
   * window — a drag inside it would fight the scroll it is sitting in.
   */
  variant?: "hero" | "panel";
  /** Shared camera angle; provided by `StageSwitcher`, not by page code. */
  viewRef?: MutableRefObject<StageView>;
  /** Called once a scanned model has drawn its first frame. */
  onReady?: () => void;
  /** Fit scans to the canvas aspect instead of trusting the baked `fitDist`. */
  fitToCanvas?: boolean;
  /** Fit the opened scan to the canvas too, so exploded parts stay in frame. */
  fitExplosion?: boolean;
  /** Multiplier on the canvas fit; above 1 draws the device larger. */
  zoom?: number;
}

function ProceduralFallback({ className }: { className?: string }) {
  return (
    <div
      className={`${className ?? "canvas-frame"} relative z-10 flex items-center justify-center`}
    >
      <LogoLoader size={48} label="Loading model" color="#ffffff" />
    </div>
  );
}

export function HeroStage({
  device,
  explode,
  reduced,
  className,
  onSelectPart,
  variant = "hero",
  viewRef,
  onReady,
  fitToCanvas = false,
  fitExplosion = false,
  zoom = 1,
}: HeroStageProps) {
  const isPanel = variant === "panel";

  /*
   * A scanned model — the earbuds and the mice — cannot go through DeviceModel.
   * Those devices carry a placeholder `box` shape for every part, with the real
   * geometry in a lazily-loaded file that only the standalone WebGL2 viewer can
   * draw, so rendering one here would show a pile of cubes at the origin.
   *
   * The same explode ref and the same idle turn are handed straight over, so the
   * hero behaves identically either way: it still spins, still opens on scroll
   * and still clicks through to the part.
   */
  if (device.model) {
    const keyboard = device.category === "keyboard";
    return (
      <div className="relative h-full w-full">
        <MouseStage
          device={device}
          explode={explode}
          interactive={!isPanel}
          autoRotate={reduced ? 0 : IDLE_SPIN}
          // The home stage has its own CSS grounding; the viewer's black
          // contact plane would otherwise sit over the shader as a dark sheet.
          shadow={false}
          distanceScale={isPanel ? PANEL_DISTANCE_SCALE : HERO_DISTANCE_SCALE}
          // A keyboard is fitted to the canvas rather than to the scan's baked
          // distance: it is the widest device in the reel, and filling the
          // frame is what stops it reading as the smallest. The fit measures
          // the board without the coiled cable, and is solved for a whole turn,
          // so the board fills the frame without its ends leaving it as it
          // rotates. The cable is allowed out of shot, as a cable would be.
          fill={keyboard}
          viewRef={viewRef}
          fitToCanvas={fitToCanvas}
          fitExplosion={fitExplosion}
          zoom={zoom}
          className={`${className ?? "canvas-frame"} relative z-10`}
          onSelectPart={onSelectPart}
          onReady={() => onReady?.()}
        />
      </div>
    );
  }

  /*
   * A hand-authored device needs the procedural R3F scene. That scene is a
   * sizeable module of its own, and every scan on the opening screen would
   * otherwise pay for it before drawing a single frame. Keep the split at the
   * branch, not at the page: the next procedural device still loads exactly the
   * same stage and keeps every part when its turn comes.
   */
  return (
    <Suspense fallback={<ProceduralFallback className={className} />}>
      <ProceduralHeroStage
        device={device}
        explode={explode}
        reduced={reduced}
        className={className}
        onSelectPart={onSelectPart}
        isPanel={isPanel}
        viewRef={viewRef}
        onReady={onReady}
      />
    </Suspense>
  );
}

export type StageSwitcherProps = Omit<HeroStageProps, "viewRef">;

/** How long the outgoing device takes to leave the frame. */
const LEAVE_MS = 300;
/** How long the incoming device takes to resolve. */
const ARRIVE_MS = 460;
/** When the newcomer starts arriving, after the outgoing has gone. */
const ARRIVE_DELAY_MS = 285;

type SwapPhase = "idle" | "hold" | "out" | "in";

/**
 * Swaps the hero from one device to the next without cutting.
 *
 * The outgoing stage stays mounted and keeps turning while the incoming model
 * loads behind it, and both are fed the same camera angle through `viewRef`, so
 * the tilt never jumps.
 *
 * The hand-off is deliberately *not* a crossfade. Both canvases are transparent
 * over the page's black, so fading one in while the other is still lit shows
 * two models at once: the pale outline of the incoming keyboard's plate and its
 * coiled cable read as a stray box floating under the mouse. Here the outgoing
 * device recedes and blurs away first, and only then does the newcomer resolve
 * from a slightly smaller, soft-focus state. The two are never legible in the
 * same pixels, which is what makes it read as one object changing in depth
 * rather than two clips dissolving into each other.
 */
export function StageSwitcher({ device, ...rest }: StageSwitcherProps) {
  const {
    fitToCanvas = true,
    variant = "hero",
    onReady: onStageReady,
    ...stageProps
  } = rest;
  const [shown, setShown] = useState(device);
  const [outgoing, setOutgoing] = useState<Device | null>(null);
  const [ready, setReady] = useState(true);
  const [phase, setPhase] = useState<SwapPhase>("idle");
  const viewRef = useRef<StageView>({ ...HERO_VIEW });
  // The phase timings stay, but with no motion the outgoing can be dropped in
  // the same frame the newcomer appears: a held dark gap is still a wait.
  const reduced = rest.reduced;

  useEffect(() => {
    if (device.id === shown.id) return;
    // A frame, not a synchronous set in the effect: the outgoing stage stays
    // intact for that frame, and the new model mounts on the next one.
    const raf = requestAnimationFrame(() => {
      setOutgoing(shown);
      setShown(device);
      setReady(false);
      setPhase("hold");
    });
    return () => cancelAnimationFrame(raf);
  }, [device, shown]);

  // Every stage now reports its first frame, including the lazily loaded
  // procedural one. A scan — or a failed chunk — that never arrives must not
  // hold the old device on screen forever, so the same guard covers both.
  useEffect(() => {
    if (ready) return;
    const timer = window.setTimeout(() => setReady(true), 2600);
    return () => window.clearTimeout(timer);
  }, [ready, shown]);

  // The outgoing stage holds until the newcomer can draw, then leaves. One
  // frame after the mount, so its arrival is a committed layout rather than a
  // transition that starts from the same commit it was inserted in.
  useEffect(() => {
    if (phase !== "hold" || !ready) return;
    const raf = requestAnimationFrame(() => setPhase("out"));
    return () => cancelAnimationFrame(raf);
  }, [phase, ready]);

  useEffect(() => {
    if (phase !== "out") return;
    const timer = window.setTimeout(
      () => setPhase("in"),
      rest.reduced ? 0 : ARRIVE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase, rest.reduced]);

  useEffect(() => {
    if (phase !== "in") return;
    const timer = window.setTimeout(
      () => {
        setOutgoing(null);
        setPhase("idle");
      },
      rest.reduced ? 0 : ARRIVE_MS + 120,
    );
    return () => window.clearTimeout(timer);
  }, [phase, rest.reduced]);

  const leaving = phase === "out" || phase === "in";
  const arriving = phase === "in";

  return (
    <div className="relative h-full w-full">
      {variant !== "panel" && (
        <div aria-hidden className="stage-glow stage-glow-hero" />
      )}

      {outgoing && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            opacity: leaving ? 0 : 1,
            transform: leaving && !reduced ? "scale(1.035)" : "scale(1)",
            filter: leaving && !reduced ? "blur(6px)" : "blur(0px)",
            transition: `opacity ${LEAVE_MS}ms cubic-bezier(0.4, 0, 1, 1), transform 640ms cubic-bezier(0.22, 1, 0.36, 1), filter 320ms ease-out`,
            willChange: leaving ? "opacity, transform, filter" : undefined,
          }}
        >
          <HeroStage
            key={outgoing.id}
            {...stageProps}
            device={outgoing}
            variant={variant}
            fitToCanvas={fitToCanvas}
            viewRef={viewRef}
          />
        </div>
      )}

      <div
        className={`absolute inset-0 z-20 ${arriving ? "" : "pointer-events-none"}`}
        style={{
          opacity: outgoing ? (arriving ? 1 : 0) : 1,
          transform: outgoing && !arriving && !reduced ? "scale(0.985)" : "scale(1)",
          filter: outgoing
            ? arriving || reduced
              ? "blur(0px)"
              : "blur(7px)"
            : "none",
          transition: outgoing
            ? `opacity ${ARRIVE_MS}ms ease-out, transform 700ms cubic-bezier(0.22, 1, 0.36, 1), filter 440ms ease-out`
            : undefined,
          willChange: outgoing ? "opacity, transform, filter" : undefined,
        }}
      >
        <HeroStage
          key={shown.id}
          {...stageProps}
          device={shown}
          variant={variant}
          fitToCanvas={fitToCanvas}
          viewRef={viewRef}
          onReady={() => {
            setReady(true);
            // The page uses this moment to warm the routes a visitor is most
            // likely to open next. It is deliberately after the first model
            // has drawn, so speculative page downloads never compete with the
            // object the visitor is waiting for.
            onStageReady?.();
          }}
        />
      </div>
    </div>
  );
}
