import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { DeviceModel, type ExplodeTarget } from "./DeviceModel";
import { ViewerCanvas } from "./ViewerCanvas";
import { MouseStage } from "@/mouse/MouseStage";
import {
  FRAMING,
  HOME_DIRECTION,
  deviceFraming,
  fitDistance,
  type DeviceFraming,
} from "./framing";
import type { Device } from "@/lib/devices";
import { SPRING, clamp, createSpringState, lerp, springSettled, stepSpring } from "@/lib/motion";

// The margin is deliberately loose — a hero that fits edge to edge reads as a
// test render — but this rig is framed tighter than the explorer so the drive
// fills most of its column rather than floating in the middle of it.
const { fov: HERO_FOV, margin: HERO_MARGIN } = FRAMING.hero;

/**
 * The idle turn, in radians per second.
 *
 * One number for both stages: `HeroCamera` integrates it into its own azimuth,
 * and the standalone viewer used by the scanned models takes radians per second
 * directly. Keeping them equal is what makes the hero turn at the same speed
 * whichever device is on it.
 */
const IDLE_SPIN = 0.14;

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
 * The one model that needs more room than the buds in the hero's portrait
 * column.
 *
 * `fitDist` is baked into each scan for the explorer's wide stage. The buds'
 * 150 mm fits the hero at 1.4, but the Huntsman Mini is 299 mm across before
 * its coiled cable is counted, and at 1.4 the ends of the case would sit on the
 * column's edge. 2.0 leaves the same kind of margin at the narrowest desktop
 * column, where the hero is tall and barely wider than the model; the panel
 * below keeps its own, much wider, 1.07.
 */
const HERO_DISTANCE_BY_ID: Record<string, number> = {
  "keyboard-compact": 2.0,
};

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

interface DragOrbit {
  azimuth: number;
  polar: number;
  spin: number;
  autoSpin: number;
  dragging: boolean;
  moved: number;
}

/**
 * The hero camera is not a stock orbit control: it needs to idle-rotate, take a
 * drag with momentum, and dolly backwards as the model explodes. Written by
 * hand so all three are one spring-driven system.
 */
function HeroCamera({
  explode,
  framing,
  reduced,
  interactedRef,
}: {
  explode: ExplodeTarget;
  framing: DeviceFraming;
  reduced: boolean;
  interactedRef: { current: boolean };
}) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);
  const aspect = size.width / Math.max(1, size.height);
  const dolly = useMemo(() => createSpringState(framing.assembled), []);

  const orbit = useRef<DragOrbit>({
    azimuth: 0.72,
    polar: 1.17,
    spin: 0,
    autoSpin: IDLE_SPIN,
    dragging: false,
    moved: 0,
  });

  useEffect(() => {
    if (reduced) orbit.current.autoSpin = 0;
  }, [reduced]);

  useEffect(() => {
    const el = gl.domElement;
    const pointer = { x: 0, y: 0, id: -1 };

    const onDown = (event: PointerEvent) => {
      orbit.current.dragging = true;
      orbit.current.moved = 0;
      // A fresh gesture: whatever happens next decides whether it was a drag.
      interactedRef.current = false;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.id = event.pointerId;
      el.setPointerCapture?.(event.pointerId);
    };

    const onMove = (event: PointerEvent) => {
      if (!orbit.current.dragging) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      orbit.current.moved += Math.abs(dx) + Math.abs(dy);
      orbit.current.azimuth -= dx * 0.0062;
      orbit.current.polar = clamp(orbit.current.polar + dy * 0.005, 0.34, Math.PI - 0.34);
      // Whichever way the hand went last is the way it keeps going.
      orbit.current.spin = -dx * 0.0016;
      if (orbit.current.moved > 6) interactedRef.current = true;
    };

    const onUp = (event: PointerEvent) => {
      orbit.current.dragging = false;
      el.releasePointerCapture?.(event.pointerId);
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, [gl, interactedRef]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const { current } = orbit;

    // Momentum, then the idle rotation, then the drag picks it back up.
    if (!current.dragging) {
      current.azimuth += current.spin;
      current.spin *= 0.94;
      if (Math.abs(current.spin) < 0.0002) current.spin = 0;
      current.azimuth += current.autoSpin * dt;
    }

    // Frame the assembled drive, then widen to the exploded sphere as it opens
    // so the outermost parts stay in shot through the whole scrub.
    const near = fitDistance(framing.assembled, HERO_FOV, aspect, HERO_MARGIN);
    const far = fitDistance(framing.exploded, HERO_FOV, aspect, HERO_MARGIN);
    const wanted = lerp(near, far, clamp(explode.current));
    const scrolling = wanted !== dolly.target;
    dolly.target = wanted;
    stepSpring(dolly, dolly.target, dt, SPRING.camera);

    const distance = dolly.value;
    const sinPolar = Math.sin(current.polar);
    camera.position.set(
      distance * sinPolar * Math.sin(current.azimuth),
      distance * Math.cos(current.polar),
      distance * sinPolar * Math.cos(current.azimuth),
    );
    camera.lookAt(0, 0, 0);

    // Keep asking for frames while the camera is actually moving: the idle
    // turn, a drag, the momentum after one, or the dolly following the scroll.
    // With reduced motion — where there is no idle turn — the hero draws once
    // and then stops until something touches it.
    if (
      current.dragging ||
      current.spin !== 0 ||
      current.autoSpin !== 0 ||
      scrolling ||
      !springSettled(dolly)
    ) {
      invalidate();
    }
  });

  return null;
}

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
}

