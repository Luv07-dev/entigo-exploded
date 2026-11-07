import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { DeviceModel, type ExplodeTarget } from "./DeviceModel";
import { ViewerCanvas } from "./ViewerCanvas";
import {
  FRAMING,
  HOME_DIRECTION,
  deviceFraming,
  fitDistance,
  type DeviceFraming,
} from "./framing";
import type { Device } from "@/lib/devices";
import { SPRING, clamp, createSpringState, lerp, springSettled, stepSpring } from "@/lib/motion";
import { HERO_VIEW, IDLE_SPIN, type StageView } from "./hero-shared";

// The margin is deliberately loose — a hero that fits edge to edge reads as a
// test render — but this rig is framed tighter than the explorer so the drive
// fills most of its column rather than floating in the middle of it.
const { fov: HERO_FOV, margin: HERO_MARGIN } = FRAMING.hero;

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
  viewRef,
}: {
  explode: ExplodeTarget;
  framing: DeviceFraming;
  reduced: boolean;
  interactedRef: { current: boolean };
  viewRef?: MutableRefObject<StageView>;
}) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);
  const aspect = size.width / Math.max(1, size.height);
  const dolly = useMemo(() => createSpringState(framing.assembled), []);

  const orbit = useRef<DragOrbit>({
    azimuth: HERO_VIEW.yaw,
    polar: Math.PI / 2 - HERO_VIEW.pitch,
    spin: 0,
    autoSpin: IDLE_SPIN,
    dragging: false,
    moved: 0,
  });
  // A new stage must not publish its default angle over the outgoing stage's
  // before it has read it. The first frame waits, the effect copies the shared
  // view, and only then does this camera start writing back.
  const published = useRef(false);

  useEffect(() => {
    if (reduced) orbit.current.autoSpin = 0;
  }, [reduced]);

  useEffect(() => {
    if (viewRef) {
      orbit.current.azimuth = viewRef.current.yaw;
      orbit.current.polar = Math.PI / 2 - viewRef.current.pitch;
    }
    published.current = true;
  }, [viewRef]);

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

    // Publish the angle so a stage mounting beside this one can start from it.
    if (viewRef && published.current) {
      viewRef.current.yaw = current.azimuth;
      viewRef.current.pitch = Math.PI / 2 - current.polar;
    }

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

export interface HeroProceduralStageProps {
  device: Device;
  explode: ExplodeTarget;
  reduced: boolean;
  className?: string;
  onSelectPart?: (id: string) => void;
  isPanel: boolean;
  viewRef?: MutableRefObject<StageView>;
  onReady?: () => void;
}

/**
 * The hand-authored branch of the hero: R3F, the studio, and every procedural
 * part builder. It is loaded on demand so a visitor whose first device is a
 * scanned one never downloads it before seeing the object.
 */
export default function HeroProceduralStage({
  device,
  explode,
  reduced,
  className,
  onSelectPart,
  isPanel,
  viewRef,
  onReady,
}: HeroProceduralStageProps) {
  const framing = useMemo(() => deviceFraming(device), [device]);
  const interacted = useRef(false);
  const start = HOME_DIRECTION.clone().multiplyScalar(
    fitDistance(framing.assembled, HERO_FOV, 1, HERO_MARGIN),
  );

  return (
    <div className="relative h-full w-full">
      <ViewerCanvas
        className={`${className ?? "canvas-frame"} relative z-10`}
        cameraPosition={[start.x, start.y, start.z]}
        fov={HERO_FOV}
        loadingLabel="Assembling the drive"
        // The 3D stage keeps its ground off: a wide three.js plane ends in a
        // rectangle behind the drive. The page paints the CSS plinth and the
        // light pool behind the canvas instead, so there is a floor without a
        // visible plane edge. The model is lit from the environment, so it
        // still has an edge without a contact shadow.
        ground={false}
        shadowResolution={128}
        onReady={onReady}
      >
        <HeroCamera
          explode={explode}
          framing={framing}
          reduced={reduced}
          interactedRef={interacted}
          viewRef={viewRef}
        />
        {/*
         * A thin cool rim from behind-left, added to the shared studio rig
         * rather than replacing it: a drive is the darkest thing on the page
         * and this is the light that keeps an edge on its casing. Both
         * home-page stages, one light, and it casts no shadow.
         */}
        <directionalLight position={[-9, 4.5, -8]} intensity={0.7} color="#b9cdff" />
        <DeviceModel
          device={device}
          target={explode}
          interactive={!isPanel}
          // A graphite watch is meant to be black on the page. The lift that
          // keeps a phone's casing legible turns its rubber and anodizing grey.
          graphiteLift={device.category !== "smartwatch"}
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
