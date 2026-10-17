import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { buildPart } from "./build-part";
import type { Device, Part } from "@/lib/devices";
import {
  SPRING,
  clamp01,
  createSpringState,
  springSettled,
  stepSpring,
  type SpringState,
} from "@/lib/motion";

export type ViewMode = "normal" | "xray";

/** One accent, used only for the selected part. */
const ACCENT = new Color("#5b9dff");
const NO_RAYCAST = () => undefined;

export interface ExplodeTarget {
  current: number;
}

interface PartInstance {
  part: Part;
  index: number;
  group: Group;
  meshes: Mesh[];
  materials: MeshStandardMaterial[];
  baseEmissive: Color[];
  baseEmissiveIntensity: number[];
  baseOpacity: number[];
  /** Parallax: parts sitting further from the mid-plane travel slightly more. */
  depth: number;
  local: SpringState;
  highlight: SpringState;
  presence: SpringState;
  opacity: SpringState;
  visible: boolean;
}

export interface DeviceModelProps {
  device: Device;
  /** 0..1 explosion target, written every frame by scroll, drag or a slider. */
  target?: ExplodeTarget;
  hoveredId?: string | null;
  selectedId?: string | null;
  /** Parts the user switched off with the hide control. */
  hiddenIds?: ReadonlySet<string>;
  mode?: ViewMode;
  /** Show only the selected part and drop everything else to a ghost. */
  isolate?: boolean;
  /** Parts the teardown guide has taken off. */
  removedIds?: ReadonlySet<string>;
  interactive?: boolean;
  onHoverPart?: (id: string | null) => void;
  onSelectPart?: (id: string) => void;
  /** Rendered inside the selected part's group, for a projected callout. */
  renderCallout?: (part: Part) => React.ReactNode;
  /**
   * Start every part already at the position the current explosion value calls
   * for, instead of animating out to it. Used for a still image: the camera is
   * about to take a photograph a couple of frames from now, and a cascade that
   * has not finished would be photographed halfway through.
   */
  snap?: boolean;
}

/** Parts leave in a cascade 20-40 ms apart, as a fraction of the 0..1 travel. */
const STAGGER = 0.028;

function staggeredProgress(index: number, count: number, progress: number): number {
  const span = Math.max(0.25, 1 - STAGGER * (count - 1));
  return clamp01((progress - index * STAGGER) / span);
}

function disposeInstances(instances: PartInstance[]) {
  for (const instance of instances) {
    instance.group.traverse((node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose();
    });
  }
}

/**
 * Renders a device as one group of parts and animates all of it from a single
 * explosion value.
 *
 * Every part sits at `rest + explodeVector * progress`, where `progress` is the
 * shared value minus that part's stagger. Parts therefore leave in a cascade,
 * outermost first, and the cascade reverses when assembling. Nothing here knows
 * *which* device it is drawing: geometry comes from the part list, so a new
 * device is a data change.
 */
