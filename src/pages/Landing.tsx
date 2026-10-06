import { useRef, useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router";
import { DEVICE_LIBRARY } from "@/lib/devices";
import { springUI, type SpringState } from "@/lib/spring";
import { EntigoLogo } from "@/components/EntigoLogo";

export default function Landing() {
  const navigate = useNavigate();
  const heroRef = useRef<HTMLElement | null>(null);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const computeProgress = useCallback(() => {
    const el = heroRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const total = rect.height - window.innerHeight;
    const scrolled = -Math.min(0, rect.top);
    return Math.max(0, Math.min(1, scrolled / Math.max(1, total)));
  }, []);

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    async function init() {
      const T = window.THREE;
      if (!T) {
        setError("Three.js failed to load");
        return;
      }

      const container = sceneRef.current;
      if (!container) return;

      const canvas = document.createElement("canvas");
      canvas.style.position = "absolute";
      canvas.style.inset = "0";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.display = "block";
      canvas.style.touchAction = "none";
      container.appendChild(canvas);

      const renderer = new T.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      const scene = new T.Scene();
      scene.background = null;
      scene.fog = new T.FogExp2(0x0a0a0e, 0.018);

      const camera = new T.PerspectiveCamera(45, 1, 0.1, 100);
      camera.position.set(16, 10, 22);

      const ambient = new T.AmbientLight(0xffffff, 0.5);
      scene.add(ambient);

      const key = new T.DirectionalLight(0xffffff, 1.6);
      key.position.set(8, 14, 10);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 40;
      key.shadow.camera.left = -15;
      key.shadow.camera.right = 15;
      key.shadow.camera.top = 15;
      key.shadow.camera.bottom = -15;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
      scene.add(key);

      const fill = new T.DirectionalLight(0xbfd4ff, 0.5);
      fill.position.set(-8, 6, -10);
      scene.add(fill);

      const rim = new T.DirectionalLight(0xffffff, 0.9);
      rim.position.set(-4, 2, 18);
      scene.add(rim);

      const hemi = new T.HemisphereLight(0xbfd4ff, 0x141418, 0.55);
      scene.add(hemi);

      const floorGeo = new T.PlaneGeometry(60, 60);
      const floorMat = new T.MeshStandardMaterial({
        color: 0x141418,
        metalness: 0,
        roughness: 1,
        transparent: true,
        opacity: 0.9,
      });
      const floor = new T.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -9;
      floor.receiveShadow = true;
      scene.add(floor);

      const discGeo = new T.CircleGeometry(14, 48);
      const discMat = new T.MeshStandardMaterial({
        color: 0x1a1a20,
        metalness: 0.6,
        roughness: 0.4,
        transparent: true,
        opacity: 0.25,
        side: T.DoubleSide,
      });
      const disc = new T.Mesh(discGeo, discMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = -8.98;
      scene.add(disc);

      const pendrive = DEVICE_LIBRARY.devices.find((d) => d.id === "pendrive")!;
      const scheme = new Map<string, THREE.MeshStandardMaterial>();
      const parts: THREE.Group[] = [];
      const positions: THREE.Vector3[] = [];
      const rotations: THREE.Euler[] = [];
      const scales: THREE.Vector3[] = [];

      for (const part of pendrive.parts) {
        const built = buildPartInline(part, scheme);
        built.position.set(...part.position);
        if (part.anchor) {
          built.position.set(
            part.position[0] + part.anchor.position[0],
            part.position[1] + part.anchor.position[1],
            part.position[2] + part.anchor.position[2],
          );
          built.rotation.set(...part.anchor.rotation);
          built.scale.set(...part.anchor.scale);
        }
        parts.push(built);
        positions.push(built.position.clone());
        rotations.push(built.rotation.clone());
        scales.push(built.scale.clone());
        scene.add(built);
      }

      let explode = 0;
      let explodeVel = 0;
      let angularVel = 0;
      let rotationY = 0;
      let rotateTarget = 0.4;

      const reducedMotion = reduce;
      let last = performance.now();

      function frame(now: number) {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;

        const prog = computeProgress();
        setProgress(prog);

        if (!reducedMotion) {
          // Scroll maps to explode: slow build, then reassemble near the end.
          const target =
            prog < 0.5
              ? prog * 2
              : 1 - (prog - 0.5) * 2;
          const force = (target - explode) * 120;
          const damping = -20 * explodeVel;
          explodeVel += (force + damping) / 1 * dt;
          explode += explodeVel * dt;
          explode = Math.max(0, Math.min(1, explode));

          // Rotation eases with a spring too.
          rotateTarget = 0.4 + prog * Math.PI * 1.4;
          const rotForce = (rotateTarget - rotationY) * 80;
          const rotDamping = -12 * angularVel;
          angularVel += (rotForce + rotDamping) / 1 * dt;
          rotationY += angularVel * dt;
        } else {
          explode = prog < 0.5 ? prog * 2 : 1 - (prog - 0.5) * 2;
          rotationY = 0.4 + prog * Math.PI * 1.4;
        }

        for (let i = 0; i < parts.length; i++) {
          const part = pendrive.parts[i];
          const p = parts[i];
          p.position.copy(positions[i]);
          p.rotation.copy(rotations[i]);
          p.scale.copy(scales[i]);
          // Explode along part.explodeVector, magnitude by explode * 12.
          const dir = new (window.THREE as typeof window.THREE).Vector3(...part.explodeVector).normalize();
          const offset = dir.multiplyScalar(explode * 12);
          p.position.add(offset);
        }

        camera.position.x = 16 + Math.sin(rotationY) * 6;
        camera.position.z = 22 + Math.cos(rotationY) * 6;
        camera.lookAt(0, 0, 0);

        renderer.render(scene, camera);
        requestAnimationFrame(frame);
      }

      requestAnimationFrame(frame);
      setLoaded(true);

      return () => {
        renderer.dispose();
        scene.clear();
      };
    }

    init();
  }, [computeProgress]);

  return (
    <div
      className="relative min-h-screen bg-background overflow-hidden"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <div
        ref={sceneRef}
        className="fixed inset-0 z-0"
        aria-hidden
      />

      <header
        className="relative z-20 flex items-center justify-between px-6 py-5 sm:px-10 lg:px-16"
        style={{ minHeight: "64px" }}
      >          <EntigoLogo size={28} />
        <nav className="hidden sm:flex items-center gap-8">
          <NavLink href="/library">Library</NavLink>
          <NavLink href="/my-devices">My devices</NavLink>
          <NavLink href="/about">About</NavLink>
        </nav>
        <button
          className="panel strong rounded-md px-4 py-2 touch-target"
          style={{
            background: "oklch(0.72 0.16 190 / 0.14)",
            border: "1px solid oklch(0.72 0.16 190 / 0.25)",
            color: "var(--entigo-accent-strong)",
            fontFamily: "var(--font-mono)",
            fontSize: "0.7rem",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
          v1
        </button>
      </header>

      <main className="relative z-10 flex flex-col items-center justify-center min-h-screen px-6 pt-24 pb-10 sm:px-10 lg:px-16">
        <div className="w-full max-w-6xl">
          <div className="flex flex-col items-start gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
            <div className="flex flex-col gap-5 max-w-2xl">
              <span className="eyebrow">Exploded hardware, opened by hand</span>
              <h1 className="display-xl text-foreground leading-[0.9] tracking-tight">
                Every part,<br />
                <span className="text-[var(--entigo-accent)]">with a reason.</span>
              </h1>
              <p className="text-[clamp(1rem,2.2vw,1.25rem)] leading-[1.45] text-foreground/75 max-w-xl">
                Entigo opens consumer hardware one layer at a time. Start with a
                USB flash drive — rotate it, pull the parts apart, read what each
                piece actually does.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-3">
                <Button
                  className="touch-target group relative overflow-hidden"
                  style={{
                    background: "var(--entigo-accent-strong)",
                    color: "#0a0a0e",
                    border: "none",
                    fontFamily: "var(--font-display)",
                    fontWeight: 600,
                    fontSize: "clamp(0.9rem,1.4vw,1rem)",
                    letterSpacing: "-0.01em",
                    padding: "clamp(0.7rem,1.4vw,0.9rem) clamp(1.6rem,3.2vw,2.4rem)",
                    boxShadow: "0 0 0 1px oklch(0.85 0.16 190 / 0.25)",
                  }}
                  onMouseDown={(e) => {
                    const b = e.currentTarget;
                    b.style.transform = "scale(0.97)";
                  }}
                  onMouseUp={(e) => {
                    const b = e.currentTarget;
                    b.style.transform = "";
                  }}
                  onMouseLeave={(e) => {
                    const b = e.currentTarget;
                    b.style.transform = "";
                  }}
                  onClick={() => navigate("/library")}
                >
                  <span className="relative z-10 flex items-center gap-2">
                    Explore the library
                    <ArrowRight size={16} />
                  </span>
                </Button>
                <button
                  className="panel rounded-md px-5 py-2.5 touch-target text-foreground/90 hover:text-foreground transition-colors"
                  style={{
                    border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
                  }}
                  onMouseDown={(e) => {
                    const b = e.currentTarget;
                    b.style.transform = "scale(0.97)";
                  }}
                  onMouseUp={(e) => {
                    const b = e.currentTarget;
                    b.style.transform = "";
                  }}
                  onMouseLeave={(e) => {
                    const b = e.currentTarget;
                    b.style.transform = "";
                  }}
                  onClick={() => navigate("/my-devices")}
                >
                  Scan my device
                </button>
              </div>
            </div>

            <div className="flex flex-col items-start gap-3 mt-6 lg:mt-0">
              <span className="label-mono">First device</span>
              <div className="group flex items-center gap-3 hover:gap-4 transition-all">
                <div
                  className="panel rounded-md px-4 py-2.5 touch-target w-52"
                  style={{
                    border: "1px solid oklch(0.55 0.01 -2 / 0.4)",
                  }}
                >
                  <div className="flex flex-col gap-1">
                    <span className="label-mono">USB flash drive</span>
                    <span className="mono text-[0.62rem] tracking-wider text-foreground/60">
                      13 parts · metal shell · 32 GB reference
                    </span>
                  </div>
                </div>
                <ArrowRight size={16} className="text-foreground/40 shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 flex flex-col items-start gap-4 pb-10 pt-6 border-t border-border/40 px-6 sm:px-10 lg:px-16">
        <div className="flex flex-wrap items-center gap-6 text-foreground/50 text-[0.7rem] mono tracking-wider uppercase">
          <span className="text-foreground/70">Chrome · Edge supported</span>
          <span className="w-px h-4 bg-border/60" />
          <span>WebUSB · WebHID · File System Access</span>
        </div>
        <p className="text-[0.68rem] text-foreground/40 leading-[1.5] max-w-2xl">
          Entigo shows the manufacturer's typical design for a device, not a scan
          of the one in your pocket. We never claim to see inside the chip.
        </p>
      </footer>

      {error && (
        <div
          className="fixed bottom-4 left-4 z-50 panel rounded-md px-4 py-3 text-foreground/90 text-sm"
          style={{
            border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="text-foreground/70 hover:text-foreground transition-colors text-[0.72rem] mono tracking-wider uppercase touch-target"
      style={{ minWidth: 44, minHeight: 44 }}
    >
      {children}
    </a>
  );
}

function Button({
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className="relative overflow-hidden"
      style={{
        transform: "scale(1)",
        transition: "transform 0.12s cubic-bezier(0.2, 0.8, 0.2, 1)",
      }}
      {...props}
    >
      {children}
    </button>
  );
}

function ArrowRight({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

// Inline pendrive builder for the landing hero, used when the main geometry
// module is not imported in this bundle slice.
function buildPartInline(
  part: (typeof DEVICE_LIBRARY.devices)[0]["parts"][0],
  scheme: Map<string, import("three").MeshStandardMaterial>,
): import("three").Group {
  const T = window.THREE as typeof window.THREE;
  const THREE = window.THREE;
  if (!THREE) throw new Error("Three.js not available on the page");
  const group = new THREE.Group();
  const mat = materialFrom(scheme, part.material);

  if (part.id === "casing-upper" || part.id === "casing-lower") {
    const isUpper = part.id === "casing-upper";
    const length = 52,
      width = 18,
      thickness = 8;
    const shape = new THREE.Shape();
    const r = 3;
    shape.moveTo(-length / 2 + r, -width / 2);
    shape.lineTo(length / 2 - r, -width / 2);
    shape.quadraticCurveTo(length / 2, -width / 2, length / 2, -width / 2 + r);
    shape.lineTo(length / 2, width / 2 - r);
    shape.quadraticCurveTo(length / 2, width / 2, length / 2 - r, width / 2);
    shape.lineTo(-length / 2 + r, width / 2);
    shape.quadraticCurveTo(-length / 2, width / 2, -length / 2, width / 2 - r);
    shape.lineTo(-length / 2, -width / 2 + r);
    shape.quadraticCurveTo(-length / 2, -width / 2, -length / 2 + r, -width / 2);
    const geo = new THREE.ExtrudeGeometry(shape, {
      steps: 1,
      depth: thickness,
      bevelEnabled: true,
      bevelThickness: 0.6,
      bevelSize: 0.4,
      bevelSegments: 3,
    });
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, isUpper ? 4 : -4, -thickness / 2);
    mesh.castShadow = true;
    group.add(mesh);
  } else if (part.id === "usb-shell") {
    const tongue = new THREE.Mesh(
      new THREE.BoxGeometry(12, 2.66, 18),
      mat,
    );
    tongue.position.set(0, 0, 0);
    tongue.castShadow = true;
    group.add(tongue);
  } else if (part.id === "contact-plate") {
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.4, 12),
      mat,
    );
    plate.position.set(0, 0, 0);
    plate.castShadow = true;
    group.add(plate);
    for (let i = -1; i <= 1; i += 2) {
      for (let j = -1; j <= 1; j += 2) {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, 0.15, 1.2),
          materialFrom(scheme, "contact"),
        );
        pad.position.set(i * 3.5, 0.3, j * 3.5);
        group.add(pad);
      }
    }
  } else if (part.id === "pcb") {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(30, 16, 0.6),
      mat,
    );
    board.position.set(0, 0, 0);
    board.castShadow = true;
    group.add(board);
  } else if (part.id === "nand") {
    const chip = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.4, 1.2),
      mat,
    );
    chip.position.set(0, 0, 0);
    chip.castShadow = true;
    group.add(chip);
  } else if (part.id === "controller") {
    const chip = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 3.4, 1.0),
      mat,
    );
    chip.position.set(0, 0, 0);
    chip.castShadow = true;
    group.add(chip);
  } else if (part.id === "crystal") {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 4.6, 24),
      mat,
    );
    can.position.set(0, 0, 0);
    can.castShadow = true;
    group.add(can);
  } else if (part.id === "capacitors") {
    const positions = [
      [-0.8, 0, 0],
      [0.8, 0, 0],
      [-0.8, 0.5, 0],
      [0.8, 0.5, 0],
    ];
    for (const p of positions) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 1.0, 1.6, 16),
        mat,
      );
      cap.rotation.x = Math.PI / 2;
      cap.position.set(p[0], p[1], p[2]);
      cap.castShadow = true;
      group.add(cap);
    }
  } else if (part.id === "resistors") {
    const positions = [
      [-0.8, 0, 0],
      [0.8, 0, 0],
    ];
    for (const p of positions) {
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 4.2, 12),
        mat,
      );
      body.rotation.z = Math.PI / 2;
      body.position.set(p[0], p[1], p[2]);
      body.castShadow = true;
      group.add(body);
    }
  } else if (part.id === "led") {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      mat,
    );
    dome.position.set(0, 0, 0.9);
    dome.castShadow = true;
    group.add(dome);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.6, 1.2, 12),
      new THREE.MeshStandardMaterial({ color: "#1a1a1a", roughness: 0.8 }),
    );
    body.position.set(0, 0, 0);
    group.add(body);
    const leadMat = new THREE.MeshStandardMaterial({
      color: "#c0c0c0",
      metalness: 0.7,
      roughness: 0.3,
    });
    for (const s of [-1, 1]) {
      const lead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8),
        leadMat,
      );
      lead.rotation.x = Math.PI / 2;
      lead.position.set(0, s * 1.6, 0);
      group.add(lead);
    }
  } else if (part.id === "keyring-loop") {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.6, 12, 24),
      mat,
    );
    loop.position.set(0, 0, 0);
    loop.castShadow = true;
    group.add(loop);
  } else if (part.id === "keyring-cap") {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(44, 3, 1.2),
      mat,
    );
    cap.position.set(0, 0, 0);
    cap.castShadow = true;
    group.add(cap);
  }

  return group;
}

