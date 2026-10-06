import * as THREE from "three";
import type { Device, Part } from "@/lib/devices";
import { buildPendrivePart, type BuiltPart, type PartLoader } from "@/lib/geometry";


export type ViewMode = "normal" | "xray" | "hidden";
export interface TeardownState {
  active: boolean;
  index: number;
}

export interface ThreeDeviceScene {
  device: Device;
  parts: Map<string, PartInstance>;
  explodeTarget: number;
  explodeValue: number;
  explodeVelocity: number;
  mode: ViewMode;
  teardown: TeardownState;
  selectedPartId: string | null;
  hoverPartId: string | null;
  built: BuiltPart[];
}

export interface PartInstance {
  id: string;
  group: THREE.Group;
  meshes: THREE.Mesh[];
  baseOpacity: number;
  explodeOffset: THREE.Vector3;
  exploded: boolean;
  materialIndex: number;
}

export function devicePartIds(device: Device): string[] {
  return device.parts.map((p) => p.id);
}

export function createDeviceScene(
  device: Device,
  loader?: PartLoader,
): ThreeDeviceScene {
  const parts = new Map<string, PartInstance>();
  const built: BuiltPart[] = [];

  const materialScheme = new Map<string, THREE.MeshStandardMaterial>();
  for (const part of device.parts) {
    const builtPart = buildPendrivePart(part, materialScheme, loader);
    const group = builtPart.group;
    group.position.set(...part.position);
    if (part.anchor) {
      group.position.set(
        part.position[0] + part.anchor.position[0],
        part.position[1] + part.anchor.position[1],
        part.position[2] + part.anchor.position[2],
      );
      group.rotation.set(...part.anchor.rotation);
      group.scale.set(...part.anchor.scale);
    }

    const meshes: THREE.Mesh[] = [];
    for (const m of builtPart.pickable) {
      if (m instanceof THREE.Mesh) {
        meshes.push(m);
      }
    }
    if (meshes.length === 0) {
      meshes.push(group as unknown as THREE.Mesh);
    }
    const instance: PartInstance = {
      id: part.id,
      group,
      meshes,
      baseOpacity: 1,
      explodeOffset: new THREE.Vector3(
        ...part.explodeVector.map((v, i) =>
          v * (i === 1 ? 1 : 0.6),
        ),
      ).normalize().multiplyScalar(12),
      exploded: false,
      materialIndex: 0,
    };
    parts.set(part.id, instance);
    built.push(builtPart);
  }

  // Normalize explode offsets so magnitude is readable and consistent.
  for (const instance of parts.values()) {
    const part = device.parts.find((p) => p.id === instance.id);
    if (!part) continue;
    const dir = new THREE.Vector3(...part.explodeVector).normalize();
    instance.explodeOffset.copy(
      dir.clone().multiplyScalar(12).multiply(
        new THREE.Vector3(
          1,
          part.explodeVector[1] >= 0 ? 1 : 1,
          1,
        ),
      ),
    );
    // Keep the y component dominant for the casing-led cascade.
    instance.explodeOffset.y =
      Math.sign(part.explodeVector[1] || 1) *
      (10 + Math.abs(part.position[1]) * 0.3);
  }

  return {
    device,
    parts,
    explodeTarget: 0,
    explodeValue: 0,
    explodeVelocity: 0,
    mode: "normal",
    teardown: { active: false, index: 0 },
    selectedPartId: null,
    hoverPartId: null,
    built,
  };
}

export function setExplodeTarget(
  scene: ThreeDeviceScene,
  target: number,
): void {
  scene.explodeTarget = Math.max(0, Math.min(1, target));
}

export function setMode(scene: ThreeDeviceScene, mode: ViewMode): void {
  scene.mode = mode;
}

export function toggleMode(scene: ThreeDeviceScene): ViewMode {
  scene.mode =
    scene.mode === "normal" ? "xray" : scene.mode === "xray" ? "hidden" : "normal";
  return scene.mode;
}

