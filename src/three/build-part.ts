import { BoxGeometry, BufferGeometry, BufferAttribute, CylinderGeometry, ExtrudeGeometry, Group, Mesh, Path, Shape, TorusGeometry, Vector3 } from "three";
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

/** Points used to draw one rounded corner of a moulded plan. */
const PLAN_SEGMENTS = 10;
const CYLINDER_SEGMENTS = 40;
const TORUS_RADIAL = 20;
const TORUS_TUBULAR = 48;

/** A closed loop of points on a circle, in the plan (x, y) plane. */
function circlePoints(radius: number, segments = CYLINDER_SEGMENTS): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return points;
}

/** Parametric superellipse in the (x, y) plane.
 *
 * `exp` below 1 rounds the corners inward and flattens the faces; near 1 gives a
 * round shape; above 1 gives a more rectangular shape. `inset` pulls the
 * silhouette inward uniformly.
 */
export function superellipsePoints(
  rx: number,
  ry: number,
  exp: number,
  points = 32,
  inset = 0,
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const signX = Math.sign(rx) || 1;
  const signY = Math.sign(ry) || 1;
  const a = Math.max(0.0001, Math.abs(rx) - inset);
  const b = Math.max(0.0001, Math.abs(ry) - inset);
  for (let i = 0; i < points; i += 1) {
    const t = (i / points) * Math.PI * 2;
    const cs = Math.cos(t);
    const sn = Math.sin(t);
    const xn = Math.pow(Math.abs(cs), exp);
    const yn = Math.pow(Math.abs(sn), exp);
    const denom = Math.pow(xn + yn, 1 / exp);
    out.push([
      signX * a * xn / Math.max(1e-6, denom),
      signY * b * yn / Math.max(1e-6, denom),
    ]);
  }
  return out;
}

/**
 * A rounded rectangle is a superellipse with a rectangular softening: the faces
 * stay almost flat while the corners round off. This is the plan outline a
 * mouse shell actually uses — flat where your hand rests, rounded where the
 * mould needs to release.
 */