export function DeviceModel({
  device,
  target,
  hoveredId = null,
  selectedId = null,
  hiddenIds,
  mode = "normal",
  isolate = false,
  removedIds,
  interactive = true,
  onHoverPart,
  onSelectPart,
  renderCallout,
  snap = false,
}: DeviceModelProps) {
  const invalidate = useThree((state) => state.invalidate);
  const explode = useMemo(() => createSpringState(clamp01(target?.current ?? 0)), []);
  const xray = useMemo(() => createSpringState(mode === "xray" ? 1 : 0), []);
  const live = useRef(true);

  /**
   * The explosion target and the hover/selection are not three props, so a
   * React render that only changed one of them would not ask for a frame on its
   * own. Every render of the model does.
   */
  useEffect(() => {
    invalidate();
  });

  const instances = useMemo<PartInstance[]>(() => {
    const halfWidth = Math.max(1, device.envelope[2] / 2);
    const count = device.parts.length;
    const rest = clamp01(target?.current ?? 0);

    return device.parts.map((part, index) => {
      const group = buildPart(part, device);
      const meshes: Mesh[] = [];
      const materials: MeshStandardMaterial[] = [];
      const baseEmissive: Color[] = [];
      const baseEmissiveIntensity: number[] = [];
      const baseOpacity: number[] = [];

      group.traverse((node) => {
        const mesh = node as Mesh;
        if (!mesh.isMesh) return;
        const material = mesh.material as MeshStandardMaterial;
        if (!material || !material.isMeshStandardMaterial) return;
        meshes.push(mesh);
        materials.push(material);
        baseEmissive.push(material.emissive.clone());
        baseEmissiveIntensity.push(material.emissiveIntensity);
        baseOpacity.push(material.opacity);
      });

      return {
        part,
        index,
        group,
        meshes,
        materials,
        baseEmissive,
        baseEmissiveIntensity,
        baseOpacity,
        depth: 1 + (part.position[2] / halfWidth) * 0.09,
        local: createSpringState(snap ? staggeredProgress(index, count, rest) : 0),
        highlight: createSpringState(0),
        presence: createSpringState(1),
        opacity: createSpringState(1),
        visible: true,
      };
    });
  }, [device]);

  // Dispose GPU resources on a real unmount. The deferred check keeps React's
  // StrictMode mount/unmount/mount cycle from tearing the model down.
  useEffect(() => {
    live.current = true;
    const owned = instances;
    return () => {
      live.current = false;
      queueMicrotask(() => {
        if (!live.current) disposeInstances(owned);
      });
    };
  }, [instances]);

  useEffect(() => {
    xray.target = mode === "xray" ? 1 : 0;
  }, [mode, xray]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    // Set while anything at all is still moving; the loop is asked for another
    // frame at the end of this one only if it is. A settled model — assembled,
    // unhovered, nothing selected — draws nothing at all.
    let animating = false;

    // ---------- shared explosion value ----------
    if (target) {
      const next = clamp01(target.current);
      if (next !== explode.target) animating = true;
      explode.target = next;
    }
    stepSpring(explode, explode.target, dt, SPRING.ui);
    if (!springSettled(explode)) animating = true;
    const progress = explode.value;

    stepSpring(xray, xray.target, dt, SPRING.ui);
    if (!springSettled(xray)) animating = true;
    const xrayAmount = xray.value;

    const count = instances.length;

    for (const instance of instances) {
      const { part } = instance;

      // ---------- staggered local progress ----------
      stepSpring(
        instance.local,
        staggeredProgress(instance.index, count, progress),
        dt,
        SPRING.ui,
      );
      if (!springSettled(instance.local)) animating = true;
      const local = instance.local.value;

      // ---------- presence: teardown removal and the hide control ----------
      const away = (removedIds?.has(part.id) ?? false) || (hiddenIds?.has(part.id) ?? false);
      stepSpring(instance.presence, away ? 0 : 1, dt, SPRING.ui);
      if (!springSettled(instance.presence)) animating = true;
      const presence = Math.max(0, instance.presence.value);

      const visible = presence > 0.02;
      if (visible !== instance.visible) {
        instance.visible = visible;
        instance.group.visible = visible;
        // three's raycaster ignores `visible`, so mask it explicitly.
        for (const mesh of instance.meshes) {
          mesh.raycast = visible ? Mesh.prototype.raycast : NO_RAYCAST;
        }
      }

      // A part leaving travels a little further out along its own vector.
      const travel = local * instance.depth + (1 - presence) * 0.55;
      instance.group.position.set(
        part.position[0] + part.explode[0] * travel,
        part.position[1] + part.explode[1] * travel,
        part.position[2] + part.explode[2] * travel,
      );
      instance.group.scale.setScalar(presence);

      // ---------- highlight ----------
      const isSelected = selectedId === part.id;
      const isHovered = hoveredId === part.id;
      const highlightTarget = isSelected ? 1 : isHovered ? 0.6 : 0;
      stepSpring(instance.highlight, highlightTarget, dt, SPRING.ui);
      if (!springSettled(instance.highlight)) animating = true;
      const highlight = clamp01(instance.highlight.value);

      // ---------- opacity: x-ray and isolate ----------
      const dimmed = isolate && Boolean(selectedId) && !isSelected;
      let opacityTarget = 1;
      if (xrayAmount > 0.001) {
        opacityTarget = isSelected ? 0.55 : dimmed ? 0.06 : 0.16;
      } else if (dimmed) {
        opacityTarget = 0.06;
      }
      stepSpring(instance.opacity, opacityTarget, dt, SPRING.ui);
      if (!springSettled(instance.opacity)) animating = true;
      const opacity = clamp01(instance.opacity.value);

      for (let i = 0; i < instance.materials.length; i += 1) {
        const material = instance.materials[i];

        material.emissive.copy(instance.baseEmissive[i]);
        if (highlight > 0.001) material.emissive.lerp(ACCENT, highlight);
        material.emissiveIntensity =
          instance.baseEmissiveIntensity[i] * (1 - highlight) + highlight * 1.15;

        const resolved = instance.baseOpacity[i] * opacity;
        material.opacity = resolved;
        const wantsTransparent = resolved < 0.985;
        if (wantsTransparent !== material.transparent) {
          material.transparent = wantsTransparent;
          material.needsUpdate = true;
        }
        material.depthWrite = resolved > 0.55;
      }
    }

    if (animating) invalidate();
  });

  return (
    <group scale={0.1}>
      {instances.map((instance) => (
        <primitive
          key={instance.part.id}
          object={instance.group}
          onPointerOver={
            interactive
              ? (event: { stopPropagation: () => void }) => {
                  event.stopPropagation();
                  onHoverPart?.(instance.part.id);
                }
              : undefined
          }
          onPointerOut={
            interactive
              ? () => {
                  onHoverPart?.(null);
                }
              : undefined
          }
          onClick={
            interactive
              ? (event: { stopPropagation: () => void }) => {
                  event.stopPropagation();
                  onSelectPart?.(instance.part.id);
                }
              : undefined
          }
        >
          {renderCallout && instance.part.id === selectedId
            ? renderCallout(instance.part)
            : null}
        </primitive>
      ))}
    </group>
  );
}

/** The rest position of a part, exposed for callout anchors. */
export function partRest(part: Part): Vector3 {
  return new Vector3(part.position[0], part.position[1], part.position[2]);
}
