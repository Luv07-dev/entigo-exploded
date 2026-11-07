import type { CSSProperties, ReactElement } from "react";

export interface WayglimBackgroundProps {
  /** Class applied to the root layer. */
  className?: string;
  /** Extra inline styles merged after the layer's layout styles. */
  style?: CSSProperties;
  /** `fill` covers a positioned parent; `block` uses the studio aspect ratio. */
  layout?: "fill" | "block";
  /** Freeze the ribbon without unmounting it. */
  paused?: boolean;
  /** Optional accessible label. Omit for a decorative background. */
  label?: string;
}

export default function WayglimBackground(
  props: WayglimBackgroundProps,
): ReactElement;
