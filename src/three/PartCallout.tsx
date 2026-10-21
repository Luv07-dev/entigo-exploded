import { Html } from "@react-three/drei";
import { partTopOffset } from "./build-part";
import type { Part } from "@/lib/devices";

/**
 * The opaque name plate over a part: its spec above, its name below. Shared by
 * the procedural drives (anchored through drei's `Html`) and the scanned mice
 * (anchored by projecting the part's centre), so a part reads the same way on
 * both kinds of model.
 */
export function CalloutChip({ name, spec }: { name: string; spec: string }) {
  return (
    <div
      className="flex flex-col items-center gap-0.5 rounded-lg px-3 py-2 whitespace-nowrap"
      style={{
        // An opaque chip: a label pinned over a live canvas that asked the
        // browser for a backdrop filter was re-filtered on every frame.
        background: "rgba(8,8,10,0.96)",
        border: "1px solid #2f2f2f",
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.04)",
      }}
    >
      <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
        {spec}
      </span>
      <span className="text-xs font-medium text-white">{name}</span>
    </div>
  );
}

/** The thin line from a plate down to the dot that marks the part. */
export function CalloutLeader({ height = 30 }: { height?: number }) {
  return (
    <svg width="2" height={height} aria-hidden style={{ display: "block" }}>
      <line
        x1="1"
        y1="0"
        x2="1"
        y2={height}
        stroke="#4a4a4a"
        strokeWidth="1"
        className="callout-stroke"
      />
    </svg>
  );
}

/** The dot that sits on the part itself. */
export function CalloutDot() {
  return (
    <span
      style={{
        width: 6,
        height: 6,
        borderRadius: 999,
        background: "var(--accent-live)",
        boxShadow: "0 0 0 3px rgba(91,157,255,0.16)",
      }}
    />
  );
}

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
        <CalloutChip name={part.name} spec={part.spec} />
        <CalloutLeader />
        <CalloutDot />
      </div>
    </Html>
  );
}