export function roundedPlanPoints(
  length: number,
  width: number,
  corner: number,
  points = 48,
): Array<[number, number]> {
  const hx = Math.max(0.05, length / 2);
  const hz = Math.max(0.05, width / 2);
  const a = hx - corner / 2;
  const b = hz - corner / 2;
  const q = Math.max(0.35, Math.min(0.95, 1 - corner / Math.max(1.5, Math.max(hx, hz))));
  const out: Array<[number, number]> = [];
  for (let i = 0; i < points; i += 1) {
    const t = (i / points) * Math.PI * 2;
    const cs = Math.cos(t);
    const sn = Math.sin(t);
    const cx = Math.sign(cs) || 1;
    const cz = Math.sign(sn) || 1;
    const xn = Math.pow(Math.abs(cs), 2);
    const zn = Math.pow(Math.abs(sn), 2);
    const denom = Math.pow(xn + zn, 1 / 2);
    const sx = Math.pow(Math.abs(cs), q);
    const sz = Math.pow(Math.abs(sn), q);
    const blend = Math.pow(sx + sz, 1 / q);
    const x = cx * a * xn / Math.max(1e-6, denom) + cx * corner * (1 - blend / Math.max(1e-6, Math.pow(Math.pow(Math.abs(cs), 2 * q) + Math.pow(Math.abs(sn), 2 * q), 1 / (2 * q))));
    const z = cz * b * zn / Math.max(1e-6, denom) + cz * corner * (1 - blend / Math.max(1e-6, Math.pow(Math.pow(Math.abs(cs), 2 * q) + Math.pow(Math.abs(sn), 2 * q), 1 / (2 * q))));
    out.push([x, z]);
  }
  return out;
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
  const wallGeometry = extrudeFlat(ring, ringHeight);
  const roof = slabGeometry(length, wall, width, corner);
  const pieces: Piece[] = [
    { geometry: wallGeometry, position: [0, upper ? -wall / 2 : wall / 2, 0] },
    { geometry: roof, position: [0, upper ? height / 2 - wall / 2 : -(height / 2 - wall / 2), 0] },
  ];

  /** Where this half meets the other one, in the moulding's own frame. */
  const seam = upper ? -height / 2 : height / 2;
  /** From the seam into this half: the body is above the rim for an upper half. */
  const into = upper ? 1 : -1;
  const closed = upper ? height / 2 : -height / 2;
  const floor = Math.min(closed, seam);

  if (shape.seatWidth && shape.seatWidth > 1 && !upper) {
    const railZ = Math.min(width / 2 - wall - 0.15, shape.seatWidth / 2 + 0.35);
    for (const side of [-1, 1]) {
      pieces.push(
        piece([length - 5, 0.9, 0.7], [0.6, seam - 0.85, side * railZ], undefined, 0.03),
      );
    }
  }

  if (shape.ribs && upper) {
    const ribZ = Math.min(width / 2 - wall - 0.55, (shape.seatWidth ?? width * 0.5) / 2 - 0.35);
    for (const side of [-1, 1]) {
      for (const x of [-length / 4, length / 4]) {
        pieces.push(piece([3.2, 0.8, 0.45], [x, seam + 0.85, side * ribZ], undefined, 0.03));
      }
    }
  }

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
    for (const z of [-2, 2]) {
      pieces.push(piece([1.4, 0.5, 0.5], [2.5, height / 2 - 0.2, z], undefined, METAL_EDGE));
      pieces.push(piece([1.4, 0.5, 0.5], [2.5, -height / 2 + 0.2, z], undefined, METAL_EDGE));
    }
  }

  if (shape.ribs) {
    const ribX = openPlus ? -length / 2 + wall + 0.6 : length / 2 - wall - 0.6;
    const ribHeight = Math.max(0.3, height - 2 * wall - 0.8);
    for (const side of [-1, 1]) {
      pieces.push(
        piece([1.2, ribHeight, 0.5], [ribX, 0, side * (width / 2 - wall - 0.25)], undefined, 0.02),
      );
    }
    if (shape.bumps) {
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

  const lip = shapeFromPoints(roundedRectPoints(width - 0.1, height - 0.1, corner + 0.05));
  lip.holes.push(
    shapeFromPoints(roundedRectPoints(width - wall * 2, height - wall * 2, Math.max(0.12, corner - wall)), true),
  );
  pieces.push({
    geometry: extrudeAlongX(lip, 0.9),
    position: [-length / 2 + 0.45, 0, 0],
    maps: steel,
  });

  pieces.push(piece([length - 1.2, 0.18, 0.42], [0, 0, -width / 2 + 0.05], "metalShell", 0.02));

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

/** The gold contacts on a tongue: four for USB 2.0, four plus a second row of five for USB 3.0, at USB's own 2.6 mm pitch, on an amber stiffener. */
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
    const hole = new Path();
    hole.absarc(halfLength - 3.4, 0, Math.min(1.5, width / 5), 0, Math.PI * 2, true);
    board.holes.push(hole);
  }

  const plate = extrudeFlat(board, thickness);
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
  const bevel = Math.min(0.22, height * 0.4);
  const body = roundedBoxGeometry([length, height, width], bevel, 3);
  const mark = shape.mark ? chipMarkMap(shape.mark) : null;
  if (mark) topFacingUV(body, length, width, 0.05);

  const pieces: Piece[] = [{ geometry: body, maps: mark ? { map: mark } : undefined }];

  if (legs === "gullwing") {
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
    pieces.push(
      piece([length + 0.3, 0.16, width + 0.3], [0, -height / 2 + 0.08, 0], "epoxy", 0.04),
    );
  } else if (legs === "pads") {
    for (const side of [-1, 1]) {
      pieces.push(
        piece([0.9, 0.14, width * 0.8], [side * (length / 2 - 0.45), -height / 2 + 0.07, 0], "gold", 0.04),
      );
    }
    pieces.push(piece([length - 0.12, 0.07, width - 0.12], [0, height / 2 - 0.06, 0], "crystalCan", 0.02));
  } else if (legs === "none") {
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
}

/** A cluster of passives: several packages loose in one corner of the board. */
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
/*  Lofted shell                                                              */
/* -------------------------------------------------------------------------- */

export interface SectionProfile {
  plan: Array<[number, number]>;
  topInset: number;
  sideInset: number;
}

/** Closed front-to-back height profile for a mouse body. */
export function mouseHeightProfile(t: number): number {
  const tt = Math.max(0, Math.min(1, t));
  if (tt < 0.18) return 6 * tt * tt;
  if (tt < 0.62) {
    const u = (tt - 0.18) / 0.44;
    return 2.4 + 20 * Math.sin(u * Math.PI * 0.5) * (1 + 0.18 * Math.sin(u * Math.PI * 2));
  }
  const v = (tt - 0.62) / 0.38;
  return 22.4 * Math.pow(1 - v, 1.4) + 1.6 * v;
}

/** Build a lofted shell from a plan outline that changes with t, a height profile, and per-section superellipse tuning. */
export function loftedShell(
  planLength: number,
  planWidth: number,
  height: number,
  wall: number,
  sections = 24,
  pointsPerSection = 32,
  options?: {
    topExp?: number;
    sideExp?: number;
    topInsetT?: (t: number) => number;
    sideInsetT?: (t: number) => number;
    thumbT?: number;
    thumbInset?: number;
    dish?: { tStart: number; tEnd: number; zCenter: number; zHalf: number; depth: number };
  },
): { outer: BufferGeometry; inner: BufferGeometry; rim: BufferGeometry } {
  const topExp = options?.topExp ?? 0.55;
  const sideExp = options?.sideExp ?? 1.15;
  const planTopInset = options?.topInsetT ?? ((t) => 0.04);
  const planSideInset = options?.sideInsetT ?? ((t) => {
    const base = 0.06 + 0.06 * Math.max(0, Math.sin((t - 0.2) * Math.PI));
    return base;
  });
  const thumbT = options?.thumbT ?? 0.68;
  const thumbInset = options?.thumbInset ?? 2.6;
  const dish = options?.dish;

  const outerLoops: Array<{ t: number; u: number; points: Array<[number, number]>; y: number }> = [];
  const innerLoops: Array<{ t: number; u: number; points: Array<[number, number]>; y: number }> = [];

  for (let i = 0; i <= sections; i += 1) {
    const t = i / sections;
    const tLocal = t;

    const planWidthHere = planWidth * (0.78 + 0.22 * Math.pow(Math.max(0, (t - 0.12) / 0.7), 1.25));
    const cornerHere = Math.max(4.5, Math.min(9, planWidthHere * 0.22));

    const planPoints = roundedPlanPoints(planLength, planWidthHere, cornerHere, pointsPerSection);

    const topInsetHere = planTopInset(tLocal);
    const sideInsetHere = planSideInset(tLocal);

    const profile = mouseHeightProfile(tLocal);
    const y = profile;

    const topInsetProfile = topInsetHere * (planWidthHere / planWidth);
    const sideInsetProfile = sideInsetHere;

    const outerPoints: Array<[number, number]> = [];
    const innerPoints: Array<[number, number]> = [];
    for (let p = 0; p <= pointsPerSection; p += 1) {
      const idx = p % pointsPerSection;
      const [px, pz] = planPoints[idx];
      const angle = Math.atan2(pz, px);
      const an = Math.abs(angle);
      const flatTowardTop = Math.max(0, Math.cos(an * 2));
      const flatTowardSide = Math.max(0, Math.sin(an * 2));

      const insetThis = topInsetProfile * flatTowardTop + sideInsetProfile * flatTowardSide;

      const sx = px;
      const sz = pz;

      const outerX = sx;
      const outerZ = sz;

      const innerX = sx * (1 - insetThis / Math.max(0.0001, Math.hypot(sx, sz)));
      const innerZ = sz * (1 - insetThis / Math.max(0.0001, Math.hypot(sx, sz)));

      outerPoints.push([outerX, outerZ]);
      innerPoints.push([innerX, innerZ]);
    }

    outerLoops.push({ t: tLocal, u: 0, points: outerPoints, y });
    innerLoops.push({ t: tLocal, u: 0, points: innerPoints, y });
  }

  const outerGeo = loftLoops(outerLoops, wall, "outer");
  const innerGeo = loftLoops(innerLoops, wall, "inner");

  const rim = buildRim(outerLoops, innerLoops, wall);

  return { outer: outerGeo, inner: innerGeo, rim };
}

function loftLoops(
  loops: Array<{ t: number; u: number; points: Array<[number, number]>; y: number }>,
  thickness: number,
  which: "outer" | "inner",
): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const count = loops.length;
  const segs = loops[0].points.length;

  for (let i = 0; i < count; i += 1) {
    const loop = loops[i];
    const prev = loops[Math.max(0, i - 1)];
    const next = loops[Math.min(count - 1, i + 1)];

    for (let p = 0; p < segs; p += 1) {
      const a = loop.points[p];
      const b = loop.points[(p + 1) % segs];
      const edge = new Vector3(b[0] - a[0], 0, b[1] - a[1]);
      const nextP = new Vector3(next.points[p][0], 0, next.points[p][1]);
      const prevP = new Vector3(prev.points[p][0], 0, prev.points[p][1]);
      const tangent = new Vector3().copy(nextP).sub(prevP);
      const localNormal = new Vector3().crossVectors(edge, tangent).normalize();

      if (which === "inner") localNormal.negate();

      const x = a[0];
      const z = a[1];
      const y = loop.y;

      positions.push(x, y + thickness / 2, z);
      normals.push(localNormal.x, localNormal.y, localNormal.z);
      uvs.push(loop.t * 4, (z / 60 + 0.5));
    }
  }

  for (let i = 0; i < count - 1; i += 1) {
    for (let p = 0; p < segs; p += 1) {
      const a = i * segs + p;
      const b = a + segs;
      const c = (i + 1) * segs + p;
      const d = c + segs;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function buildRim(
  outer: Array<{ t: number; u: number; points: Array<[number, number]>; y: number }>,
  inner: Array<{ t: number; u: number; points: Array<[number, number]>; y: number }>,
  thickness: number,
): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const segs = outer[0].points.length;
  const count = outer.length;

  for (let i = 0; i < count; i += 1) {
    for (let p = 0; p < segs; p += 1) {
      const a = outer[i].points[p];
      const b = inner[i].points[p];

      positions.push(a[0], outer[i].y + thickness / 2, a[1]);
      positions.push(b[0], inner[i].y - thickness / 2, b[1]);
    }
  }

  for (let i = 0; i < count; i += 1) {
    const ni = (i + 1) % count;
    for (let p = 0; p < segs; p += 1) {
      const np = (p + 1) % segs;
      const a = i * segs + p;
      const b = ni * segs + np;
      const c = count * segs + i * segs + p;
      const d = count * segs + ni * segs + np;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/* -------------------------------------------------------------------------- */
/*  Part dispatch                                                            */
/* -------------------------------------------------------------------------- */

const MOUSE_SECTION_POINTS = 32;

export function buildPart(part: Part, device: Device): Group {
  if (part.id === "top-shell" || part.id === "bottom-shell") {
    return buildMouseShell(part);
  }
  if (MOUSE_BUILDERS[part.id]) {
    return MOUSE_BUILDERS[part.id](part);
  }
  return buildPartShape(part.shape);
}

export function partTopOffset(part: Part): number {
  if (part.id === "top-shell" || part.id === "bottom-shell") {
    const tray = part.shape as Extract<PartShape, { kind: "tray" }>;
    return (tray.height ?? 0) / 2;
  }
  const half = (() => {
    const s = part.shape;
    switch (s.kind) {
      case "box":
        return s.size[1] / 2;
      case "plate":
        return s.thickness / 2;
      case "cylinder":
        return s.height / 2;
      case "torus":
        return s.radius + s.tube;
      case "tray":
        return s.height / 2;
      case "tube":
        return Math.max(s.size[0] / 2, s.size[1] / 2, s.size[2] / 2);
      case "plugShell":
        return Math.max(s.length / 2, s.height / 2, s.width / 2);
      case "fingers":
        return Math.max(s.length / 2, s.thickness / 2, s.span / 2);
      case "board":
        return Math.max(s.length / 2, s.thickness / 2, s.width / 2);
      case "chip":
        return Math.max(s.size[0] / 2, s.size[1] / 2, s.size[2] / 2);
      case "cluster":
        return Math.max(s.size[0] / 2, s.size[1] / 2, s.size[2] / 2);
    }
  })();
  return half;
}

function buildMouseShell(part: Part): Group {
  const group = new Group();
  const tray = part.shape as Extract<PartShape, { kind: "tray" }>;
  const length = tray.size[0];
  const width = tray.size[1];
  const wall = Math.min(tray.wall ?? 1.8, Math.min(length, width) / 2 - 0.6);
  const height = Math.max(tray.height, wall * 2 + 0.6);
  const isTop = part.id === "top-shell";
  const yBase = isTop ? 0 : 0;

  const shell = loftedShell(
    length,
    width,
    height,
    wall,
    24,
    MOUSE_SECTION_POINTS,
    {
      topExp: 0.5,
      sideExp: 1.15,
      topInsetT: (t) => 0.04 + 0.03 * t,
      sideInsetT: (t) => 0.06 + 0.06 * Math.max(0, Math.sin((t - 0.2) * Math.PI)),
      dish: isTop
        ? {
            tStart: 0.18,
            tEnd: 0.52,
            zCenter: 0,
            zHalf: width * 0.32,
            depth: 2.6,
          }
        : undefined,
    },
  );

  const shellMaterial = createMaterial(part.material, part.tint, undefined);
  const mapOptions = { map: undefined, roughnessMap: undefined, normalMap: undefined, normalScale: undefined } as const;

  const outerMesh = new Mesh(shell.outer, shellMaterial);
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  outerMesh.position.set(0, yBase + height / 2, 0);
  group.add(outerMesh);

  const innerMesh = new Mesh(shell.inner, shellMaterial);
  innerMesh.castShadow = true;
  innerMesh.receiveShadow = true;
  innerMesh.position.set(0, yBase + height / 2, 0);
  group.add(innerMesh);

  const rimMesh = new Mesh(shell.rim, shellMaterial);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  rimMesh.position.set(0, yBase + height / 2, 0);
  group.add(rimMesh);

  return group;
}
