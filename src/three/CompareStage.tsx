import { useEffect, useMemo, useRef } from "react";
import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Group, type PerspectiveCamera } from "three";
import { DeviceModel, type ExplodeTarget, type ViewMode } from "./DeviceModel";
import { ViewerCanvas } from "./ViewerCanvas";
import { FRAMING, HOME_DIRECTION, MODEL_SCALE, fitDistance } from "./framing";
import { shapeHalfExtent } from "@/lib/part-shape";
import { SPRING, clamp01, createSpringState, springSettled, stepSpring } from "@/lib/motion";
import type { Device } from "@/lib/devices";

/** Air between the two drives when they are assembled, in millimetres. */
const GAP = 16;
/**
 * How far past its authored vector a part can travel: the explode animation
 * multiplies each vector by up to 1.09 for parallax. Measured against the
 * worst case, because the framing has to hold at the end of the animation.
 */
const TRAVEL = 1.09;
/**
 * Clear air left between the two exploded clouds, in millimetres. The camera
 * looks down at the bench, so world-vertical separation reaches the screen
 * shortened by the elevation angle while each cloud's depth still adds to its
 * silhouette. Measured at the steepest angle the orbit allows (29° above the
 * bench), a 54 mm depth across the two clouds costs 26 mm of screen height, so
 * the margin is set from that rather than from a token gap.
 */
const LANE_MARGIN = 26;

interface Box {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/** Where every part of a drive ends up at full explosion, in millimetres. */
function cloudOf(device: Device): Box {
  const box: Box = {
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
  };
  for (const part of device.parts) {
    const half = shapeHalfExtent(part.shape);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const x = part.position[0] + part.explode[0] * TRAVEL + sx * half[0];
          const y = part.position[1] + part.explode[1] * TRAVEL + sy * half[1];
          const z = part.position[2] + part.explode[2] * TRAVEL + sz * half[2];
          box.minX = Math.min(box.minX, x);
          box.maxX = Math.max(box.maxX, x);
          box.minY = Math.min(box.minY, y);
          box.maxY = Math.max(box.maxY, y);
          box.minZ = Math.min(box.minZ, z);
          box.maxZ = Math.max(box.maxZ, z);
        }
      }
    }
  }
  return box;
}

/** Bounding-sphere radius of two boxes already placed in the scene. */
function pairRadius(placed: { box: Box; x: number; y: number }[]): number {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const { box, x, y } of placed) {
    minX = Math.min(minX, box.minX + x);
    maxX = Math.max(maxX, box.maxX + x);
    minY = Math.min(minY, box.minY + y);
    maxY = Math.max(maxY, box.maxY + y);
    minZ = Math.min(minZ, box.minZ);
    maxZ = Math.max(maxZ, box.maxZ);
  }
  return (
    Math.hypot(
      Math.max(Math.abs(minX), Math.abs(maxX)),
      Math.max(Math.abs(minY), Math.abs(maxY)),
      Math.max(Math.abs(minZ), Math.abs(maxZ)),
    ) * MODEL_SCALE
  );
}

interface OrbitLike {
  target: Vector3;
  update: () => void;
}

const ZERO = new Vector3();

/**
 * Holds the pair in frame, and holds the two clouds apart.
 *
 * Assembled, the drives stand side by side on the length axis, which is the
 * honest way to read two bodies against each other. Exploded, that same
 * arrangement is a problem: a casing throws its lid up by its own height and
 * its board sideways, so two clouds lying in the same band of space end up
 * interleaved, and no part can be traced back to the drive it came from.
 *
 * So the pair parts along the vertical as it opens — by exactly the overlap
 * between the two clouds plus a margin, measured from the part data rather
 * than tuned by eye — and the camera pulls back only as far as the wider
 * arrangement needs. The angle is left alone: it is the user's orbit, and it
 * is only the distance that is the rig's business.
 */
