import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { PerspectiveCamera } from "three";
import { DeviceModel } from "./DeviceModel";
import { ViewerCanvas } from "./ViewerCanvas";
import { FRAMING, HOME_DIRECTION, deviceFraming, fitDistance } from "./framing";
import type { Device } from "@/lib/devices";

const CARD_FOV = FRAMING.card.fov;
const CARD_MARGIN = FRAMING.card.margin;

function CardRig({
  distance,
  reduced,
}: {
  distance: number;
  reduced: boolean;
}) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const angle = useRef(0.85);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    if (!reduced) angle.current += dt * 0.16;

    const polar = 1.18;
    camera.position.set(
      distance * Math.sin(polar) * Math.sin(angle.current),
      distance * Math.cos(polar),
      distance * Math.sin(polar) * Math.cos(angle.current),
    );
    camera.lookAt(0, 0, 0);
  });

  return null;
}

export interface CardStageProps {
  device: Device;
  hovered: boolean;
  reduced: boolean;
}

/**
 * The live card on the library page. Same model, same headroom: hovering lifts
 * the cap and shell off so the card previews what the explorer does.
 */
export function CardStage({ device, hovered, reduced }: CardStageProps) {
  const framing = useMemo(() => deviceFraming(device), [device]);
  const distance = fitDistance(framing.assembled, CARD_FOV, 1.35, CARD_MARGIN);
  const explode = useRef(0);
  const start = HOME_DIRECTION.clone().multiplyScalar(distance);

  useEffect(() => {
    explode.current = hovered ? (reduced ? 0.22 : 0.42) : 0;
  }, [hovered, reduced]);

  // A card is a preview, not the subject: the canvas is a few hundred pixels
  // tall and there may be one or two of them on screen, so it draws at device
  // pixel ratio 1 with the small environment bake and a small shadow buffer.
  // That is roughly a quarter of the fill rate of the viewer, and nothing in
  // the card is big enough for the difference to be visible.
  return (
    <ViewerCanvas
      className="canvas-frame"
      cameraPosition={[start.x, start.y, start.z]}
      fov={CARD_FOV}
      loadingLabel="Loading model"
      maxDpr={1}
      envResolution={128}
      shadowResolution={160}
    >
      <CardRig distance={distance} reduced={reduced} />
      <DeviceModel device={device} target={explode} interactive={false} />
    </ViewerCanvas>
  );
}
