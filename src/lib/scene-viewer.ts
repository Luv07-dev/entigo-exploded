import * as THREE from "three";
import {
  materialFrom,
  MATERIALS,
} from "@/lib/materials";

import type { Device } from "@/lib/devices";
import {
  type ThreeDeviceScene,
  createDeviceScene,
  setExplodeTarget,
  setMode,
  toggleMode,
  setSelectedPart,
  setHoverPart,
  startTeardown,
  stopTeardown,
  teardownTarget,
  syncScene,
} from "@/lib/scene";
import { springState } from "@/lib/spring";

export type ViewMode = "normal" | "xray" | "hidden";

export interface ViewerCallbacks {
  onResize?: () => void;
  onContextLost?: () => void;
}

const CAMERA_CONFIG = {
  minDistance: 0.8,
  maxDistance: 12,
  minPolarAngle: 0,
  maxPolarAngle: Math.PI * 0.85,
};

interface CameraController {
  update(): void;
  target: THREE.Vector3;
  dampingFactor: number;
  enableDamping: boolean;
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
}

class SimpleOrbitControls implements CameraController {
  public target = new THREE.Vector3();
  public dampingFactor = 0.08;
  public enableDamping = true;
  public minDistance = CAMERA_CONFIG.minDistance;
  public maxDistance = CAMERA_CONFIG.maxDistance;
  public minPolarAngle = CAMERA_CONFIG.minPolarAngle;
  public maxPolarAngle = CAMERA_CONFIG.maxPolarAngle;

  private camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;
  private spherical = new THREE.Spherical();
  private quat = new THREE.Quaternion();
  private offset = new THREE.Vector3();
  private timestamp = 0;

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.update();
  }

  update(): void {
    const T = window.THREE;
    if (!T) return;

    const now = performance.now();
    const delta = Math.min((now - this.timestamp) / 1000, 0.1);
    this.timestamp = now;

    this.camera.getWorldPosition(this.offset);
    this.offset.sub(this.target);

    this.spherical.setFromVector3(this.offset);

    if (this.enableDamping) {
      // Soft rotation damping without pointer input: just keep orientation.
    }

    const phi = Math.max(this.minPolarAngle, Math.min(this.maxPolarAngle, this.spherical.phi));
    const radius = Math.max(this.minDistance, Math.min(this.maxDistance, this.spherical.radius));

    this.spherical.phi = phi;
    this.spherical.radius = radius;
    this.offset.setFromSpherical(this.spherical);

    this.offset.applyQuaternion(this.quat);
    this.camera.position.copy(this.target).add(this.offset);
    this.camera.lookAt(this.target);
  }

  dispose(): void {
    // noop
  }
}

export class SceneViewer {
  private container: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls: SimpleOrbitControls | null = null;
  private clock = new THREE.Clock();
  private rafId = 0;
  private paused = false;
  private currentDevice: Device | null = null;
  private currentScene: ThreeDeviceScene | null = null;
  private cameraFovSpring = springState({ stiffness: 170, damping: 26, mass: 1 });
  private focusTarget: THREE.Vector3 = new THREE.Vector3();
  private focusLookAt: THREE.Vector3 = new THREE.Vector3();
  private focusFov = 45;
  private focusing = false;
  private focusProgress = 0;
  private callbacks: ViewerCallbacks = {};
  private resizeObserver: ResizeObserver | null = null;

  constructor(callbacks?: ViewerCallbacks) {
    this.callbacks = callbacks ?? {};
  }

