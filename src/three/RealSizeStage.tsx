import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import type { OrthographicCamera } from "three";
import { DeviceModel } from "./DeviceModel";
import { ViewerCanvas } from "./ViewerCanvas";
import type { Device } from "@/lib/devices";

/**
 * 96 CSS pixels to the inch is not a guess — it is what the CSS pixel is
 * defined as. 1 mm is therefore 3.7795 CSS px, and a 53 mm drive drawn at that
 * scale is 200 px across on every screen that reports CSS pixels honestly.
 * Phone browsers often do not, which is why the view carries a card-sized
 * calibration outline rather than claiming a precision it cannot know.
 */
export const MM_TO_CSS_PX = 96 / 25.4;

/** The model's own group is scaled to a tenth: one world unit is ten mm. */
const MODEL_SCALE = 0.1;

/** A bank card, in millimetres. The one object everybody has to hand. */
export const CARD_MM = { length: 85.6, width: 53.98 };

/**
 * Point an orthographic camera straight down at the model, with a zoom that
 * makes one millimetre exactly `scale` times its CSS size.
 *
 * Orthographic is the whole trick: a perspective camera changes scale with
 * distance, so a drive is only ever "life size" at one depth. Here every
 * millimetre is the same number of pixels wherever it is in the frame.
 */
function TopDown({ scale }: { scale: number }) {
  const camera = useThree((state) => state.camera) as OrthographicCamera;
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    camera.up.set(0, 0, -1);
    camera.position.set(0, 60, 0);
    camera.lookAt(0, 0, 0);
    camera.zoom = (MM_TO_CSS_PX * scale) / MODEL_SCALE;
    camera.near = 1;
    camera.far = 200;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, scale, invalidate]);

  return null;
}

export interface RealSizeStageProps {
  device: Device;
  /** Calibration: 1 = the CSS definition of a millimetre. */
  scale: number;
}

/**
 * The drive at one-to-one, seen from above.
 *
 * No orbit controls on purpose: this is a measuring view, not a viewer. The
 * camera cannot drift and the scale cannot change under the user's hand — only
 * the calibration does, and that is deliberate, because a phone's CSS pixel is
 * not a fixed fraction of an inch.
 */
export function RealSizeStage({ device, scale }: RealSizeStageProps) {
  const cardWidth = CARD_MM.length * MM_TO_CSS_PX * scale;
  const cardHeight = CARD_MM.width * MM_TO_CSS_PX * scale;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <ViewerCanvas
        orthographic
        cameraPosition={[0, 60, 0]}
        className="canvas-frame canvas-frame-plain relative z-10"
        loadingLabel="Laying the drive out at one to one"
        loadingCaption="Real size"
        ground={false}
        preserveBuffer
      >
        <TopDown scale={scale} />
        <DeviceModel device={device} interactive={false} />
      </ViewerCanvas>

      {/*
        The calibration target. It is drawn in CSS pixels at the same scale as
        the model, so holding a real card against it is an honest check: if the
        card and the outline disagree, the whole view is off by that ratio and
        the slider beside it corrects it.
      */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-20">
        <div
          style={{
            width: `${cardWidth}px`,
            height: `${cardHeight}px`,
            border: "1px dashed rgba(255,255,255,0.35)",
            borderRadius: `${3.18 * MM_TO_CSS_PX * scale}px`,
            background: "rgba(255,255,255,0.02)",
          }}
        />
        <p className="mono mt-2 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
          bank card · 85.6 × 54 mm
        </p>
      </div>

      <div className="mono pointer-events-none absolute right-4 top-4 z-20 text-right text-[10px] uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
        <div>1:1 · top view</div>
        <div className="mt-1">{Math.round(scale * 100)}% of 96 dpi</div>
      </div>
    </div>
  );
}
