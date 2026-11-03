/**
 * Touch zoom for the explorer's model stage.
 *
 * Pinch is the gesture people reach for, but it is invisible. These buttons
 * make the same operation discoverable and give a way back to the fitted view
 * when a part has been exploded or a pinch has gone too far.
 */
export function StageZoomControls({
  onZoomOut,
  onFit,
  onZoomIn,
  className = "",
}: {
  onZoomOut: () => void;
  onFit: () => void;
  onZoomIn: () => void;
  className?: string;
}) {
  const control =
    "flex h-10 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 active:bg-white/15";

  return (
    <div
      role="group"
      aria-label="Model zoom"
      className={`pointer-events-auto absolute bottom-3 right-3 z-30 flex items-center gap-0.5 rounded-full p-0.5 lg:hidden ${className}`}
      style={{
        border: "1px solid var(--hairline)",
        background: "rgba(8,9,11,0.94)",
        boxShadow: "0 10px 30px rgba(0,0,0,0.48)",
      }}
    >
      <button
        type="button"
        onClick={onZoomOut}
        aria-label="Zoom out"
        title="Zoom out"
        className={`${control} w-10 text-[19px]`}
      >
        −
      </button>
      <span aria-hidden className="h-4 w-px" style={{ background: "var(--hairline)" }} />
      <button
        type="button"
        onClick={onFit}
        aria-label="Fit the whole model in view"
        title="Fit the whole model in view"
        className={`${control} px-2.5`}
      >
        <span className="mono text-[9px] uppercase tracking-[0.12em]">Fit</span>
      </button>
      <span aria-hidden className="h-4 w-px" style={{ background: "var(--hairline)" }} />
      <button
        type="button"
        onClick={onZoomIn}
        aria-label="Zoom in"
        title="Zoom in"
        className={`${control} w-10 text-[19px]`}
      >
        +
      </button>
    </div>
  );
}
