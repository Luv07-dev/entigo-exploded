import type { PartShape } from "./devices";
import { STIFFENER_BLEED, fingerZ } from "./variant";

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
    case "endCap":
      // A plate seen end-on: rounded in YZ, thin along X.
      return [shape.thickness / 2, shape.size[0] / 2, shape.size[1] / 2];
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
      // runs past the pads at both ends. The envelope is measured from the pads
      // themselves — their pitch and their own width — so it cannot disagree
      // with the geometry the way a declared span can.
      const bleed = shape.stiffener === false ? 0 : STIFFENER_BLEED;
      const padHalf = (shape.padWidth ?? 1.5) / 2;
      let rowHalf = 0;
      for (let i = 0; i < shape.count; i += 1) {
        rowHalf = Math.max(rowHalf, Math.abs(fingerZ(i, shape.count)) + padHalf);
      }
      const stiffHalf = shape.stiffener === false ? 0 : shape.span / 2;
      /*
       * Along the tongue the front row is the leading edge: the second row of a
       * USB 3.0 tongue sits *behind* it, inside the body. Counting the stagger in
       * both directions made the bound reach 2.5 mm past the plug's mouth, which
       * pulled the whole drive off centre when the model was re-centred on its
       * own outline and added millimetres to the length in the spec sheet.
       */
      return [shape.length / 2 + bleed, shape.thickness / 2, Math.max(rowHalf, stiffHalf)];
    }
    case "board": {
      /*
       * The board's own slab is only part of its height: a Type-A tongue is
       * built up by its moulded backing underneath (0.7 mm) and by the tab's
       * build-up over it, so the envelope has to be the tongue's stack rather
       * than the raw plate — the camera and the envelope both describe the part
       * that is actually built.
       */
      const slab = shape.thickness / 2;
      const backing = slab + (shape.tongueBacking ?? 0);
      const built = (shape.tongueThickness ?? shape.thickness) / 2;
      return [shape.length / 2, Math.max(slab, backing, built), shape.width / 2];
    }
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
    case "spring": {
      // The wire stands proud of the coil radius in the two axes across the
      // axis, and the closed end coils reach a little past the free length.
      const across = shape.radius + shape.wire;
      const along = shape.height / 2 + shape.wire / 2;
      const axis = shape.axis ?? "x";
      if (axis === "y") return [across, along, across];
      if (axis === "z") return [across, across, along];
      return [along, across, across];
    }
    case "sliderButton": {
      /*
       * The flange under the casing roof is wider than the button's own stem,
       * because that is what stops it coming out of the slot. The origin is the
       * pad's seat — the plane it is bedded into the roof on — so the part
       * reaches further above that plane (pad and grip ribs) than below it
       * (neck and flange).
       */
      const base = shape.base;
      const alongX = base
        ? Math.max(shape.size[0] / 2, base.front ?? base.length / 2, base.back ?? base.length / 2)
        : shape.size[0] / 2;
      const acrossZ = base ? Math.max(shape.size[2] / 2, base.width / 2) : shape.size[2] / 2;
      const padHeight = shape.size[1] * 0.62;
      const below = shape.size[1] - padHeight + (base?.thickness ?? 0) + 0.1;
      return [alongX, Math.max(padHeight + 0.3, below), acrossZ];
    }
    case "carriage":
    case "pawl":
    case "sensor":
    case "connector":
      return [shape.size[0] / 2, shape.size[1] / 2, shape.size[2] / 2];
    case "bezel":
      return [shape.depth / 2, shape.height / 2, shape.width / 2];
    case "ring":
      return [shape.size[0] / 2, shape.thickness / 2, shape.size[1] / 2];
    case "lightPipe":
      return [shape.size[0] / 2, shape.size[1] / 2, shape.size[2] / 2];
    case "cShell":
      return [shape.length / 2, shape.height / 2, shape.width / 2];
    case "cTongue":
      // The nose is chamfered and the pads stand proud of the plate.
      return [shape.length / 2, shape.thickness / 2 + 0.12, shape.width / 2];
    case "flex":
      // A ribbon that steps sideways: the envelope has to allow for the step in
      // Y as well as the thickness of the sweep.
      return [shape.length / 2, shape.bend + shape.thickness, shape.width / 2 + 0.4];
    case "cob":
      // The dome's base sits at the bottom of the envelope, on the board.
      return [shape.size[0] / 2, shape.height / 2, shape.size[1] / 2];
    case "cardFrame":
      return [shape.size[0] / 2, shape.thickness / 2, shape.size[1] / 2];
    case "clip":
      return [shape.size[0] / 2, shape.size[1] / 2, shape.size[2] / 2];
  }
}
