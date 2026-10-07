import {
  BoxGeometry,
  BufferGeometry,
  BufferAttribute,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  Shape,
  TorusGeometry,
  Vector3,
} from "three";
export { Shape } from "three";
import { createMaterial, type MaterialId, type MaterialMaps } from "@/lib/materials";
import { MOUSE_BUILDERS } from "./mouse-parts";
import type { Device, Part, PartShape } from "@/lib/devices";
import {
  PCB_FACE_HEIGHT,
  PCB_TEXTURE_HEIGHT,
  PCB_TEXTURE_WIDTH,
  fingerZ,
  makeRng,
  passiveGrid,
  pcbPlan,
  variantSeed,
  type PcbPlacement,
} from "@/lib/variant";
import { planarUV as planarUVFromUv, topFacingUV } from "./uv";
const planarUV = planarUVFromUv;
export { planarUV };

import { brushedSteelRoughness, chipMarkMap, matteNoiseNormal, passiveMarkMap, pcbMaps } from "./textures";

/* -------------------------------------------------------------------------- */
/*  Geometry helpers                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Everything in this file is built to millimetre dimensions that mean something:
 * a 12.0 × 4.5 × 12.0 USB plug, a 0.9 mm board, a TSOP-48 package. The shapes
 * therefore have to be *exact* — the framing bound and the device envelope read
 * the same numbers — so no chamfer may grow a part. `roundedBoxGeometry` rounds
 * edges inward, and the plan extrusions take an explicit rounded outline.
 */

/** Points used to draw one rounded corner of a moulded plan. */
const PLAN_SEGMENTS = 10;
const CYLINDER_SEGMENTS = 40;
const TORUS_RADIAL = 20;
const TORUS_TUBULAR = 48;

/** A closed loop of points on a circle, in the plan (x, z) plane. */
function circlePoints(radius: number, segments = CYLINDER_SEGMENTS): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return points;
}

/**
 * A rounded rectangle as an explicit polyline. Explicit points matter: a hole
 * has to be traced in the opposite direction to its outline, and a hidden
 * corner in a moulding only reads if it is actually round.
 */
