import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, MeshReflectorMaterial } from "@react-three/drei";
import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";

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
      {/* Key light. Casts the shadow that seats the model on the floor. */}
      <directionalLight
        position={[6, 11, 7]}
        intensity={2.4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={40}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* Rim light: separates the dark casing from the black ground. */}
      <directionalLight position={[-7, 3, -6]} intensity={1.1} color="#bcd0ff" />
      {/* Low fill so nothing reads as a silhouette. */}
      <hemisphereLight args={["#9fb4d8", "#07070a", 0.35]} />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Ground                                                                    */
/* -------------------------------------------------------------------------- */

export function StudioGround({ reflect = true }: { reflect?: boolean }) {
  if (!reflect) {
    return (
      <ContactShadows
        position={[0, -0.6, 0]}
        opacity={0.62}
        scale={14}
        blur={2.6}
        far={5}
        resolution={512}
        color="#000000"
      />
    );
  }

  return (
    <group position={[0, -0.6, 0]}>
      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={0.5}
        scale={14}
        blur={2.4}
        far={5}
        resolution={512}
        color="#000000"
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]}>
        <planeGeometry args={[46, 46]} />
        <MeshReflectorMaterial
          resolution={512}
          mixBlur={7}
          mixStrength={1.4}
          blur={[400, 90]}
          mirror={0.28}
          depthScale={0.9}
          minDepthThreshold={0.5}
          maxDepthThreshold={1.4}
          depthToBlurRatioBias={0.24}
          color="#050506"
          metalness={0.55}
          roughness={0.92}
        />
      </mesh>
    </group>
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
  reflect?: boolean;
  /** Turn off the built-in lights when a stage provides its own. */
  lights?: boolean;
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
  reflect = true,
  lights = true,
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
      {!ready && !failure && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3">
          <span className="label-mono skeleton-pulse">{loadingLabel}</span>
          <div
            className="h-px w-24 skeleton-pulse"
            style={{ background: "linear-gradient(90deg, transparent, #444, transparent)" }}
          />
        </div>
      )}

      <CanvasErrorBoundary
        renderFallback={fallback}
        onError={(message) => setFailure(message)}
      >
        <Canvas
          frameloop={frameloop}
          dpr={[1, 2]}
          shadows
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
            setReady(true);
            onReady?.();
          }}
        >
          <Suspense fallback={null}>
            {lights && <StudioLights />}
            <StudioEnvironment />
            <StudioGround reflect={reflect} />
            {children}
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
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
