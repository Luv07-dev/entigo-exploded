import { Html } from "@react-three/drei";
import { partTopOffset } from "./build-part";
import { CalloutChip, CalloutDot, CalloutLeader } from "./Callout";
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
        <CalloutChip name={part.name} spec={part.spec} />
        <CalloutLeader />
        <CalloutDot />
      </div>
    </Html>
  );
}
