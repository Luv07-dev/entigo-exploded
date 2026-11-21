import { useEffect, useMemo, useRef, useState } from "react";
import { LogoLoader } from "@/components/LogoLoader";
import { useThree } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import { CardStage } from "./CardStage";
import { DeviceModel } from "./DeviceModel";
import { ViewerCanvas, type CaptureRequest } from "./ViewerCanvas";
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
 * Room for every device the library can put on a shelf, and then some: the
 * shelf is thirteen drives, four mice, two keyboards and three earbud sets, plus
 * a pair of panel keys for the home page, so a bound below that re-photographed
 * the first card the moment the last one was captured, and every scroll back up
 * the page paid for a canvas, a scene build and a board's worth of texture work
 * all over again. The pictures are compressed object URLs, so holding the whole
 * shelf costs a few megabytes and saves seconds of stutter.
 */
const MAX_STILLS = 32;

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

/* -------------------------------------------------------------------------- */
/*  Library card still                                                        */
/* -------------------------------------------------------------------------- */

export /** The picture itself: a plain image, drawn by the browser, costing nothing. */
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
            reduced={false}
            capture={capture}
            className="canvas-frame canvas-frame-plain"
          />
        ) : null}

        {/* The loader is always mounted and hides itself, so a capture that
            finishes a moment after it appeared cannot make it flicker. */}
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <LogoLoader
            size={28}
            label={label}
            color="#ffffff"
            active={!url && !(capture && granted)}
          />
        </div>
      </div>
    </div>
  );
}


// The panel holds the drive open at a third of the way out, from the hero's own
// viewing angle, so it reads as the hero a moment later rather than a different
// object. Shadowless and at 1.5, like every other preview.
//
// The diagram framing is deliberately tighter: the measured panel needs the
// drive to fill about 70% of its own width, where the decorative panel wanted a
// loose margin so it did not compete with the headline. `aspect` is only the
// starting guess — the rig below re-fits against the canvas the card actually
// got, so the drive is never cropped in a narrow column.
interface PanelFrame {
  fov: number;
  margin: number;
  aspect: number;
  explode: number;
  azimuth: number;
  polar: number;
  /** Which bounds the camera fits: the spread parts, or the assembled body. */
  fit: "exploded" | "assembled";
}

const PANEL: PanelFrame = {
  fov: FRAMING.hero.fov,
  margin: FRAMING.hero.margin,
  aspect: 1.2,
  explode: 0.34,
  azimuth: 0.72,
  polar: 1.17,
  fit: "exploded",
};

// A 1.12 fit margin puts the exploded drive at about 70% of the 560 × 520
// plate: tight enough to read, with the cap clear of the edge.
const DIAGRAM: PanelFrame = {
  ...PANEL,
  explode: 0.16,
  margin: 1.02,
  aspect: 560 / 520,
  fit: "assembled",
};

/**
 * How big the object is in the panel.
 *
 * Fitting the exploded bounds is right for the decoration panel, where the
 * parts are meant to read as spread. In the measured diagram it made a phone
 * a speck: a hundred and thirty parts thrown a few centimetres apart describe
 * a sphere several times the phone's own size, and fitting that sphere leaves
 * the phone tiny in the middle of a large black plate. The diagram frames the
 * assembled body instead, with a little room added for the explode.
 */
function panelRadius(device: Device, frame: PanelFrame): number {
  const framing = deviceFraming(device);
  if (frame.fit === "assembled") return framing.assembled * (1 + 0.45 * frame.explode);
  return lerp(framing.assembled, framing.exploded, frame.explode);
}

function panelDistance(device: Device, frame: PanelFrame): number {
  return fitDistance(panelRadius(device, frame), frame.fov, frame.aspect, frame.margin);
}

/**
 * Places the panel's camera once, at the centre of the canvas it was given.
 * The distance is re-solved when the container is measured, because fitting a
 * wide drive into a narrow column is exactly the case a fixed aspect gets
 * wrong — it either crops the cap or leaves it as a speck.
 */
