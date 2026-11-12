import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { PerspectiveCamera } from "three";
import { DeviceModel } from "./DeviceModel";
import { ViewerCanvas, type CaptureRequest } from "./ViewerCanvas";
import { LogoLoader } from "@/components/LogoLoader";

import { FRAMING, HOME_DIRECTION, deviceFraming, fitDistance } from "./framing";
import type { Device } from "@/lib/devices";

const CARD_FOV = FRAMING.card.fov;
const CARD_MARGIN = FRAMING.card.margin;

/** The card's one camera pose, shared by the live rig and the still image. */
const CARD_ANGLE = 0.85;
const CARD_POLAR = 1.18;

function placeCardCamera(camera: PerspectiveCamera, distance: number, angle: number) {
  camera.position.set(
    distance * Math.sin(CARD_POLAR) * Math.sin(angle),
    distance * Math.cos(CARD_POLAR),
    distance * Math.sin(CARD_POLAR) * Math.cos(angle),
  );
  camera.lookAt(0, 0, 0);
}

/**
 * The card's camera. A spinning card is a live card — the cursor is over it —
 * and while it spins it keeps asking for frames; the moment it stops (a still,
 * or reduced motion) it places the camera once and asks for nothing.
 *
 * The distance is solved against the canvas the card actually got, the same way
 * the measured panel does it. A fixed 1.35 aspect was tuned for the old
 * full-width shelf row; once cards sit in a catalogue grid (and a phone card is
 * close to square) that assumption is narrower than the canvas, and the model
 * is cropped. Re-solving on resize also fixes a rotation, which is the other
 * time a card changes shape.
 */
function CardRig({ radius, spin }: { radius: number; spin: boolean }) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const angle = useRef(CARD_ANGLE);
  const aspect = Math.max(0.4, size.width / Math.max(1, size.height));
  const distance = useMemo(
    () => fitDistance(radius, CARD_FOV, aspect, CARD_MARGIN),
    [radius, aspect],
  );

  useEffect(() => {
    if (spin) return;
    placeCardCamera(camera, distance, angle.current);
    invalidate();
  }, [spin, camera, distance, invalidate]);

  useFrame((_state, delta) => {
    if (!spin) return;
    const dt = Math.min(delta, 1 / 20);
    angle.current += dt * 0.16;
    placeCardCamera(camera, distance, angle.current);
    invalidate();
  });

  return null;
}

export interface CardStageProps {
  device: Device;
  reduced: boolean;
  /** Set to take a still image of this card instead of running it live. */
  capture?: CaptureRequest;
  /** Fired once the canvas has drawn its first frame. */
  onReady?: () => void;
  /**
   * Frame class for the canvas. The library passes the transparent one, so the
   * still image behind it stays visible until the live model has drawn and can
   * cross-fade in, rather than a black plate appearing under the cursor.
   */
  className?: string;
}

/**
 * A card on the library page. It is only ever mounted for the card the cursor
 * is over: the still image holds the shelf, and this is what appears on top of
 * it and turns the device so the card previews the object in the round. The
 * teardown belongs to the explorer, not to a hover. Unmounting it takes the
 * renderer, every geometry, every material and the WebGL context with it —
 * see `ViewerCanvas`.
 */
export function CardStage({
  device,
  reduced,
  capture,
  onReady,
  className = "canvas-frame",
}: CardStageProps) {
  const framing = useMemo(() => deviceFraming(device), [device]);
  // The initial pose only has to point the right way: `CardRig` re-solves the
  // distance against the canvas it actually measured before the first frame.
  const start = HOME_DIRECTION.clone().multiplyScalar(
    fitDistance(framing.assembled, CARD_FOV, 1.35, CARD_MARGIN),
  );
  const explode = useRef(0);

  // 1.5, not 2: a card is a preview and fill rate is what an integrated GPU
  // runs out of first. No contact shadow either — it is a second pass over the
  // whole model every frame, and the card already sits on a black plate.
  return (
    <ViewerCanvas
      className={className}
      cameraPosition={[start.x, start.y, start.z]}
      fov={CARD_FOV}
      loadingLabel="Loading model"
      loadingComponent={<LogoLoader size={28} label="Loading model" color="#ffffff" />}
      maxDpr={1.5}
      envResolution={128}
      shadowResolution={160}
      shadows={false}
      ground={false}
      capture={capture}
      onReady={onReady}
    >
      <CardRig radius={framing.assembled} spin={capture === undefined && !reduced} />
      <DeviceModel
        device={device}
        target={explode}
        interactive={false}
        snap={capture !== undefined}
      />
    </ViewerCanvas>
  );
}
