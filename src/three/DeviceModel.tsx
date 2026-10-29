import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, Group, Mesh, MeshStandardMaterial, Vector3, type LineSegments, type Points } from "three";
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
const EMPTY_LINKS: readonly string[] = [];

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

/**
 * The parts of a drive that move without being taken apart: the cap of a
 * capped drive and the sled of a push-slide. The Explorer drives them from its
 * own controls, and the model springs to whatever it is told, so a slider being
 * dragged and a slider being clicked both look like the mechanism working.
 */
export interface MechanismState {
  /** 0 = shut, 1 = the plug standing out, the way the model is authored. */
  slide: number;
  slideIds: readonly string[];
  /** How far the sled travels back into the casing to shut, in millimetres. */
  slideRetract: number;
  /** How far past the modelled position it travels when pushed fully out. */
  slideExtend: number;
  /** 0 = cap fitted, 1 = cap off. */
  cap: number;
  capIds: readonly string[];
  /** Where the cap goes when it is off, in millimetres. */
  capOffset: [number, number, number];
}

/**
 * A physical action built into the model itself, for the hand-authored
 * devices. The scanned devices do this inside their own viewer.
 */
export interface ModelGesture {
  /** Part ids that move. */
  ids: readonly string[];
  /** Shared direction; ignored when `spread` is set. */
  axis?: [number, number, number];
  /** Travel in millimetres. */
  distance: number;
  /** Send each part away from the centreline instead of along one vector. */
  spread?: boolean;
  /** 0..1 target, driven by the page's Try it control. */
  value: number;
}

export interface DeviceModelProps {
  device: Device;
  /** A physical gesture the page is holding, when this model has one. */
  gesture?: ModelGesture | null;
  /** 0..1 explosion target, written every frame by scroll, drag or a slider. */
  target?: ExplodeTarget;
  /** Live mechanism positions, for the parts a user can work by hand. */
  mechanism?: MechanismState;
  /** The part that can be dragged in the scene — the slide's thumb button. */
  dragId?: string | null;
  onPartDrag?: (id: string, dxPixels: number) => void;
  hoveredId?: string | null;
  selectedId?: string | null;
  /** Parts the user switched off with the hide control. */
  hiddenIds?: ReadonlySet<string>;
  mode?: ViewMode;
  /** Show only the selected part and drop everything else to a ghost. */
  isolate?: boolean;
  /** Parts the teardown guide has taken off. */
  removedIds?: ReadonlySet<string>;
  /** Parts to draw a link line to, from the selected part. */
  links?: readonly string[];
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
  /**
   * Lift near-black parts to graphite and keep them matte.
   *
   * The home hero stands its drive on a black stage with a single soft light,
   * where a casing at #111214 is a hole rather than an object. This is the
   * hero's own treatment, opt-in, so the same device keeps its real colour on
   * the library card and in the explorer.
   */
  graphiteLift?: boolean;
}

/** What a lifted part is raised to: graphite, a shade the studio can read. */
const GRAPHITE = "#2a2d33";
/**
 * 36 of 255 — the point below which a colour stops being a colour and becomes
 * a hole on a black ground. The test is on the brightest channel, in the same
 * sRGB 0-255 space the tints were written in, so a very dark saturated tint
 * (a deep blue casing) is lifted as well, and graphite itself is not.
 */
const GRAPHITE_FLOOR = 36;

/**
 * True when a colour is dark enough to disappear into the background. The hex
 * is read back through three's own sRGB conversion, so this compares the colour
 * as it was authored rather than as the renderer's working space holds it.
 */