function materialFrom(
  scheme: Map<string, THREE.MeshStandardMaterial>,
  id: string,
): THREE.MeshStandardMaterial {
  const mat = scheme.get(id);
  if (mat) return mat;
  const spec = MATERIALS[id];
  if (!spec) throw new Error("unknown material " + id);
  const m = new THREE.MeshStandardMaterial({
    color: spec.color,
    metalness: spec.metalness,
    roughness: spec.roughness,
    flatShading: false,
  });
  scheme.set(id, m);
  return m;
}

const MATERIALS: Record<string, { color: string; metalness: number; roughness: number }> = {
  plastic: { color: "#2b2b2b", metalness: 0, roughness: 0.85 },
  usbShell: { color: "#c7c7c7", metalness: 0.9, roughness: 0.34 },
  contact: { color: "#e6c35c", metalness: 0.98, roughness: 0.18 },
  pcb: { color: "#1b7a3d", metalness: 0.12, roughness: 0.7 },
  chip: { color: "#1c1c1c", metalness: 0.35, roughness: 0.55 },
  crystal: { color: "#cfd4d8", metalness: 0.6, roughness: 0.45 },
  led: { color: "#3adc6b", metalness: 0.1, roughness: 0.4 },
  ring: { color: "#9a9a9a", metalness: 0.9, roughness: 0.3 },
  rubber: { color: "#111111", metalness: 0, roughness: 0.95 },
};
