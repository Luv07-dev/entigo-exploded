import type { Device, Part } from "./devices";
import { shapeHalfExtent } from "./part-shape";

/**
 * Which parts a part sits against, worked out from the model's own geometry.
 *
 * This is a proximity map, not a netlist. The copy on each part still says what
 * it is wired to in words; these links answer a different, visible question —
 * which surfaces in *this* model come into contact — so it should never be
 * presented as an electrical schematic. The distinction is on screen wherever
 * the links appear.
 *
 * Only the procedural devices need this helper. The scanned models have exact
 * vertex bounds, and their viewer answers the same question from those boxes.
 */
interface Box {
  min: [number, number, number];
  max: [number, number, number];
}

function boxOf(part: Part): Box {
  const half = shapeHalfExtent(part.shape);
  const [x, y, z] = part.position;
  return {
    min: [x - half[0], y - half[1], z - half[2]],
    max: [x + half[0], y + half[1], z + half[2]],
  };
}

/**
 * Whether `outer` swallows `inner` entirely.
 *
 * An enclosing moulding is not touching the chip inside it, however close
 * their bounding boxes look: every chip is inside the casing, so without this
 * rule every chip's nearest neighbour would be the shell around it. A cap that
 * covers the nose of a plug only encloses part of it, so it is not excluded and
 * remains the plug's neighbour, which is what it is.
 */
function contains(outer: Box, inner: Box): boolean {
  const eps = 0.01;
  for (let axis = 0; axis < 3; axis += 1) {
    if (outer.min[axis] > inner.min[axis] + eps) return false;
    if (outer.max[axis] < inner.max[axis] - eps) return false;
  }
  return true;
}

/** Distance between the nearest faces of two boxes; zero when they overlap. */
function gap(a: Box, b: Box): number {
  let sum = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    const delta = Math.max(0, a.min[axis] - b.max[axis], b.min[axis] - a.max[axis]);
    sum += delta * delta;
  }
  return Math.sqrt(sum);
}

/**
 * The moulded pieces that wrap other parts rather than sit against them.
 *
 * A casing is close to everything inside it by construction, which would make
 * it the first "touching" part of every chip on the board. It is only excluded
 * when the selected part is not itself one of these: a cap really does meet the
 * plug shell it covers, so the rule must not cut that link.
 */
const ENCLOSURE = /casing|shell|cap\b|clip|loop|frame|tube|band\b|carrier|housing|cradle|holder/i;

function centreDistance(a: Part, b: Part): number {
  return Math.hypot(
    a.position[0] - b.position[0],
    a.position[1] - b.position[1],
    a.position[2] - b.position[2],
  );
}

/**
 * The nearest distinct parts to `partId`, smallest gap first.
 *
 * Two rules keep the answer readable: a shell is not offered as the neighbour
 * of the part it encloses, and hidden or removed parts are excluded by the
 * caller so no line ends in mid-air. This answers which surfaces are closest
 * in the model, not which pads are wired together.
 */
export function nearestParts(
  device: Device,
  partId: string | null,
  limit = 3,
  exclude?: ReadonlySet<string>,
): Part[] {
  if (!partId) return [];
  const selected = device.parts.find((part) => part.id === partId);
  if (!selected) return [];
  const source = boxOf(selected);
  const sourceIsEnclosure = ENCLOSURE.test(selected.id);

  return device.parts
    .filter((part) => part.id !== partId)
    .filter((part) => !exclude?.has(part.id))
    .filter((part) => !contains(boxOf(part), source))
    .filter((part) => sourceIsEnclosure || !ENCLOSURE.test(part.id))
    .map((part) => ({ part, gap: gap(source, boxOf(part)) }))
    .sort((a, b) => a.gap - b.gap || centreDistance(selected, a.part) - centreDistance(selected, b.part))
    .slice(0, limit)
    .map((entry) => entry.part);
}