export function HeroStage({
  device,
  explode,
  reduced,
  className,
  onSelectPart,
  variant = "hero",
}: HeroStageProps) {
  const isPanel = variant === "panel";
  const framing = useMemo(() => deviceFraming(device), [device]);
  const interacted = useRef(false);
  const start = HOME_DIRECTION.clone().multiplyScalar(
    fitDistance(framing.assembled, HERO_FOV, 1, HERO_MARGIN),
  );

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
    return (
      <div className="relative h-full w-full">
        {!isPanel && <div aria-hidden className="stage-glow stage-glow-hero" />}
        <MouseStage
          device={device}
          explode={explode}
          interactive={!isPanel}
          autoRotate={reduced ? 0 : IDLE_SPIN}
          distanceScale={
            isPanel
              ? PANEL_DISTANCE_SCALE
              : (HERO_DISTANCE_BY_ID[device.id] ?? HERO_DISTANCE_SCALE)
          }
          className={`${className ?? "canvas-frame"} relative z-10`}
          onSelectPart={onSelectPart}
        />
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      {!isPanel && <div aria-hidden className="stage-glow stage-glow-hero" />}
      <ViewerCanvas
      className={`${className ?? "canvas-frame"} relative z-10`}
      cameraPosition={[start.x, start.y, start.z]}
      fov={HERO_FOV}
      loadingLabel="Assembling the drive"
      // The hero stands in the page's black, with no floor plate and no contact
      // shadow: the stage's ground is a wide plane, and its edge reads as a
      // rectangle behind the drive. The model is lit from the environment, so
      // it still has an edge without one.
      ground={false}
      shadowResolution={128}
    >
      <HeroCamera
        explode={explode}
        framing={framing}
        reduced={reduced}
        interactedRef={interacted}
      />
      {/*
       * A thin cool rim from behind-left, added to the shared studio rig rather
       * than replacing it: a drive is the darkest thing on the page and this is
       * the light that keeps an edge on its casing. Both home-page stages, one
       * light, and it casts no shadow.
       */}
      <directionalLight position={[-9, 4.5, -8]} intensity={0.7} color="#b9cdff" />
      <DeviceModel
        device={device}
        target={explode}
        interactive={!isPanel}
        graphiteLift
        onSelectPart={(id) => {
          // A drag that ends on a part should rotate, not select it.
          if (isPanel) return;
          if (interacted.current) {
            interacted.current = false;
            return;
          }
          onSelectPart?.(id);
        }}
      />
      </ViewerCanvas>
    </div>
  );
}