function PairRig({
  explode,
  centreA,
  centreB,
  laneHalf,
  radiusAssembled,
  radiusExploded,
  groupA,
  groupB,
}: {
  explode: ExplodeTarget;
  centreA: number;
  centreB: number;
  laneHalf: number;
  radiusAssembled: number;
  radiusExploded: number;
  groupA: React.RefObject<Group | null>;
  groupB: React.RefObject<Group | null>;
}) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const controls = useThree((state) => state.controls) as unknown as OrbitLike | null;
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const lane = useMemo(() => createSpringState(0), []);
  const direction = useMemo(() => new Vector3(), []);
  const placed = useRef(false);

  useEffect(() => {
    if (placed.current) return;
    placed.current = true;
    const aspect = size.width / Math.max(1, size.height);
    camera.position
      .copy(HOME_DIRECTION)
      .multiplyScalar(fitDistance(radiusAssembled, FRAMING.explorer.fov, aspect, 1.06));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    controls?.target.set(0, 0, 0);
    controls?.update();
    invalidate();
  }, [camera, controls, invalidate, radiusAssembled, size.width, size.height]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    lane.target = clamp01(explode.current);
    stepSpring(lane, lane.target, dt, SPRING.ui);
    const v = clamp01(lane.value);

    const laneY = laneHalf * v * MODEL_SCALE;
    groupA.current?.position.set(centreA * MODEL_SCALE, laneY, 0);
    groupB.current?.position.set(centreB * MODEL_SCALE, -laneY, 0);

    if (springSettled(lane)) return;

    // The rig owns the distance only while the explosion is in motion. Once it
    // has settled the camera belongs to the user again, zoom included.
    const aspect = size.width / Math.max(1, size.height);
    const radius = radiusAssembled + (radiusExploded - radiusAssembled) * v;
    const distance = fitDistance(radius, FRAMING.explorer.fov, aspect, 1.05);

    const target = controls?.target ?? ZERO;
    direction.copy(camera.position).sub(target);
    if (direction.lengthSq() < 1e-6) direction.copy(HOME_DIRECTION);
    direction.normalize().multiplyScalar(distance);
    // Moving along the line the camera is already on leaves the orbit angle —
    // and the orientation the controls have set — exactly where it was.
    camera.position.copy(target).add(direction);

    invalidate();
  });

  return null;
}

export interface CompareStageProps {
  a: Device;
  b: Device;
  explode: ExplodeTarget;
  mode?: ViewMode;
}

/**
 * Two drives on one bench.
 *
 * Both are the same `DeviceModel` the explorer uses, at the same millimetre
 * scale, sharing one explosion value. Assembled they stand side by side; as
 * they open, the rig moves them into separate lanes so no part of one drive
 * ends up in the same space as a part of the other.
 */
export function CompareStage({ a, b, explode, mode = "normal" }: CompareStageProps) {
  const groupA = useRef<Group | null>(null);
  const groupB = useRef<Group | null>(null);

  const layout = useMemo(() => {
    const cloudA = cloudOf(a);
    const cloudB = cloudOf(b);
    const span = a.envelope[0] + GAP + b.envelope[0];
    const centreA = -span / 2 + a.envelope[0] / 2;
    const centreB = span / 2 - b.envelope[0] / 2;

    // A sits above the centre line and B below it, far enough that the bottom
    // of A's cloud clears the top of B's.
    const laneHalf = Math.max(0, (cloudB.maxY - cloudA.minY) / 2) + LANE_MARGIN;

    const assembledRadius =
      (Math.hypot(
        span / 2,
        Math.max(a.envelope[1], b.envelope[1]) / 2,
        Math.max(a.envelope[2], b.envelope[2]) / 2,
      ) +
        8) *
      MODEL_SCALE;

    const explodedRadius = pairRadius([
      { box: cloudA, x: centreA, y: laneHalf },
      { box: cloudB, x: centreB, y: -laneHalf },
    ]);

    return {
      centreA,
      centreB,
      laneHalf,
      assembledRadius,
      explodedRadius: Math.max(explodedRadius, assembledRadius),
    };
  }, [a, b]);

  const cameraStart = useMemo(
    () =>
      HOME_DIRECTION.clone()
        .multiplyScalar(fitDistance(layout.assembledRadius, FRAMING.explorer.fov, 1.4, 1.06))
        .toArray() as [number, number, number],
    [layout.assembledRadius],
  );

  return (
    <ViewerCanvas
      className="scrollable-canvas canvas-frame canvas-frame-plain relative z-10 h-full w-full"
      cameraPosition={cameraStart}
      fov={FRAMING.explorer.fov}
      loadingLabel="Building both models"
      loadingCaption="Two drives"
      ground={false}
    >
      <PairRig
        explode={explode}
        centreA={layout.centreA}
        centreB={layout.centreB}
        laneHalf={layout.laneHalf}
        radiusAssembled={layout.assembledRadius}
        radiusExploded={layout.explodedRadius}
        groupA={groupA}
        groupB={groupB}
      />
      {/* The rig places both groups every frame — including this one, before
          the first paint — so the drives never appear stacked at the origin and
          never snap back to it when the page re-renders. */}
      <group ref={groupA}>
        <DeviceModel device={a} target={explode} mode={mode} interactive={false} />
      </group>
      <group ref={groupB}>
        <DeviceModel device={b} target={explode} mode={mode} interactive={false} />
      </group>
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan={false}
        minDistance={layout.assembledRadius * 0.5}
        maxDistance={layout.explodedRadius * 3}
        // A bench is looked at from the side. From directly above, a vertical
        // lane would flatten and the two clouds would merge again, which is the
        // one view this rig exists to prevent.
        minPolarAngle={Math.PI * 0.34}
        maxPolarAngle={Math.PI * 0.63}
      />
    </ViewerCanvas>
  );
}
