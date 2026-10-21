import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { LogoLoader } from "@/components/LogoLoader";
import { loadMouseModelData } from "@/lib/mouse-models";
import type { Device } from "@/lib/devices";
import { EntigoMouseViewer, type MouseViewerModel } from "./viewer.js";
import { MOUSE_MODEL_META } from "./models-meta";

declare global {
  interface Window {
    EntigoMice?: Record<string, MouseViewerModel>;
  }
}

/** Groups that make up the outside of the mouse, hidden by the X-ray view. */
const CASING_GROUPS = new Set(["shell", "side", "top", "base", "buttons", "top buttons", "thumb buttons"]);

export interface MouseStageProps {
  device: Device;
  /** Explosion amount 0..1, as a number or a ref the page keeps current. */
  explode?: number | MutableRefObject<number>;
  selectedId?: string | null;
  hoveredId?: string | null;
  hiddenIds?: ReadonlySet<string>;
  removedIds?: ReadonlySet<string>;
  xray?: boolean;
  isolate?: boolean;
  /** Bumps when the page wants the camera to settle back on the part. */
  focusNonce?: number;
  interactive?: boolean;
  autoRotate?: number;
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
  isolate = false,
  focusNonce = 0,
  interactive = true,
  autoRotate = 0,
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
  }, [file, autoRotate, interactive, preserve]);

  /* ---- explosion: follow the value, eased, one frame at a time ---- */
  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    let shown = viewerRef.current?.explode ?? 0;
    const tick = () => {
      const viewer = viewerRef.current;
      if (viewer) {
        const source = explodeRef.current;
        const target = typeof source === "number" ? source : source.current;
        if (Math.abs(target - shown) > 0.0005) {
          shown += (target - shown) * 0.2;
          if (Math.abs(target - shown) < 0.0008) shown = target;
          viewer.setExplode(shown);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready]);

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

  /* ---- settle the camera when the page asks ---- */
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!ready || !viewer || focusNonce === 0 || !file) return;
    const home = MOUSE_MODEL_META[file].view;
    viewer.animateView(home[0], home[1], null, 700);
  }, [ready, focusNonce, file]);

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