  mount(container: HTMLElement): void {
    this.container = container;

    const T = window.THREE;
    if (!T) {
      throw new Error("Three.js not loaded");
    }

    let canvas = document.getElementById("entigo-canvas") as HTMLCanvasElement | null;
    if (!canvas) {
      canvas = document.createElement("canvas") as HTMLCanvasElement;
      canvas.id = "entigo-canvas";
      canvas.classList.add("touch-none");
      container.appendChild(canvas);
    }
    const actualCanvas = canvas as HTMLCanvasElement;
    if (!actualCanvas) {
      throw new Error("Could not create or find canvas");
    }

    const renderer = new T.WebGLRenderer({
      canvas: actualCanvas,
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
    this.renderer = renderer as unknown as THREE.WebGLRenderer;

    const scene = new T.Scene();
    scene.background = null;
    this.scene = scene as unknown as THREE.Scene;

    const camera = new T.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(18, 12, 26);
    this.camera = camera as unknown as THREE.PerspectiveCamera;

    const controls = new SimpleOrbitControls(camera, actualCanvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = CAMERA_CONFIG.minDistance;
    controls.maxDistance = CAMERA_CONFIG.maxDistance;
    controls.minPolarAngle = CAMERA_CONFIG.minPolarAngle;
    controls.maxPolarAngle = CAMERA_CONFIG.maxPolarAngle;
    controls.target.set(0, 0, 0);
    controls.update();
    this.controls = controls;

    this.setupLighting(scene);
    this.setupFloor(scene);
    this.setupGrid(scene);

    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(container);
    this.onResize();

    window.addEventListener("resize", this.onResize);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.startLoop();
  }

  private setupLighting(scene: THREE.Scene): void {
    const T = window.THREE;
    if (!T) return;

    const ambient = new T.AmbientLight(0xffffff, 0.5);
    scene.add(ambient);

    const keyColor = new T.Color("#ffffff");
    const key = new T.DirectionalLight(keyColor, 1.6);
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

    const rim2 = new T.DirectionalLight(0xc8d8ff, 0.5);
    rim2.position.set(6, 1, -14);
    scene.add(rim2);

    const hemi = new T.HemisphereLight(0xbfd4ff, 0x141418, 0.55);
    scene.add(hemi);

    scene.fog = new T.FogExp2(0x0a0a0e, 0.018);
  }

  private setupFloor(scene: THREE.Scene): void {
    const T = window.THREE;
    if (!T) return;

    const floorGeo = new T.PlaneGeometry(60, 60);
    const floorMat = new T.MeshStandardMaterial({
      color: new T.Color("#141418"),
      metalness: 0.0,
      roughness: 1.0,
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
      color: new T.Color("#1a1a20"),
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
  }

  private setupGrid(scene: THREE.Scene): void {
    const T = window.THREE;
    if (!T) return;
    const grid = new T.GridHelper(40, 40, 0xffffff, 0xffffff);
    grid.material.transparent = true;
    grid.material.opacity = 0.06;
    grid.position.y = -8.99;
    scene.add(grid);
  }

  private onResize = (): void => {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.cameraFovSpring.value = this.focusFov;
    this.camera.updateProjectionMatrix();
    this.callbacks.onResize?.();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.pause();
    } else {
      this.resume();
    }
  };

  private startLoop(): void {
    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      this.tick();
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private tick(): void {
    if (!this.renderer || !this.camera || !this.controls || !this.currentScene) {
      return;
    }

    const dt = this.clock.getDelta();
    const T = window.THREE;
    if (!T) return;

    // Update explode spring.
    if (this.currentScene) {
      const target =
        this.currentScene.teardown.active
          ? teardownTarget(this.currentScene)
          : this.currentScene.explodeTarget;

      const s = this.currentScene;
      const localSpring = springState({ stiffness: 120, damping: 20, mass: 1 });
      localSpring.value = s.explodeValue;
      const force = (target - s.explodeValue) * 120;
      const damping = -20 * s.explodeVelocity;
      const acc = (force + damping) / 1;
      s.explodeVelocity += acc * Math.min(dt, 0.05);
      s.explodeValue += s.explodeVelocity * Math.min(dt, 0.05);
      s.explodeValue = Math.max(0, Math.min(1, s.explodeValue));
    }

    // Focus camera on selected part.
    if (this.focusing && this.controls) {
      const step = Math.min(dt * 3.5, 0.08);
      this.focusProgress = Math.min(1, this.focusProgress + step);
      const t = this.focusProgress;
      const eased = t * t * (3 - 2 * t);
      this.camera.position.lerp(this.focusTarget, eased * 0.4);
      const lookAt = this.focusLookAt.clone();
      this.controls.target.lerp(lookAt, eased * 0.4);
      this.camera.fov = this.cameraFovSpring.value;
      this.camera.fov = this.focusFov;
      this.camera.updateProjectionMatrix();
    }

    this.controls.update();
    syncScene(this.currentScene, this.camera);

    if (this.renderer) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  loadDevice(device: Device): void {
    const T = window.THREE;
    if (!T || !this.renderer || !this.scene || !this.camera) {
      return;
    }

    // Dispose previous parts.
    if (this.currentScene) {
      for (const [, inst] of this.currentScene.parts) {
        for (const mesh of inst.meshes) {
          if (mesh.geometry) mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else if (mesh.material) {
            mesh.material.dispose();
          }
        }
        this.scene.remove(inst.group);
      }
    }

    this.currentDevice = device;          this.currentScene = createDeviceScene(device, materialFrom, MATERIALS);
          for (const [, inst] of this.currentScene.parts) {
            this.scene.add(inst.group);
          }

    this.explodeTo(0);
    this.setModeView("normal");
    this.setSelectedPartId(null);
    this.setHoverPartId(null);
    this.focusing = false;
    this.focusProgress = 0;
    if (this.controls) {
      this.controls.target.set(0, 0, 0);
    }
  }

  explodeTo(value: number): void {
    if (!this.currentScene) return;
    setExplodeTarget(this.currentScene, Math.max(0, Math.min(1, value)));
  }

  setModeView(mode: ViewMode): void {
    if (!this.currentScene) return;
    setMode(this.currentScene, mode);
  }

  toggleModeView(): ViewMode | null {
    if (!this.currentScene) return null;
    return toggleMode(this.currentScene);
  }

  setSelectedPartId(id: string | null): void {
    if (!this.currentScene) return;
    setSelectedPart(this.currentScene, id);
  }

  setHoverPartId(id: string | null): void {
    if (!this.currentScene) return;
    setHoverPart(this.currentScene, id);
  }

  startTeardownForward(): void {
    if (!this.currentScene) return;
    startTeardown(this.currentScene, true);
  }

  startTeardownBackward(): void {
    if (!this.currentScene) return;
    startTeardown(this.currentScene, false);
  }

  stopTeardown(): void {
    if (!this.currentScene) return;
    stopTeardown(this.currentScene);
    this.explodeTo(0);
  }

  focusOnPart(partId: string): void {
    if (!this.currentScene || !this.camera) return;
    const inst = this.currentScene.parts.get(partId);
    if (!inst) return;
    const box = new THREE.Box3().setFromObject(inst.group);
    const center = new THREE.Vector3();
    box.getCenter(center);

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const dist = 3.2 + Math.max(box.getSize(new THREE.Vector3()).length() * 0.8, 1.5);
    this.focusTarget.copy(this.camera.position);
    this.focusLookAt.copy(center);
    this.focusTarget.add(dir.multiplyScalar(dist - this.camera.position.distanceTo(center)));
    this.focusFov = Math.max(32, Math.min(48, 45 - box.getSize(new THREE.Vector3()).length() * 0.5));
    this.cameraFovSpring.value = this.focusFov;
    this.focusFov = this.focusFov;
    this.focusing = true;
    this.focusProgress = 0;
  }

  setExplodeFromValue(value: number): void {
    this.explodeTo(value);
  }

  getScene(): ThreeDeviceScene | null {
    return this.currentScene;
  }

  pause(): void {
    this.paused = true;
    if (this.renderer) {
      this.renderer.setAnimationLoop(null);
    }
  }

  resume(): void {
    this.paused = false;
    if (this.renderer) {
      this.renderer.setAnimationLoop(() => this.tick());
    }
  }

  unmount(): void {
    this.pause();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.container = null;
    this.controls = null;
    this.camera = null as unknown as THREE.PerspectiveCamera;
    this.scene = null as unknown as THREE.Scene;
    this.currentScene = null;
    this.currentDevice = null;
  }

  isPaused(): boolean {
    return this.paused;
  }

  getCamera(): THREE.PerspectiveCamera | null {
    return this.camera ?? null;
  }

  getControls(): SimpleOrbitControls | null {
    return this.controls;
  }
}