function isNearBlack(color: Color): boolean {
  const hex = color.getHex();
  return (
    Math.max((hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff) < GRAPHITE_FLOOR
  );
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
  mechanism,
  gesture = null,
  dragId = null,
  onPartDrag,
  hoveredId = null,
  selectedId = null,
  hiddenIds,
  mode = "normal",
  isolate = false,
  removedIds,
  links = EMPTY_LINKS,
  interactive = true,
  onHoverPart,
  onSelectPart,
  renderCallout,
  snap = false,
  graphiteLift = false,
}: DeviceModelProps) {
  const invalidate = useThree((state) => state.invalidate);
  const explode = useMemo(() => createSpringState(clamp01(target?.current ?? 0)), []);
  const xray = useMemo(() => createSpringState(mode === "xray" ? 1 : 0), []);
  const live = useRef(true);
  /*
   * The two hand-worked movements. They are springs of their own rather than
   * props written straight onto the meshes: a drag arrives in a dozen small
   * steps and a click arrives in one, and a spring makes both read as the same
   * mechanism with the same mass.
   */
  const slide = useMemo(() => createSpringState(mechanism?.slide ?? 1), []);
  const cap = useMemo(() => createSpringState(mechanism?.cap ?? 0), []);
  const physical = useMemo(() => createSpringState(gesture?.value ?? 0), []);
  const physicalIds = useMemo(() => new Set(gesture?.ids ?? []), [gesture?.ids]);
  const slideIds = useMemo(() => new Set(mechanism?.slideIds ?? []), [mechanism?.slideIds]);
  const capIds = useMemo(() => new Set(mechanism?.capIds ?? []), [mechanism?.capIds]);
  /**
   * The parts soldered to the selected board: the chips, the contacts and the
   * switch, so an isolated PCB keeps what makes it a board. Dropping everything
   * else to a ghost is right for a casing — isolating the shell should show the
   * shell — but the same rule on the PCB faded the controller, the flash and
   * the silkscreen out of their own board and left a blank green rectangle.
   */
  const boardLit = useMemo(() => {
    const ids = new Set<string>();
    if (!isolate || !selectedId) return ids;
    // The selected part is always lit — this set is only about who joins it.
    ids.add(selectedId);
    const board = device.parts.find((p) => p.id === selectedId);
    if (!board || board.shape.kind !== "board") return ids;
    const halfLength = board.shape.length / 2 + 2;
    const halfWidth = board.shape.width / 2 + 2;
    for (const part of device.parts) {
      if (part.id === board.id) continue;
      // The shell wraps the board rather than sitting on it.
      if (/shell|casing|cap|clip|loop|frame/i.test(part.id)) continue;
      if (Math.abs(part.position[0] - board.position[0]) > halfLength) continue;
      if (Math.abs(part.position[2] - board.position[2]) > halfWidth) continue;
      const lift = part.position[1] - board.position[1];
      if (lift < -1 || lift > 8) continue;
      ids.add(part.id);
    }
    return ids;
  }, [device, selectedId, isolate]);
  const dragging = useRef<{ id: string; x: number } | null>(null);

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
      // Named so the camera can find a part in the scene when the user picks
      // one, and so the link lines can look one up without a second registry.
      group.name = part.id;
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
        if (graphiteLift && isNearBlack(material.color)) {
          material.color.set(GRAPHITE);
          // Lift only the value: the surface stays matte, as it is on the real
          // part, so the hero gains contrast without gaining a highlight.
          material.roughness = Math.max(material.roughness, 0.55);
        }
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
  }, [device, graphiteLift]);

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

    // ---------- hand-worked mechanism ----------
    let slideShut = 0;
    let slideOpen = 0;
    let capOff = 0;
    if (mechanism) {
      slide.target = clamp01(mechanism.slide);
      cap.target = clamp01(mechanism.cap);
      stepSpring(slide, slide.target, dt, SPRING.ui);
      stepSpring(cap, cap.target, dt, SPRING.ui);
      if (!springSettled(slide) || !springSettled(cap)) animating = true;
      slideShut = 1 - clamp01(slide.value);
      slideOpen = clamp01(slide.value);
      capOff = clamp01(cap.value);
    }
    const slideRetract = mechanism?.slideRetract ?? 0;
    const slideExtend = mechanism?.slideExtend ?? 0;
    const capOffset = mechanism?.capOffset ?? [0, 0, 0];

    // ---------- physical gesture ----------
    physical.target = clamp01(gesture?.value ?? 0);
    stepSpring(physical, physical.target, dt, SPRING.ui);
    if (!springSettled(physical)) animating = true;
    const gestureTravel = gesture ? clamp01(physical.value) * gesture.distance : 0;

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
      // The sled rides the casing's length axis; the cap lifts off the nose.
      // Both are added to the part's own rest and explosion travel, so a drive
      // can be taken apart with its cap already off and nothing jumps.
      // Shut is a travel into the casing, out is a travel further out of it:
      // the modelled position is neither end, it is where the plug stands when
      // the drive is laid out for the stills.
      const carried = slideIds.has(part.id)
        ? slideShut * slideRetract - slideOpen * slideExtend
        : 0;
      const lifted = capIds.has(part.id) ? capOff : 0;
      // A gesture part rides its own direction: a spread sends the left side
      // one way and the right side the other, a shared axis sends both the same.
      let gestureX = 0;
      let gestureY = 0;
      let gestureZ = 0;
      if (gesture && physicalIds.has(part.id) && gestureTravel > 0.0001) {
        const direction = gesture.spread
          ? ([Math.sign(part.position[0]) || 1, 0, 0] as const)
          : (gesture.axis ?? ([0, -1, 0] as const));
        gestureX = direction[0] * gestureTravel;
        gestureY = direction[1] * gestureTravel;
        gestureZ = direction[2] * gestureTravel;
      }
      instance.group.position.set(
        part.position[0] + part.explode[0] * travel + carried + lifted * capOffset[0] + gestureX,
        part.position[1] + part.explode[1] * travel + lifted * capOffset[1] + gestureY,
        part.position[2] + part.explode[2] * travel + lifted * capOffset[2] + gestureZ,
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
      const dimmed =
        isolate && Boolean(selectedId) && !boardLit.has(part.id);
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
      {links.length > 0 && selectedId && (
        <PartLinks instances={instances} selectedId={selectedId} links={links} />
      )}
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
          onPointerDown={
            interactive && dragId === instance.part.id
              ? (event: ThreeEvent<PointerEvent>) => {
                  event.stopPropagation();
                  // Capture on the canvas: the thumb slides off the 11 mm pad
                  // within a few pixels, and the drag has to keep following it.
                  const target = event.target as EventTarget & {
                    setPointerCapture?: (id: number) => void;
                  };
                  target.setPointerCapture?.(event.pointerId);
                  dragging.current = { id: instance.part.id, x: event.nativeEvent.clientX };
                }
              : undefined
          }
          onPointerMove={
            interactive && dragId === instance.part.id
              ? (event: ThreeEvent<PointerEvent>) => {
                  const drag = dragging.current;
                  if (!drag || drag.id !== instance.part.id) return;
                  const dx = event.nativeEvent.clientX - drag.x;
                  if (dx === 0) return;
                  drag.x = event.nativeEvent.clientX;
                  onPartDrag?.(instance.part.id, dx);
                }
              : undefined
          }
          onPointerUp={
            interactive && dragId === instance.part.id
              ? (event: ThreeEvent<PointerEvent>) => {
                  const target = event.target as EventTarget & {
                    releasePointerCapture?: (id: number) => void;
                  };
                  target.releasePointerCapture?.(event.pointerId);
                  dragging.current = null;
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

/**
 * Thin lines from the selected part to the parts its surfaces meet.
 *
 * The endpoints are read from the live part groups every frame, not from the
 * rest positions: a line that stays behind while a casing springs open would
 * point at where the part used to be. Depth testing stays on: a probe that
 * ignores it draws a bright line across the *outside* of the shell, which is
 * exactly where a connection between interior parts must not appear.
 */
function PartLinks({
  instances,
  selectedId,
  links,
}: {
  instances: PartInstance[];
  selectedId: string;
  links: readonly string[];
}) {
  const lineRef = useRef<LineSegments | null>(null);
  const dotRef = useRef<Points | null>(null);
  const segmentPositions = useMemo(() => new Float32Array(links.length * 6), [links.length]);
  const dotPositions = useMemo(() => new Float32Array(links.length * 3), [links.length]);
  const byId = useMemo(
    () => new Map(instances.map((instance) => [instance.part.id, instance.group])),
    [instances],
  );

  // A fresh buffer is all zeroes for one frame before the first tick; without
  // this the model would flash a line at its own origin on selection.
  useEffect(() => {
    lineRef.current?.geometry.setDrawRange(0, 0);
    dotRef.current?.geometry.setDrawRange(0, 0);
  }, [links]);

  useFrame(() => {
    const source = byId.get(selectedId);
    const lines = lineRef.current;
    const dots = dotRef.current;
    if (!source || !lines || !dots) return;
    const origin = source.position;
    let count = 0;
    for (let i = 0; i < links.length; i += 1) {
      const end = byId.get(links[i]);
      if (!end) continue;
      segmentPositions[count * 6] = origin.x;
      segmentPositions[count * 6 + 1] = origin.y;
      segmentPositions[count * 6 + 2] = origin.z;
      segmentPositions[count * 6 + 3] = end.position.x;
      segmentPositions[count * 6 + 4] = end.position.y;
      segmentPositions[count * 6 + 5] = end.position.z;
      dotPositions[count * 3] = end.position.x;
      dotPositions[count * 3 + 1] = end.position.y;
      dotPositions[count * 3 + 2] = end.position.z;
      count += 1;
    }
    lines.visible = count > 0;
    dots.visible = count > 0;
    lines.geometry.setDrawRange(0, count * 2);
    dots.geometry.setDrawRange(0, count);
    lines.geometry.attributes.position.needsUpdate = true;
    dots.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <>
      <lineSegments ref={lineRef} renderOrder={9} frustumCulled={false} raycast={NO_RAYCAST}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[segmentPositions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial
          color="#5b9dff"
          transparent
          opacity={0.58}
          depthTest
          depthWrite={false}
        />
      </lineSegments>
      <points ref={dotRef} renderOrder={10} frustumCulled={false} raycast={NO_RAYCAST}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dotPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#5b9dff"
          size={3}
          sizeAttenuation={false}
          transparent
          opacity={0.95}
          depthTest
          depthWrite={false}
        />
      </points>
    </>
  );
}

/** The rest position of a part, exposed for callout anchors. */
export function partRest(part: Part): Vector3 {
  return new Vector3(part.position[0], part.position[1], part.position[2]);
}
