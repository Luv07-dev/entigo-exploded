import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { LogoLoader } from "@/components/LogoLoader";
import { CalloutChip, CalloutDot, CalloutLeader } from "@/three/PartCallout";
import { loadMouseModelData } from "@/lib/mouse-models";
import type { Device } from "@/lib/devices";
import { createSpringState, stepSpring } from "@/lib/motion";
import { EntigoMouseViewer, type MouseViewerModel } from "./viewer.js";
import { MOUSE_MODEL_META } from "./models-meta";

declare global {
  interface Window {
    EntigoMice?: Record<string, MouseViewerModel>;
  }
}

/** Groups that make up the outside of the mouse, hidden by the X-ray view. */
const CASING_GROUPS = new Set(["shell", "side", "top", "base", "buttons", "top buttons", "thumb buttons", "case", "keycaps", "cushions", "headband", "frame"]);

export interface MouseStageProps {
  device: Device;
  /** Explosion amount 0..1, as a number or a ref the page keeps current. */
  explode?: number | MutableRefObject<number>;
  selectedId?: string | null;
  hoveredId?: string | null;
  hiddenIds?: ReadonlySet<string>;
  removedIds?: ReadonlySet<string>;
  xray?: boolean;
  /** 1 swings the lid open on a model that has one; 0 shuts it. */
  open?: number;
  isolate?: boolean;
  interactive?: boolean;
  autoRotate?: number;
  /**
   * Multiplier on the camera distance the model asks for, so a host narrower
   * than the explorer's stage can sit further back. 1 is the scan's own fit.
   */
  distanceScale?: number;
  /** Keep the drawing buffer so the canvas can be read back as an image. */
  preserve?: boolean;
  className?: string;
  onHoverPart?: (id: string | null) => void;
  onSelectPart?: (id: string) => void;
  onPointerMissed?: () => void;
  onReady?: (canvas: HTMLCanvasElement) => void;
}

const EMPTY: ReadonlySet<string> = new Set();

/**
 * The explode spring for a scanned mouse.
 *
 * Softer than the drives' shared `SPRING.ui`, because the mouse viewer has no
 * per-part spring of its own: this one carries the whole motion, so it has to
 * take long enough to read — about half a second to 95%, with the viewer's own
 * per-part stagger running on top of it.
 */
const EXPLODE_SPRING = { stiffness: 110, damping: 22, mass: 1 };
const LID_SPRING = { stiffness: 70, damping: 15, mass: 1 };

/**
 * One scanned mouse, drawn by the standalone viewer in src/mouse. The viewer
 * owns its own WebGL2 context, which is released the moment this unmounts.
 */
