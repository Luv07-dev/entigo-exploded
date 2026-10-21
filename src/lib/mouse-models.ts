import type { MouseConfig } from "./mouse";
import { compactMouse } from "@/mouse/compact";
import { gamingMouse } from "@/mouse/gaming";
import { touchMouse } from "@/mouse/touch";
import { verticalMouse } from "@/mouse/vertical";

/**
 * The mice the library ships with.
 *
 * Each one is a `MouseConfig`: dimensions, anchors, tints and the parts it
 * carries. There is no per-model geometry code, so this list is the whole of
 * what "a new mouse" means — the shell, the part list, the spec sheet, the
 * library card and the explorer page are all derived from it.
 */
export const MOUSE_MODELS: MouseConfig[] = [
  gamingMouse,
  compactMouse,
  touchMouse,
  verticalMouse,
];

/** The model an unidentified mouse opens as. */
export const CLOSEST_MATCH_MOUSE_ID = "mouse-compact";
