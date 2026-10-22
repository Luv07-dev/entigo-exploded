import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { LogoLoader } from "@/components/LogoLoader";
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
  // Once per session, not once per canvas. The probe itself takes a WebGL
  // context, and a browser keeps only a handful alive: a page that asked this
  // question five times used to hold five of them before it drew anything.
  if (webglSupport !== null) return webglSupport;
  try {
    const canvas = document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    webglSupport = Boolean(context);
    if (context) {
      // Hand the probe's context straight back. It is never drawn into.
      const lose = (context as WebGLRenderingContext).getExtension("WEBGL_lose_context");
      lose?.loseContext();
    }
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

let webglSupport: boolean | null = null;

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
  const texture = useMemo(() => {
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
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, []);

  // The floor is drawn into a canvas per canvas host, so it has to go back when
  // the host does — it is the one texture in a stage that is not shared. The
  // deferred check is the same one `DeviceModel` uses: React's StrictMode
  // mount/unmount/mount must not tear it down on the way through.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const owned = texture;
    return () => {
      alive.current = false;
      queueMicrotask(() => {
        if (!alive.current) owned.dispose();
      });
    };
  }, [texture]);

  return texture;
}

/**
 * A soft contact shadow, plus the faint circular floor that seats the model.
 *
 * There used to be a 46 x 46 reflective plane here, which read as a large grey
 * square with a hard edge once the camera was framed correctly. A shadow and a
 * disc that fades to black let the model sit in a lit void instead, which is
 * also why every stage can afford a white glow behind it.
 *
 * `shadows={false}` keeps the disc and drops the shadow pass: a shelf of card
 * previews does not need one, and a contact shadow is a second render of the
 * whole model from below, every frame.
 */
export function StudioGround({
  resolution = 256,
  frames,
  shadows = true,
}: {
  resolution?: number;
  /** `1` bakes the shadow once, for a stage where only the camera moves. */
  frames?: number;
  shadows?: boolean;
}) {
  const floor = useFloorTexture();

  return (
    <>
      {shadows && (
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
      )}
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

export interface CaptureRequest {
  /**
   * Frames drawn before the still is taken. The model needs a frame or two to
   * settle (parts are placed by the frame loop, the environment is baked on the
   * first frame), and the drawing buffer is read from the frame before, so a
   * couple of frames of headroom is the difference between a still and a blur.
   */
  frames?: number;
  /** Called once with an object URL for the captured PNG. */
  onCaptured: (url: string) => void;
}

export interface ViewerCanvasProps {
  children: ReactNode;
  cameraPosition?: [number, number, number];
  fov?: number;
  /**
   * An orthographic camera instead of a perspective one. The 1:1 view needs
   * it: with no foreshortening, a world unit maps to a fixed number of CSS
   * pixels, which is the whole point of drawing a drive at its real size.
   */
  orthographic?: boolean;
  /**
   * Keep the drawing buffer after each frame. Off by default because it costs
   * memory and a copy; the explorer turns it on when its export control is
   * open, so "save this view" can read the last frame back.
   */
  preserveBuffer?: boolean;
  className?: string;
  /** Spoken label for the loading mark. */
  loadingLabel?: string;
  /** A short line under the loading mark, in mono 11px. */
  loadingCaption?: string;
  /**
   * False when the parent already draws its own loader over this canvas, so the
   * panel does not end up with two marks on top of each other.
   */
  showLoading?: boolean;
  /** Branded loader shown while the canvas is not yet ready. */
  loadingComponent?: ReactNode;
  /** Turn off the built-in lights when a stage provides its own. */
  lights?: boolean;
  /**
   * Pixel-ratio ceiling for this canvas. The main viewer is allowed 2; a card or
   * any preview is held at 1.5, because fill rate is what an integrated GPU runs
   * out of first and a preview is never worth the third pixel.
   */
  maxDpr?: number;
  /** Cube-map size of the baked studio environment. */
  envResolution?: number;
  /** Contact-shadow buffer size. Smaller is blurrier and much cheaper. */
  shadowResolution?: number;
  /** Off for cards and thumbnails: a contact shadow is a second pass per frame. */
  shadows?: boolean;
  /**
   * The studio floor and its contact shadow. Stages that sit directly on the
   * page (the hero, the explorer, the small model previews and every still
   * capture) turn it off: the floor is wide enough to be clipped by the canvas,
   * and that clipped glow is the rectangle that appears behind the model.
   */
  ground?: boolean;
  /**
   * Render a handful of frames and hand back the pixels, then stop. This is how
   * a card gets its still image: one real render of the real model, captured
   * once, after which the canvas can be thrown away entirely.
   */
  capture?: CaptureRequest;
  onReady?: () => void;
  /** Fired when a click lands on nothing, used to clear a selection. */
  onPointerMissed?: () => void;
}

/**
 * One frame whenever the canvas becomes live again.
 *
 * A demand loop stops itself dead when nothing asks for a frame, and nothing
 * asks on the way back: scrolling a card up the page, or bringing a tab to the
 * front, would otherwise show whatever was last drawn — or nothing at all.
 */
function DemandWake({ live }: { live: boolean }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (live) invalidate();
  }, [live, invalidate]);

  return null;
}

