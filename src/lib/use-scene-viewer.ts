import { useEffect, useRef, useCallback, useState } from "react";
import { SceneViewer } from "@/lib/scene-viewer";
import type { Device } from "@/lib/devices";
import type { ViewMode } from "@/lib/scene";

export interface UseSceneViewerReturn {
  viewer: SceneViewer | null;
  device: Device | null;
  explode: number;
  mode: ViewMode | null;
  selectedPartId: string | null;
  hoverPartId: string | null;
  teardownActive: boolean;
  teardownIndex: number;
  loading: boolean;
  error: string | null;
  loadDevice: (device: Device) => void;
  setExplode: (value: number) => void;
  setMode: (mode: ViewMode) => void;
  toggleMode: () => ViewMode | null;
  selectPart: (id: string | null) => void;
  hoverPart: (id: string | null) => void;
  focusPart: (id: string) => void;
  startTeardownForward: () => void;
  startTeardownBackward: () => void;
  stopTeardown: () => void;
  unmount: () => void;
}

export function useSceneViewer(
  containerRef: React.RefObject<HTMLElement | null>,
): UseSceneViewerReturn {
  const viewerRef = useRef<SceneViewer | null>(null);
  const [state, setState] = useState<UseSceneViewerReturn>({
    viewer: null,
    device: null,
    explode: 0,
    mode: null,
    selectedPartId: null,
    hoverPartId: null,
    teardownActive: false,
    teardownIndex: 0,
    loading: true,
    error: null,
    loadDevice: () => {},
    setExplode: () => {},
    setMode: () => {},
    toggleMode: () => null,
    selectPart: () => {},
    hoverPart: () => {},
    focusPart: () => {},
    startTeardownForward: () => {},
    startTeardownBackward: () => {},
    stopTeardown: () => {},
    unmount: () => {},
  });

  useEffect(() => {
    if (!containerRef.current) return;
    const viewer = new SceneViewer({
      onResize: () => setState((s) => ({ ...s })),
      onContextLost: () => setState((s) => ({ ...s, error: "WebGL context lost" })),
    });
    viewer.mount(containerRef.current);
    viewerRef.current = viewer;

    setState((s) => ({
      ...s,
      viewer,
      loading: false,
      error: null,
      loadDevice: (device: Device) => {
        viewer.loadDevice(device);
        setState((ss) => ({
          ...ss,
          device,
          explode: 0,
          mode: "normal",
          selectedPartId: null,
          hoverPartId: null,
          teardownActive: false,
          teardownIndex: 0,
        }));
      },
      setExplode: (value: number) => {
        viewer.setExplodeFromValue(value);
        setState((ss) => ({ ...ss, explode: value }));
      },
      setMode: (mode: ViewMode) => {
        viewer.setModeView(mode);
        setState((ss) => ({ ...ss, mode }));
      },
      toggleMode: () => {
        const m = viewer.toggleModeView();
        setState((ss) => ({ ...ss, mode: m ?? ss.mode }));
        return m;
      },
      selectPart: (id: string | null) => {
        viewer.setSelectedPartId(id);
        setState((ss) => ({ ...ss, selectedPartId: id }));
      },
      hoverPart: (id: string | null) => {
        viewer.setHoverPartId(id);
        setState((ss) => ({ ...ss, hoverPartId: id }));
      },
      focusPart: (id: string) => {
        viewer.focusOnPart(id);
      },
      startTeardownForward: () => {
        viewer.startTeardownForward();
        setState((ss) => ({
          ...ss,
          teardownActive: true,
          teardownIndex: ss.device?.parts.length
            ? Math.min(ss.teardownIndex + 1, ss.device.parts.length)
            : 0,
        }));
      },
      startTeardownBackward: () => {
        viewer.startTeardownBackward();
        setState((ss) => ({
          ...ss,
          teardownActive: true,
          teardownIndex: Math.max(0, ss.teardownIndex - 1),
        }));
      },
      stopTeardown: () => {
        viewer.stopTeardown();
        setState((ss) => ({
          ...ss,
          teardownActive: false,
          teardownIndex: 0,
          explode: 0,
          mode: "normal",
        }));
      },
      unmount: () => {
        viewer.unmount();
        setState({
          viewer: null,
          device: null,
          explode: 0,
          mode: null,
          selectedPartId: null,
          hoverPartId: null,
          teardownActive: false,
          teardownIndex: 0,
          loading: true,
          error: null,
          loadDevice: () => {},
          setExplode: () => {},
          setMode: () => {},
          toggleMode: () => null,
          selectPart: () => {},
          hoverPart: () => {},
          focusPart: () => {},
          startTeardownForward: () => {},
          startTeardownBackward: () => {},
          stopTeardown: () => {},
          unmount: () => {},
        });
      },
    }));

    return () => {
      viewer.unmount();
      viewerRef.current = null;
    };
  }, [containerRef]);

  return state;
}