export function setSelectedPart(scene: ThreeDeviceScene, id: string | null): void {
  scene.selectedPartId = id;
  for (const [pid, inst] of scene.parts) {
    const highlight = pid === id;
    for (const mesh of inst.meshes) {
      if (highlight) {
        const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (mat && !(mat instanceof THREE.MeshStandardMaterial)) continue;
        const clone = mat?.clone() ?? new THREE.MeshStandardMaterial();
        if (clone instanceof THREE.MeshStandardMaterial) {
          clone.emissive = new THREE.Color("#3adc6b");
          clone.emissiveIntensity = 0.18;
          mesh.material = clone;
          clone.needsUpdate = true;
        }
      } else {
        const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.emissive = new THREE.Color(0x000000);
          mat.emissiveIntensity = 0;
          mat.needsUpdate = true;
        }
      }
    }
  }
}

export function setHoverPart(scene: ThreeDeviceScene, id: string | null): void {
  scene.hoverPartId = id;
  for (const [pid, inst] of scene.parts) {
    if (pid === id) {
      inst.baseOpacity = 1;
      for (const mesh of inst.meshes) {
        const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.emissive = new THREE.Color("#3adc6b");
          mat.emissiveIntensity = 0.08;
          mat.needsUpdate = true;
        }
      }
    } else if (pid !== scene.selectedPartId) {
      for (const mesh of inst.meshes) {
        const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.emissive = new THREE.Color(0x000000);
          mat.emissiveIntensity = 0;
          mat.needsUpdate = true;
        }
      }
    }
  }
}

export function startTeardown(scene: ThreeDeviceScene, forward: boolean): void {
  const step = forward ? 1 : -1;
  const next = Math.max(
    0,
    Math.min(scene.device.parts.length, scene.teardown.index + step),
  );
  scene.teardown = { active: true, index: next };
}

export function stopTeardown(scene: ThreeDeviceScene): void {
  scene.teardown = { active: false, index: 0 };
}

export function teardownTarget(scene: ThreeDeviceScene): number {
  // Each teardown step hides one part in teardown order.
  if (!scene.teardown.active) return scene.explodeTarget;
  const count = scene.device.parts.length;
  if (count === 0) return 0;
  return scene.teardown.index / count;
}

// Synchronous update used by the render loop.
export function syncScene(
  scene: ThreeDeviceScene,
  camera: THREE.Camera,
): void {
  const target =
    scene.teardown.active
      ? teardownTarget(scene)
      : scene.explodeTarget;

  const diff = target - scene.explodeValue;
  scene.explodeVelocity += diff * 120 * 0.016;
  scene.explodeVelocity *= 0.85;
  scene.explodeValue += scene.explodeVelocity * 0.016;
  scene.explodeValue = Math.max(0, Math.min(1, scene.explodeValue));

  const explodeT = scene.explodeValue;
  const mode = scene.mode;

  for (const [id, inst] of scene.parts) {
    const part = scene.device.parts.find((p) => p.id === id);
    if (!part) continue;

    const exploded =
      mode === "hidden"
        ? false
        : mode === "xray"
        ? false
        : explodeT > 0.02;

    inst.exploded = exploded;

    // Teardown hides parts in order.
    if (scene.teardown.active) {
      const orderPos = scene.device.parts.findIndex((p) => p.id === id);
      const removed = orderPos < scene.teardown.index;
      inst.group.visible = !removed;
      continue;
    }

    inst.group.visible = mode === "normal" || mode === "xray";

    const opacity =
      mode === "hidden"
        ? 0
        : mode === "xray"
        ? 0.22
        : 1;

    for (const mesh of inst.meshes) {
      const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
      if (mat instanceof THREE.MeshStandardMaterial) {
        mat.transparent = mode !== "normal";
        mat.opacity = opacity * inst.baseOpacity;
        if (mode === "xray") {
          mat.depthWrite = false;
          mat.color.set(0xffffff);
          mat.emissive = new THREE.Color(0xffffff);
          mat.emissiveIntensity = 0.05;
          mat.needsUpdate = true;
        } else {
          mat.depthWrite = true;
          mat.needsUpdate = true;
        }
      }
    }

    // Explode offset.
    const offset = inst.explodeOffset.clone().multiplyScalar(explodeT);
    inst.group.position.copy(
      new THREE.Vector3(...part.position).add(offset),
    );
    if (part.anchor) {
      inst.group.position.add(
        new THREE.Vector3(...part.anchor.position).multiplyScalar(0),
      );
    }
  }
}
