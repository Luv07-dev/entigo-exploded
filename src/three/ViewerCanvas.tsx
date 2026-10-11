import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Plane,
  SRGBColorSpace,
  Vector3,
} from "three";
import { MODEL_SCALE } from "./framing";

/* -------------------------------------------------------------------------- */
/*  WebGL capability                                                          */
/* -------------------------------------------------------------------------- */

export function detectWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    return Boolean(context);
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/*  Error boundary for the canvas                                             */
/* -------------------------------------------------------------------------- */

class CanvasErrorBoundary extends Component<
  {
    children: ReactNode;
    renderFallback: (message: string) => ReactNode;
    onError?: (message: string) => void;
  },
  { message: string | null }
> {
  state = { message: null as string | null };

  static getDerivedStateFromError(error: unknown) {
    return { message: error instanceof Error ? error.message : "Unknown WebGL error" };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[entigo] 3D scene failed", error, info.componentStack);
    this.props.onError?.(error.message);
  }

  render() {
    if (this.state.message) return this.props.renderFallback(this.state.message);
    return this.props.children;
  }
}

/* -------------------------------------------------------------------------- */
/*  Environment + lights                                                      */
/* -------------------------------------------------------------------------- */

/**
 * The metal shell only looks like metal if it has something to reflect, so a
 * small procedural studio is baked into a cube render target. No HDRI fetch,
 * no network dependency, and it keeps the scene fully offline.
 */
export function StudioEnvironment({ resolution = 256 }: { resolution?: number }) {
  return (
    <Environment resolution={resolution} frames={1}>
      <color attach="background" args={["#0a0a0c"]} />
      {/* Big soft overhead panel: the key reflection. */}
      <Lightformer
        form="rect"
        intensity={4.2}
        position={[0, 7, -6]}
        scale={[16, 12, 1]}
        target={[0, 0, 0]}
      />
      {/* Cool rim from the left. */}
      <Lightformer
        form="rect"
        intensity={2.1}
        position={[-9, 2, 5]}
        scale={[9, 9, 1]}
        color="#c3d4f5"
        target={[0, 0, 0]}
      />
      {/* Warm-ish fill from the right, much dimmer. */}
      <Lightformer
        form="rect"
        intensity={1.2}
        position={[10, -1, 4]}
        scale={[9, 9, 1]}
        color="#e6e9f0"
        target={[0, 0, 0]}
      />
      {/* Narrow strip behind the model: draws the highlight along the shell. */}
      <Lightformer
        form="rect"
        intensity={3}
        position={[0, 0, -11]}
        scale={[1.6, 8, 1]}
        color="#ffffff"
        target={[0, 0, 0]}
      />
      {/* Dim bounce from below so the underside is not pure black. */}
      <Lightformer
        form="ring"
        intensity={0.9}
        position={[0, -6, 1]}
        scale={7}
        color="#8d9dbd"
        target={[0, 0, 0]}
      />
    </Environment>
  );
}