/**
 * Draws a fixed number of frames and hands the pixels over.
 *
 * It reads the canvas rather than the render target because a card's still is a
 * picture of exactly what the live canvas shows, at the size it is shown in —
 * no second scene, no second camera, no chance of the still drifting away from
 * the model it stands in for.
 */
function CaptureFrames({ frames, onCaptured }: { frames: number; onCaptured: (url: string) => void }) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);
  const drawn = useRef(0);
  const done = useRef(false);

  useFrame(() => {
    if (done.current) return;
    // A canvas that has not been measured yet is a blank frame, and the frame
    // count would be spent before the rig had a size to fit the camera to.
    if (size.width < 2 || size.height < 2) {
      invalidate();
      return;
    }
    drawn.current += 1;
    if (drawn.current < frames) {
      invalidate();
      return;
    }
    done.current = true;
    gl.domElement.toBlob((blob) => {
      if (blob) onCaptured(URL.createObjectURL(blob));
    }, "image/png");
  });

  return null;
}

export function ViewerCanvas({
  children,
  cameraPosition = [7, 4.2, 9],
  fov = 32,
  orthographic = false,
  preserveBuffer = false,
  className,
  loadingLabel = "Building the model",
  loadingCaption,
  showLoading = true,
  loadingComponent,
  lights = true,
  maxDpr = 2,
  envResolution = 256,
  shadowResolution = 256,
  shadows = true,
  ground = true,
  capture,
  onReady,
  onPointerMissed,
}: ViewerCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [supported] = useState(detectWebGL);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // Nothing renders until the canvas is on screen and the tab is in front of
  // the user. Both are edges, not polls: the observer fires on scroll and the
  // visibility event fires on a tab switch, so a backgrounded page is drawing
  // nothing at all.
  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: "120px" },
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

  const live = inView && tabVisible;
  // Demand, not always: a frame is drawn when something asks for one. A stage
  // asks while it is actually moving and stops asking when it is not, so a
  // still scene costs nothing after its first frame. Off screen or in a hidden
  // tab the loop is not merely idle, it is stopped.
  const frameloop = live ? "demand" : "never";
  const dpr = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, maxDpr);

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
      {showLoading && (
        /*
         * One centring wrapper for every loader, whether it is the default mark
         * or a stage's own. A custom loader dropped straight into the host used
         * to sit in its top-left corner instead of over the model.
         */
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          {loadingComponent ?? (
            <LogoLoader
              size={48}
              label={loadingLabel}
              color="#ffffff"
              caption={loadingCaption}
              active={!ready && !failure}
            />
          )}
        </div>
      )}

      <CanvasErrorBoundary
        renderFallback={fallback}
        onError={(message) => setFailure(message)}
      >
        <Canvas
          frameloop={frameloop}
          dpr={dpr}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
            failIfMajorPerformanceCaveat: false,
            // Only a capture or an export needs the buffer after the frame
            // that drew it.
            preserveDrawingBuffer: Boolean(capture) || preserveBuffer,
          }}
          orthographic={orthographic}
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
            <DemandWake live={live} />
            {lights && <StudioLights />}
            <StudioEnvironment resolution={envResolution} />
            {ground && <StudioGround resolution={shadowResolution} shadows={shadows} />}
            {children}
            {capture && (
              <CaptureFrames frames={capture.frames ?? 4} onCaptured={capture.onCaptured} />
            )}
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
