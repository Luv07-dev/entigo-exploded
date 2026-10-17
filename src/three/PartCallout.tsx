import { Html } from "@react-three/drei";
import { partTopOffset } from "./build-part";
import type { Part } from "@/lib/devices";

/**
 * A label anchored to the selected part. It is real DOM positioned by drei
 * from the part's projected world position, so the text stays crisp and the
 * leader line can draw itself in with a CSS stroke animation.
 */
export function PartCallout({ part }: { part: Part }) {
  const top = partTopOffset(part) + 2.2;

  return (
    <Html
      position={[0, top, 0]}
      center
      zIndexRange={[30, 0]}
      style={{ pointerEvents: "none" }}
      wrapperClass="entigo-callout"
    >
      <div className="flex flex-col items-center" style={{ pointerEvents: "none" }}>
        <div
          className="flex flex-col items-center gap-0.5 rounded-lg px-3 py-2"
          style={{
            // An opaque chip: a label pinned over a live canvas that asked the
            // browser for a backdrop filter was re-filtered on every frame.
            background: "rgba(8,8,10,0.96)",
            border: "1px solid #2f2f2f",
            boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.04)",
          }}
        >
          <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
            {part.spec}
          </span>
          <span className="whitespace-nowrap text-xs font-medium text-white">
            {part.name}
          </span>
        </div>

        {/* Leader line: drawn in, not faded in. */}
        <svg width="2" height="30" aria-hidden style={{ display: "block" }}>
          <line
            x1="1"
            y1="0"
            x2="1"
            y2="30"
            stroke="#4a4a4a"
            strokeWidth="1"
            className="callout-stroke"
          />
        </svg>

        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: 999,
            background: "var(--accent-live)",
            boxShadow: "0 0 0 3px rgba(91,157,255,0.16)",
          }}
        />
      </div>
    </Html>
  );
}
