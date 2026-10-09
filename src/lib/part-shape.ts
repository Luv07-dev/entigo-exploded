import type { PartShape } from "./devices";
import { CONTACT_HALF_WIDTH, STIFFENER_BLEED } from "./variant";

/**
 * Half the extent of a part's own geometry, in millimetres, along each axis.
 *
 * Shape kinds carry their dimensions, and this is the one place that reads them
 * — the framing bound in `src/three/framing.ts` and the generated envelopes in
 * `src/lib/pendrive.ts` both go through here, so they cannot describe the same
 * part differently.
 *
 * It lives in its own module rather than in `devices.ts` because `pendrive.ts`
 * needs it while `devices.ts` needs the devices `pendrive.ts` produces: keeping
 * the import type-only on both sides keeps that cycle erased at runtime.
 */
export function shapeHalfExtent(shape: PartShape): [number, number, number] {
  switch (shape.kind) {
    case "box":
      return [shape.size[0] / 2, shape.size[1] / 2, shape.size[2] / 2];
    case "plate":
      // slabGeometry(length, thickness, width): length along X, thickness Y, width Z.
      return [shape.size[0] / 2, shape.thickness / 2, shape.size[1] / 2];
    case "cylinder": {
      const axis = shape.axis ?? "y";
      const r = shape.radius;
      const h = shape.height / 2;
      if (axis === "x") return [h, r, r];
      if (axis === "z") return [r, r, h];
      return [r, h, r];
    }
    case "torus": {
      const r = shape.radius + shape.tube;
      return [r, r, r];
    }
    case "tray":
      // Plan footprint, height of this half along Y. A seam cut still uses the
      // closed envelope, so the camera cannot run inside the missing wall.
      return [shape.size[0] / 2, shape.height / 2, shape.size[1] / 2];
    case "tube":
      return [shape.size[0] / 2, shape.size[1] / 2, shape.size[2] / 2];
    case "swivelArm":
      // The bracket folds below the plate and the detent hangs a little lower
      // still, so the arm's own height is plate half plus the deepest fold.
      return [
        shape.size[0] / 2,
        shape.thickness / 2 + Math.max(shape.fold, shape.detent ? 0.6 : 0),
        shape.size[1] / 2,
      ];
    case "plugShell":
      // The envelope is the outer mouth of the shell plus the rear tabs that
      // reach past the main body. A section cut keeps the same outline.
      return [shape.length / 2, shape.height / 2, shape.width / 2];
    case "fingers": {
      // Two things make this part wider than one pad: the second row of a
      // USB 3.0 tongue is set back behind the first, and the amber stiffener
      // runs past the pads at both ends.
      const stagger = shape.count > 4 ? (shape.stagger ?? 1.6) : 0;
      const bleed = shape.stiffener === false ? 0 : STIFFENER_BLEED;
      return [
        shape.length / 2 + Math.max(stagger, bleed),
        shape.thickness / 2,
        Math.max(shape.span / 2, CONTACT_HALF_WIDTH),
      ];
    }
    case "board":
      return [shape.length / 2, shape.thickness / 2, shape.width / 2];
    case "chip": {
      // Gull-wing leads stand proud of the package on both long edges and a
      // ball-grid package shows a substrate rim: the envelope has to account for
      // whichever it is, or the framing would crop the terminals.
      const lead = shape.legs === "gullwing" ? 1.45 : shape.legs === "bga" ? 0.15 : 0;
      const lid = shape.lens ? 0.3 : 0;
      return [shape.size[0] / 2, shape.size[1] / 2 + lid, shape.size[2] / 2 + lead];
    }
    case "cluster":
      return [shape.size[0] / 2, shape.size[1] / 2, shape.size[2] / 2];
  }
}
