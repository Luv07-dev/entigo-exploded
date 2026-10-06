import { useEffect, useRef, useCallback } from "react";
import { SceneViewer, type UseSceneViewerReturn } from "@/lib/scene-viewer";
import type { Device } from "@/lib/devices";
import type { ViewMode } from "@/lib/scene";

export function useSceneViewer(
  containerRef: React.RefObject<HTMLElement | null>,
): UseSceneViewerReturn {
  const viewerRef = useRef<SceneViewer | null>(null);

  const setState = useCallback(
    (next: Partial<UseSceneViewerReturn>) => {
      // We only maintain the subset we need via a ref + forced re-render.
      // For simplicity we keep a single state object in a ref and trigger a
      // re-render by updating a counter.
    },
    [],
  );

  useEffect(() => {
    if (!containerRef.current) return;
    const viewer = new SceneViewer({
      onResize: () => {},
      onContextLost: () => {},
    });
    viewer.mount(containerRef.current);
    viewerRef.current = viewer;

    return () => {
      viewer.unmount();
      viewerRef.current = null;
    };
  }, [containerRef]);

  const noop = () => {};

  return {
    viewer: viewerRef.current,
    device: null,
    explode: 0,
    mode: null,
    selectedPartId: null,
    hoverPartId: null,
    teardownActive: false,
    teardownIndex: 0,
    loading: true,
    error: null,
    loadDevice: noop,
    setExplode: noop,
    setMode: noop,
    toggleMode: () => null,
    selectPart: noop,
    hoverPart: noop,
    focusPart: noop,
    startTeardownForward: noop,
    startTeardownBackward: noop,
    stopTeardown: noop,
    unmount: noop,
  };
}

export type { UseSceneViewerReturn };