export function StudioLights() {
  return (
    <>
      <ambientLight intensity={0.22} />
      {/*
        The key light does not cast a shadow. Nothing in these scenes receives
        one: the floor is a texture on an unlit plane and the parts are opaque
        with no `receiveShadow`, so a shadow map would render every mesh a
        second time each frame and then be thrown away. The shadow that seats
        the model on the floor is the contact shadow below, which is cheaper and
        follows the exploded parts.
      */}
      <directionalLight position={[6, 11, 7]} intensity={2.4} />
      {/* Rim light: separates the dark casing from the black ground. */}
      <directionalLight position={[-7, 3, -6]} intensity={1.1} color="#bcd0ff" />
      {/* The rim highlight: a narrow, almost grazing white light from high and
          slightly behind, so the top edge of the casing catches one thin line
          and the sides stay dark. */}
      <directionalLight position={[-1.4, 9, -6.5]} intensity={1.5} color="#ffffff" />
      {/* Low fill so nothing reads as a silhouette. */}
      <hemisphereLight args={["#9fb4d8", "#07070a", 0.35]} />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Ground                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The floor, drawn once into a canvas: a faint disc that fades all the way to
 * black at its edge. A texture rather than a lit plane, because a lit plane has
 * an edge you can see, and the point of this one is that you cannot.
 */
function useFloorTexture() {
  return useMemo(() => {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const gradient = ctx.createRadialGradient(
        size / 2,
        size / 2,
        0,
        size / 2,
        size / 2,
        size / 2,
      );
      gradient.addColorStop(0, "rgba(255, 255, 255, 0.16)");
      gradient.addColorStop(0.45, "rgba(255, 255, 255, 0.06)");
      gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, []);
}

/**
 * A soft contact shadow, plus the faint circular floor that seats the model.
 *
 * There used to be a 46 x 46 reflective plane here, which read as a large grey
 * square with a hard edge once the camera was framed correctly. A shadow and a
 * disc that fades to black let the model sit in a lit void instead, which is
 * also why every stage can afford a white glow behind it.
 */
export function StudioGround({
  resolution = 256,
  frames,
}: {
  resolution?: number;
  /** `1` bakes the shadow once, for a stage where only the camera moves. */
  frames?: number;
}) {
  const floor = useFloorTexture();

  return (
    <>
      <ContactShadows
        position={[0, -0.62, 0]}
        opacity={0.7}
        scale={13}
        blur={2.6}
        far={5}
        resolution={resolution}
        frames={frames}
        color="#000000"
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.63, 0]}>
        <circleGeometry args={[4.4, 64]} />
        <meshBasicMaterial map={floor} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Canvas wrapper                                                            */
/* -------------------------------------------------------------------------- */

export interface ViewerCanvasProps {
  children: ReactNode;
  cameraPosition?: [number, number, number];
  fov?: number;
  className?: string;
  /** Caption shown on the loading plate. */
  loadingLabel?: string;
  /** Turn off the built-in lights when a stage provides its own. */
  lights?: boolean;
  /**
   * Pixel-ratio ceiling for this canvas. A model that fills the window can
   * afford 1.5; a shelf of small previews should ask for 1, because fill rate
   * is what an integrated GPU runs out of first.
   */
  maxDpr?: number;
  /** Cube-map size of the baked studio environment. */
  envResolution?: number;
  /** Contact-shadow buffer size. Smaller is blurrier and much cheaper. */
  shadowResolution?: number;
  onReady?: () => void;
  /** Fired when a click lands on nothing, used to clear a selection. */
  onPointerMissed?: () => void;
}

export function ViewerCanvas({
  children,
  cameraPosition = [7, 4.2, 9],
  fov = 32,
  className,
  loadingLabel = "Building the model",
  lights = true,
  maxDpr = 1.5,
  envResolution = 256,
  shadowResolution = 256,
  onReady,
  onPointerMissed,
}: ViewerCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [supported] = useState(detectWebGL);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // Pause rendering when the canvas scrolls out of view or the tab is hidden.
  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: "160px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => setTabVisible(document.visibilityState !== "hidden");
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const frameloop = inView && tabVisible ? "always" : "never";

  const fallback = (message: string) => (
    <ViewerFallback
      title="3D view unavailable"
      body="This browser could not start WebGL, so the model cannot be drawn. Everything else on the page still works."
      detail={message}
    />
  );

  if (!supported) {
    return (
      <ViewerFallback
        title="3D view unavailable"
        body="WebGL is switched off in this browser. Turn on hardware acceleration, or open Entigo in Chrome or Edge, to see the model."
        detail="webgl context could not be created"
      />
    );
  }

  return (
    <div ref={hostRef} className={className ?? "canvas-frame"}>
      {!ready && !failure && <ViewerPlaceholder label={loadingLabel} />}

      <CanvasErrorBoundary
        renderFallback={fallback}
        onError={(message) => setFailure(message)}
      >
        <Canvas
          frameloop={frameloop}
          dpr={[1, maxDpr]}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
            failIfMajorPerformanceCaveat: false,
          }}
          camera={{ position: cameraPosition, fov, near: 0.1, far: 200 }}
          onPointerMissed={onPointerMissed}
          onCreated={({ gl }) => {
            gl.setClearAlpha(0);
            // Filmic tone mapping and an sRGB output are what stop a brushed
            // steel shell blowing out to pure white under the key light, and
            // what keep the highlights on a solder mask round rather than flat.
            gl.toneMapping = ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.05;
            gl.outputColorSpace = SRGBColorSpace;
            // Per-material clipping planes, used by the section cut.
            gl.localClippingEnabled = true;
            setReady(true);
            onReady?.();
          }}
        >
          <Suspense fallback={null}>
            {lights && <StudioLights />}
            <StudioEnvironment resolution={envResolution} />
            <StudioGround resolution={shadowResolution} />
            {children}
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Section cut                                                               */
/* -------------------------------------------------------------------------- */

/**
 * A section cut through the model, driven by the Explorer's own slider.
 *
 * It is a renderer-level clipping plane rather than a list on a few materials,
 * so one plane slices everything at once — casing, steel shell, board and the
 * chips on it. What the cut exposes is the real interior of the assembly, not a
 * stand-in for it: the same geometry, opened.
 *
 * `at` is the cut plane's position in model millimetres, or null for no cut.
 */
export function SectionCut({ at }: { at: number | null }) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    if (at === null) {
      gl.clippingPlanes = [];
      return;
    }
    // Keep everything with x below the cut: slide right and the drive opens up.
    gl.clippingPlanes = [new Plane(new Vector3(-1, 0, 0), at * MODEL_SCALE)];
    return () => {
      gl.clippingPlanes = [];
    };
  }, [gl, at]);

  return null;
}

/**
 * The plate shown while a model is on its way: the same caption and the same
 * pulse the canvas itself draws, so a page that holds a canvas back until a
 * GPU slot is free does not look like a different page while it waits.
 */
export function ViewerPlaceholder({ label }: { label: string }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3">
      <span className="label-mono skeleton-pulse" style={{ color: "var(--text-tertiary)" }}>
        {label}
      </span>
      <div
        className="h-px w-24 skeleton-pulse"
        style={{ background: "linear-gradient(90deg, transparent, #444, transparent)" }}
      />
    </div>
  );
}

export function ViewerFallback({
  title,
  body,
  detail,
}: {
  title: string;
  body: string;
  detail?: string;
}) {
  return (
    <div className="canvas-frame flex h-full w-full items-center justify-center p-8">
      <div className="max-w-sm">
        <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
          {title}
        </span>
        <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {body}
        </p>
        {detail && (
          <p className="mono mt-3 text-[11px]" style={{ color: "var(--text-tertiary)" }}>
            {detail}
          </p>
        )}
      </div>
    </div>
  );
}
