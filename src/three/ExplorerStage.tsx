import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import { Box3, Vector3, type PerspectiveCamera } from "three";
import {
  DeviceModel,
  type ExplodeTarget,
  type MechanismState,
  type ModelGesture,
  type ViewMode,
} from "./DeviceModel";
import { SectionCut, ViewerCanvas } from "./ViewerCanvas";
import { StageZoomControls } from "@/components/StageZoomControls";


import {
  FRAMING,
  HOME_DIRECTION,
  deviceFraming,
  fitDistance,
  type DeviceFraming,
} from "./framing";
import type { Device, Part } from "@/lib/devices";
import { SPRING, clamp01, createSpringState, stepSpring } from "@/lib/motion";

const BASE_FOV = FRAMING.explorer.fov;
const HOME_MARGIN = FRAMING.explorer.margin;
const FOCUS_FOV = 25;

interface OrbitLike {
  target: Vector3;
  update: () => void;
}

interface StageZoomActions {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
}

/**
 * The mobile zoom pill needs to move a camera that lives inside the Canvas, so
 * the button handlers are published from inside the render tree into a ref the
 * stage can put in the DOM beside it.
 */
function ExplorerZoomRig({
  actions,
  framing,
}: {
  actions: { current: StageZoomActions | null };
  framing: DeviceFraming;
}) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const controls = useThree((state) => state.controls) as unknown as OrbitLike | null;
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);

  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const homeDistance = fitDistance(framing.assembled, BASE_FOV, aspect, HOME_MARGIN);
    const minDistance = Math.max(0.5, framing.assembled * 0.55);
    const maxDistance = Math.max(minDistance, framing.exploded * 4.5);

    const zoom = (factor: number) => {
      const target = controls?.target ?? new Vector3();
      const offset = camera.position.clone().sub(target);
      if (offset.lengthSq() < 1e-6) offset.copy(HOME_DIRECTION);
      const next = Math.min(maxDistance, Math.max(minDistance, offset.length() * factor));
      camera.position.copy(target).add(offset.normalize().multiplyScalar(next));
      camera.updateProjectionMatrix();
      controls?.update();
      invalidate();
    };

    actions.current = {
      zoomIn: () => zoom(0.78),
      zoomOut: () => zoom(1.28),
      fit: () => {
        camera.position.copy(HOME_DIRECTION).multiplyScalar(homeDistance);
        camera.fov = BASE_FOV;
        camera.updateProjectionMatrix();
        camera.lookAt(0, 0, 0);
        controls?.target.set(0, 0, 0);
        controls?.update();
        invalidate();
      },
    };

    return () => {
      actions.current = null;
    };
  }, [actions, camera, controls, framing, invalidate, size.width, size.height]);

  return null;
}

/**
 * Flies the camera to a part along a curve instead of sliding it straight, and
 * tightens the field of view a little as it arrives — the move reads as a
 * decision rather than a lerp. Any pointer press during the flight cancels it,
 * so the user can always grab the view back.
 */
