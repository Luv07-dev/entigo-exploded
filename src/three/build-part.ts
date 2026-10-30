import { BoxGeometry, BufferGeometry, BufferAttribute, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, Mesh, Path, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
export { Shape } from "three";
import { createMaterial, type MaterialId, type MaterialMaps } from "@/lib/materials";
import { MOUSE_BUILDERS } from "./mouse-parts";
import { HEADSET_BUILDERS } from "./headset-parts";
import { HDB630_BUILDERS } from "./headphone-parts";
import { WATCH_BUILDERS } from "./watch-parts";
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

import { brushedSteelRoughness, chipMarkMap, matteNoiseNormal, passiveMarkMap, pcbMaps, lidMarkMap } from "./textures";
import { USB_A_PLUG } from "@/lib/usb-a-plug";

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
    // Both signs matter: without them the loop traces the first quadrant four
    // times and every section collapses into a quarter arc.
    out.push([
      signX * a * Math.sign(cs) * xn / Math.max(1e-6, denom),
      signY * b * Math.sign(sn) * yn / Math.max(1e-6, denom),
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
 *
 * The rim is deliberately left square. It is tempting to fillet it — a real
 * moulded edge has a radius, and a 90° edge has exactly one normal, so it
 * either catches the key light or it does not. But the radius has to land
 * somewhere visible to do any good: at 0.09 mm on a 47 mm body the band is
 * under a pixel wide, so instead of reading as a round it reads as a hairline
 * groove, and it does not stay a single line either. A moulded half is built
 * as a ring plus a roof slab that abut exactly, so each contributes its own
 * tangent line at the join and the two stack into a line right across the
 * body. That is what the casings were showing.
 *
 * So the outline is extruded flat, at exactly the footprint and exactly the
 * `thickness` asked for, and the rounding that does matter lives in
 * `roundedBoxGeometry`, where a radius big enough to resolve is always used
 * and the face patches share their normals so they meet without a seam.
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
 *
 * The obvious build — subdivide a cube uniformly, then project every vertex
 * outside the inner box onto a sphere — has correct maths and looks wrong. A
 * uniform grid puts almost none of its samples inside the `radius`-wide band
 * where the rounding actually happens: on a 9 mm body with a 0.2 mm radius,
 * exactly one column of vertices lies in the band, so the 90° edge is drawn as
 * a single flat ramp running several millimetres across the part. A huge soft
 * chamfer where a tight round should be — and that one artifact is most of why
 * a procedural hard-surface model reads as CAD rather than as a product.
 *
 * So the grid is laid out non-uniformly instead: samples are packed into the
 * two radius-wide bands at the ends of each axis, and the flat span between
 * them is left as one segment because it *is* flat. Projection only ever pulls
 * inward, so the bounding box is unchanged; and the normal is the offset
 * direction itself rather than an average of neighbouring face normals, so the
 * six faces — separate patches, meeting at the fillet's tangent lines — shade
 * as one continuous surface with no seam.
 */
export function roundedBoxGeometry(
  size: [number, number, number],
  radius = 0.06,
  segments = 3,
): BufferGeometry {
  const r = Math.max(0, Math.min(radius, Math.min(size[0], size[1], size[2]) * 0.45));
  if (r <= 0.004) return new BoxGeometry(size[0], size[1], size[2]);

  /*
   * Steps across the quarter turn. Below 0.35 mm the chord error is a few
   * hundredths of a millimetre — smaller than a pixel at any distance the
   * viewer pulls back to — so a second step buys nothing but vertices, and
   * everything still gets at least one, because a single step is a chamfer
   * rather than the flat that zero steps would give.
   */
  let arc = Math.max(2, Math.min(5, Math.round(segments)));
  if (r < 0.03) arc = 1;
  else if (r < 0.35) arc = 2;

  const half: [number, number, number] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const inner: [number, number, number] = [half[0] - r, half[1] - r, half[2] - r];

  const samples: number[][] = [];
  for (let axis = 0; axis < 3; axis += 1) {
    const h = half[axis];
    const i = inner[axis];
    const axisSamples: number[] = [];
    for (let k = 0; k <= arc; k += 1) axisSamples.push(-h + (r * k) / arc);
    for (let k = 0; k <= arc; k += 1) axisSamples.push(i + (r * k) / arc);
    samples.push(axisSamples);
  }

  const count = 2 * (arc + 1);
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const point: [number, number, number] = [0, 0, 0];
  const corner: [number, number, number] = [0, 0, 0];
  const offset: [number, number, number] = [0, 0, 0];

  for (let axis = 0; axis < 3; axis += 1) {
    // The other two axes in cyclic order, so that u × v points along `axis`.
    const u = axis === 0 ? 1 : axis === 1 ? 2 : 0;
    const v = axis === 0 ? 2 : axis === 1 ? 0 : 1;

    for (const sign of [1, -1]) {
      const start = positions.length / 3;
      for (let j = 0; j < count; j += 1) {
        for (let i = 0; i < count; i += 1) {
          point[axis] = sign * half[axis];
          point[u] = samples[u][i];
          point[v] = samples[v][j];

          let reach = 0;
          for (let a = 0; a < 3; a += 1) {
            corner[a] = Math.max(-inner[a], Math.min(inner[a], point[a]));
            offset[a] = point[a] - corner[a];
            reach += offset[a] * offset[a];
          }
          // Never zero: one coordinate is pinned to a face, so it contributes r.
          reach = Math.sqrt(reach);
          for (let a = 0; a < 3; a += 1) {
            positions.push(corner[a] + (offset[a] / reach) * r);
            normals.push(offset[a] / reach);
          }
        }
      }

      for (let j = 0; j < count - 1; j += 1) {
        for (let i = 0; i < count - 1; i += 1) {
          const a0 = start + j * count + i;
          const a1 = a0 + 1;
          const a2 = a0 + count + 1;
          const a3 = a0 + count;
          if (sign > 0) index.push(a0, a1, a2, a0, a2, a3);
          else index.push(a0, a2, a1, a0, a3, a2);
        }
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.setIndex(index);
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
  /** Pigment for this piece only, when it differs from the part's own. */
  tint?: string;
  /** Generated maps for this piece: board copper, chip marking, mould texture. */
  maps?: MaterialMaps;
}

const MOULD_EDGE = 0.07;
const METAL_EDGE = 0.04;

function piece(size: [number, number, number], at: [number, number, number], material?: MaterialId, edge = MOULD_EDGE): Piece {
  const radius = Math.min(edge, Math.min(size[0], size[1], size[2]) * 0.4);
  return { geometry: roundedBoxGeometry(size, radius, 3), position: at, material };
}

/**
 * The mould texture every moulded plastic surface carries.
 *
 * A plastic part without one is a CAD surface: the seam, the ribs and the
 * clip walls all catch the same flat light and the housing reads as a grey
 * fill. It is generated once and shared, so this costs one texture per page.
 */
const PLASTIC_IDS: ReadonlySet<MaterialId> = new Set([
  "plasticBody",
  "plasticShell",
  "plasticClear",
  "plasticFrost",
  "contactBlock",
]);

function withSurfaceMaps(material: MaterialId, maps?: MaterialMaps): MaterialMaps | undefined {
  if (maps?.normalMap) return maps;
  if (!PLASTIC_IDS.has(material)) return maps;
  return { ...maps, normalMap: matteNoiseNormal(7), normalScale: maps?.normalScale ?? 0.32 };
}

/**
 * A casing wall with its nose opened out for the plug: the outer boundary from
 * one side of the opening, the long way round the body, then the inner boundary
 * back. A vertical extrusion of that single path is a wall whose front is
 * missing where the plug passes — no hole, no seam, and the rounded corners of
 * the rest of the moulding are kept.
 */
function openNoseWallPoints(
  length: number,
  width: number,
  wall: number,
  corner: number,
  openingWidth: number,
): Array<[number, number]> {
  const outer = roundedRectPoints(length, width, corner);
  const inner = roundedRectPoints(
    length - 2 * wall,
    width - 2 * wall,
    Math.max(0.1, corner - wall),
  );
  const half = Math.min(openingWidth, width - 2 * wall - 0.4) / 2;
  const inGap = ([x, z]: [number, number]) => x < 0 && Math.abs(z) <= half;
  const cut = (points: Array<[number, number]>) => {
    const hits = points.map((point, index) => (inGap(point) ? index : -1)).filter((i) => i >= 0);
    if (hits.length === 0) return points;
    return [...points.slice(hits[hits.length - 1] + 1), ...points.slice(0, hits[0])];
  };
  return [...cut(outer), ...cut(inner).reverse()];
}

/** A moulded casing half: a wall around the seam, closed by a roof at the far end. */
function trayPieces(shape: Extract<PartShape, { kind: "tray" }>): Piece[] {
  const [length, width] = shape.size;
  const height = shape.height;
  const wall = Math.min(shape.wall, Math.min(length, width) / 2 - 0.5);
  const ringHeight = Math.max(0.3, height - wall);
  const corner = Math.min(shape.corner, length / 2 - 0.05, width / 2 - 0.05);
  const upper = shape.open === "down";
  /** The slot the plug leaves through, and the casing's own opening around it. */
  const exit = shape.plugExit;
  const openingWidth = exit ? Math.min(exit.width + 0.4, width - 2 * wall - 0.4) : 0;

  const pieces: Piece[] = [];
  if (shape.noseOpening && exit) {
    pieces.push({
      geometry: extrudeFlat(
        shapeFromPoints(openNoseWallPoints(length, width, wall, corner, openingWidth)),
        ringHeight,
      ),
      position: [0, upper ? -wall / 2 : wall / 2, 0],
    });
    /*
     * The header over the opening. Only the plug's own half of the mouth is
     * open in each casing half — 2.45 mm of the 4.4 mm wall — so this closes the
     * rest and the two halves together make one 12.4 × 4.9 mm aperture. It is
     * the front wall the drive never had: the old moulding was closed across
     * the nose with a plate drawn behind it, which is why a retracted plug
     * disappeared behind a solid face.
     */
    const openHeight = Math.min(exit.height / 2 + 0.2, ringHeight - 0.25);
    const headerHeight = ringHeight - openHeight;
    if (headerHeight > 0.25) {
      // The seam is the open edge of this half, so the header is the far side
      // of the aperture from it.
      const seamLocal = (upper ? -1 : 1) * (height / 2);
      pieces.push(
        piece(
          [wall, headerHeight, openingWidth + 0.2],
          [
            -length / 2 + wall / 2,
            seamLocal + (upper ? 1 : -1) * (openHeight + headerHeight / 2),
            0,
          ],
          undefined,
          0.03,
        ),
      );
    }
  } else {
    const ring = shapeFromPoints(roundedRectPoints(length, width, corner));
    ring.holes.push(
      shapeFromPoints(
        roundedRectPoints(length - 2 * wall, width - 2 * wall, Math.max(0.15, corner - wall)),
        true,
      ),
    );
    pieces.push({ geometry: extrudeFlat(ring, ringHeight), position: [0, upper ? -wall / 2 : wall / 2, 0] });
  }

  /*
   * The closed face. A plain half is one slab; a half with a slot in it — the
   * channel a push-slide's thumb button travels in — is that slab with the slot
   * cut clean through it. Built as four rectangles it had square corners that
   * overhung the rounded body and four hairline joints across the top, which is
   * what made the roof read as a lid bolted on rather than the drive's own top.
   * Cutting the outline instead keeps the body's corner radius and leaves one
   * surface.
   */
  const roofY = upper ? height / 2 - wall / 2 : -(height / 2 - wall / 2);
  const slot = shape.slot;
  if (slot) {
    const outline = shapeFromPoints(roundedRectPoints(length, width, corner));
    const slotWidth = Math.min(slot.width, width - 2 * wall);
    outline.holes.push(
      shapeFromPoints(
        roundedRectPoints(
          Math.min(slot.length, length - 2 * wall),
          slotWidth,
          Math.min(slotWidth / 2, 1.3),
          10,
        ),
        true,
      ),
    );
    pieces.push({ geometry: extrudeFlat(outline, wall), position: [0, roofY, 0] });
  } else if (shape.window) {
    /*
     * A window is a real opening, not a ring drawn on a solid roof: the roof is
     * cut to the well's outer frame and the well ring below fills that cut. Done
     * the other way, the roof plate and the well's top face sat in the same
     * plane and shimmered against each other as the model turned, and the sensor
     * underneath was sealed behind plastic.
     */
    const { length: windowLength, width: windowWidth } = shape.window;
    const outline = shapeFromPoints(roundedRectPoints(length, width, corner));
    outline.holes.push(
      shapeFromPoints(
        roundedRectPoints(
          windowLength + 2.2,
          windowWidth + 2.2,
          Math.min(2, windowWidth / 4),
          8,
        ),
        true,
      ),
    );
    pieces.push({ geometry: extrudeFlat(outline, wall), position: [0, roofY, 0] });
  } else {
    pieces.push({ geometry: slabGeometry(length, wall, width, corner), position: [0, roofY, 0] });
  }

  /** Where this half meets the other one, in the moulding's own frame. */
  const seam = upper ? -height / 2 : height / 2;
  /** From the seam into this half: the body is above the rim for an upper half. */
  const into = upper ? 1 : -1;
  const closed = upper ? height / 2 : -height / 2;
  const floor = Math.min(closed, seam);

  /*
   * The guide rails a slider carriage rides on: two rails along the pocket,
   * running the length of the button's travel, with the detent notches taken out
   * of the underside of one of them. A notch is a real pocket in the rail: the
   * rail is drawn in two bands, the upper one continuous and the lower one only
   * where the pawl has nothing to lock into.
   */
  const rails = shape.guideRails;
  if (rails && !upper) {
    const floorTop = -height / 2 + wall;
    const railBottom = floorTop + (rails.lift ?? 0);
    const railZ = Math.min(width / 2 - wall - rails.width / 2, rails.z);
    const upperHeight = rails.height - rails.notchDepth;
    for (const side of [-1, 1]) {
      // The whole rail above the notches: continuous, so the pocket in the
      // underside has a ceiling and the carriage has a track to ride on.
      pieces.push(
        piece([rails.length, upperHeight, rails.width], [rails.front + rails.length / 2, railBottom + rails.notchDepth + upperHeight / 2, side * railZ], undefined, 0.04),
      );
      // The lower band, in segments between the notches — and only on the rail
      // that carries them, because a pawl needs one track to lock into.
      const cuts = side > 0 ? [...rails.notches].sort((a, b) => a - b) : [];
      const edges = [rails.front, ...cuts.flatMap((x) => [x - rails.notchWidth / 2, x + rails.notchWidth / 2]), rails.front + rails.length];
      for (let i = 0; i < edges.length; i += 2) {
        const from = edges[i];
        const to = edges[i + 1] ?? rails.front + rails.length;
        if (to - from < 0.05) continue;
        pieces.push(
          piece([to - from, rails.notchDepth, rails.width], [(from + to) / 2, railBottom + rails.notchDepth / 2, side * railZ], undefined, 0.04),
        );
      }
    }
  }

  if (shape.seatWidth && shape.seatWidth > 1 && !upper && !rails) {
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
    /*
     * The seam is a lap, not two flat rims butted together: the lip stands
     * 0.35 mm proud of the join and the other half's groove closes over it, so
     * the assembled drive has a real edge to catch the light instead of a
     * hairline where two surfaces happen to meet.
     *
     * Both are rings, and on a nose-opened casing a ring runs straight across
     * the plug's aperture — a 1 mm bar through the hole at the seam. They take
     * the same cut as the wall, so the lap stops where the opening starts.
     */
    const seamRing = (outerLength: number, outerWidth: number, ringWall: number) => {
      if (shape.noseOpening && exit) {
        return shapeFromPoints(openNoseWallPoints(outerLength, outerWidth, ringWall, corner, openingWidth));
      }
      const ring = shapeFromPoints(roundedRectPoints(outerLength, outerWidth, corner));
      ring.holes.push(
        shapeFromPoints(
          roundedRectPoints(
            outerLength - 2 * ringWall,
            outerWidth - 2 * ringWall,
            Math.max(0.15, corner - ringWall),
          ),
          true,
        ),
      );
      return ring;
    };

    pieces.push({
      geometry: extrudeFlat(seamRing(length - 0.2, width - 0.2, wall), 0.35),
      position: [0, seam + into * 0.12, 0],
    });
    pieces.push({
      geometry: extrudeFlat(
        seamRing(length - 2 * wall - 0.2, width - 2 * wall - 0.2, 0.35),
        0.16,
      ),
      position: [0, seam + into * 0.22, 0],
    });
  }

  if (shape.window) {
    // The well a sensor or a light pipe shows through: a ring pressed into the
    // closed face, its top flush with the surface so nothing stands proud of
    // the moulding's own envelope.
    const { length: windowLength, width: windowWidth } = shape.window;
    const frame = shapeFromPoints(
      roundedRectPoints(windowLength + 2.2, windowWidth + 2.2, Math.min(2, windowWidth / 4), 8),
    );
    frame.holes.push(
      shapeFromPoints(roundedRectPoints(windowLength, windowWidth, Math.min(1.6, windowWidth / 5), 8), true),
    );
    const wellDepth = 0.45;
    // The well is recessed into the face rather than standing off it.
    const wellCentre = upper ? height / 2 - wellDepth / 2 : -height / 2 + wellDepth / 2;
    pieces.push({
      geometry: extrudeFlat(frame, wellDepth),
      position: [0, wellCentre, 0],
    });
  }

  if (shape.plugExit && !shape.noseOpening) {
    /*
     * The legacy front: a closed wall with a collar plate drawn behind it. The
     * drives whose plug never moves get away with it, because the shell fills
     * the opening whenever the drive is assembled. A push-slide needs the real
     * aperture above instead, so it skips this.
     */
    const { height: plugHeight, width: plugWidth } = shape.plugExit;
    const holeHeight = plugHeight / 2 + 0.2;
    const holeCentre = seam + into * (holeHeight / 2);
    const outerWidth = Math.min(plugWidth + 2.4, width - 2 * wall);
    const outerHeight = holeHeight + 0.8;
    const holeWidth = Math.min(plugWidth + 0.4, Math.max(1, outerWidth - 1));
    const collar = shapeFromPoints(roundedRectPoints(outerWidth, outerHeight, 1, 8));
    collar.holes.push(
      shapeFromPoints(roundedRectPoints(holeWidth, holeHeight, 0.5, 8), true),
    );
    pieces.push({
      geometry: extrudeAlongX(collar, 1.6),
      position: [-length / 2 + wall + 0.9, holeCentre, 0],
    });

    /*
     * The end wall behind the plug. The casing's nose is a collar with a hole in
     * it, and behind that hole is the empty pocket: look into the plug's bore
     * and you were looking into the inside of the drive. This slab closes the
     * aperture, with a slot the exact size of the board that has to pass
     * through it, which is what a moulded nose actually looks like.
     */
    const slot = shape.noseSlot;
    if (slot) {
      // It sits just behind the collar plate, and stops short of the place the
      // board steps out to its full width, so nothing inside the body touches it.
      const plateThickness = 0.8;
      const plateX = -length / 2 + wall + 0.9 + plateThickness / 2;
      const y0 = holeCentre - holeHeight / 2 - 0.3;
      const y1 = holeCentre + holeHeight / 2 + 0.3;
      const z0 = -holeWidth / 2 - 0.5;
      const z1 = holeWidth / 2 + 0.5;
      // The slot is given in the body's own coordinates; this builder works in
      // the half's, whose origin is its seam — the body's mid-plane.
      const slotCentre = seam + slot.centre;
      const slotY0 = slotCentre - slot.height / 2;
      const slotY1 = slotCentre + slot.height / 2;
      const slotHalfZ = Math.min(slot.width, holeWidth) / 2;
      const band = (ya: number, yb: number, za: number, zb: number) => {
        if (yb - ya < 0.02 || zb - za < 0.02) return;
        pieces.push(
          piece(
            [plateThickness, yb - ya, zb - za],
            [plateX, (ya + yb) / 2, (za + zb) / 2],
            undefined,
            0.04,
          ),
        );
      };
      // Plastic above and below the board, then the two cheeks beside its slot.
      band(y0, Math.min(y1, slotY0), z0, z1);
      band(Math.max(y0, slotY1), y1, z0, z1);
      band(
        Math.max(y0, slotY0),
        Math.min(y1, slotY1),
        z0,
        -slotHalfZ,
      );
      band(
        Math.max(y0, slotY0),
        Math.min(y1, slotY1),
        slotHalfZ,
        z1,
      );
    }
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
  /*
   * The roof, and the pocket a cap's spring clip sits in.
   *
   * A cap that carries a clip has to keep that clip inside itself: the clip is
   * pressed against the inner face of the roof, under a recess cut back into the
   * wall, and the 6 × 1 mm window over it is a real slot through what is left of
   * the wall. Through the slot you see steel, not the world outside the cap.
   */
  const seat = shape.clipSeat;
  const pieces: Piece[] = [
    piece([length, wall, width], [0, -innerY, 0], undefined, METAL_EDGE),
    piece([length, height - 2 * wall, wall], [0, 0, innerZ], undefined, METAL_EDGE),
    piece([length, height - 2 * wall, wall], [0, 0, -innerZ], undefined, METAL_EDGE),
  ];

  if (seat && seat.depth > 0.05 && seat.depth < wall - 0.05) {
    const skin = wall - seat.depth;
    const skinY = height / 2 - skin / 2;
    const rimY = height / 2 - wall + seat.depth / 2;
    const window = shape.window;
    const halfSeatX = Math.min(seat.length, length) / 2;
    const halfSeatZ = Math.min(seat.width, width) / 2;

    // The outer skin of the roof, with the window cut straight through it.
    if (window) {
      const halfWinX = Math.min(window.length, seat.length) / 2;
      const halfWinZ = Math.min(window.width, seat.width) / 2;
      const outerX = length / 2 - halfWinX;
      const outerZ = width / 2 - halfWinZ;
      pieces.push(piece([outerX, skin, width], [-(halfWinX + outerX / 2), skinY, 0], undefined, METAL_EDGE));
      pieces.push(piece([outerX, skin, width], [halfWinX + outerX / 2, skinY, 0], undefined, METAL_EDGE));
      pieces.push(piece([2 * halfWinX, skin, outerZ], [0, skinY, -(halfWinZ + outerZ / 2)], undefined, METAL_EDGE));
      pieces.push(piece([2 * halfWinX, skin, outerZ], [0, skinY, halfWinZ + outerZ / 2], undefined, METAL_EDGE));
    } else {
      pieces.push(piece([length, skin, width], [0, skinY, 0], undefined, METAL_EDGE));
    }

    // The rim of full-thickness wall around the pocket, so the roof is still a
    // millimetre thick everywhere the clip is not.
    const rimX = (length / 2 - halfSeatX) / 2;
    const rimZ = (width / 2 - halfSeatZ) / 2;
    if (rimX > 0.02) {
      pieces.push(piece([2 * rimX, seat.depth, width], [-(halfSeatX + rimX), rimY, 0], undefined, METAL_EDGE));
      pieces.push(piece([2 * rimX, seat.depth, width], [halfSeatX + rimX, rimY, 0], undefined, METAL_EDGE));
    }
    if (rimZ > 0.02) {
      pieces.push(piece([2 * halfSeatX, seat.depth, 2 * rimZ], [0, rimY, -(halfSeatZ + rimZ)], undefined, METAL_EDGE));
      pieces.push(piece([2 * halfSeatX, seat.depth, 2 * rimZ], [0, rimY, halfSeatZ + rimZ], undefined, METAL_EDGE));
    }
  } else {
    pieces.push(piece([length, wall, width], [0, innerY, 0], undefined, METAL_EDGE));
  }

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
 * One arc of a part's end-on profile, as points in (across, up) millimetres.
 * Shared by the sleeve's walls and its roof so the two meet on the same line.
 */
function profileArc(
  cx: number,
  cy: number,
  radius: number,
  from: number,
  to: number,
  steps: number,
): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = from + ((to - from) * i) / steps;
    points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
  }
  return points;
}

/**
 * The sleeve's walls with the flat roof taken off.
 *
 * A stamped window is a hole through the top wall, and a solid tube cannot be
 * drilled by drawing a rectangle on top of it. So the sleeve is made in two
 * pieces: these walls stop at the bore's ceiling, and a roof plate closes the
 * top and carries the openings as real cut-outs. The rounded long edges stay —
 * the plate is only as wide as the flat part of the top face, so the shoulders
 * are still the walls' own arcs, not a square edge pretending to be one.
 */
function sleeveWallProfile(
  width: number,
  height: number,
  wall: number,
  corner: number,
): Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.max(0.05, Math.min(corner, hw - wall - 0.02, hh - wall - 0.02));
  const ir = Math.max(0.03, r - 0.1);
  const ihw = hw - wall;
  const ihh = hh - wall;
  const cut = ihh;
  const shoulder = hw - r;
  const flat = ihw - ir;
  const steps = 8;

  const points: Array<[number, number]> = [
    [shoulder, hh],
    [shoulder, cut],
    [flat, cut],
    // The bore, walked clockwise from its top-right corner.
    ...profileArc(flat, ihh - ir, ir, Math.PI / 2, 0, steps),
    [ihw, ihh - ir],
    [ihw, -(ihh - ir)],
    ...profileArc(flat, -(ihh - ir), ir, 0, -Math.PI / 2, steps),
    [-flat, -ihh],
    ...profileArc(-flat, -(ihh - ir), ir, -Math.PI / 2, -Math.PI, steps),
    [-ihw, ihh - ir],
    ...profileArc(-flat, ihh - ir, ir, Math.PI, Math.PI / 2, steps),
    [-flat, cut],
    [-shoulder, cut],
    [-shoulder, hh],
    // The outer face, walked back to the start.
    ...profileArc(-shoulder, hh - r, r, Math.PI / 2, Math.PI, steps),
    [-hw, -(hh - r)],
    ...profileArc(-shoulder, -(hh - r), r, Math.PI, (Math.PI * 3) / 2, steps),
    [shoulder, -hh],
    ...profileArc(shoulder, -(hh - r), r, (Math.PI * 3) / 2, Math.PI * 2, steps),
    [hw, hh - r],
    ...profileArc(shoulder, hh - r, r, 0, Math.PI / 2, steps),
  ];

  // Extrusion reads the outer contour counter-clockwise; keep the area positive.
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % points.length];
    area += x0 * y1 - x1 * y0;
  }
  return shapeFromPoints(area < 0 ? [...points].reverse() : points);
}

/**
 * The roof of the sleeve: a strip across the flat top face, with the two
 * stamped windows cut clean through it. The cut-outs are holes in the plan, so
 * the plate's own 0.3 mm thickness becomes the window's four inner walls.
 */
function sleeveRoofPlate(
  length: number,
  width: number,
  highlight: typeof USB_A_PLUG.window,
  windowX: number,
): BufferGeometry {
  const plan = shapeFromPoints([
    [-length / 2, -width / 2],
    [length / 2, -width / 2],
    [length / 2, width / 2],
    [-length / 2, width / 2],
  ]);
  for (const across of [-highlight.pitch / 2, highlight.pitch / 2]) {
    plan.holes.push(
      shapeFromPoints(
        roundedRectPoints(highlight.length, highlight.width, highlight.corner, 4).map(
          ([x, y]) => [x + windowX, y + across] as [number, number],
        ),
        true,
      ),
    );
  }
  return extrudeFlat(plan, USB_A_PLUG.wall);
}

/**
 * The USB Type-A plug shell — one builder for every plug in the library.
 *
 * A real plug is a thin folded sleeve, not a block: an 11.2 × 4.5 mm rounded
 * rectangle with a 0.3 mm wall and a 0.35 mm corner radius, extruded along X
 * with a hole through the middle so the mouth really is open. Look into it and
 * you see the wall's own cross-section, the tongue with its gold pads, and the
 * dark air above and below that a port's tongue slides into.
 *
 * Everything the shape carries is here and nothing is invented per model: the
 * lead-in chamfer on the lip, the seam where the sheet was folded and welded,
 * two pressed oval dimples on each wide face, and the flanged, notched last
 * three millimetres that disappear into the housing.
 */
function buildUsbAPlug(shape: Extract<PartShape, { kind: "plugShell" }>): Piece[] {
  const { length, height, width } = shape;
  const wall = Math.min(shape.wall, Math.min(height, width) / 4);
  // 0.35 mm on all four long edges: enough that no corner is sharp, small
  // enough that the section still reads as a rectangle.
  const corner = Math.min(shape.corner ?? 0.35, height / 2 - wall, width / 2 - wall);
  const chamfer = Math.min(shape.chamfer ?? 0.15, wall * 0.6, corner * 0.6);
  const innerCorner = Math.max(0.04, corner - 0.1);
  const steel: MaterialMaps = { roughnessMap: brushedSteelRoughness(7), normalScale: 0.26 };

  /** The inner face of the sleeve, as a rounded rectangle of its own. */
  const borePoints = (inset: number): Array<[number, number]> =>
    roundedRectPoints(width - inset * 2, height - inset * 2, Math.max(0.04, corner - inset * 0.5));
  /** A closed ring: the sleeve seen end-on. */
  const ring = (outerPoints: Array<[number, number]>, bore: number): Shape => {
    const shape2 = shapeFromPoints(outerPoints);
    shape2.holes.push(shapeFromPoints(borePoints(bore), true));
    return shape2;
  };

  // The mouth sits at the part's front (−X); the tube runs back from there,
  // shorter than the nominal length by the lead-in band in front of it.
  const tubeLength = Math.max(1, length - chamfer);
  /*
   * The roof plate is exactly as wide as the flat part of the top face, so the
   * rounded long edges above the walls stay the walls' own arcs. It is a
   * hundredth of a millimetre wider than that flat, which buries its edges in
   * the shoulders instead of leaving a hairline between two surfaces at the
   * same depth.
   */
  const roofWidth = width - 2 * corner + 0.02;
  const windowX = -length / 2 + USB_A_PLUG.window.inset;
  const pieces: Piece[] = [
    {
      geometry: extrudeAlongX(sleeveWallProfile(width, height, wall, corner), tubeLength),
      position: [chamfer / 2, 0, 0],
      material: "metalShell",
      maps: steel,
    },
    {
      geometry: sleeveRoofPlate(
        tubeLength,
        roofWidth,
        USB_A_PLUG.window,
        windowX - chamfer / 2,
      ),
      position: [chamfer / 2, height / 2 - wall / 2, 0],
      material: "metalShell",
      maps: steel,
    },
    // The lead-in: the mouth is drawn 0.15 mm smaller all round over its last
    // 0.15 mm, which is the chamfer that lets a shell find a port instead of
    // catching on the port's own lip.
    {
      geometry: extrudeAlongX(
        ring(roundedRectPoints(width - chamfer * 2, height - chamfer * 2, Math.max(0.05, corner - chamfer)), wall),
        chamfer,
      ),
      position: [-length / 2 + chamfer / 2, 0, 0],
      material: "metalShell",
      maps: steel,
    },
    // The flange: the last three millimetres stand 0.15 mm proud all round,
    // which fills the casing's own opening (12.4 × 4.9) so the sleeve enters
    // the housing through the moulding with no ring of daylight around it and
    // no step you can see from outside.
    {
      geometry: extrudeAlongX(
        ring(roundedRectPoints(width + 0.3, height + 0.3, corner + 0.05), wall),
        3,
      ),
      position: [length / 2 - 1.5, 0, 0],
      material: "metalShell",
      maps: steel,
    },
  ];

  /*
   * The shroud's back end, closed above the tongue.
   *
   * A plug is a tube open at the mouth, and behind the mouth it is filled by
   * its own moulding and the board running into it — not by the casing's empty
   * air. Left as a bare tube, the bore was a window straight through the nose
   * of a drive: look into the mouth of any flash drive and the cavity, its seat
   * ribs and a chip twenty millimetres back were all lit up like a diorama.
   *
   * So the last millimetre of the sleeve is filled down to the tongue's upper
   * face — the whole clear height above the tongue, since the tongue itself is
   * the board and cannot be walled off. Dark plastic, because that is what you
   * see down the shroud of a real plug: the moulding the board disappears into.
   * The plate bites a hundredth into the roof and each side wall, and a
   * hundredth into the tongue, so no hairline of daylight survives beside it.
   */
  const boreTop = height / 2 - wall;
  const tongueTop =
    -height / 2 +
    wall +
    USB_A_PLUG.tongueClearance +
    USB_A_PLUG.tongueBacking +
    USB_A_PLUG.tongueThickness;
  const backGap = boreTop - tongueTop;
  if (backGap > 0.2) {
    pieces.push({
      geometry: roundedBoxGeometry([1.2, backGap + 0.04, width - wall * 2 + 0.04], 0.05, 2),
      position: [length / 2 - 0.6, (boreTop + tongueTop) / 2 + 0.01, 0],
      material: "plasticShell",
      tint: "#191c20",
    });
  }

  // Two notches in the flange, top and bottom, where the housing's ribs drop
  // into the sleeve and hold it: dark slots in the pressed lip, not holes
  // through the wall.
  for (const side of [-1, 1]) {
    pieces.push({
      geometry: roundedBoxGeometry([0.9, 0.34, 0.7], 0.04, 2),
      position: [length / 2 - 1.1, side * (height / 2 - 0.03), 0],
      material: "plasticShell",
      tint: "#15171a",
    });
  }

  // The seam: the sheet was folded on one long edge and welded, and the weld
  // is a hairline down that side rather than a groove you can see through.
  pieces.push({
    geometry: roundedBoxGeometry([length - 1.6, 0.05, 0.02], 0.006, 1),
    position: [0, 0, -width / 2 + 0.005],
    material: "plasticShell",
    tint: "#2a2d31",
  });

  // The retention dimples: two small ovals pressed into each wide face, where
  // the port's spring fingers ride over them and click. They are dents — the
  // rim of each one is drawn, the face itself is untouched.
  if (shape.dimples !== false) {
    for (const side of [-1, 1]) {
      // Clear of the windows: the front pair sits in front of the openings,
      // the rear pair behind them, so no dent cuts into a window's lip.
      for (const x of [-length / 2 + 2.8, -length / 2 + 6.9]) {
        const dent = new TorusGeometry(0.55, 0.045, 6, 20);
        dent.rotateX(Math.PI / 2);
        dent.scale(1, 1, 0.55);
        pieces.push({
          geometry: dent,
          position: [x, side * (height / 2 - 0.005), 0],
          material: "metalShell",
          maps: steel,
        });
      }
    }
  }

  /*
   * The stamped windows are holes in the roof plate above, not rectangles laid
   * on the sheet: the plate's plan is cut through where they are, so you look
   * into the bore through them and the 0.3 mm wall shows as their four sides.
   */

  /*
   * Nothing else goes inside. The contact tongue is the board's own front end
   * and the gold pads are printed on top of it (the `fingers` part), so a
   * moulded block and a second set of pads inside the shell would be a second,
   * floating contact assembly — exactly what made the assembled drive look like
   * parts had been dropped inside one another.
   */

  return pieces;
}

/** The gold contacts on a tongue: four for USB 2.0, four plus a second row of five for USB 3.0, at USB's own 2.6 mm pitch, on an amber stiffener. */
function fingersPieces(shape: Extract<PartShape, { kind: "fingers" }>): Piece[] {
  const { count, length, thickness, span } = shape;
  const stagger = shape.stagger ?? 1.6;
  // 1.5 mm of gold on USB's own 2.5 mm pitch: the four power and data pads
  // are the same size on every drive, and only the second row of a USB 3.0
  // tongue is set back.
  const padWidth = shape.padWidth ?? 1.5;
  const pieces: Piece[] = [];
  if (shape.stiffener !== false) {
    pieces.push(
      piece([length + 1.4, thickness * 0.55, span], [0, -thickness * 0.35, 0], "polyimide", 0.04),
    );
  }
  for (let i = 0; i < count; i += 1) {
    const row = i < 4 ? 0 : 1;
    pieces.push(
      piece([length, thickness, padWidth], [row * stagger, 0, fingerZ(i, count)], "gold", 0.03),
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
  const backing = shape.tongueBacking ?? 0;
  const halfLength = length / 2;
  const step = -halfLength + tongue;
  const corner = 0.7;
  /*
   * The tab's own corners. A Type-A tab that goes into a port is rounded off,
   * not left square: half a millimetre of radius on each front corner is what
   * lets it find the opening instead of catching on the shell's lip.
   */
  const nose = 0.5;
  const outline: Array<[number, number]> = [
    [-halfLength + nose * 0.3, -tongueWidth / 2],
    [-halfLength + nose * 0.12, -tongueWidth / 2 + nose * 0.12],
    [-halfLength, -tongueWidth / 2 + nose * 0.3],
    [step - 1.1, -tongueWidth / 2],
    [step, -width / 2],
    [halfLength - corner, -width / 2],
    [halfLength, -width / 2 + corner],
    [halfLength, width / 2 - corner],
    [halfLength - corner, width / 2],
    [step, width / 2],
    [step - 1.1, tongueWidth / 2],
    [-halfLength, tongueWidth / 2 - nose * 0.3],
    [-halfLength + nose * 0.12, tongueWidth / 2 - nose * 0.12],
    [-halfLength + nose * 0.3, tongueWidth / 2],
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

  const pieces: Piece[] = [
    {
      geometry: plate,
      maps: maps
        ? {
            map: maps.map,
            roughnessMap: maps.roughnessMap,
            normalMap: maps.normalMap,
            normalScale: 0.85,
            // The mask colour is drawn into the map: a dark base pigment would
            // crush every trace and via to nothing on top of it.
            mapCarriesColor: true,
          }
        : undefined,
    },
  ];

  /*
   * A tab that has to be a millimetre thick, cut from a board that is not: the
   * last of the metal is built up on both faces over the tongue only, so the
   * board inside the card stays as thin as the card's own window allows and the
   * part that enters a port is the thickness a port is cut for.
   */
  const tongueThickness = shape.tongueThickness ?? thickness;
  if (tongueThickness > thickness + 0.02 && tongue > 1.4) {
    const run = tongue - 0.6;
    for (const side of [-1, 1]) {
      pieces.push({
        geometry: roundedBoxGeometry([run, (tongueThickness - thickness) / 2, tongueWidth], 0.1, 2),
        position: [
          -halfLength + 0.3 + run / 2,
          side * (thickness / 2 + (tongueThickness - thickness) / 4),
          0,
        ],
        material: "solderMask",
      });
    }
  }

  /*
   * The moulded stiffener under the tongue. A Type-A port is cut for a 1.5 mm
   * contact tongue and no board is 1.5 mm thick, so the front of a real drive
   * carries a plastic backing under the board: it is the part that stands on the
   * floor of the shell, and it is what keeps the board itself out of the port.
   * It stops short of the shell's mouth and runs slightly narrow of the tongue,
   * so nothing about it can snag.
   */
  if (backing > 0 && tongue > 1.4) {
    const run = tongue - 1.4;
    pieces.push({
      geometry: roundedBoxGeometry([run, backing, tongueWidth - 0.4], 0.12, 2),
      position: [-halfLength + run / 2, -(thickness / 2 + backing / 2), 0],
      material: "plasticShell",
    });
  }

  /*
   * A copper ring inset from the edge, so the perimeter reads as a plated board
   * rather than one flat slab.
   *
   * It used to share the board's own outline and sit exactly on its top face:
   * two visible surfaces in the same plane, and at the corners a third along the
   * side, all fighting for the same depth. That is what flickered whenever a
   * board was zoomed in on. The ring is now 3% inside the outline and sits a
   * hundredth of a millimetre proud of the mask, so no face of it is coplanar
   * with any face of the board.
   */
  if (shape.tongueFormedByBoard) {
    const inset = (scale: number) =>
      shapeFromPoints(outline.map(([x, z]) => [x * scale, z * scale] as [number, number]));
    const edge = inset(0.97);
    edge.holes.push(inset(0.94));
    pieces.push({
      geometry: extrudeFlat(edge, 0.04),
      position: [0, thickness / 2 - 0.005, 0],
      material: "copper",
    });
  }

  return pieces;
}

/** A chip package: body, terminals, and the marks a real part carries. */
function chipPieces(shape: Extract<PartShape, { kind: "chip" }>): Piece[] {
  const [length, height, width] = shape.size;
  const legs = shape.legs ?? "gullwing";
  const bevel = Math.min(0.22, height * 0.4);
  const body = roundedBoxGeometry([length, height, width], bevel, 3);
  const mark = shape.mark ? chipMarkMap(shape.mark) : null;
  if (mark) topFacingUV(body, length, width, 0.05);

  const pieces: Piece[] = [
    {
      geometry: body,
      // The mark canvas draws the whole body — epoxy black or metal lid — so
      // the texture is the colour, not a decal over one.
      maps: mark ? { map: mark, mapCarriesColor: true } : undefined,
    },
  ];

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

  if (shape.dot || shape.pinDot) {
    pieces.push({
      geometry: cylinderGeometry(0.3, 0.06, 20),
      position: [-length / 2 + 0.72, height / 2 + 0.02, width / 2 - 0.72],
      material: "silkscreen",
    });
  }

  if (shape.lens) {
    pieces.push(piece([length - 0.2, 0.36, width - 0.2], [0, height / 2 + 0.16, 0], "ledLens", 0.1));
  }

  if (shape.lidMark) {
    const lid = roundedBoxGeometry([length - 0.3, 0.12, width - 0.3], 0.03, 2);
    lid.translate(0, height / 2 + 0.06, 0);
    pieces.push({
      geometry: lid,
      maps: { map: lidMarkMap(), mapCarriesColor: true },
    });
  }

  return pieces;
}

/**
 * The stamped arm of a swivel drive: a flat steel plate with the pivot hole the
 * rivet runs through, a bracket folded down at the nose to flank the plug, and
 * a detent nub that clicks the arm shut against the casing. The daylight around
 * the pivot — hole 1.7 mm over a 1.4 mm pin — is the hinge gap.
 */
function swivelPieces(shape: Extract<PartShape, { kind: "swivelArm" }>): Piece[] {
  const [length, width] = shape.size;
  const { thickness, pivot, hole, fold, detent } = shape;
  // The ends of a stamped swivel cover are almost half-round on the real drive,
  // which is what keeps it from reading as a cut rectangle of sheet.
  const corner = Math.min(1.9, width / 5, length / 5);
  const steel: MaterialMaps = { roughnessMap: brushedSteelRoughness(11), normalScale: 0.26 };

  // The plate itself, with the pivot hole punched through it.
  const plate = shapeFromPoints(roundedRectPoints(length, width, corner));
  plate.holes.push(
    shapeFromPoints(
      circlePoints(hole, 24).map(([x, y]) => [x + pivot, y] as [number, number]),
      true,
    ),
  );
  /*
   * And the keyring hole at the far end, where a swivel cover carries it. It is
   * a real hole through the sheet, not a loop laid on top: a swivel drive is
   * hung from the cover it came with.
   */
  if (shape.lanyard && shape.lanyard > 0.3) {
    const laceX = length / 2 - shape.lanyard - 1.8;
    plate.holes.push(
      shapeFromPoints(
        circlePoints(shape.lanyard, 22).map(([x, y]) => [x + laceX, y] as [number, number]),
        true,
      ),
    );
  }

  const pieces: Piece[] = [{ geometry: extrudeFlat(plate, thickness), maps: steel }];

  // The bracket, folded down at the nose: two side flanges that flank the
  // plug's mouth without ever crossing it, which is why a swivel drive can be
  // opened with the plug still out.
  const flangeLength = Math.min(6, length * 0.35);
  const flangeX = -length / 2 + flangeLength / 2;
  if (fold > 0.2) {
    for (const side of [-1, 1]) {
      pieces.push({
        geometry: roundedBoxGeometry([flangeLength, fold, thickness], 0.12, 2),
        position: [flangeX, -thickness / 2 - fold / 2, side * (width / 2 - thickness / 2)],
        maps: steel,
      });
    }
  }

  // The detent nub: the bump that clicks the arm shut against the casing.
  if (detent) {
    pieces.push({
      geometry: cylinderGeometry(0.6, 0.5, 18),
      position: [length / 2 - 4, -thickness / 2 - 0.25, 0],
      maps: steel,
    });
  }

  return pieces;
}

/**
 * A compression spring, as a real helix.
 *
 * The path is a helix along the part's own axis and the geometry is a tube
 * swept along it, so the coil pitch, the wire diameter and the flat ground
 * end coils are all geometry rather than a texture — which is what makes the
 * return spring inside a push-slide drive read as a spring and not as a ribbed
 * cylinder.
 */
function springPieces(shape: Extract<PartShape, { kind: "spring" }>): Piece[] {
  const axis = shape.axis ?? "x";
  const radius = Math.max(0.25, shape.radius - shape.wire / 2);
  const half = shape.height / 2;
  const coils = Math.max(2, Math.round(shape.coils));
  const steps = Math.max(24, coils * 12);

  /** A point on the helix, written in the spring's own local frame. */
  const pointOn = (t: number): Vector3 => {
    const angle = t * Math.PI * 2 * coils;
    const along = -half + t * shape.height;
    const a = Math.cos(angle) * radius;
    const b = Math.sin(angle) * radius;
    if (axis === "y") return new Vector3(a, along, b);
    if (axis === "z") return new Vector3(a, b, along);
    return new Vector3(along, a, b);
  };

  const path: Vector3[] = [];
  for (let i = 0; i <= steps; i += 1) path.push(pointOn(i / steps));
  const pieces: Piece[] = [
    {
      geometry: new TubeGeometry(
        new CatmullRomCurve3(path),
        steps,
        shape.wire / 2,
        8,
        false,
      ),
    },
  ];

  // The closed ground coils at both ends: the last turn of a real spring is
  // wound flat so it has something to sit on.
  for (const end of [-1, 1]) {
    // The end coil has to lie across the spring's own axis, or it stops being
    // a coil end and becomes a hoop around the part.
    const ring = new TorusGeometry(radius, shape.wire / 2, 8, 24);
    if (axis === "x") ring.rotateY(Math.PI / 2);
    if (axis === "y") ring.rotateX(Math.PI / 2);
    const at = end * (half - shape.wire / 2);
    pieces.push({
      geometry: ring,
      position: axis === "y" ? [0, at, 0] : axis === "z" ? [0, 0, at] : [at, 0, 0],
    });
  }
  return pieces;
}

/**
 * The thumb button of a push-slide drive: a ridged pad on a neck, so the slider
 * reads as something a thumb pushes along a slot rather than a floating brick.
 *
 * The part's own origin is the bottom of the pad — the plane it is bedded into
 * the casing roof on. That is what lets the drive place the button by its seat
 * (`halfHeight - seat`): the pad can sink a tenth into the moulding so no
 * daylight shows under it, while the neck and the flange below stay where the
 * slot needs them. Centring the pad on the origin instead made the gap under
 * the pad and the flange's height two separate guesses, and the flange ended up
 * buried inside the roof plate rather than under it.
 */
function sliderButtonPieces(shape: Extract<PartShape, { kind: "sliderButton" }>): Piece[] {
  const [length, height, width] = shape.size;
  const padHeight = height * 0.62;
  const neckHeight = height - padHeight;
  const pieces: Piece[] = [
    {
      // A thumb pad with corners, not a plate with a chamfer: 0.9 mm rounds
      // read as moulded at this size, where the old 0.5 mm edge read as square.
      geometry: roundedBoxGeometry(
        [length, padHeight, width],
        Math.min(1.2, padHeight * 0.5, width * 0.24, length * 0.12),
        4,
      ),
      position: [0, padHeight / 2, 0],
    },
    // The neck: what passes through the slot in the casing, so the button is
    // captive even when it is pushed to either end of its travel.
    piece([length * 0.42, neckHeight, width * 0.4], [0, -neckHeight / 2, 0], undefined, 0.08),
  ];
  /*
   * Grip grooves across the pad. The pitch is worked out from the pad and the
   * rib count, and every rib is a little over half a pitch long, so there is a
   * real groove between two ribs. Sized off the pad alone (16% of its length on
   * a 64%-long spread) the five ribs came out exactly one pitch wide and butted
   * into each other: the pad read as one plain raised plate, and the four pairs
   * of touching side walls sat in the same plane and shimmered against each
   * other. A rib is also bedded 0.03 mm into the pad, so its underside is never
   * coplanar with the surface it stands on.
   */
  const ribs = Math.max(1, shape.ribs ?? 3);
  const spread = length * 0.62;
  const pitch = ribs > 1 ? spread / (ribs - 1) : spread;
  const ribLength = pitch * 0.44;
  for (let i = 0; i < ribs; i += 1) {
    const x = ribs === 1 ? 0 : -spread / 2 + (i / (ribs - 1)) * spread;
    pieces.push(piece([ribLength, 0.28, width * 0.82], [x, padHeight + 0.11, 0], undefined, 0.07));
  }

  /*
   * The flange under the casing roof. The neck passes through the slot; this is
   * wider than the slot in one direction and longer in the other, so the button
   * can slide along its channel for ever and never come out of the drive. It
   * hangs below the neck's end rather than overlapping it from the side, which
   * is what keeps its top face under the roof instead of inside the roof plate.
   */
  if (shape.base) {
    const base = shape.base;
    /*
     * The flange does not have to be the same length either side of the neck:
     * the slot is behind the button's rest position, so the button needs a lot
     * of flange in front of it (to keep the track shut when it is pushed back)
     * and only a little behind it. A flange cut symmetrically to the longer of
     * the two reaches out through the tail of the casing on a 44 mm body — the
     * white tab that used to stand out of the back of the retractable.
     */
    const front = base.front ?? base.length / 2;
    const back = base.back ?? base.length / 2;
    pieces.push(
      piece(
        [front + back, base.thickness, Math.min(base.width, width * 1.4)],
        // The piece is drawn from its own centre, so the offset is what makes it
        // hang further forward than back instead of centred on the neck.
        [(back - front) / 2, -neckHeight - base.thickness / 2, 0],
        undefined, 0.08,
      ),
    );
  }
  return pieces;
}

/**
 * The sled the board rides on: floor, guide rails and the seat ledges that hold
 * the board flat, with a stop at the front so the board can only go in one way
 * and only one distance.
 */
function carriagePieces(shape: Extract<PartShape, { kind: "carriage" }>): Piece[] {
  const [length, height, width] = shape.size;
  const floor = 0.55;
  /** The plane the board's underside rests on, in the carriage's own frame. */
  const seat = height / 2 - floor;
  /** The floor's top face, where the pocket starts. */
  const floorTop = -height / 2 + floor;
  const pieces: Piece[] = [
    piece([length, floor, width], [0, -height / 2 + floor / 2, 0], undefined, 0.06),
    // The front stop: the moulded step the board butts against. It stops just
    // below the seat, so the board lands on the ledges rather than on the stop.
    piece(
      [0.6, Math.max(0.6, seat - 0.2 - floorTop), width * 0.82],
      [-length / 2 + 0.3, (floorTop + seat - 0.2) / 2, 0],
      undefined,
      0.08,
    ),
  ];
  if (shape.rails !== false) {
    // Rails run the full height of the pocket, one either side of the board,
    // and stop at the seat: their tops are the plane the board's underside
    // rests on, so a board of any thickness lands on them and never into them.
    for (const side of [-1, 1]) {
      pieces.push(
        piece(
          [length, Math.max(0.6, seat - floorTop), 0.7],
          [0, (floorTop + seat) / 2, side * (width / 2 - 0.35)],
          undefined,
          0.06,
        ),
      );
    }
  }
  if (shape.seat !== false) {
    for (const side of [-1, 1]) {
      pieces.push(
        piece([length * 0.7, 0.4, 0.8], [length * 0.06, seat - 0.25, side * (width * 0.22)], undefined, 0.05),
      );
    }
    // The post the return spring seats on.
    pieces.push({
      geometry: cylinderGeometry(0.5, height * 0.5, 14, 0, "x"),
      position: [length / 2 - 1.6, -height / 2 + floor + 0.25, 0],
    });
  }
  return pieces;
}

/**
 * The latch pawl: a leaf with a tooth that drops into a detent notch, pivoting
 * on its own moulded boss. Two notches — extended and retracted — is the whole
 * mechanism of a push-slide drive.
 */
function pawlPieces(shape: Extract<PartShape, { kind: "pawl" }>): Piece[] {
  const [length, height, width] = shape.size;
  const pieces: Piece[] = [
    // The leaf itself, angled up towards the tooth.
    piece([length, height * 0.42, width], [0, -height / 2 + height * 0.3, 0], undefined, 0.06),
    // The tooth, standing proud where it drops into the notch.
    piece([length * 0.24, shape.tooth, width * 0.8], [length * 0.3, height / 2 - shape.tooth / 2, 0], undefined, 0.05),
    // The finger that a thumb presses, at the far end of the leaf.
    piece([length * 0.2, height * 0.5, width * 1.1], [-length / 2 + length * 0.1, -height / 2 + height * 0.62, 0], undefined, 0.08),
  ];
  pieces.push({
    geometry: cylinderGeometry(Math.min(0.45, height * 0.3), width * 0.92, 16, 0.22, "z"),
    position: [shape.pivot, -height / 2 + height * 0.3, 0],
  });
  return pieces;
}

/**
 * An extruded ring: a rounded-rectangle profile with the middle taken out and
 * both ends open. The sleeve of a one-piece metal body and a front bezel are
 * the same part at different lengths.
 */
function bezelPieces(shape: Extract<PartShape, { kind: "bezel" }>): Piece[] {
  const wall = Math.min(shape.wall, Math.min(shape.height, shape.width) / 3);
  const corner = Math.min(shape.corner, shape.height / 2 - 0.05, shape.width / 2 - 0.05);
  const outer = shapeFromPoints(roundedRectPoints(shape.width, shape.height, corner));
  outer.holes.push(
    shapeFromPoints(
      roundedRectPoints(
        Math.max(0.6, shape.width - wall * 2),
        Math.max(0.6, shape.height - wall * 2),
        Math.max(0.1, corner - wall),
      ),
      true,
    ),
  );
  const pieces: Piece[] = [{ geometry: extrudeAlongX(outer, shape.depth) }];

  // A parting line at each end: the small rolled lip a folded sleeve carries, so
  // the opening reads as an edge rather than as a hole in a flat face.
  for (const end of [-1, 1]) {
    const lip = shapeFromPoints(
      roundedRectPoints(shape.width + 0.14, shape.height + 0.14, corner + 0.04),
    );
    lip.holes.push(
      shapeFromPoints(
        roundedRectPoints(Math.max(0.6, shape.width - wall * 2), Math.max(0.6, shape.height - wall * 2), Math.max(0.1, corner - wall)),
        true,
      ),
    );
    pieces.push({
      geometry: extrudeAlongX(lip, 0.5),
      position: [end * (shape.depth / 2 - 0.25), 0, 0],
    });
  }

  /*
   * A closed end. The sleeve used to be a plain tube: from the nose you looked
   * straight past the plug and saw the board, carrier and spacer inside. These
   * plates sit on the outside of the tube so the wide part of the board ends
   * behind them, and the only way through is the connector's own opening.
   */
  const plateThickness = 1.1;
  const endPlate = (
    exit: { height: number; width: number; y?: number },
    sign: -1 | 1,
  ) => {
    /*
     * The plate is the sleeve's *whole* end face, not just its bore. Sized to
     * the bore it was narrower than the opening it had to hold: a 12 mm Type-A
     * plug needs an 11.9 mm hole in an 11.2 mm bore, so the hole was wider than
     * the plate, the plate vanished at the sides, and the plug's own shoulders
     * showed through as if the drive were narrower than its connector. Cut from
     * the outer section the wall is real all the way round: 0.45 mm beside the
     * plug, 1.7 mm above and below it.
     */
    const plate = shapeFromPoints(roundedRectPoints(shape.width, shape.height, corner));
    const hole = roundedRectPoints(
      exit.width,
      exit.height,
      Math.min(1.6, exit.height / 2),
      8,
    ).map(([x, y]) => [x, y + (exit.y ?? 0)] as [number, number]);
    plate.holes.push(shapeFromPoints(hole, true));
    pieces.push({
      geometry: extrudeAlongX(plate, plateThickness),
      position: [sign * (shape.depth / 2 - plateThickness / 2), 0, 0],
    });
  };
  if (shape.frontExit) endPlate(shape.frontExit, -1);
  if (shape.backExit) endPlate(shape.backExit, 1);

  return pieces;
}

/**
 * A flat washer: a ring with a real wall and a real hole, lying in the plane of
 * the device. A sensor trim ring and a moulded keyring eye are both this part.
 */
function ringPieces(shape: Extract<PartShape, { kind: "ring" }>): Piece[] {
  const [length, width] = shape.size;
  const wall = Math.min(shape.wall, Math.min(length, width) / 3);
  const corner = Math.min(shape.corner, length / 2 - 0.05, width / 2 - 0.05);
  const outer = shapeFromPoints(roundedRectPoints(length, width, corner));
  outer.holes.push(
    shapeFromPoints(
      roundedRectPoints(
        Math.max(0.6, length - wall * 2),
        Math.max(0.6, width - wall * 2),
        Math.max(0.1, corner - wall),
      ),
      true,
    ),
  );
  const pieces: Piece[] = [
    { geometry: extrudeFlat(outer, shape.thickness) },
  ];
  // A chamfer around the inside of the ring: the gasket land a bezel seats on.
  const seat = shapeFromPoints(
    roundedRectPoints(Math.max(0.6, length - wall), Math.max(0.6, width - wall), Math.max(0.1, corner - wall / 2)),
  );
  seat.holes.push(
    shapeFromPoints(
      roundedRectPoints(Math.max(0.5, length - wall * 2 - 0.5), Math.max(0.5, width - wall * 2 - 0.5), Math.max(0.1, corner - wall)),
      true,
    ),
  );
  pieces.push({
    geometry: extrudeFlat(seat, Math.max(0.1, shape.thickness * 0.4)),
    // A hair below the top face. At exactly the ring's own height the two top
    // surfaces were coplanar, and the seat shimmered against the ring from
    // almost every angle — the glitch on the fingerprint drive's sensor trim.
    position: [
      0,
      shape.thickness / 2 - Math.max(0.05, shape.thickness * 0.2) - 0.06,
      0,
    ],
  });
  return pieces;
}

/**
 * The clear pipe that carries an indicator's light to a window in the casing:
 * a bar along the drive, a foot turned down over the LED, and a lens where it
 * shows through the moulding.
 */
function lightPipePieces(shape: Extract<PartShape, { kind: "lightPipe" }>): Piece[] {
  const [length, height, width] = shape.size;
  const barHeight = Math.max(0.3, height * 0.34);
  const pieces: Piece[] = [
    // The bar, which is the part that does the internal reflection.
    piece([length * 0.82, barHeight, width * 0.42], [0, height / 2 - barHeight / 2, 0], "plasticClear", 0.08),
    // The lens: where the pipe ends at the casing, rounded so it reads as a
    // window rather than a cut bar.
    {
      geometry: roundedBoxGeometry([2.2, height * 0.62, width * 0.72], 0.3, 3),
      position: [length / 2 - 1.1, height / 2 - height * 0.31, 0],
      material: "ledLens",
    },
    // The foot, turned down to sit over the LED on the board.
    piece([1.1, shape.bend, width * 0.42], [-length / 2 + 1.6, height / 2 - barHeight - shape.bend / 2 + 0.1, 0], "plasticClear", 0.06),
  ];
  return pieces;
}

/**
 * A USB Type-C plug shell: the folded tube idea of a Type-A shell, extruded
 * from a stadium profile at 8.25 × 2.4 mm. The oval mouth is the whole point —
 * it is what makes a Type-C plug stick either way up.
 */
function cShellPieces(shape: Extract<PartShape, { kind: "cShell" }>): Piece[] {
  const { length, height, width } = shape;
  const wall = Math.min(shape.wall, Math.min(height, width) / 4);
  const corner = height / 2;
  const steel: MaterialMaps = { roughnessMap: brushedSteelRoughness(13), normalScale: 0.26 };

  const outer = shapeFromPoints(roundedRectPoints(width, height, corner));
  outer.holes.push(
    shapeFromPoints(
      roundedRectPoints(Math.max(0.5, width - wall * 2), Math.max(0.4, height - wall * 2), Math.max(0.05, corner - wall)),
      true,
    ),
  );
  const pieces: Piece[] = [
    { geometry: extrudeAlongX(outer, length), material: "metalShell", maps: steel },
  ];

  /*
   * The mouth is the +X end. A Type-C plug leaves the drive through its tail, so
   * the rolled lip belongs there and the crimped step that enters the housing
   * belongs at the back: the other way round, the drive showed a closed end with
   * the tongue hidden behind it, which is not a port at all.
   */
  const lip = shapeFromPoints(roundedRectPoints(width + 0.14, height + 0.14, corner));
  lip.holes.push(
    shapeFromPoints(roundedRectPoints(Math.max(0.5, width - wall * 2), Math.max(0.4, height - wall * 2), Math.max(0.05, corner - wall)), true),
  );
  pieces.push({
    geometry: extrudeAlongX(lip, 0.5),
    position: [length / 2 - 0.25, 0, 0],
    material: "metalShell",
    maps: steel,
  });

  const step = shapeFromPoints(roundedRectPoints(width + 0.2, height + 0.2, corner));
  step.holes.push(
    shapeFromPoints(roundedRectPoints(Math.max(0.5, width - 0.02), Math.max(0.4, height - 0.02), corner), true),
  );
  pieces.push({
    geometry: extrudeAlongX(step, 1.2),
    position: [-length / 2 + 2.4, 0, 0],
    material: "metalShell",
    maps: steel,
  });

  // The folded seam down one long side, and the two solder tabs at the rear.
  pieces.push({
    geometry: piece([length - 1, 0.16, 0.34], [0, 0, -width / 2 + 0.04], "metalShell", 0.02).geometry,
    material: "metalShell",
    maps: steel,
  });
  for (const side of [-1, 1]) {
    pieces.push(piece([1.2, 0.22, 1.4], [-length / 2 + 0.8, side * (height / 2 - 0.16), 1.1], "metalShell", 0.03));
  }
  return pieces;
}

/**
 * The tongue inside a Type-C plug: contacts on both faces, which is exactly why
 * there is no way up.
 */
function cTonguePieces(shape: Extract<PartShape, { kind: "cTongue" }>): Piece[] {
  const { length, width, thickness, contacts } = shape;
  const pieces: Piece[] = [
    // The plate, with a chamfered nose so it can enter a port.
    {
      geometry: slabGeometry(length, thickness, width, Math.min(0.5, width / 4), 6),
      material: "epoxy",
    },
  ];
  const count = Math.max(1, contacts);
  const pitch = width / (count + 1);
  for (let i = 0; i < count; i += 1) {
    const z = -width / 2 + pitch * (i + 1);
    for (const side of [-1, 1]) {
      pieces.push(
        piece([length * 0.62, 0.09, Math.min(0.32, pitch * 0.6)], [-length * 0.04, side * (thickness / 2 + 0.03), z], "gold", 0.02),
      );
    }
  }
  // The mid-plate stiffener the contacts are plated onto.
  pieces.push(piece([length * 0.9, thickness * 0.22, width * 0.94], [0, 0, 0], "polyimide", 0.04));
  return pieces;
}

/**
 * A flexible printed circuit: a ribbon swept along a curve, so it has a real
 * bend radius instead of being a bent box.
 */
function flexPieces(shape: Extract<PartShape, { kind: "flex" }>): Piece[] {
  const { length, width, thickness, bend } = shape;
  const steps = 24;
  const control: Vector3[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = -length / 2 + t * length;
    // An S: it leaves the sensor flat, folds through the middle, then lands
    // flat on the main board again.
    const y = Math.sin((t - 0.5) * Math.PI) * bend;
    control.push(new Vector3(x, y, 0));
  }

  // A rectangle in the profile plane: half the ribbon either side of the path.
  const profile = new Shape();
  const halfWidth = width / 2;
  const halfThick = thickness / 2;
  profile.moveTo(-halfWidth, -halfThick);
  profile.lineTo(halfWidth, -halfThick);
  profile.lineTo(halfWidth, halfThick);
  profile.lineTo(-halfWidth, halfThick);
  profile.closePath();

  const ribbon = new ExtrudeGeometry(profile, {
    depth: 0,
    steps,
    bevelEnabled: false,
    extrudePath: new CatmullRomCurve3(control),
  });
  ribbon.computeBoundingBox();
  const centre = new Vector3();
  ribbon.boundingBox?.getCenter(centre);
  ribbon.translate(-centre.x, -centre.y, -centre.z);

  const pieces: Piece[] = [
    { geometry: ribbon, material: "polyimide", maps: { normalScale: 0.2 } },
  ];

  // The exposed copper at each end, where the ribbon is clamped: a ZIF on one
  // side, a soldered pad row on the other.
  for (const end of [-1, 1]) {
    pieces.push(
      piece([1.6, thickness + 0.06, width * 0.86], [end * (length / 2 - 1), end === -1 ? 0 : 0, 0], "gold", 0.03),
    );
  }
  return pieces;
}

/**
 * Chip-on-board: the bare die glued to the board and sealed under a dome of
 * epoxy, with the bond wires running out to the pads. A wallet drive is COB in
 * its entirety — there is no package to solder, only a blob.
 */
function cobPieces(shape: Extract<PartShape, { kind: "cob" }>): Piece[] {
  const [length, width] = shape.size;
  const height = shape.height;
  const base = -height / 2;
  const pieces: Piece[] = [];

  // The die, sitting on its own little plateau of adhesive.
  pieces.push(
    piece([length * 0.58, height * 0.16, width * 0.58], [0, base + height * 0.08, 0], "copper", 0.02),
  );

  // The epoxy dome: a half-ellipsoid, which is what makes the blob on a cheap
  // board catch light the way it does.
  const dome = new SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(length / 2, height * 0.86, width / 2);
  dome.translate(0, base, 0);
  pieces.push({ geometry: dome, material: "epoxy" });

  // The bond wires, looping out of the die and down to the board.
  const wires = shape.bondWires ?? 8;
  for (let i = 0; i < wires; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = wires === 2 ? 0 : (Math.floor(i / 2) / Math.max(1, wires / 2 - 1)) * 2 - 1;
    const wire = new TorusGeometry(Math.min(0.42, length * 0.05), 0.05, 6, 12, Math.PI * 0.9);
    wire.rotateY(Math.PI / 2);
    pieces.push({
      geometry: wire,
      position: [side * length * 0.19, base + height * 0.2, (t * width) / 2.8],
      material: "gold",
    });
  }
  return pieces;
}

/**
 * A fingerprint sensor module: the capacitive die on a small carrier, with the
 * land ring around it that the bezel presses onto.
 */
function sensorPieces(shape: Extract<PartShape, { kind: "sensor" }>): Piece[] {
  const [length, height, width] = shape.size;
  const die = shape.die;
  const base = -height / 2;
  const pieces: Piece[] = [
    // The carrier board the die is bonded to.
    piece([length, height * 0.45, width], [0, base + height * 0.225, 0], "plasticBody", 0.08),
    // The die itself: a polished square die, proud of its carrier so a finger
    // actually lands on silicon and not on plastic.
    piece([die, height * 0.34, die], [0, base + height * 0.45 + height * 0.17, 0], "epoxy", 0.02),
    // The land ring the bezel gaskets against: flat, so the bezel presses
    // evenly on all four sides of the die.
    {
      geometry: (() => {
        const ring = new TorusGeometry(die * 0.7, Math.min(height * 0.12, die * 0.08), 8, 24);
        ring.rotateX(Math.PI / 2);
        return ring;
      })(),
      position: [0, base + height * 0.45 + height * 0.1, 0],
      material: "gold",
    },
  ];
  // The tail where the flex is bonded on.
  pieces.push(piece([length * 0.3, height * 0.3, width * 0.3], [length * 0.32, base + height * 0.15, 0], "polyimide", 0.04));
  return pieces;
}

/**
 * A zero-insertion-force connector: a body, a hinged lid, and the row of gold
 * contacts that clamps down on a flex.
 */
function connectorPieces(shape: Extract<PartShape, { kind: "connector" }>): Piece[] {
  const [length, height, width] = shape.size;
  const base = -height / 2;
  const pieces: Piece[] = [
    piece([length, height * 0.58, width], [0, base + height * 0.29, 0], "plasticBody", 0.08),
    // The lid, shown open: this is what clamps the ribbon down.
    piece([length * 0.92, height * 0.22, width * 0.94], [0, height / 2 - height * 0.11, 0], "plasticBody", 0.08),
  ];
  const count = Math.max(2, Math.round(shape.contacts));
  const pitch = Math.min(0.5, (width - 1.2) / (count - 1));
  for (let i = 0; i < count; i += 1) {
    const z = -(pitch * (count - 1)) / 2 + i * pitch;
    pieces.push(piece([length * 0.5, 0.1, 0.22], [0, base + height * 0.58 + 0.05, z], "gold", 0.02));
  }
  for (const side of [-1, 1]) {
    pieces.push(piece([0.6, height * 0.9, 0.5], [side * (length / 2 - 0.3), base + height * 0.45, side * (width / 2 - 0.25)], "metalShell", 0.03));
  }
  return pieces;
}

/**
 * A die-cut spacer: a thin plate with a rectangular cut-out for each component
 * it has to clear, which is how a 2.2 mm card body holds a board and a blob of
 * epoxy without anything pressing on either.
 */
function cardFramePieces(shape: Extract<PartShape, { kind: "cardFrame" }>): Piece[] {
  const [length, width] = shape.size;
  const corner = 3.2;
  const outline = shapeFromPoints(roundedRectPoints(length, width, corner, 12));
  for (const [x, z, w, h] of shape.cutouts) {
    outline.holes.push(
      shapeFromPoints(roundedRectPoints(w, h, Math.min(1.2, Math.min(w, h) / 3), 6).map(
        ([px, pz]) => [px + x, pz + z] as [number, number],
      ), true),
    );
  }
  return [{ geometry: extrudeFlat(outline, shape.thickness) }];
}

/**
 * A spring clip: the two arms inside a cap that grip the plug shell, so the cap
 * clicks on and stays on.
 */
function clipPieces(shape: Extract<PartShape, { kind: "clip" }>): Piece[] {
  const [length, height, width] = shape.size;
  const base = -height / 2;
  const pieces: Piece[] = [
    // The spine that is bonded or moulded into the cap.
    piece([length, height * 0.22, width], [0, base + height * 0.11, 0], undefined, 0.06),
  ];
  const arms = Math.max(2, Math.min(4, shape.arms));
  for (let i = 0; i < arms; i += 1) {
    const z = arms === 2 ? (i === 0 ? -1 : 1) * (width / 2 - 0.3) : -width / 2 + 0.3 + (i / (arms - 1)) * (width - 0.6);
    // The arm runs up the side and hooks inwards over the shell.
    pieces.push(piece([length * 0.7, height * 0.72, 0.5], [0, base + height * 0.5, z], undefined, 0.06));
    const hookSide = z <= 0 ? 1 : -1;
    pieces.push(
      piece([length * 0.5, 0.4, 0.8], [0, height / 2 - 0.2, z + hookSide * 0.32], undefined, 0.08),
    );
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
      maps: markMap ? { map: markMap, mapCarriesColor: true } : undefined,
    });
    // Exposed end caps: the metal terminations a passive actually solders through.
    for (const side of [-1, 1]) {
      pieces.push(
        piece(
          [0.3, height * 1.06, body[2] * 1.06],
          [x + side * (body[0] / 2 - 0.15), 0, z],
          shape.body === "mlcc" ? "ceramic" : "metalShell",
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
      const pieces: Piece[] = [{ geometry: roundedBoxGeometry([x, y, z], edge, 3) }];
      if (shape.slot) {
        // The channel the slider rides in: a recessed dark track under the
        // slider, showing how far it can still travel.
        pieces.push(
          piece([x * 0.9, y * 0.25, z * 0.9], [0, -y / 2 + 0.06, 0], "epoxy", 0.1),
        );
        // Grip ribs on the slider top, so a thumb finds them — sunk into the
        // surface rather than standing off it, so the part keeps its size.
        for (const side of [-1, 1]) {
          pieces.push(piece([x * 0.42, 0.26, 0.5], [side * x * 0.2, y / 2 - 0.13, 0], undefined, 0.1));
        }
      }
      return pieces;
    }
    case "swivelArm":
      return swivelPieces(shape);
    case "plate": {
      const [plateLength, plateWidth] = shape.size;
      const chamfer = shape.chamfer ?? 0;
      if (chamfer <= 0.05 || chamfer >= Math.min(plateLength, plateWidth) / 4) {
        return [{ geometry: slabGeometry(plateLength, shape.thickness, plateWidth, shape.corner) }];
      }
      /*
       * A chamfered plate, drawn the way a machinist would: the full outline at
       * the two faces, over a core set back by the chamfer. The step between
       * them is the 45° bevel, so the edge of the card is a cut corner rather
       * than a square one.
       */
      const band = Math.max(0.05, shape.thickness - chamfer);
      const core = Math.max(0.05, shape.thickness - band);
      // band + core is the plate's own thickness: nothing is added or lost.
      const inner = slabGeometry(
        Math.max(1, plateLength - chamfer * 2),
        core,
        Math.max(1, plateWidth - chamfer * 2),
        Math.max(0.05, shape.corner - chamfer),
      );
      return [
        { geometry: slabGeometry(plateLength, band, plateWidth, shape.corner), position: [0, (shape.thickness - band) / 2, 0] },
        { geometry: inner, position: [0, -(shape.thickness - core) / 2, 0] },
      ];
    }
    case "cylinder":
      return [
        { geometry: cylinderGeometry(shape.radius, shape.height, CYLINDER_SEGMENTS, shape.hole ?? 0, shape.axis ?? "y") },
      ];
    case "torus":
      return [{ geometry: new TorusGeometry(shape.radius, shape.tube, TORUS_RADIAL, TORUS_TUBULAR) }];
    case "endCap":
      /*
       * A slab is a rounded plan in XZ extruded along Y. Turning it a quarter
       * turn about Z puts the thickness along X and the rounded outline in YZ,
       * which is the face a cap at the end of a tube is seen from. A flat disc
       * with a matching outline leaves no ledge and no gap to look into.
       */
      return [
        {
          geometry: slabGeometry(
            shape.size[0],
            shape.thickness,
            shape.size[1],
            shape.corner,
          ).rotateZ(Math.PI / 2),
        },
      ];
    case "tray":
      return trayPieces(shape);
    case "tube":
      return tubePieces(shape);
    case "plugShell":
      return buildUsbAPlug(shape);
    case "fingers":
      return fingersPieces(shape);
    case "board":
      return boardPieces(shape);
    case "chip":
      return chipPieces(shape);
    case "cluster":
      return clusterPieces(shape);
    case "spring":
      return springPieces(shape);
    case "sliderButton":
      return sliderButtonPieces(shape);
    case "carriage":
      return carriagePieces(shape);
    case "pawl":
      return pawlPieces(shape);
    case "bezel":
      return bezelPieces(shape);
    case "ring":
      return ringPieces(shape);
    case "lightPipe":
      return lightPipePieces(shape);
    case "cShell":
      return cShellPieces(shape);
    case "cTongue":
      return cTonguePieces(shape);
    case "flex":
      return flexPieces(shape);
    case "cob":
      return cobPieces(shape);
    case "sensor":
      return sensorPieces(shape);
    case "connector":
      return connectorPieces(shape);
    case "cardFrame":
      return cardFramePieces(shape);
    case "clip":
      return clipPieces(shape);
  }
}

export function buildPartShape(
  shape: PartShape,
  material?: MaterialId,
  tint?: string,
): Group {
  const group = new Group();
  for (const item of piecesFor(shape)) {
    // A piece may name its own surface — gold on a contact, copper on a trace —
    // but everything else carries the part's own material and pigment, which is
    // what makes one drive's ABS shell read differently from another's.
    const id = item.material ?? material ?? "plasticBody";
    const build = mesh(item.geometry, id, item.tint ?? tint, withSurfaceMaps(id, item.maps));
    const pos = item.position ?? [0, 0, 0];
    group.add(at(build, pos[0], pos[1], pos[2]));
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
/*  Part dispatch                                                            */
/* -------------------------------------------------------------------------- */

/*
 * A device whose geometry is too specific to share a category builder — a
 * full-size headphone's cups, yokes and band are nothing like a bud or a case —
 * registers its own table here. It is keyed by device id, so two over-ears can
 * coexist without one's `pad` being built by the other's code.
 */
const DEVICE_BUILDERS: Record<string, Record<string, (part: Part, device: Device) => Group>> = {
  "headphone-hdb630": HDB630_BUILDERS,
  "watch-galaxy-8": WATCH_BUILDERS,
};

export function buildPart(part: Part, device: Device): Group {
  /*
   * A part is dispatched by its id, but only within the device or category that
   * owns the id: a `pcb` on a flash drive is a flash drive's board, and the
   * mouse builder of the same name is never consulted for it.
   */
  const perDevice = DEVICE_BUILDERS[device.id];
  if (perDevice?.[part.id]) return perDevice[part.id](part, device);
  if (device.category === "mouse") {
    const builder = MOUSE_BUILDERS[part.id];
    if (builder) return builder(part, device);
  }
  if (device.category === "headset") {
    const builder = HEADSET_BUILDERS[part.id];
    if (builder) return builder(part, device);
  }
  return buildPartShape(part.shape, part.material, part.tint);
}

export function partTopOffset(part: Part): number {
  if (part.id === "top-shell" || part.id === "bottom-shell") {
    const tray = part.shape as Extract<PartShape, { kind: "tray" }>;
    // A callout sits above the part it names, and the point it names is the
    // seam: the upper half's crown is above that, the lower half's below it.
    const half = (tray.height ?? 0) / 2;
    return part.id === "bottom-shell" ? -half : half;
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
      case "endCap":
        return s.size[0] / 2;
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
      case "swivelArm":
        return s.thickness / 2;
      case "spring":
        return Math.max(s.radius + s.wire, s.height / 2);
      case "sliderButton":
        // The origin is the pad's seat: a callout belongs on the pad's crown.
        return s.size[1] * 0.62 + 0.25;
      case "carriage":
      case "pawl":
      case "sensor":
      case "connector":
        return s.size[1] / 2;
      case "bezel":
        return s.height / 2;
      case "ring":
        return s.thickness / 2;
      case "lightPipe":
        return s.size[1] / 2;
      case "cShell":
        return s.height / 2;
      case "cTongue":
        return s.thickness / 2;
      case "flex":
        return s.bend + s.thickness;
      case "cob":
        return s.height / 2;
      case "cardFrame":
        return s.thickness / 2;
      case "clip":
        return s.size[1] / 2;
    }
  })();
  return half;
}

