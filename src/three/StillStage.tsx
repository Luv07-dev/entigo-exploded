import { useEffect, useMemo, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import { CardStage } from "./CardStage";
import { DeviceModel } from "./DeviceModel";
import { ViewerCanvas, ViewerPlaceholder, type CaptureRequest } from "./ViewerCanvas";
import { FRAMING, deviceFraming, fitDistance } from "./framing";
import { EXCLUSIVE_SLOT_LIMIT, useCanvasSlot } from "@/lib/use-canvas-slot";
import { lerp } from "@/lib/motion";
import type { Device } from "@/lib/devices";

/* -------------------------------------------------------------------------- */
/*  The shelf's still images                                                  */
/* -------------------------------------------------------------------------- */

/**
 * A card on the library page shows a photograph of the model, not the model.
 *
 * Live 3D in every card is what made the page freeze: each one built its own
 * geometry, baked its own environment and held its own WebGL context, and a
 * shelf you scroll past needs the models to be created and thrown away faster
 * than a browser will do it. So each device is drawn once, exactly once, by the
 * same canvas that would have run it live — and the picture that comes out is
 * kept, because it never changes.
 *
 * The captures are strictly one at a time (see `EXCLUSIVE_SLOT_LIMIT`) and only
 * when the card is near the viewport, so a page with nineteen cards builds one
 * model at a time, on demand, and then never again.
 */
const STILLS = new Map<string, string>();
const STILL_ORDER: string[] = [];

/**
 * Room for every device the library can put on a shelf, and a little more: the
 * shelf is thirteen drives and six mice, so a bound below that re-photographed
 * the first card the moment the last one was captured, and every scroll back up
 * the page paid for a canvas, a scene build and a board's worth of texture work
 * all over again. The pictures are compressed object URLs, so holding the whole
 * shelf costs a few megabytes and saves seconds of stutter.
 */
const MAX_STILLS = 24;

function recallStill(key: string): string | null {
  return STILLS.get(key) ?? null;
}

function rememberStill(key: string, url: string) {
  const existing = STILLS.get(key);
  if (existing === url) return;
  if (existing) {
    STILLS.delete(key);
    const at = STILL_ORDER.indexOf(key);
    if (at !== -1) STILL_ORDER.splice(at, 1);
    URL.revokeObjectURL(existing);
  }

  STILLS.set(key, url);
  STILL_ORDER.push(key);
  // A card that scrolls away and comes back is re-photographed rather than
  // keeping every drive it has ever shown decoded in memory for the session.
  while (STILL_ORDER.length > MAX_STILLS) {
    const oldest = STILL_ORDER.shift();
    if (!oldest) break;
    const old = STILLS.get(oldest);
    if (old) URL.revokeObjectURL(old);
    STILLS.delete(oldest);
  }
}

/**
 * Holds the still for one slot on the page: the picture if it already exists,
 * otherwise a short-lived canvas that takes it and is then thrown away.
 *
 * Until the picture exists — and only while the card is on screen — this asks
 * the page-wide pool for the single capture slot. When it is granted the real
 * stage is mounted with `capture` set, draws a handful of frames, hands back a
 * PNG and unmounts, which is what disposes the renderer and the context.
 */
function useStill(key: string) {
  const [url, setUrl] = useState<string | null>(() => recallStill(key));
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const slot = useCanvasSlot({
    limit: EXCLUSIVE_SLOT_LIMIT,
    margin: "240px",
    enabled: url === null,
  });

  const capture = useMemo<CaptureRequest | undefined>(() => {
    if (url !== null) return undefined;
    return {
      frames: 4,
      onCaptured: (captured: string) => {
        rememberStill(key, captured);
        if (mounted.current) setUrl(recallStill(key) ?? captured);
      },
    };
  }, [key, url]);

  return { url, capture, hostRef: slot.hostRef, granted: slot.granted };
}

/** The picture itself: a plain image, drawn by the browser, costing nothing. */
function StillImage({ url, className }: { url: string; className?: string }) {
  return (
    <img
      src={url}
      alt=""
      aria-hidden
      draggable={false}
      className={className ?? "h-full w-full object-contain"}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*  Library card still                                                        */
/* -------------------------------------------------------------------------- */

export function CardStill({ device, label }: { device: Device; label: string }) {
  const { url, capture, hostRef, granted } = useStill(`card:${device.id}`);

  return (
    /* The studio plate is part of the still, not of the canvas that takes it:
       the plate is then painted from the moment the card mounts, the capture
       canvas draws nothing but the model on top of it, and a hover does not
       swap one background for another. */
    <div className="canvas-frame">
      <div ref={hostRef} className="relative h-full w-full">
        {url ? (
          <StillImage url={url} />
        ) : capture && granted ? (
          <CardStage
            device={device}
            hovered={false}
            reduced={false}
            capture={capture}
            className="canvas-frame canvas-frame-plain"
          />
        ) : (
          <ViewerPlaceholder label={label} />
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Home page panel still                                                     */
/* -------------------------------------------------------------------------- */

// The panel holds the drive open at a third of the way out, from the hero's own
// viewing angle, so it reads as the hero a moment later rather than a different
// object. Shadowless and at 1.5, like every other preview.
const PANEL = { fov: FRAMING.hero.fov, margin: FRAMING.hero.margin, aspect: 1.2 };
const PANEL_EXPLODE = 0.34;
const PANEL_AZIMUTH = 0.72;
const PANEL_POLAR = 1.17;

function panelDistance(device: Device): number {
  const framing = deviceFraming(device);
  const radius = lerp(framing.assembled, framing.exploded, PANEL_EXPLODE);
  return fitDistance(radius, PANEL.fov, PANEL.aspect, PANEL.margin);
}

/** Places the panel's camera once. Nothing here moves, so nothing re-renders. */
function PanelRig({ distance }: { distance: number }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const sinPolar = Math.sin(PANEL_POLAR);
    camera.position.set(
      distance * sinPolar * Math.sin(PANEL_AZIMUTH),
      distance * Math.cos(PANEL_POLAR),
      distance * sinPolar * Math.cos(PANEL_AZIMUTH),
    );
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [camera, distance, invalidate]);

  return null;
}

function PanelCapture({ device, capture }: { device: Device; capture: CaptureRequest }) {
  const distance = useMemo(() => panelDistance(device), [device]);
  const explode = useRef(PANEL_EXPLODE);
  const start = useMemo(() => {
    const sinPolar = Math.sin(PANEL_POLAR);
    return [
      distance * sinPolar * Math.sin(PANEL_AZIMUTH),
      distance * Math.cos(PANEL_POLAR),
      distance * sinPolar * Math.cos(PANEL_AZIMUTH),
    ] as [number, number, number];
  }, [distance]);

  return (
    <ViewerCanvas
      className="canvas-frame canvas-frame-plain"
      cameraPosition={start}
      fov={PANEL.fov}
      maxDpr={1.5}
      envResolution={128}
      shadowResolution={128}
      shadows={false}
      capture={capture}
    >
      <PanelRig distance={distance} />
      <DeviceModel device={device} target={explode} interactive={false} snap />
    </ViewerCanvas>
  );
}

export function PanelStill({ device, label }: { device: Device; label: string }) {
  const { url, capture, hostRef, granted } = useStill(`panel:${device.id}`);

  return (
    <div ref={hostRef} className="relative h-full w-full">
      {url ? (
        <StillImage url={url} />
      ) : capture && granted ? (
        <PanelCapture device={device} capture={capture} />
      ) : (
        <ViewerPlaceholder label={label} />
      )}
    </div>
  );
}