export function roundedRectPoints(
  length: number,
  width: number,
  corner: number,
  perCorner = PLAN_SEGMENTS,
): Array<[number, number]> {
  const hx = length / 2;
  const hy = width / 2;
  const r = Math.max(0.05, Math.min(corner, hx - 0.05, hy - 0.05));
  const points: Array<[number, number]> = [];
  const corners: Array<[number, number, number]> = [
    [hx - r, hy - r, 0],
    [-(hx - r), hy - r, Math.PI / 2],
    [-(hx - r), -(hy - r), Math.PI],
    [hx - r, -(hy - r), (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= perCorner; i += 1) {
      const angle = start + (i / perCorner) * (Math.PI / 2);
      points.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
    }
  }
  return points;
}

export function shapeFromPoints(points: Array<[number, number]>, reverse = false): Shape {
  const ordered = reverse ? [...points].reverse() : points;
  const shape = new Shape();
  shape.moveTo(ordered[0][0], ordered[0][1]);
  for (let i = 1; i < ordered.length; i += 1) shape.lineTo(ordered[i][0], ordered[i][1]);
  shape.closePath();
  return shape;
}

/**
 * Extrude an outline drawn in the plan (x, y → world x, −z) into a flat plate
 * of the given thickness along Y, centred on the part's own origin.
 */
export function extrudeFlat(shape: Shape, thickness: number, segments = 8): BufferGeometry {
  const geo = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: segments,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** A rounded rectangular slab: length along X, thickness along Y, width along Z. */
export function slabGeometry(
  length: number,
  thickness: number,
  width: number,
  corner: number,
  perCorner = PLAN_SEGMENTS,
): BufferGeometry {
  return extrudeFlat(shapeFromPoints(roundedRectPoints(length, width, corner, perCorner)), thickness);
}

/** A flat plate from an explicit plan polygon. */
function polygonPlate(points: Array<[number, number]>, thickness: number): BufferGeometry {
  return extrudeFlat(shapeFromPoints(points), thickness);
}

/**
 * A box with rounded edges, built so its bounding box is exactly `size`. The
 * corners are pulled in from the surface rather than added to it, which is what
 * lets a 0.4 mm shell wall keep being 0.4 mm.
 */
export function roundedBoxGeometry(
  size: [number, number, number],
  radius = 0.06,
  segments = 3,
): BufferGeometry {
  const r = Math.max(0, Math.min(radius, Math.min(size[0], size[1], size[2]) * 0.45));
  if (r <= 0.004) return new BoxGeometry(size[0], size[1], size[2]);

  const geometry = new BoxGeometry(size[0], size[1], size[2], segments, segments, segments);
  const position = geometry.attributes.position;
  const innerX = size[0] / 2 - r;
  const innerY = size[1] / 2 - r;
  const innerZ = size[2] / 2 - r;
  const point = new Vector3();
  const offset = new Vector3();

  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i);
    const cx = Math.max(-innerX, Math.min(innerX, point.x));
    const cy = Math.max(-innerY, Math.min(innerY, point.y));
    const cz = Math.max(-innerZ, Math.min(innerZ, point.z));
    offset.set(point.x - cx, point.y - cy, point.z - cz);
    const reach = offset.length();
    if (reach < 1e-6) continue;
    offset.multiplyScalar(r / reach);
    position.setXYZ(i, cx + offset.x, cy + offset.y, cz + offset.z);
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * A cylinder, or a tube if `hole` is given — the shape a moulded lanyard eye
 * and a rivet washer both need. `axis` picks the axis it is drilled along.
 */
export function cylinderGeometry(
  radius: number,
  height: number,
  segments = CYLINDER_SEGMENTS,
  hole = 0,
  axis: "x" | "y" | "z" = "y",
): BufferGeometry {
  let geometry: BufferGeometry;
  if (hole > 0.02) {
    const outer = shapeFromPoints(circlePoints(radius, segments));
    outer.holes.push(shapeFromPoints(circlePoints(hole, segments), true));
    geometry = extrudeFlat(outer, height);
  } else {
    geometry = new CylinderGeometry(radius, radius, height, segments, 1);
  }
  if (axis === "x") geometry.rotateZ(Math.PI / 2);
  if (axis === "z") geometry.rotateX(Math.PI / 2);
  return geometry;
}

/* -------------------------------------------------------------------------- */
/*  Pieces                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * One mesh inside a part. A part is usually several pieces — a board carries its
 * traces and its silkscreen — and a piece may name its own material, which is
 * how a copper trace on a green board stays copper.
 */
interface Piece {
  geometry: BufferGeometry;
  position?: [number, number, number];
  material?: MaterialId;
  /** Generated maps for this piece: board copper, chip marking, mould texture. */
  maps?: MaterialMaps;
}

const MOULD_EDGE = 0.07;
const METAL_EDGE = 0.04;

function piece(size: [number, number, number], at: [number, number, number], material?: MaterialId, edge = MOULD_EDGE): Piece {
  const radius = Math.min(edge, Math.min(size[0], size[1], size[2]) * 0.4);
  return { geometry: roundedBoxGeometry(size, radius, 3), position: at, material };
}

/** A moulded casing half: a wall around the seam, closed by a roof at the far end. */
function trayPieces(shape: Extract<PartShape, { kind: "tray" }>): Piece[] {
  const [length, width] = shape.size;
  const height = shape.height;
  const wall = Math.min(shape.wall, Math.min(length, width) / 2 - 0.5);
  const ringHeight = Math.max(0.3, height - wall);
  const corner = Math.min(shape.corner, length / 2 - 0.05, width / 2 - 0.05);

  const ring = shapeFromPoints(roundedRectPoints(length, width, corner));
  const pocket = shapeFromPoints(
    roundedRectPoints(length - 2 * wall, width - 2 * wall, Math.max(0.15, corner - wall)),
    true,
  );
  ring.holes.push(pocket);

  const upper = shape.open === "down";
  // The wall runs from the seam under the other half up to the roof; the roof
  // completes the plan, so the two halves meet as one closed moulding.
  const wallGeometry = extrudeFlat(ring, ringHeight);
  const roof = slabGeometry(length, wall, width, corner);
  const pieces: Piece[] = [
    { geometry: wallGeometry, position: [0, upper ? -wall / 2 : wall / 2, 0] },
    { geometry: roof, position: [0, upper ? height / 2 - wall / 2 : -(height / 2 - wall / 2), 0] },
  ];

  /*
   * What is actually inside a moulded half.
   *
   * The seam — the plane where this half meets the other one — is the opening
   * itself, so everything that has to line up with the board is measured from
   * there rather than from the moulding's own centre. That matters because a
   * USB drive's board runs down the middle of the shell, not along its floor:
   * the plug is centred on the drive's axis, and the board has to meet it.
   *
   * Every feature below is inside the cavity the two pieces above describe, so
   * the part's bounding box is unchanged — nothing here can make a casing half
   * bigger than the shell it has to fit inside.
   */
  /** Where this half meets the other one, in the moulding's own frame. */
  const seam = upper ? -height / 2 : height / 2;
  /** From the seam into this half: the body is above the rim for an upper half. */
  const into = upper ? 1 : -1;
  const closed = upper ? height / 2 : -height / 2;
  const floor = Math.min(closed, seam);

  // The seat the board drops into: a ledge on each wall, its top level with the
  // underside of the board so the board cannot rattle and cannot drop.
  if (shape.seatWidth && shape.seatWidth > 1 && !upper) {
    const railZ = Math.min(width / 2 - wall - 0.15, shape.seatWidth / 2 + 0.35);
    for (const side of [-1, 1]) {
      pieces.push(
        piece([length - 5, 0.9, 0.7], [0.6, seam - 0.85, side * railZ], undefined, 0.03),
      );
    }
  }

  // Ribs: low ridges on the other half that press the board down onto its seat,
  // which is the whole reason a casing that rattles is a casing that was opened.
  if (shape.ribs && upper) {
    const ribZ = Math.min(width / 2 - wall - 0.55, (shape.seatWidth ?? width * 0.5) / 2 - 0.35);
    for (const side of [-1, 1]) {
      for (const x of [-length / 4, length / 4]) {
        pieces.push(piece([3.2, 0.8, 0.45], [x, seam + 0.85, side * ribZ], undefined, 0.03));
      }
    }
  }

  // Snap-fit clips: the hooks the other half grabs. Take a blade to these and
  // the casing opens; they are the whole assembly method.
  if (shape.clips && shape.clips > 0) {
    const count = Math.max(2, Math.min(4, shape.clips));
    for (let i = 0; i < count; i += 1) {
      const x = -length / 2 + ((i + 1) / (count + 1)) * length;
      for (const side of [-1, 1]) {
        pieces.push(
          piece([0.6, 1, 0.9], [x, seam + into * 0.5, side * (width / 2 - wall - 0.1)], undefined, 0.08),
        );
      }
    }
  }

  // Screw posts: what a metal-bodied drive uses instead of clips, and the
  // reason an swivel drive comes apart with a screwdriver rather than a blade.
  if (shape.bosses && shape.bosses > 0 && !upper) {
    const postHeight = Math.min(1.8, Math.max(0.6, seam - floor - 0.6));
    for (let i = 0; i < shape.bosses; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = i < 2 ? length / 2 - 3.4 : -length / 2 + 3.4;
      pieces.push({
        geometry: cylinderGeometry(0.85, postHeight, 18, 0.45),
        position: [x, floor + postHeight / 2, side * (width / 2 - wall - 1.4)],
      });
    }
  }

  // The ultrasonic weld ridge around the seam: the hairline of plastic that is
  // melted to fuse the two halves, and the reason a seam is not a straight line.
  if (shape.weld) {
    const weldOuter = shapeFromPoints(
      roundedRectPoints(length - 2 * wall - 0.2, width - 2 * wall - 0.2, Math.max(0.15, corner - wall)),
    );
    weldOuter.holes.push(
      shapeFromPoints(
        roundedRectPoints(length - 2 * wall - 0.9, width - 2 * wall - 0.9, Math.max(0.15, corner - wall)),
        true,
      ),
    );
    pieces.push({
      geometry: extrudeFlat(weldOuter, 0.16),
      position: [0, seam + into * 0.08, 0],
    });
  }

  // The plug exit. Each half carries its share of the opening and the two meet
  // across it, so assembled the pair of collars is one ring around the plug with
  // the parting line running straight through the middle of the socket. The
  // opening is cut to the shell's own outline, so the moulding and the metal
  // agree about where the plug leaves the body.
  if (shape.plugExit) {
    const { height: plugHeight, width: plugWidth } = shape.plugExit;
    const gap = 0.18;
    const outerHeight = plugHeight / 2 + 1.3;
    const outerCentre = seam + into * (outerHeight / 2);
    const holeHeight = Math.max(0.6, plugHeight / 2 - gap);
    const holeCentre = seam + into * (gap + holeHeight / 2);
    const outerWidth = Math.min(plugWidth + 2.6, width - 2 * wall);
    const collar = shapeFromPoints(roundedRectPoints(outerWidth, outerHeight, 1, 8));
    collar.holes.push(
      shapeFromPoints(
        roundedRectPoints(Math.max(1, outerWidth - 2.6), holeHeight, 0.8, 8).map(
          ([x, y]) => [x, y + (holeCentre - outerCentre)] as [number, number],
        ),
        true,
      ),
    );
    pieces.push({
      geometry: extrudeAlongX(collar, 1.6),
      position: [-length / 2 + wall + 0.9, outerCentre, 0],
    });
  }

  return pieces;
}

/** Folded steel or a moulded cover: four walls, one closed end, first lost part always. */
function tubePieces(shape: Extract<PartShape, { kind: "tube" }>): Piece[] {
  const [length, height, width] = shape.size;
  const wall = Math.min(shape.wall, Math.min(height, width) / 3);
  const openPlus = shape.open === "+x";
  const innerY = height / 2 - wall / 2;
  const innerZ = width / 2 - wall / 2;
  const pieces: Piece[] = [
    piece([length, wall, width], [0, innerY, 0], undefined, METAL_EDGE),
    piece([length, wall, width], [0, -innerY, 0], undefined, METAL_EDGE),
    piece([length, height - 2 * wall, wall], [0, 0, innerZ], undefined, METAL_EDGE),
    piece([length, height - 2 * wall, wall], [0, 0, -innerZ], undefined, METAL_EDGE),
  ];

  const closed: [number, number, number] = [openPlus ? -length / 2 + wall / 2 : length / 2 - wall / 2, 0, 0];
  pieces.push(piece([wall, height - 2 * wall, width - 2 * wall], closed, undefined, METAL_EDGE));

  if (shape.dimples) {
    // The two dents that catch a port's spring fingers. You feel these, and the
    // click they make is the only feedback that the drive has seated.
    for (const z of [-2, 2]) {
      pieces.push(piece([1.4, 0.5, 0.5], [2.5, height / 2 - 0.2, z], undefined, METAL_EDGE));
      pieces.push(piece([1.4, 0.5, 0.5], [2.5, -height / 2 + 0.2, z], undefined, METAL_EDGE));
    }
  }

  if (shape.ribs) {
    // Gripping ridges inside a friction cap, which is the whole reason it stays on.
    const ribX = openPlus ? -length / 2 + wall + 0.6 : length / 2 - wall - 0.6;
    const ribHeight = Math.max(0.3, height - 2 * wall - 0.8);
    for (const side of [-1, 1]) {
      pieces.push(
        piece([1.2, ribHeight, 0.5], [ribX, 0, side * (width / 2 - wall - 0.25)], undefined, 0.02),
      );
    }
    if (shape.bumps) {
      // The retention bump: the small pimple the shell's dimple clicks over on
      // the way in, which is what stops a well-used cap falling off. It is on
      // the inside of the top and bottom faces, where the dimples are.
      for (const side of [-1, 1]) {
        pieces.push({
          geometry: cylinderGeometry(0.45, 0.4, 18),
          position: [openPlus ? -length / 2 + 1.6 : length / 2 - 1.6, side * (height / 2 - wall), 0],
          material: "plasticShell",
        });
      }
    }
  }

  return pieces;
}

/** Extrude a profile drawn in the (z, y) plane along X, so the part's axis is X. */
export function extrudeAlongX(profile: Shape, length: number): BufferGeometry {
  const geometry = new ExtrudeGeometry(profile, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 6,
  });
  geometry.translate(0, 0, -length / 2);
  geometry.rotateY(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The USB Type-A plug shell.
 *
 * Not a box: a stamped and folded steel tube, outer 12.0 × 4.5 mm with a
 * 0.3 mm wall, extruded from a rounded-rectangle profile with a hole through it
 * so the opening is real. Everything a real shell has is here — the flared lip
 * around the mouth, four retention dimples that catch the port's spring
 * fingers, the folded seam down one side, and the two tabs at the back that
 * solder the shell to the board and tie it to ground.
 */
function plugShellPieces(shape: Extract<PartShape, { kind: "plugShell" }>): Piece[] {
  const { length, height, width } = shape;
  const wall = Math.min(shape.wall, Math.min(height, width) / 4);
  const corner = Math.min(0.7, width / 7, height / 4);
  const steel: MaterialMaps = { roughnessMap: brushedSteelRoughness(7), normalScale: 0.28 };

  const outer = shapeFromPoints(roundedRectPoints(width, height, corner));
  outer.holes.push(
    shapeFromPoints(roundedRectPoints(width - wall * 2, height - wall * 2, Math.max(0.12, corner - wall)), true),
  );
  const pieces: Piece[] = [{ geometry: extrudeAlongX(outer, length), maps: steel }];

  // The flared lip: a shallow collar around the mouth, which is what stops the
  // shell cutting into a port's housing and what your fingers feel. It sits
  // *inside* the declared outline rather than growing the part.
  const lip = shapeFromPoints(roundedRectPoints(width - 0.1, height - 0.1, corner + 0.05));
  lip.holes.push(
    shapeFromPoints(roundedRectPoints(width - wall * 2, height - wall * 2, Math.max(0.12, corner - wall)), true),
  );
  pieces.push({
    geometry: extrudeAlongX(lip, 0.9),
    position: [-length / 2 + 0.45, 0, 0],
    maps: steel,
  });

  // The folded seam down one side, standing a tenth of a millimetre proud.
  pieces.push(piece([length - 1.2, 0.18, 0.42], [0, 0, -width / 2 + 0.05], "metalShell", 0.02));

  // Retention dimples: pressed inwards, so they are visible through the opening
  // and in a section cut, and invisible from outside where a real dent would be.
  if (shape.dimples !== false) {
    for (const side of [-1, 1]) {
      for (const z of [-2, 2]) {
        pieces.push({
          geometry: cylinderGeometry(0.42, 0.5, 20),
          position: [-length / 2 + 3.6, side * (height / 2 - wall - 0.08), z],
          material: "metalShell",
        });
      }
    }
  }

  // Rear tabs: the two points the shell is soldered to the board.
  for (const side of [-1, 1]) {
    pieces.push(
      piece(
        [1.5, 0.26, 1.7],
        [length / 2 - 0.9, side * (height / 2 - 0.2), 1.4],
        "metalShell",
        0.03,
      ),
    );
  }

  return pieces;
}

/**
 * The gold contacts on a tongue: four for USB 2.0, four plus a second row of
 * five for USB 3.0, at USB's own 2.6 mm pitch, on an amber stiffener.
 */
function fingersPieces(shape: Extract<PartShape, { kind: "fingers" }>): Piece[] {
  const { count, length, thickness, span } = shape;
  const stagger = shape.stagger ?? 1.6;
  const pieces: Piece[] = [];
  if (shape.stiffener !== false) {
    pieces.push(
      piece([length + 1.4, thickness * 0.55, span], [0, -thickness * 0.35, 0], "polyimide", 0.04),
    );
  }
  for (let i = 0; i < count; i += 1) {
    const row = i < 4 ? 0 : 1;
    pieces.push(
      piece([length, thickness, 1.7], [row * stagger, 0, fingerZ(i, count)], "gold", 0.03),
    );
  }
  return pieces;
}

/**
 * A printed circuit board: a wide tail, a narrow contact tongue, and a surface
 * painted from the variant's own plan — mask, copper, vias, pads, silkscreen
 * and finger gold. Both faces are drawn, so the board reads the same flipped
 * over, and the plan is generated per variant rather than authored per model.
 */
function boardPieces(shape: Extract<PartShape, { kind: "board" }>): Piece[] {
  const { length, thickness, width, tongue, tongueWidth } = shape;
  const halfLength = length / 2;
  const step = -halfLength + tongue;
  const corner = 0.7;
  const outline: Array<[number, number]> = [
    [-halfLength, -tongueWidth / 2],
    [step - 1.1, -tongueWidth / 2],
    [step, -width / 2],
    [halfLength - corner, -width / 2],
    [halfLength, -width / 2 + corner],
    [halfLength, width / 2 - corner],
    [halfLength - corner, width / 2],
    [step, width / 2],
    [step - 1.1, tongueWidth / 2],
    [-halfLength, tongueWidth / 2],
  ];

  /*
   * The board's surface is generated, not authored: one plan per variant, built
   * from where this board's own components actually sit, then painted into a
   * colour map, a roughness map and a normal map.
   */
  const plan = pcbPlan({
    variant: shape.variant,
    length,
    width,
    mask: shape.mask ?? "#1b5c3b",
    fingers: shape.fingers ?? 4,
    tongueWidth,
    layers: shape.layers ?? 2,
    placements: shape.placements ?? [],
  });

  const board = shapeFromPoints(outline);
  if (plan.keyringHole) {
    // A tail hole for the eye that a keyring or lanyard threads through.
    const hole = new Path();
    hole.absarc(halfLength - 3.4, 0, Math.min(1.5, width / 5), 0, Math.PI * 2, true);
    board.holes.push(hole);
  }

  const plate = extrudeFlat(board, thickness);
  // The maps are drawn in board millimetres, so the UVs have to be too.
  planarUV(plate, plan.scale, PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT, 2);
  const maps = pcbMaps(plan);

  return [
    {
      geometry: plate,
      maps: maps
        ? {
            map: maps.map,
            roughnessMap: maps.roughnessMap,
            normalMap: maps.normalMap,
            normalScale: 0.85,
          }
        : undefined,
    },
  ];
}

/** A chip package: body, terminals, and the marks a real part carries. */
function chipPieces(shape: Extract<PartShape, { kind: "chip" }>): Piece[] {
  const [length, height, width] = shape.size;
  const legs = shape.legs ?? "gullwing";
  // A visible bevel on the moulding: real packages are pressed out of a die,
  // so the top edges are rounded rather than cut square.
  const bevel = Math.min(0.22, height * 0.4);
  const body = roundedBoxGeometry([length, height, width], bevel, 3);
  const mark = shape.mark ? chipMarkMap(shape.mark) : null;
  if (mark) topFacingUV(body, length, width, 0.05);

  const pieces: Piece[] = [{ geometry: body, maps: mark ? { map: mark } : undefined }];

  if (legs === "gullwing") {
    // Gull-wing leads down both long edges: how a TSOP-48 is actually soldered.
    // 48 pins means 24 a side, on 0.5 mm pitch, along the middle of the package.
    const pins = shape.pins ?? Math.max(8, Math.round((length - 2.2) / 0.5));
    const count = Math.max(4, Math.round(pins / 2));
    const pitch = Math.min(0.5, (length - 2.6) / Math.max(1, count - 1));
    const span = pitch * (count - 1);
    for (let i = 0; i < count; i += 1) {
      const x = -span / 2 + i * pitch;
      for (const side of [-1, 1]) {
        pieces.push(
          piece([0.42, 0.2, 1.35], [x, -height / 2 + 0.05, side * (width / 2 + 0.62)], "metalShell", 0.03),
        );
      }
    }
  } else if (legs === "bga") {
    // Solder balls under the package: the substrate edge is all you ever see.
    pieces.push(
      piece([length + 0.3, 0.16, width + 0.3], [0, -height / 2 + 0.08, 0], "epoxy", 0.04),
    );
  } else if (legs === "pads") {
    // A crystal soldered by two pads, not by rows of leads, with the seam of
    // the drawn can running across its lid.
    for (const side of [-1, 1]) {
      pieces.push(
        piece([0.9, 0.14, width * 0.8], [side * (length / 2 - 0.45), -height / 2 + 0.07, 0], "gold", 0.04),
      );
    }
    pieces.push(piece([length - 0.12, 0.07, width - 0.12], [0, height / 2 - 0.06, 0], "crystalCan", 0.02));
  } else if (legs === "none") {
    // A QFN shows no leads, only the tiny exposed pads along its four edges.
    const pins = shape.pins ?? 32;
    const perSide = Math.max(4, Math.round(pins / 4));
    const pitchZ = Math.min(0.55, (width - 1.6) / Math.max(1, perSide - 1));
    const pitchX = Math.min(0.55, (length - 1.6) / Math.max(1, perSide - 1));
    for (let i = 0; i < perSide; i += 1) {
      const z = -(pitchZ * (perSide - 1)) / 2 + i * pitchZ;
      const x = -(pitchX * (perSide - 1)) / 2 + i * pitchX;
      for (const side of [-1, 1]) {
        pieces.push(piece([0.34, 0.09, 0.5], [x, -height / 2 + 0.045, side * (width / 2 - 0.3)], "metalShell", 0.02));
        pieces.push(piece([0.5, 0.09, 0.34], [side * (length / 2 - 0.3), -height / 2 + 0.045, z], "metalShell", 0.02));
      }
    }
  }

  if (shape.dot) {
    // Pin one. Get the package the wrong way round and nothing works.
    pieces.push({
      geometry: cylinderGeometry(0.3, 0.06, 20),
      position: [-length / 2 + 0.72, height / 2 + 0.02, width / 2 - 0.72],
      material: "silkscreen",
    });
  }

  if (shape.lens) {
    pieces.push(piece([length - 0.2, 0.36, width - 0.2], [0, height / 2 + 0.16, 0], "ledLens", 0.1));
  }

  return pieces;
}/**
 * A cluster of passives: several packages loose in one corner of the board.
 *
 * An 0402 capacitor and an 0603 resistor are not the same object. The capacitor
 * is a tan chip the same colour all over, the resistor is black with metal end
 * caps, and both carry a three-digit code stamped on the top. They are laid out
 * by `passiveGrid`, which the board's own plan uses as well, so every package
 * lands on the pad and the silkscreen footprint that were drawn for it.
 */
function clusterPieces(shape: Extract<PartShape, { kind: "cluster" }>): Piece[] {
  const [spreadX, height, spreadZ] = shape.size;
  const count = Math.max(1, shape.count);
  const body: [number, number, number] =
    shape.body === "mlcc" ? [0.9, height, 0.5] : [1.0, height, 0.55];
  const markMap = passiveMarkMap(
    shape.body === "mlcc" ? "103" : "000",
    shape.body === "mlcc" ? "#f2efe9" : "#12100e",
  );

  const pieces: Piece[] = [];
  for (const [x, z] of passiveGrid(count, spreadX, spreadZ, body[0], body[2])) {
    const outline = roundedBoxGeometry(body, 0.05);
    if (markMap) topFacingUV(outline, body[0], body[2], 0.12);
    pieces.push({
      geometry: outline,
      position: [x, 0, z],
      maps: markMap ? { map: markMap } : undefined,
    });
    // The end caps: solder-plated terminations, and how the part is soldered at
    // all. Without them a chip package is just a chip.
    for (const side of [-1, 1]) {
      pieces.push(
        piece(
          [0.3, height * 1.06, body[2] * 1.06],
          [x + side * (body[0] / 2 - 0.15), 0, z],
          "metalShell",
          0.03,
        ),
      );
    }
  }
  return pieces;
}

export function piecesFor(shape: PartShape): Piece[] {
  switch (shape.kind) {
    case "box": {
      const [x, y, z] = shape.size;
      const edge = Math.min(shape.chamfer ?? MOULD_EDGE, Math.min(x, y, z) * 0.4);
      return [{ geometry: roundedBoxGeometry([x, y, z], edge, 3) }];
    }
    case "plate":
      return [{ geometry: slabGeometry(shape.size[0], shape.thickness, shape.size[1], shape.corner) }];
    case "cylinder":
      return [
        { geometry: cylinderGeometry(shape.radius, shape.height, CYLINDER_SEGMENTS, shape.hole ?? 0, shape.axis ?? "y") },
      ];
    case "torus":
      return [{ geometry: new TorusGeometry(shape.radius, shape.tube, TORUS_RADIAL, TORUS_TUBULAR) }];
    case "tray":
      return trayPieces(shape);
    case "tube":
      return tubePieces(shape);
    case "plugShell":
      return plugShellPieces(shape);
    case "fingers":
      return fingersPieces(shape);
    case "board":
      return boardPieces(shape);
    case "chip":
      return chipPieces(shape);
    case "cluster":
      return clusterPieces(shape);
  }
}

export function buildPartShape(shape: PartShape): Group {
  const group = new Group();
  for (const item of piecesFor(shape)) {
    const id = item.material ?? "plasticBody";
    const tint = undefined;
    const build = mesh(item.geometry, id, tint, item.maps);
    const [x, y, z] = item.position ?? [0, 0, 0];
    group.add(at(build, x, y, z));
  }
  return group;
}

export function mesh(geometry: BufferGeometry, material: string, tint?: string, maps?: MaterialMaps): Mesh {
  const m = new Mesh(geometry, createMaterial(material as never, tint, maps));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function at(m: Mesh, x: number, y: number, z: number): Mesh {
  m.position.set(x, y, z);
  return m;
}

/* -------------------------------------------------------------------------- */
/*  Generic builder (any device, data only)                                   */
/* -------------------------------------------------------------------------- */

/**
 * The surface detail a piece gets when its shape did not bring any of its own.
 *
 * Injection-moulded plastic is not a CAD surface, and stamped steel is not a
 * mirror: a shallow noise normal on one and an anisotropic streak on the other
 * is what stops a dark casing reading as a flat fill. The textures are cached
 * by seed, so every part of a kind shares one of each.
 */
function defaultMaps(id: MaterialId, part: Part): MaterialMaps | undefined {
  const seed = variantSeed(part.id, part.shape.kind);
  if (id === "plasticBody" || id === "plasticShell" || id === "rubber") {
    const normalMap = matteNoiseNormal(seed);
    return normalMap ? { normalMap, normalScale: 0.32 } : undefined;
  }
  if (id === "metalShell" || id === "steelBrushed") {
    const roughnessMap = brushedSteelRoughness(seed);
    return roughnessMap ? { roughnessMap } : undefined;
  }
  return undefined;
}

export function buildGenericPart(part: Part): Group {
  const group = new Group();
  for (const item of piecesFor(part.shape)) {
    // A piece with its own material (copper, silkscreen) keeps the stock
    // pigment: the drive's tint belongs to the moulding, not to the traces.
    const id = item.material ?? part.material;
    const tint = id === part.material ? part.tint : undefined;
    const build = mesh(item.geometry, id, tint, item.maps ?? defaultMaps(id, part));
    const [x, y, z] = item.position ?? [0, 0, 0];
    group.add(at(build, x, y, z));
  }
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Pendrive builder                                                          */
/* -------------------------------------------------------------------------- */

/*
 * The Kingston DataTraveler used to need a hand-built group for every one of
 * its parts, because the only shapes available were boxes and plates. It does
 * not any more: its part list uses the same construction shapes as the drives
 * generated from their configs, so it goes through `buildGenericPart` like
 * everything else, and it stays in step with them for free.
 */
const PENDRIVE_BUILDERS: Record<string, () => Group> = {

};

/* -------------------------------------------------------------------------- */
/*  Registry                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Device id → part id → builder. Present so a device can override individual
 * parts and fall back to the generic shape for the rest. Adding a device means
 * adding data; adding a *custom* builder is an optional extra.
 */
const DEVICE_BUILDERS: Record<string, Record<string, (part: Part) => Group>> = {
  pendrive: PENDRIVE_BUILDERS,
  mouse: MOUSE_BUILDERS,
};

export function buildPart(part: Part, device: Device): Group {
  const custom = DEVICE_BUILDERS[device.id]?.[part.id];
  const group = custom ? custom(part) : buildGenericPart(part);
  group.position.set(part.position[0], part.position[1], part.position[2]);
  group.name = part.id;
  return group;
}

export function hasCustomBuilder(device: Device, part: Part): boolean {
  return Boolean(DEVICE_BUILDERS[device.id]?.[part.id]);
}

/**
 * How far above a part's own origin its top sits, in millimetres. Used to hang
 * a callout label off the top of the selected part.
 */
export function partTopOffset(part: Part): number {
  const shape = part.shape;
  switch (shape.kind) {
    case "box":
    case "chip":
    case "cluster":
      return shape.size[1] / 2;
    case "plate":
      return shape.thickness / 2;
    case "tray":
      return shape.height / 2;
    case "tube":
      return shape.size[1] / 2;
    case "plugShell":
      return shape.height / 2;
    case "fingers":
      return shape.thickness / 2;
    case "board":
      return shape.thickness / 2;
    case "cylinder":
      return (shape.axis === "y" || shape.axis === undefined ? shape.height : shape.radius * 2) / 2;
    case "torus":
      return shape.radius + shape.tube;
    default:
      return 2;
  }
}
