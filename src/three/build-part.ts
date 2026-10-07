import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Shape,
  TorusGeometry,
  Vector3,
} from "three";
import { createMaterial, type MaterialId } from "@/lib/materials";
import type { Device, Part, PartShape } from "@/lib/devices";

/* -------------------------------------------------------------------------- */
/*  Geometry helpers                                                          */
/* -------------------------------------------------------------------------- */

/*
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

function shapeFromPoints(points: Array<[number, number]>, reverse = false): Shape {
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
  return [
    { geometry: wallGeometry, position: [0, upper ? -wall / 2 : wall / 2, 0] },
    { geometry: roof, position: [0, upper ? height / 2 - wall / 2 : -(height / 2 - wall / 2), 0] },
  ];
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
  }

  return pieces;
}

/**
 * A printed circuit board: a wide tail, a narrow contact tongue, the four
 * copper traces that reach the USB contacts, and silkscreen footprints where
 * the chips are soldered.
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

  const pieces: Piece[] = [{ geometry: polygonPlate(outline, thickness) }];
  const surface = thickness / 2 + 0.02;

  // Copper from the tongue to the controller, at USB's own 2.6 mm pitch, scaled
  // to whatever the tongue measures on this board.
  const lane = tongueWidth / 11.7;
  for (const contact of [-3.9, -1.3, 1.3, 3.9]) {
    pieces.push({
      geometry: roundedBoxGeometry([tongue + 5.5, 0.04, 0.26], 0.01, 2),
      position: [-halfLength + (tongue + 5.5) / 2, surface, contact * lane],
      material: "gold",
    });
  }

  // Vias: plated holes where the second copper layer comes back to the top one.
  for (const [vx, vz] of [
    [step + 4, -width / 2 + 1.6],
    [step + 4, width / 2 - 1.6],
    [halfLength - 4, -width / 2 + 2.2],
  ]) {
    pieces.push({
      geometry: cylinderGeometry(0.34, 0.08, 20),
      position: [vx, surface, vz],
      material: "gold",
    });
  }

  // Silkscreen outline for every chip, which is what a repair technician follows.
  const ink = thickness / 2 + 0.02;
  const thicknessOfLine = 0.24;
  for (const [cx, cz, span, reach] of shape.footprints ?? []) {
    const edges: Array<[number, number, number, number]> = [
      [span, thicknessOfLine, cx, cz - reach / 2],
      [span, thicknessOfLine, cx, cz + reach / 2],
      [thicknessOfLine, reach, cx - span / 2, cz],
      [thicknessOfLine, reach, cx + span / 2, cz],
    ];
    for (const [sx, sz, px, pz] of edges) {
      pieces.push({
        geometry: roundedBoxGeometry([sx, 0.03, sz], 0.01, 2),
        position: [px, ink, pz],
        material: "silkscreen",
      });
    }
  }

  return pieces;
}

/** A chip package: body, terminals, and the marks a real part carries. */
function chipPieces(shape: Extract<PartShape, { kind: "chip" }>): Piece[] {
  const [length, height, width] = shape.size;
  const legs = shape.legs ?? "gullwing";
  const pieces: Piece[] = [{ geometry: roundedBoxGeometry([length, height, width], 0.08, 3) }];

  if (legs === "gullwing") {
    // Gull-wing leads down both long edges: how a TSOP-48 is actually soldered.
    const count = Math.max(4, Math.round(length / 1.9));
    const step = (length - 2.4) / Math.max(1, count - 1);
    for (let i = 0; i < count; i += 1) {
      const x = -length / 2 + 1.2 + i * step;
      for (const side of [-1, 1]) {
        pieces.push(
          piece([0.55, 0.22, 1.5], [x, -height / 2 + 0.06, side * (width / 2 + 0.7)], "metalShell", 0.03),
        );
      }
    }
  } else if (legs === "bga") {
    // Solder balls under the package: the substrate edge is all you ever see.
    pieces.push(
      piece([length + 0.3, 0.16, width + 0.3], [0, -height / 2 + 0.08, 0], "epoxy", 0.04),
    );
  } else if (legs === "pads") {
    // A crystal soldered by two pads, not by rows of leads.
    for (const side of [-1, 1]) {
      pieces.push(
        piece([0.9, 0.14, width * 0.8], [side * (length / 2 - 0.45), -height / 2 + 0.07, 0], "gold", 0.04),
      );
    }
  }

  if (shape.dot) {
    // Pin one. Get the package the wrong way round and nothing works.
    pieces.push({
      geometry: cylinderGeometry(0.42, 0.06, 24),
      position: [-length / 2 + 0.95, height / 2 + 0.02, width / 2 - 0.95],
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
  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);
  const body: [number, number, number] =
    shape.body === "mlcc" ? [0.9, height, 0.5] : [1.0, height, 0.55];

  // The outermost package has to stay inside the cluster's own footprint, or the
  // part is bigger than the shape the framing and the envelope were measured from.
  const reachX = Math.max(0, spreadX / 2 - body[0] / 2);
  const reachZ = Math.max(0, spreadZ / 2 - body[2] / 2);

  const pieces: Piece[] = [];
  for (let i = 0; i < count; i += 1) {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const x = columns === 1 ? 0 : -reachX + (column / (columns - 1)) * reachX * 2;
    const z = rows === 1 ? 0 : -reachZ + (row / (rows - 1)) * reachZ * 2;
    pieces.push(piece(body, [x, 0, z], undefined, 0.05));
    if (shape.body === "resistor") {
      for (const side of [-1, 1]) {
        pieces.push(
          piece([0.28, height * 1.05, body[2] * 1.06], [x + side * (body[0] / 2 - 0.16), 0, z], "metalShell", 0.03),
        );
      }
    }
  }
  return pieces;
}

function piecesFor(shape: PartShape): Piece[] {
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
    case "board":
      return boardPieces(shape);
    case "chip":
      return chipPieces(shape);
    case "cluster":
      return clusterPieces(shape);
  }
}

function mesh(geometry: BufferGeometry, material: string, tint?: string): Mesh {
  const m = new Mesh(geometry, createMaterial(material as never, tint));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function at(m: Mesh, x: number, y: number, z: number): Mesh {
  m.position.set(x, y, z);
  return m;
}

/* -------------------------------------------------------------------------- */
/*  Generic builder (any device, data only)                                   */
/* -------------------------------------------------------------------------- */

export function buildGenericPart(part: Part): Group {
  const group = new Group();
  for (const item of piecesFor(part.shape)) {
    // A piece with its own material (copper, silkscreen) keeps the stock
    // pigment: the drive's tint belongs to the moulding, not to the traces.
    const id = item.material ?? part.material;
    const tint = id === part.material ? part.tint : undefined;
    const build = mesh(item.geometry, id, tint);
    const [x, y, z] = item.position ?? [0, 0, 0];
    group.add(at(build, x, y, z));
  }
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Pendrive builder                                                          */
/* -------------------------------------------------------------------------- */

const M = {
  shell: "metalShell",
  gold: "gold",
  board: "solderMask",
  ink: "silkscreen",
  chip: "epoxy",
  crystal: "crystalCan",
  ceramic: "ceramic",
  poly: "polyimide",
  led: "ledLens",
  body: "plasticBody",
  plastic: "plasticShell",
} as const;

const PENDRIVE_BUILDERS: Record<string, () => Group> = {
  /**
   * Cap: a five-sided shell open towards +X, with two grip ribs inside that
   * are what make it click onto the plug.
   */
  cap: () => {
    const group = new Group();
    const wall = (size: [number, number, number], x: number, y: number, z: number, material = M.plastic) =>
      group.add(at(mesh(roundedBoxGeometry(size, 0.08), material), x, y, z));
    wall([15, 0.8, 13.6], 0, 2.8, 0);
    wall([15, 0.8, 13.6], 0, -2.8, 0);
    wall([15, 4.8, 0.8], 0, 0, -6.4);
    wall([15, 4.8, 0.8], 0, 0, 6.4);
    wall([0.8, 4.8, 12], -7.1, 0, 0);
    wall([1.2, 4.2, 0.5], 4, 0, -5.6);
    wall([1.2, 4.2, 0.5], 4, 0, 5.6);
    return group;
  },

  /** Upper half, with a raised label pad on the outside face. */
  "casing-upper": () => {
    const group = new Group();
    group.add(mesh(slabGeometry(44, 4.4, 18, 3.6, 14), M.body));
    group.add(at(mesh(slabGeometry(30, 0.1, 10, 2.5, 12), M.plastic), 0, 2.25, 0));
    return group;
  },

  /** Lower half, with a soft-touch pad underneath so it does not slide. */
  "casing-lower": () => {
    const group = new Group();
    group.add(mesh(slabGeometry(44, 4.4, 18, 3.6, 14), M.body));
    group.add(at(mesh(roundedBoxGeometry([26, 0.12, 9], 0.06), "rubber"), 0, -2.25, 0));
    return group;
  },

  /** Split ring plus the moulded eye it posts through. */
  "keyring-loop": () => {
    const group = new Group();
    const ring = new Mesh(new TorusGeometry(3.4, 1.1, TORUS_RADIAL, TORUS_TUBULAR), createMaterial(M.shell));
    ring.castShadow = true;
    group.add(ring);
    group.add(at(mesh(roundedBoxGeometry([6, 5.4, 7], 0.3), M.plastic), -5.5, 0, 0));
    return group;
  },

  /** Four folded walls. The dimples are the click you feel in a port. */
  "usb-shell": () => {
    const group = new Group();
    group.add(at(mesh(roundedBoxGeometry([12, 0.4, 12], 0.04), M.shell), 0, 2.05, 0));
    group.add(at(mesh(roundedBoxGeometry([12, 0.4, 12], 0.04), M.shell), 0, -2.05, 0));
    group.add(at(mesh(roundedBoxGeometry([12, 4.5, 0.4], 0.04), M.shell), 0, 0, -5.8));
    group.add(at(mesh(roundedBoxGeometry([12, 4.5, 0.4], 0.04), M.shell), 0, 0, 5.8));
    for (const z of [-2, 2]) {
      group.add(at(mesh(roundedBoxGeometry([1.4, 0.5, 0.5], 0.04), M.shell), 2.5, 2.3, z));
    }
    return group;
  },

  /** Amber stiffener with four gold pads at USB pitch. */
  "contact-plate": () => {
    const group = new Group();
    group.add(at(mesh(roundedBoxGeometry([7.2, 0.16, 11.6], 0.02), M.poly), 0, -0.08, 0));
    for (const z of [-3.9, -1.3, 1.3, 3.9]) {
      group.add(at(mesh(roundedBoxGeometry([6, 0.36, 1.7], 0.04), M.gold), 0, 0.2, z));
    }
    return group;
  },

  /** Two-layer board: narrow tongue at the front, traces and part outlines. */
  pcb: () => {
    const group = new Group();
    const outline: Array<[number, number]> = [
      [-23, -5.9],
      [-23, 5.9],
      [-17, 6.75],
      [23, 6.75],
      [23, -6.75],
      [-17, -6.75],
    ];
    group.add(mesh(polygonPlate(outline, 0.9), M.board));

    // Copper traces running from the contacts towards the controller.
    for (const z of [-2.6, -1.0, 1.0, 2.6]) {
      group.add(at(mesh(roundedBoxGeometry([13, 0.03, 0.22], 0.01, 2), M.gold), -14.5, 0.47, z));
    }
    // Vias.
    for (const [x, z] of [
      [-8, -2.6],
      [-8, 2.6],
      [7.5, -2],
      [7.5, 2],
    ]) {
      const via = mesh(cylinderGeometry(0.34, 0.06, 24), M.gold);
      group.add(at(via, x, 0.47, z));
    }
    // Silkscreen footprint for each chip — the outline a technician follows.
    const outlineBox = (cx: number, cz: number, len: number, wid: number) => {
      const t = 0.22;
      group.add(at(mesh(roundedBoxGeometry([len, 0.03, t], 0.01, 2), M.ink), cx, 0.47, cz - wid / 2));
      group.add(at(mesh(roundedBoxGeometry([len, 0.03, t], 0.01, 2), M.ink), cx, 0.47, cz + wid / 2));
      group.add(at(mesh(roundedBoxGeometry([t, 0.03, wid], 0.01, 2), M.ink), cx - len / 2, 0.47, cz));
      group.add(at(mesh(roundedBoxGeometry([t, 0.03, wid], 0.01, 2), M.ink), cx + len / 2, 0.47, cz));
    };
    outlineBox(16, 0, 16.5, 12.2);
    outlineBox(3, 0, 8.4, 8.4);
    return group;
  },

  /** TSOP-48 flash with gull-wing legs down both long edges. */
  nand: () => {
    const group = new Group();
    group.add(mesh(roundedBoxGeometry([15, 1.2, 11], 0.1), M.chip));
    for (let i = 0; i < 8; i += 1) {
      const x = -6.3 + i * 1.8;
      for (const z of [-6, 6]) {
        group.add(at(mesh(roundedBoxGeometry([0.5, 0.2, 1.4], 0.03), M.shell), x, -0.5, z));
      }
    }
    const dot = mesh(cylinderGeometry(0.45, 0.06, 24), M.ink);
    group.add(at(dot, -6.2, 0.62, 4.2));
    return group;
  },

  /** QFN package: pads underneath, so only the body and index mark show. */
  controller: () => {
    const group = new Group();
    group.add(mesh(roundedBoxGeometry([7, 1.1, 7], 0.08), M.chip));
    const dot = mesh(cylinderGeometry(0.4, 0.06, 24), M.ink);
    group.add(at(dot, -2.8, 0.57, 2.8));
    return group;
  },

  /** 3225 SMD crystal, low enough to fit under a 4.4 mm casing half. */
  crystal: () => {
    const group = new Group();
    group.add(mesh(roundedBoxGeometry([3.2, 0.8, 2.5], 0.08), M.crystal));
    for (const x of [-1, 1]) {
      group.add(at(mesh(roundedBoxGeometry([0.9, 0.12, 1.9], 0.03), M.gold), x, -0.45, 0));
    }
    return group;
  },

  /** Decoupling capacitors, packed as close to the controller as layout allows. */
  caps: () => {
    const group = new Group();
    const places: Array<[number, number, number]> = [
      [-2.4, 0, -1.1],
      [0, 0, 1.2],
      [2.4, 0, -1.1],
      [2.4, 0, 1.2],
    ];
    places.forEach(([x, y, z], index) => {
      if (index % 2 === 0) {
        group.add(at(mesh(roundedBoxGeometry([1.6, 0.9, 0.8], 0.06), M.ceramic), x, y, z));
      } else {
        group.add(at(mesh(cylinderGeometry(0.5, 1.0, 32), M.ceramic), x, y, z));
      }
    });
    return group;
  },

  /** Thick-film resistors with metal end caps. */
  resistors: () => {
    const group = new Group();
    const places: Array<[number, number, number]> = [
      [-2.4, 0, 0],
      [0, 0, -2.2],
      [2.4, 0, 0],
    ];
    places.forEach(([x, y, z]) => {
      group.add(at(mesh(roundedBoxGeometry([1.0, 0.6, 2.0], 0.05), M.chip), x, y, z));
      for (const dx of [-0.34, 0.34]) {
        group.add(at(mesh(roundedBoxGeometry([0.32, 0.64, 2.04], 0.04), M.shell), x + dx, y, z));
      }
    });
    return group;
  },

  /** Activity LED: dark body with a glowing lens on top. */
  led: () => {
    const group = new Group();
    group.add(mesh(roundedBoxGeometry([1.6, 0.5, 0.8], 0.05), M.chip));
    group.add(at(mesh(roundedBoxGeometry([1.4, 0.3, 0.7], 0.08), M.led), 0, 0.36, 0));
    return group;
  },

  /** Write-protect slide: a moulded thumb grip and the foot it moves. */
  "write-protect": () => {
    const group = new Group();
    group.add(mesh(roundedBoxGeometry([6, 3.2, 2.4], 0.4), M.plastic));
    group.add(at(mesh(roundedBoxGeometry([4.4, 1.2, 0.7], 0.2), M.plastic), 0, 0, -1.4));
    group.add(at(mesh(roundedBoxGeometry([1.6, 0.7, 0.8], 0.1), M.gold), 0, 0, 1.5));
    return group;
  },
};

/* -------------------------------------------------------------------------- */
/*  Registry                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Device id → part id → builder. Present so a device can override individual
 * parts and fall back to the generic shape for the rest. Adding a device means
 * adding data; adding a *custom* builder is an optional extra.
 */
const DEVICE_BUILDERS: Record<string, Record<string, () => Group>> = {
  pendrive: PENDRIVE_BUILDERS,
};

export function buildPart(part: Part, device: Device): Group {
  const custom = DEVICE_BUILDERS[device.id]?.[part.id];
  const group = custom ? custom() : buildGenericPart(part);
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