export function MouseStage({
  device,
  explode = 0,
  selectedId = null,
  hoveredId = null,
  hiddenIds = EMPTY,
  removedIds = EMPTY,
  xray = false,
  open = 0,
  isolate = false,
  interactive = true,
  autoRotate = 0,
  distanceScale = 1,
  preserve = false,
  className,
  onHoverPart,
  onSelectPart,
  onPointerMissed,
  onReady,
}: MouseStageProps) {
  const file = device.model?.file;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<EntigoMouseViewer | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  // The callbacks change on every render of the page; the viewer keeps the
  // latest ones through a ref instead of being rebuilt.
  const handlers = useRef({ onHoverPart, onSelectPart, onPointerMissed, onReady });
  handlers.current = { onHoverPart, onSelectPart, onPointerMissed, onReady };

  const explodeRef = useRef(explode);
  explodeRef.current = explode;
  const openRef = useRef(open);
  openRef.current = open;

  /* ---- create the viewer, load the model ---- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !file) return;
    let cancelled = false;
    let viewer: EntigoMouseViewer | null = null;
    setReady(false);
    setFailed(null);

    (async () => {
      try {
        viewer = new EntigoMouseViewer(canvas, {
          autoRotate,
          pickable: interactive,
          preserve,
          shadow: true,
          distanceScale,
        });
        await loadMouseModelData(file);
        const model = window.EntigoMice?.[file];
        if (!model) throw new Error("model data missing");
        await viewer.load(model);
        if (cancelled) return;

        if (interactive) {
          viewer.onHover = (part) => handlers.current.onHoverPart?.(part ? `p${part.id}` : null);
          viewer.onSelect = (part) => {
            if (part) handlers.current.onSelectPart?.(`p${part.id}`);
            else handlers.current.onPointerMissed?.();
          };
        }
        viewerRef.current = viewer;
        viewer.setExplode(
          typeof explodeRef.current === "number" ? explodeRef.current : explodeRef.current.current,
        );
        viewer.setOpen(openRef.current);
        viewer.render();
        setReady(true);
        handlers.current.onReady?.(canvas);
      } catch (error) {
        if (!cancelled) setFailed(error instanceof Error ? error.message : "could not draw the model");
      }
    })();

    return () => {
      cancelled = true;
      viewerRef.current = null;
      // The context goes with the canvas element; losing it explicitly would
      // hand the next viewer on the same element a dead one.
      viewer?.destroy();
    };
  }, [file, autoRotate, interactive, preserve, distanceScale]);

  /*
   * Explosion, integrated as a spring rather than a lerp. The drive opens over
   * half a second under its own momentum; the mouse used to snap open in three
   * or four frames, which read as a glitch next to it.
   */
  useEffect(() => {
    if (!ready) return;
    const spring = createSpringState(viewerRef.current?.explode ?? 0);
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 15);
      last = now;
      const viewer = viewerRef.current;
      if (viewer) {
        const source = explodeRef.current;
        const target = typeof source === "number" ? source : source.current;
        stepSpring(spring, target, dt, EXPLODE_SPRING);
        const settled =
          Math.abs(target - spring.value) < 0.0004 && Math.abs(spring.velocity) < 0.0004;
        if (settled) {
          spring.value = target;
          spring.velocity = 0;
        }
        viewer.setExplode(spring.value);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

  /* The lid swings on its own, slower spring: it is a hinge, not an explosion. */
  useEffect(() => {
    if (!ready) return;
    const spring = createSpringState(0);
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 15);
      last = now;
      const viewer = viewerRef.current;
      if (viewer) {
        const target = openRef.current;
        stepSpring(spring, target, dt, LID_SPRING);
        if (Math.abs(target - spring.value) < 0.0004 && Math.abs(spring.velocity) < 0.0004) {
          spring.value = target;
          spring.velocity = 0;
        }
        viewer.setOpen(spring.value);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

  /* Opening the lid turns the camera to the side the lid does not hide. */
  const camBeforeOpen = useRef<[number, number] | null>(null);
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer) return;
    const view = viewer.openCfg?.view;
    if (!view) return;
    if (open > 0.5) {
      if (!camBeforeOpen.current) camBeforeOpen.current = [viewer.yaw, viewer.pitch];
      viewer.animateView(view[0], view[1], null, 1100);
    } else if (camBeforeOpen.current) {
      const [y, p] = camBeforeOpen.current;
      camBeforeOpen.current = null;
      viewer.animateView(y, p, null, 1100);
    }
  }, [open, ready]);

  /* ---- visibility, selection, hover ---- */
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer || !file) return;
    const meta = MOUSE_MODEL_META[file];
    const selectedIndex = selectedId ? Number(selectedId.slice(1)) : -1;

    if (isolate && selectedIndex >= 0) {
      viewer.isolate(selectedIndex);
    } else {
      viewer.showAll();
      meta.parts.forEach((part, index) => {
        const id = `p${index}`;
        const hide =
          hiddenIds.has(id) || removedIds.has(id) || (xray && CASING_GROUPS.has(part.group));
        if (hide) viewer.setHiddenById(index, true);
      });
    }
    viewer.setSelected(selectedIndex);
  }, [ready, file, selectedId, isolate, xray, hiddenIds, removedIds]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer) return;
    viewer.setHover(hoveredId ? Number(hoveredId.slice(1)) : -1);
  }, [ready, hoveredId]);

  /*
   * The label on the selected part. The drive flies a camera to the part and
   * pins a plate on it; the mouse keeps the view the visitor set and pins the
   * same plate, so clicking a part names it instead of silently opening a
   * panel on the right.
   */
  const callout = useMemo(() => {
    if (!selectedId || !selectedId.startsWith("p")) return null;
    // A label over a part that was just taken off the model would point at
    // nothing, so it goes with the part.
    if (hiddenIds.has(selectedId) || removedIds.has(selectedId)) return null;
    const index = Number(selectedId.slice(1));
    const part = device.parts.find((candidate) => candidate.id === selectedId);
    if (!Number.isInteger(index) || index < 0 || !part) return null;
    return { index, name: part.name, spec: part.spec };
  }, [device, selectedId, hiddenIds, removedIds]);

  const calloutRef = useRef<HTMLDivElement | null>(null);

  /* ---- keep the label on its part while the camera moves ---- */
  useEffect(() => {
    if (!ready || !callout) return;
    let raf = 0;
    const tick = () => {
      const viewer = viewerRef.current;
      const label = calloutRef.current;
      if (viewer && label) {
        const point = viewer.projectPart(callout.index);
        if (point) {
          const width = viewer.canvas.clientWidth;
          // Above the part, unless there is no room up there.
          const below = point.y < 104;
          label.style.left = `${Math.min(Math.max(point.x, 72), Math.max(72, width - 72))}px`;
          label.style.top = `${point.y}px`;
          label.style.transform = below ? "translate(-50%, 0)" : "translate(-50%, -100%)";
          label.style.flexDirection = below ? "column-reverse" : "column";
          label.style.opacity = "1";
        } else {
          label.style.opacity = "0";
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, callout]);

  if (!file) return null;

  return (
    <div className={className ?? "canvas-frame"} style={{ position: "relative" }}>
      <canvas
        ref={canvasRef}
        aria-label={`${device.name}, 3D model`}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          display: "block",
          touchAction: "none",
          cursor: interactive ? "grab" : "default",
          opacity: ready ? 1 : 0,
          transition: "opacity 200ms linear",
        }}
      />
      {callout && (
        <div
          key={callout.index}
          ref={calloutRef}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 z-20 flex flex-col items-center"
          style={{ opacity: 0, transition: "opacity 160ms linear" }}
        >
          <CalloutChip name={callout.name} spec={callout.spec} />
          <CalloutLeader height={24} />
          <CalloutDot />
        </div>
      )}
      {!ready && !failed && (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          <LogoLoader size={interactive ? 48 : 28} label="Loading model" color="#ffffff" />
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6 text-center">
          <p className="body-quiet max-w-xs text-xs">
            The 3D view could not start in this browser ({failed}). Turn on hardware
            acceleration or try Chrome or Edge.
          </p>
        </div>
      )}
    </div>
  );
}
