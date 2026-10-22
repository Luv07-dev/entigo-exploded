import { useEffect, useMemo } from "react";
import { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import { DeviceModel, type ExplodeTarget, type ViewMode } from "./DeviceModel";
import { ViewerCanvas } from "./ViewerCanvas";
import { FRAMING, HOME_DIRECTION, MODEL_SCALE, fitDistance } from "./framing";
import type { Device } from "@/lib/devices";

/** Air between the two drives, in millimetres. */
const GAP = 16;

interface OrbitLike {
  target: { set: (x: number, y: number, z: number) => void };
  update: () => void;
}

/**
 * Frames the pair, not one drive.
 *
 * The distance is recomputed from the canvas's real aspect ratio on every
 * resize, so a phone gets a distance that fits the pair across a narrow frame
 * instead of the desktop distance, which would cut the second drive off.
 */
function PairFraming({ radius, fov }: { radius: number; fov: number }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const controls = useThree((state) => state.controls) as unknown as OrbitLike | null;
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const distance = fitDistance(radius, fov, aspect, 1.08);
    camera.position.copy(HOME_DIRECTION).multiplyScalar(distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    controls?.target.set(0, 0, 0);
    controls?.update();
    invalidate();
  }, [camera, controls, radius, fov, size.width, size.height, invalidate]);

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
 * scale and sharing one explosion value, so the comparison is a comparison of
 * the objects: a 44 mm body against a 30 mm one, a sled against a cap. They sit
 * on the origin's X axis with a fixed gap, which is the axis the drives are
 * long on, so the pair reads as a line-up and not as a pile.
 */
export function CompareStage({ a, b, explode, mode = "normal" }: CompareStageProps) {
  const layout = useMemo(() => {
    const span = a.envelope[0] + GAP + b.envelope[0];
    const centre = {
      a: -span / 2 + a.envelope[0] / 2,
      b: span / 2 - b.envelope[0] / 2,
    };
    const radius =
      (Math.hypot(
        span / 2,
        Math.max(a.envelope[1], b.envelope[1]) / 2,
        Math.max(a.envelope[2], b.envelope[2]) / 2,
      ) +
        6) *
      MODEL_SCALE;
    return { span, centre, radius };
  }, [a, b]);

  const cameraStart = HOME_DIRECTION.clone()
    .multiplyScalar(
      fitDistance(layout.radius, FRAMING.explorer.fov, 1.4, 1.08),
    )
    .toArray() as [number, number, number];

  return (
    <ViewerCanvas
      className="canvas-frame canvas-frame-plain relative z-10 h-full w-full"
      cameraPosition={cameraStart}
      fov={FRAMING.explorer.fov}
      loadingLabel="Building both models"
      loadingCaption="Two drives"
      ground={false}
    >
      <PairFraming radius={layout.radius} fov={FRAMING.explorer.fov} />
      <group position={[layout.centre.a * MODEL_SCALE, 0, 0]}>
        <DeviceModel device={a} target={explode} mode={mode} interactive={false} />
      </group>
      <group position={[layout.centre.b * MODEL_SCALE, 0, 0]}>
        <DeviceModel device={b} target={explode} mode={mode} interactive={false} />
      </group>
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={layout.radius * 1.1}
        maxDistance={layout.radius * 7}
        maxPolarAngle={Math.PI * 0.9}
      />
    </ViewerCanvas>
  );
}
