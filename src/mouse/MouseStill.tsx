import { useState } from "react";
import { MouseStage } from "./MouseStage";
import { EXCLUSIVE_SLOT_LIMIT, useCanvasSlot } from "@/lib/use-canvas-slot";
import type { Device } from "@/lib/devices";

/**
 * A library card shows a picture of the mouse, not the mouse: each model is
 * drawn once by a short-lived canvas, read back as an image, and kept. Captures
 * run one at a time through the page-wide canvas pool, and only for a card that
 * is near the viewport.
 */
const STILLS = new Map<string, string>();

export function MouseStill({ device }: { device: Device }) {
  const key = device.id;
  const [url, setUrl] = useState<string | null>(() => STILLS.get(key) ?? null);

  const slot = useCanvasSlot({
    limit: EXCLUSIVE_SLOT_LIMIT,
    margin: "240px",
    enabled: url === null,
  });

  return (
    <div className="canvas-frame">
      <div ref={slot.hostRef} className="relative h-full w-full">
        {url ? (
          <img
            src={url}
            alt=""
            aria-hidden
            draggable={false}
            className="h-full w-full object-contain"
          />
        ) : slot.granted ? (
          <MouseStage
            device={device}
            interactive={false}
            preserve
            fitToCanvas={device.category === "laptop"}
            className="canvas-frame canvas-frame-plain"
            onReady={(canvas) => {
              try {
                const image = canvas.toDataURL("image/png");
                STILLS.set(key, image);
                setUrl(image);
              } catch {
                // A browser that refuses the read-back just keeps the live canvas.
              }
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