function ArcFocus({
  selectedId,
  focusNonce,
  framing,
  enabled,
}: {
  selectedId: string | null;
  focusNonce: number;
  framing: DeviceFraming;
  enabled: boolean;
}) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const controls = useThree((state) => state.controls) as unknown as OrbitLike | null;
  const scene = useThree((state) => state.scene);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);
  const aspect = size.width / Math.max(1, size.height);

  const flight = useMemo(() => createSpringState(0), []);
  const from = useRef(new Vector3());
  const control = useRef(new Vector3());
  const to = useRef(new Vector3());
  const fromTarget = useRef(new Vector3());
  const toTarget = useRef(new Vector3());
  const fromFov = useRef(BASE_FOV);
  const toFov = useRef(BASE_FOV);
  const active = useRef(false);

  // Keep the home viewpoint current with the viewport, but only *move* the
  // camera when the device changes. Turning a resize into a camera reset would
  // throw away the user's orbit every time a mobile URL bar hides.
  const home = useRef(new Vector3());
  const homeDistance = fitDistance(framing.assembled, BASE_FOV, aspect, HOME_MARGIN);
  useEffect(() => {
    home.current.copy(HOME_DIRECTION).multiplyScalar(homeDistance);
  }, [homeDistance]);

  useEffect(() => {
    home.current.copy(HOME_DIRECTION).multiplyScalar(homeDistance);
    camera.position.copy(home.current);
    camera.lookAt(0, 0, 0);
    camera.fov = BASE_FOV;
    camera.updateProjectionMatrix();
    // `homeDistance` is deliberately not a dependency: see the note above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, framing]);

  // Cancel the flight the moment the user touches the scene.
  useEffect(() => {
    if (!enabled) return;
    const el = gl.domElement;
    const cancel = () => {
      active.current = false;
    };
    el.addEventListener("pointerdown", cancel);
    el.addEventListener("wheel", cancel, { passive: true });
    return () => {
      el.removeEventListener("pointerdown", cancel);
      el.removeEventListener("wheel", cancel);
    };
  }, [enabled, gl]);

  useEffect(() => {
    if (!enabled) return;
    const currentTarget = controls?.target ?? new Vector3();

    from.current.copy(camera.position);
    fromTarget.current.copy(currentTarget);
    fromFov.current = camera.fov;
    flight.value = 0;
    flight.velocity = 0;

    if (selectedId) {
      const object = scene.getObjectByName(selectedId);
      if (!object) {
        active.current = false;
        return;
      }
      const box = new Box3().setFromObject(object);
      const center = box.getCenter(new Vector3());
      const size = box.getSize(new Vector3()).length();

      const distance = clamp01((size + 1.2) / 6) * 2.6 + 1.9;
      const direction = camera.position.clone().sub(center).normalize();
      // Lift the arrival point a little so we are never looking from below.
      direction.y = Math.max(direction.y, 0.22);
      direction.normalize();

      toTarget.current.copy(center);
      to.current.copy(center).add(direction.multiplyScalar(distance));
      toFov.current = FOCUS_FOV;
    } else {
      toTarget.current.set(0, 0, 0);
      to.current.copy(home.current);
      toFov.current = BASE_FOV;
    }

    // Arc control point: mid-way, pushed outward and up.
    control.current
      .copy(from.current)
      .lerp(to.current, 0.5)
      .add(new Vector3(0, to.current.distanceTo(from.current) * 0.2, 0));

    active.current = true;
    // A flight is a ref, not a prop, so the demand loop has to be told.
    invalidate();
  }, [selectedId, focusNonce, enabled, camera, controls, scene, flight, home, invalidate]);

  useFrame((_state, delta) => {
    if (!active.current || !controls) return;
    const dt = Math.min(delta, 1 / 20);

    stepSpring(flight, 1, dt, SPRING.camera);
    const k = clamp01(flight.value);
    const inv = 1 - k;

    // Quadratic Bézier: the curve is what makes it an arc and not a slide.
    const a = inv * inv;
    const b = 2 * inv * k;
    const c = k * k;
    camera.position.set(
      a * from.current.x + b * control.current.x + c * to.current.x,
      a * from.current.y + b * control.current.y + c * to.current.y,
      a * from.current.z + b * control.current.z + c * to.current.z,
    );

    controls.target.set(
      fromTarget.current.x + (toTarget.current.x - fromTarget.current.x) * k,
      fromTarget.current.y + (toTarget.current.y - fromTarget.current.y) * k,
      fromTarget.current.z + (toTarget.current.z - fromTarget.current.z) * k,
    );

    camera.fov = fromFov.current + (toFov.current - fromFov.current) * k;
    camera.updateProjectionMatrix();
    controls.update();

    if (k > 0.999) {
      active.current = false;
      camera.fov = toFov.current;
      camera.updateProjectionMatrix();
    } else {
      // Still in flight: keep the loop alive until it lands.
      invalidate();
    }
  });

  return null;
}

export interface ExplorerStageProps {
  device: Device;
  explode: ExplodeTarget;
  selectedId: string | null;
  hoveredId: string | null;
  mode: ViewMode;
  isolate: boolean;
  hiddenIds: ReadonlySet<string>;
  removedIds: ReadonlySet<string>;
  /** Parts the selected part touches, drawn as link lines on the model. */
  links?: readonly string[];
  focusNonce: number;
  /** Section cut position for the USB shell, or null for a whole model. */
  sectionShell?: number | null;
  section?: number | null;
  /** Keep the drawing buffer so the explorer can save the frame it shows. */
  preserveBuffer?: boolean;
  /** Show the touch zoom / fit pill. Hidden when another card owns the stage. */
  zoomControls?: boolean;
  /** The cap and the push-slide, if this drive has either. */
  mechanism?: MechanismState;
  /** A gesture worked by the Try it control, on a hand-built model. */
  gesture?: ModelGesture | null;
  dragId?: string | null;
  onPartDrag?: (id: string, dxPixels: number) => void;
  onHoverPart?: (id: string | null) => void;
  onSelectPart?: (id: string) => void;
  onPointerMissed?: () => void;
  renderCallout?: (part: Part) => React.ReactNode;
}

export function ExplorerStage({  device,
  explode,
  selectedId,
  hoveredId,
  mode,
  isolate,
  hiddenIds,
  removedIds,
  links,
  focusNonce,
  sectionShell = null,
  section = null,
  preserveBuffer = false,
  zoomControls = true,
  mechanism,
  gesture = null,
  dragId = null,
  onPartDrag,
  onHoverPart,
  onSelectPart,
  onPointerMissed,
  renderCallout,
}: ExplorerStageProps) {
  const framing = useMemo(() => deviceFraming(device), [device]);
  const zoomActions = useRef<StageZoomActions | null>(null);
  const start = HOME_DIRECTION.clone().multiplyScalar(
    fitDistance(framing.assembled, BASE_FOV, 1, HOME_MARGIN),
  );

  return (
    <div className="relative h-full w-full">
      <div aria-hidden className="stage-glow" />
      <ViewerCanvas
      className="canvas-frame canvas-frame-plain relative z-10"
      cameraPosition={[start.x, start.y, start.z]}
      fov={BASE_FOV}
      loadingLabel="Building the model"
      loadingCaption="Building the model"
      // Same reason as the hero: the studio floor is a wide plane, and on this
      // dark panel its edge reads as a rectangle behind the drive.
      ground={false}
      preserveBuffer={preserveBuffer}
      onPointerMissed={onPointerMissed}
    >
      <ArcFocus
        selectedId={selectedId}
        focusNonce={focusNonce}
        framing={framing}
        enabled
      />
      <ExplorerZoomRig actions={zoomActions} framing={framing} />
      <SectionCut at={section ?? sectionShell} />
      <DeviceModel
        device={device}
        target={explode}
        hoveredId={hoveredId}
        selectedId={selectedId}
        hiddenIds={hiddenIds}
        removedIds={removedIds}
        links={links}
        mode={mode}
        isolate={isolate}
        mechanism={mechanism}
        gesture={gesture}
        dragId={dragId}
        onPartDrag={onPartDrag}
        onHoverPart={onHoverPart}
        onSelectPart={onSelectPart}
        renderCallout={renderCallout}
      />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        enablePan
        minDistance={framing.assembled * 0.55}
        maxDistance={framing.exploded * 4.5}
        maxPolarAngle={Math.PI * 0.9}
      />
      </ViewerCanvas>
      {zoomControls && (
        <StageZoomControls
          onZoomIn={() => zoomActions.current?.zoomIn()}
          onZoomOut={() => zoomActions.current?.zoomOut()}
          onFit={() => zoomActions.current?.fit()}
        />
      )}
    </div>
  );
}