function PanelRig({ device, frame }: { device: Device; frame: PanelFrame }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const aspect = Math.max(0.4, size.width / Math.max(1, size.height));
  const distance = useMemo(
    () => fitDistance(panelRadius(device, frame), frame.fov, aspect, frame.margin),
    [device, frame, aspect],
  );

  useEffect(() => {
    const sinPolar = Math.sin(frame.polar);
    camera.position.set(
      distance * sinPolar * Math.sin(frame.azimuth),
      distance * Math.cos(frame.polar),
      distance * sinPolar * Math.cos(frame.azimuth),
    );
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [camera, distance, frame, invalidate]);

  return null;
}

function PanelCapture({
  device,
  frame,
  capture,
}: {
  device: Device;
  frame: PanelFrame;
  capture: CaptureRequest;
}) {
  const explode = useRef(frame.explode);
  const start = useMemo(() => {
    const distance = panelDistance(device, frame);
    const sinPolar = Math.sin(frame.polar);
    return [
      distance * sinPolar * Math.sin(frame.azimuth),
      distance * Math.cos(frame.polar),
      distance * sinPolar * Math.cos(frame.azimuth),
    ] as [number, number, number];
  }, [device, frame]);

  return (
    <ViewerCanvas
      className="canvas-frame canvas-frame-plain"
      showLoading={false}
      ground={false}
      cameraPosition={start}
      fov={frame.fov}
      maxDpr={1.5}
      envResolution={128}
      shadowResolution={128}
      shadows={false}
      capture={capture}
    >
      <PanelRig device={device} frame={frame} />
      <DeviceModel device={device} target={explode} interactive={false} snap />
    </ViewerCanvas>
  );
}

/**
 * A live, non-interactive panel for the measured view.
 *
 * The photographed still is right for a shelf of cards, but this panel is one
 * device below the fold with nothing competing for the screen, and a capture
 * that never returned left the whole right column black. Drawing it directly
 * removes that failure mode: if the model loads, the panel shows it.
 */
export function PanelStage({ device }: { device: Device }) {
  const frame = DIAGRAM;
  const explode = useRef(frame.explode);
  const distance = useMemo(() => panelDistance(device, frame), [device, frame]);
  const sinPolar = Math.sin(frame.polar);
  const start = useMemo(
    () =>
      [
        distance * sinPolar * Math.sin(frame.azimuth),
        distance * Math.cos(frame.polar),
        distance * sinPolar * Math.cos(frame.azimuth),
      ] as [number, number, number],
    [distance, sinPolar, frame],
  );

  return (
    <ViewerCanvas
      className="canvas-frame canvas-frame-plain"
      loadingLabel="Loading the teardown"
      ground={false}
      cameraPosition={start}
      fov={frame.fov}
      maxDpr={1.5}
      envResolution={128}
      shadowResolution={128}
      shadows={false}
    >
      <PanelRig device={device} frame={frame} />
      <DeviceModel device={device} target={explode} interactive={false} snap />
    </ViewerCanvas>
  );
}

/**
 * A photographed panel. `variant="diagram"` is the measured view on the home
 * page: the same model and studio, framed tightly enough to carry dimension
 * lines, cached separately from the loose decorative panel.
 */
export function PanelStill({
  device,
  label,
  variant = "panel",
}: {
  device: Device;
  label: string;
  variant?: "panel" | "diagram";
}) {
  const frame = variant === "diagram" ? DIAGRAM : PANEL;
  // v2: the diagram's framing changed, so a still captured under the old one
  // would keep the old (too small) picture forever.
  const { url, capture, hostRef, granted } = useStill(`panel:v2:${variant}:${device.id}`);

  return (
    <div ref={hostRef} className="relative h-full w-full">
      {url ? (
        <StillImage url={url} />
      ) : capture && granted ? (
        <PanelCapture device={device} frame={frame} capture={capture} />
      ) : null}

      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <LogoLoader
          size={32}
          label={label}
          color="#ffffff"
          active={!url && !(capture && granted)}
        />
      </div>
    </div>
  );
}
