import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { createMaterial, type MaterialId } from "@/lib/materials";
import type { Device, Part } from "@/lib/devices";

/* -------------------------------------------------------------------------- */
/*  The Sennheiser HDB 630                                                     */
/* -------------------------------------------------------------------------- */

/**
 * The model is drawn in device millimetres, with the two cups on the X axis:
 * negative X is the left cup, positive X the right. The headband is an arc in
 * the X-Y plane, so Z is the ear-cup depth and the pads meet the head at small
 * |X|. Every shell here is a loft of oval sections along X or a sweep along the
 * band's arc — no boxes standing in for mouldings.
 *
 * Dimensions come from the published frame: 197 mm wide, 186 mm tall, 89 mm
 * deep, 311 g, 42 mm drivers. The cup shells are 88 × 80 mm ovals, 24.6 mm
 * deep; the pads add 18 mm. Everything else is placed inside that envelope.
 */
const CUP = {
  rim: 68,
  back: 92.6,
  y: -47,
  ry: 44,
  rz: 40,
  padFront: 50.5,
} as const;

const BAND = {
  y: -6,
  radius: 96.6,
  /** Where the band stops and the slider takes over. */
  angle: (58 * Math.PI) / 180,
} as const;

const SEGMENTS = 72;
const TAU = Math.PI * 2;

type Vec3 = [number, number, number];
type Side = -1 | 1;

function sideOf(id: string): Side {
  return id.endsWith("-left") ? -1 : 1;
}

/* -------------------------------------------------------------------------- */
/*  Geometry helpers                                                           */
/* -------------------------------------------------------------------------- */

/**
 * One oval section, in the (Y, Z) plane. `exp` above 2 squares it off: the cups
 * are rounded rectangles rather than ellipses, and the difference is the corner
 * radius you can see in the photographs.
 */
function oval(ry: number, rz: number, exp = 2.15, count = SEGMENTS): Array<[number, number]> {
  const e = 2 / Math.max(1.6, exp);
  const points: Array<[number, number]> = [];
  for (let i = 0; i < count; i += 1) {
    const t = (i / count) * TAU;
    const c = Math.cos(t);
    const s = Math.sin(t);
    points.push([
      Math.sign(c) * Math.pow(Math.abs(c), e) * ry,
      Math.sign(s) * Math.pow(Math.abs(s), e) * rz,
    ]);
  }
  return points;
}

interface StationX {
  /** Absolute distance from the centre line, along the cup's own axis. */
  x: number;
  ry: number;
  rz: number;
  exp?: number;
  /** Vertical centre of this section, for a part that is not on the cup axis. */
  y?: number;
  z?: number;
}

/** A ring of points for one station, in device millimetres. */
function ringAt(station: StationX, side: Side): Vec3[] {
  const points = oval(station.ry, station.rz, station.exp);
  return points.map(([y, z]) => [
    side * station.x,
    (station.y ?? CUP.y) + y,
    (station.z ?? 0) + z,
  ]);
}

function geometryFrom(positions: number[], indices: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Connect two equal-length rings into a wall. */
function stitch(positions: number[], indices: number[], a: Vec3[], b: Vec3[]): void {
  const base = positions.length / 3;
  for (const p of a) positions.push(p[0], p[1], p[2]);
  for (const p of b) positions.push(p[0], p[1], p[2]);
  const n = a.length;
  for (let j = 0; j < n; j += 1) {
    const j2 = (j + 1) % n;
    const a0 = base + j;
    const a1 = base + j2;
    const b0 = base + n + j;
    const b1 = base + n + j2;
    indices.push(a0, b0, b1, a0, b1, a1);
  }
}

/** A fan that closes a ring at its own centre. */
function cap(positions: number[], indices: number[], ring: Vec3[], flip = false): void {
  const base = positions.length / 3;
  const centre: Vec3 = [0, 0, 0];
  for (const p of ring) {
    centre[0] += p[0] / ring.length;
    centre[1] += p[1] / ring.length;
    centre[2] += p[2] / ring.length;
  }
  positions.push(centre[0], centre[1], centre[2]);
  for (const p of ring) positions.push(p[0], p[1], p[2]);
  for (let j = 0; j < ring.length; j += 1) {
    const j2 = (j + 1) % ring.length;
    if (flip) indices.push(base, base + 1 + j2, base + 1 + j);
    else indices.push(base, base + 1 + j, base + 1 + j2);
  }
}

/**
 * A rounded box, drawn locally so this module does not import the dispatcher
 * that registers it — that import would be a cycle. The bevel is what keeps a
 * battery pouch or a connector shell from reading as a hard CAD block.
 */
function roundedBoxGeometry(
  size: [number, number, number],
  radius = 0.06,
  segments = 3,
): BufferGeometry {
  const [w, h, d] = size;
  const r = Math.max(0.002, Math.min(radius, w * 0.45, h * 0.45, d * 0.45));
  /*
   * The profile is drawn inset by the bevel, because ExtrudeGeometry's bevel
   * grows it back outward: drawing the full width and then bevelling made every
   * part 2r too big in both directions (a 5.2 mm battery pouch came out 8.1 mm).
   */
  const shapeW = Math.max(0.005, w - 2 * r);
  const shapeH = Math.max(0.005, h - 2 * r);
  const shape = new Shape();
  const x = -shapeW / 2;
  const y = -shapeH / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + shapeW - r, y);
  shape.quadraticCurveTo(x + shapeW, y, x + shapeW, y + r);
  shape.lineTo(x + shapeW, y + shapeH - r);
  shape.quadraticCurveTo(x + shapeW, y + shapeH, x + shapeW - r, y + shapeH);
  shape.lineTo(x + r, y + shapeH);
  shape.quadraticCurveTo(x, y + shapeH, x, y + shapeH - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const depth = Math.max(0.01, d - 2 * r);
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r * 0.98,
    bevelSegments: Math.max(1, Math.min(segments, 4)),
    curveSegments: 6,
    steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** A ring of points around the Y axis, at one height. */
function circleRing(radius: number, y: number, segments: number): Vec3[] {
  const ring: Vec3[] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * TAU;
    ring.push([Math.cos(a) * radius, y, Math.sin(a) * radius]);
  }
  return ring;
}

/** A cylinder, or a real tube when `hole` is given, on the chosen axis. */
function cylinderGeometry(
  radius: number,
  height: number,
  segments = 48,
  hole = 0,
  axis: "x" | "y" | "z" = "y",
): BufferGeometry {
  let geometry: BufferGeometry;
  if (hole > 0.02) {
    const outerBottom = circleRing(radius, -height / 2, segments);
    const outerTop = circleRing(radius, height / 2, segments);
    const innerBottom = circleRing(hole, -height / 2, segments);
    const innerTop = circleRing(hole, height / 2, segments);
    const positions: number[] = [];
    const indices: number[] = [];
    stitch(positions, indices, outerBottom, outerTop);
    stitch(positions, indices, innerTop, innerBottom);
    stitch(positions, indices, innerBottom, outerBottom);
    stitch(positions, indices, outerTop, innerTop);
    geometry = geometryFrom(positions, indices);
  } else {
    geometry = new CylinderGeometry(radius, radius, height, segments, 1, false);
  }
  if (axis === "x") geometry.rotateZ(Math.PI / 2);
  if (axis === "z") geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A loft along the cup's X axis. The material is shaded from both sides, so a
 * mirrored cup needs no separate winding: the left shell is the right shell
 * flipped about the centre line, which is exactly how the real pair is made.
 */
function loftX(
  stations: StationX[],
  side: Side,
  options: { capStart?: boolean; capEnd?: boolean } = {},
): BufferGeometry {
  const rings = stations.map((station) => ringAt(station, side));
  const positions: number[] = [];
  const indices: number[] = [];
  for (const ring of rings) for (const point of ring) positions.push(point[0], point[1], point[2]);
  for (let i = 0; i < rings.length - 1; i += 1) {
    const start = i * SEGMENTS;
    for (let j = 0; j < SEGMENTS; j += 1) {
      const j2 = (j + 1) % SEGMENTS;
      const a0 = start + j;
      const a1 = start + j2;
      const b0 = start + SEGMENTS + j;
      const b1 = start + SEGMENTS + j2;
      indices.push(a0, b0, b1, a0, b1, a1);
    }
  }
  if (options.capStart && rings[0]) cap(positions, indices, rings[0], false);
  if (options.capEnd && rings[rings.length - 1]) {
    cap(positions, indices, rings[rings.length - 1] as Vec3[], true);
  }
  return geometryFrom(positions, indices);
}

/** A closed band between two rings: the cut lip of a moulding. */
function bandGeometry(a: Vec3[], b: Vec3[]): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  stitch(positions, indices, a, b);
  return geometryFrom(positions, indices);
}

/** A flat oval washer, extruded between two X planes. */
function ovalWasher(
  x0: number,
  x1: number,
  outer: [number, number],
  inner: [number, number],
  side: Side,
  exp = 2.15,
): BufferGeometry {
  const stations: StationX[] = [
    { x: x0, ry: outer[0], rz: outer[1], exp },
    { x: x1, ry: outer[0], rz: outer[1], exp },
  ];
  const innerStations: StationX[] = [
    { x: x0, ry: inner[0], rz: inner[1], exp },
    { x: x1, ry: inner[0], rz: inner[1], exp },
  ];
  const outerRings = stations.map((station) => ringAt(station, side));
  const innerRings = innerStations.map((station) => ringAt(station, side));
  const positions: number[] = [];
  const indices: number[] = [];
  stitch(positions, indices, outerRings[0] as Vec3[], outerRings[1] as Vec3[]);
  stitch(positions, indices, innerRings[1] as Vec3[], innerRings[0] as Vec3[]);
  stitch(positions, indices, innerRings[0] as Vec3[], outerRings[0] as Vec3[]);
  stitch(positions, indices, outerRings[1] as Vec3[], innerRings[1] as Vec3[]);
  return geometryFrom(positions, indices);
}

/** A section swept along the headband's arc. Section is [radial, Z]. */
function sweepArc(
  radius: number,
  cy: number,
  a0: number,
  a1: number,
  section: Array<[number, number]>,
  options: { segments?: number; cap?: boolean } = {},
): BufferGeometry {
  const segments = options.segments ?? 96;
  const rings: Vec3[][] = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = a0 + ((a1 - a0) * i) / segments;
    const sin = Math.sin(a);
    const cos = Math.cos(a);
    const ring: Vec3[] = [];
    for (const [dr, dz] of section) {
      const r = radius + dr;
      ring.push([r * sin, cy + r * cos, dz]);
    }
    rings.push(ring);
  }
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < rings.length - 1; i += 1) {
    stitch(positions, indices, rings[i] as Vec3[], rings[i + 1] as Vec3[]);
  }
  if (options.cap !== false) {
    if (rings[0]) cap(positions, indices, rings[0], true);
    if (rings[rings.length - 1]) cap(positions, indices, rings[rings.length - 1] as Vec3[], false);
  }
  return geometryFrom(positions, indices);
}

/** A rounded-rectangle section for a sweep, as [radial, Z]. */
function section(halfRadial: number, halfZ: number, exp = 4.2, count = 24): Array<[number, number]> {
  return oval(halfRadial, halfZ, exp, count);
}

/** A tube swept along an XY polyline, used for yokes and sliders. */
function sweepCurve(
  points: Vec3[],
  profile: Array<[number, number]>,
  options: { samples?: number; cap?: boolean } = {},
): BufferGeometry {
  const curve = new CatmullRomCurve3(
    points.map((p) => new Vector3(p[0], p[1], p[2])),
    false,
    "catmullrom",
    0.35,
  );
  const samples = options.samples ?? 64;
  const rings: Vec3[][] = [];
  const zAxis = new Vector3(0, 0, 1);
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const normal = new Vector3().crossVectors(tangent, zAxis).normalize();
    const ring: Vec3[] = profile.map(([dr, dz]) => {
      const p = point.clone().addScaledVector(normal, dr).addScaledVector(zAxis, dz);
      return [p.x, p.y, p.z];
    });
    rings.push(ring);
  }
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < rings.length - 1; i += 1) {
    stitch(positions, indices, rings[i] as Vec3[], rings[i + 1] as Vec3[]);
  }
  if (options.cap !== false) {
    if (rings[0]) cap(positions, indices, rings[0], true);
    if (rings[rings.length - 1]) cap(positions, indices, rings[rings.length - 1] as Vec3[], false);
  }
  return geometryFrom(positions, indices);
}

function tube(points: Vec3[], radius: number, samples = 40): BufferGeometry {
  const curve = new CatmullRomCurve3(
    points.map((p) => new Vector3(p[0], p[1], p[2])),
    false,
    "catmullrom",
    0.35,
  );
  return new TubeGeometry(curve, samples, radius, 6, false);
}

/** The part's own surface set. One material per id/tint, shaded both sides. */
function surfaces() {
  const cache = new Map<string, MeshPhysicalMaterial>();
  return (id: MaterialId, tint?: string): MeshPhysicalMaterial => {
    const key = `${id}:${tint ?? ""}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const material = createMaterial(id, tint);
    material.side = DoubleSide;
    cache.set(key, material);
    return material;
  };
}

function add(
  group: Group,
  geometry: BufferGeometry,
  material: MeshPhysicalMaterial,
  at: Vec3 = [0, 0, 0],
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(at[0], at[1], at[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** Build in device space, then shift back by the part's own origin. */
function settle(built: Group, part: Part): Group {
  built.position.set(-part.position[0], -part.position[1], -part.position[2]);
  const group = new Group();
  group.add(built);
  return group;
}

function cylinder(
  radius: number,
  height: number,
  axis: "x" | "y" | "z",
  hole = 0,
  segments = 64,
): BufferGeometry {
  return cylinderGeometry(radius, height, segments, hole, axis);
}

/* -------------------------------------------------------------------------- */
/*  Headband                                                                  */
/* -------------------------------------------------------------------------- */

export function buildHpBand(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const leather = mat("leatherette", "#252528");
  const lining = mat("leatherette", "#17171a");
  const silver = mat("lunarSilver", "#c8c9c5");

  // The structural band: a 26 mm-wide strip wrapped in black Japanese
  // leatherette, swept from one slider to the other. The Lunar Silver colourway
  // pairs silver cups with this black band, not a silver one.
  add(
    group,
    sweepArc(BAND.radius, BAND.y, -BAND.angle, BAND.angle, section(2.2, 13, 4.6), {
      segments: 112,
    }),
    leather,
  );
  // The lining on the head side, set a quarter of a millimetre in so it cannot
  // z-fight with the wrap.
  add(
    group,
    sweepArc(BAND.radius - 1.7, BAND.y, -BAND.angle + 0.01, BAND.angle - 0.01, section(0.55, 12.2, 3.4), {
      segments: 112,
    }),
    lining,
  );

  // Two stitch rows down the lining, placed on the inward face.
  for (const z of [-10.4, 10.4]) {
    const stitches: Vec3[] = [];
    for (let i = 0; i <= 56; i += 1) {
      const a = -BAND.angle + 0.02 + ((BAND.angle * 2 - 0.04) * i) / 56;
      const r = BAND.radius - 2.28;
      stitches.push([r * Math.sin(a), BAND.y + r * Math.cos(a), z]);
    }
    add(group, tube(stitches, 0.16, 72), mat("silkscreen", "#504c45"));
  }

  // A small silver pivot cap at each end, where the band meets the slider.
  for (const side of [-1, 1] as Side[]) {
    const a = side * BAND.angle;
    const x = BAND.radius * Math.sin(a);
    const y = BAND.y + BAND.radius * Math.cos(a);
    add(group, cylinder(3.4, 26, "z", 0, 32), silver, [x, y, 0]);
    add(group, cylinder(1.15, 26.6, "z", 0, 20), mat("steelBrushed", "#8f9296"), [x, y, 0]);
  }

  return settle(group, part);
}

export function buildHpCushion(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const leather = mat("leatherette", "#26262a");
  const half = (37 * Math.PI) / 180;

  // A soft D-section, 8.6 mm thick at the crown and 23 mm wide.
  add(
    group,
    sweepArc(90, BAND.y, -half, half, section(4.35, 11.6, 2.6, 28), {
      segments: 84,
    }),
    leather,
  );

  // The two long stitches sit just proud of the inward face.
  for (const z of [-9.3, 9.3]) {
    const stitches: Vec3[] = [];
    for (let i = 0; i <= 48; i += 1) {
      const a = -half + 0.015 + ((half * 2 - 0.03) * i) / 48;
      const r = 85.85;
      stitches.push([r * Math.sin(a), BAND.y + r * Math.cos(a), z]);
    }
    add(group, tube(stitches, 0.18, 64), mat("silkscreen", "#76726a"));
  }

  // A darker welt around the two ends, so the cushion reads as stitched rather
  // than as a strip of foam with square-cut ends.
  for (const side of [-1, 1]) {
    const a = side * half;
    const x = 90 * Math.sin(a);
    const y = BAND.y + 90 * Math.cos(a);
    add(group, cylinder(4.5, 0.6, "z", 0, 36), mat("leatherette", "#1a1a1e"), [x, y, 11.4]);
    add(group, cylinder(4.5, 0.6, "z", 0, 36), mat("leatherette", "#1a1a1e"), [x, y, -11.4]);
  }

  return settle(group, part);
}

export function buildHpSlider(part: Part): Group {
  const side = sideOf(part.id);
  const group = new Group();
  const mat = surfaces();
  const steel = mat("steelBrushed", "#c6c7c4");

  const path: Vec3[] = [
    [side * 82, 44.5, 0],
    [side * 83.3, 34, 0],
    [side * 85, 22, 0],
    [side * 86.6, 12, 0],
    [side * 87.4, 8, 0],
  ];
  // A flat strip: 4 mm through the thickness, 18 mm across.
  add(group, sweepCurve(path, section(2.1, 9, 5.5, 24), { samples: 44 }), steel);

  // The laser-cut travel window on the outward face, drawn as a dark recessed
  // strip. The outward face is the negative-normal side of the sweep.
  const track = sweepCurve(
    path.map(([x, y, z]) => [x + side * 2.0, y, z]),
    section(0.22, 4.6, 5.5, 16),
    { samples: 44 },
  );
  add(group, track, mat("plasticShell", "#0c0d0f"));

  // Three detent notches, so the strip reads as an adjustment rather than a
  // decorative piece of metal.
  for (const t of [0.35, 0.56, 0.77]) {
    const i = Math.round(t * (path.length - 1));
    const p = path[i] as Vec3;
    add(
      group,
      roundedBoxGeometry([0.8, 1.0, 8.2], 0.3, 2),
      mat("plasticShell", "#08090a"),
      [p[0] + side * 2.15, p[1], p[2]],
    );
  }

  // The plastic collar the band enters, and the pin that holds the two.
  add(group, roundedBoxGeometry([5.4, 8.4, 20.4], 1.8, 4), mat("plasticShell", "#17181b"), [
    side * 81.9,
    42.4,
    0,
  ]);
  add(group, cylinder(1.55, 21.4, "z", 0, 28), mat("steelBrushed", "#9da0a4"), [
    side * 81.9,
    44.2,
    0,
  ]);
  add(group, cylinder(0.62, 21.8, "z", 0, 20), mat("plasticShell", "#0d0e10"), [
    side * 81.9,
    44.2,
    0,
  ]);

  return settle(group, part);
}

export function buildHpYoke(part: Part): Group {
  const side = sideOf(part.id);
  const group = new Group();
  const mat = surfaces();
  const steel = mat("steelBrushed", "#c3c4c1");

  const path: Vec3[] = [
    [side * 87.6, 8, 0],
    [side * 90.8, -2, 0],
    [side * 95.0, -14, 0],
    [side * 95.6, -28, 0],
    [side * 95.6, -41, 0],
    [side * 95.6, -46.6, 0],
  ];
  add(group, sweepCurve(path, section(2.3, 6.6, 4.4, 24), { samples: 64 }), steel);

  // The pivot: a machined disc, a nylon washer, and a torx screw.
  add(group, cylinder(9.5, 4.2, "x", 0, 56), steel, [side * 95, CUP.y, 0]);
  add(group, cylinder(6.4, 1.1, "x", 0, 48), mat("plasticShell", "#1b1c1e"), [
    side * 97.4,
    CUP.y,
    0,
  ]);
  add(group, cylinder(3.5, 1.2, "x", 0, 32), mat("steelBrushed", "#8e9195"), [
    side * 98.1,
    CUP.y,
    0,
  ]);
  add(group, cylinder(1.5, 0.5, "x", 0, 24), mat("plasticShell", "#0b0c0d"), [
    side * 98.7,
    CUP.y,
    0,
  ]);
  // Six radial cuts in the screw head, drawn as thin dark wedges instead of a
  // texture: a screw this small has to read at the pivot's own scale.
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    add(
      group,
      roundedBoxGeometry([0.28, 0.5, 1.5], 0.1, 2),
      mat("plasticShell", "#0b0c0d"),
      [side * 98.35, CUP.y + Math.sin(a) * 2.3, Math.cos(a) * 2.3],
    );
  }

  // The cable clip on the inner face, which keeps the band's ribbon out of the
  // pivot when the cup is folded flat.
  add(group, roundedBoxGeometry([1.5, 5.2, 3.2], 0.6, 3), mat("plasticShell", "#1c1d20"), [
    side * 94.0,
    -33,
    0,
  ]);

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  The cups                                                                  */
/* -------------------------------------------------------------------------- */

export function buildHpCup(part: Part): Group {
  const side = sideOf(part.id);
  const group = new Group();
  const mat = surfaces();
  const silver = mat("lunarSilver", "#c6c7c3");
  const leather = mat("leatherette", "#242428");

  // The outer moulding: rim at 68 mm, widest just behind it, closing into a
  // flattened back at 92.8 mm.
  const outer: StationX[] = [
    { x: CUP.rim, ry: 43.2, rz: 39.2, exp: 2.2 },
    { x: 69.2, ry: 44.4, rz: 40.4, exp: 2.2 },
    { x: 76, ry: 44.6, rz: 40.5, exp: 2.2 },
    { x: 85, ry: 43.6, rz: 39.6, exp: 2.2 },
    { x: 89.8, ry: 41.2, rz: 37.2, exp: 2.2 },
    { x: 91.6, ry: 35.8, rz: 31.8, exp: 2.3 },
    { x: 92.6, ry: 28.4, rz: 24.6, exp: 2.4 },
  ];
  add(group, loftX(outer, side, { capEnd: true }), silver);

  // The inner skin, 2 mm in from the outer one, so the exploded cup has a real
  // cavity instead of being a solid lump.
  const inner: StationX[] = [
    { x: CUP.rim + 1.8, ry: 41.3, rz: 37.3, exp: 2.2 },
    { x: 76, ry: 42.5, rz: 38.5, exp: 2.2 },
    { x: 85, ry: 41.5, rz: 37.5, exp: 2.2 },
    { x: 89.4, ry: 39.1, rz: 35.1, exp: 2.2 },
    { x: 90.8, ry: 33.2, rz: 29.2, exp: 2.3 },
    { x: 91.2, ry: 27.6, rz: 23.8, exp: 2.4 },
  ];
  add(group, loftX(inner, side, { capEnd: true }), silver);

  // The rim lip that joins the two skins.
  const rimOuter = ringAt(outer[0] as StationX, side);
  const rimInner = ringAt(inner[0] as StationX, side);
  add(group, bandGeometry(rimOuter, rimInner), silver);

  // A leatherette gasket on the rim: the surface the pad's lip grips.
  add(
    group,
    ovalWasher(CUP.rim - 0.1, CUP.rim + 1.2, [43.4, 39.4], [41.0, 37.0], side, 2.2),
    leather,
  );

  // The channel marker inside the cup, hidden under the pad: blue or red, the
  // same convention every pair of headphones uses.
  add(
    group,
    cylinder(1.5, 0.5, "x", 0, 24),
    mat("ledLens", side < 0 ? "#2f5cff" : "#e03c3c"),
    [side * (CUP.rim + 0.4), -83, 0],
  );

  // A fine parting seam where the outer cover meets the barrel. It is only
  // 0.35 mm wide, but it is what stops a large silver surface reading as one
  // unbroken shape in the render.
  add(
    group,
    ovalWasher(89.5, 89.85, [41.55, 37.55], [41.05, 37.05], side, 2.2),
    mat("plasticShell", "#515351"),
  );

  return settle(group, part);
}

export function buildHpPad(part: Part): Group {
  const side = sideOf(part.id);
  const group = new Group();
  const mat = surfaces();
  const leather = mat("leatherette", "#29292d");
  const foam = mat("leatherette", "#1d1d21");

  const outer: StationX[] = [
    { x: CUP.rim, ry: 44.7, rz: 40.7, exp: 2.15 },
    { x: 66, ry: 45.8, rz: 41.8, exp: 2.15 },
    { x: 60.5, ry: 46.2, rz: 42.2, exp: 2.15 },
    { x: 54.5, ry: 43.4, rz: 39.4, exp: 2.15 },
    { x: CUP.padFront, ry: 37.8, rz: 33.8, exp: 2.2 },
  ];
  const inner: StationX[] = [
    { x: CUP.rim, ry: 29.6, rz: 21.1, exp: 2.1 },
    { x: 66, ry: 29.2, rz: 20.7, exp: 2.1 },
    { x: 59, ry: 28.6, rz: 20.1, exp: 2.1 },
    { x: 53, ry: 27.6, rz: 19.2, exp: 2.1 },
    { x: CUP.padFront, ry: 25.6, rz: 17.6, exp: 2.1 },
  ];
  add(group, loftX(outer, side), leather);
  add(group, loftX(inner, side), foam);

  const outerRings = outer.map((station) => ringAt(station, side));
  const innerRings = inner.map((station) => ringAt(station, side));
  add(
    group,
    bandGeometry(innerRings[0] as Vec3[], outerRings[0] as Vec3[]),
    leather,
  );
  add(
    group,
    bandGeometry(
      outerRings[outerRings.length - 1] as Vec3[],
      innerRings[innerRings.length - 1] as Vec3[],
    ),
    leather,
  );

  // A stitched seam around the outer face, just behind the crown.
  add(
    group,
    ovalWasher(61.6, 62.05, [46.35, 42.35], [46.0, 42.0], side, 2.15),
    mat("silkscreen", "#6f6b63"),
  );

  // The acoustic cloth band around the opening.
  add(
    group,
    ovalWasher(CUP.padFront + 0.05, CUP.padFront + 0.4, [26.0, 18.0], [24.0, 16.0], side, 2.1),
    mat("acousticWeave", "#151619"),
  );

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  The acoustic assembly                                                     */
/* -------------------------------------------------------------------------- */

export function buildHpBaffle(part: Part): Group {
  const side = sideOf(part.id);
  const group = new Group();
  const mat = surfaces();

  // The plate, with a 42 mm driver opening and six screw bosses behind it.
  add(group, ovalWasher(71.1, 73.3, [41.5, 37.5], [21.2, 21.2], side, 2.2), mat("plasticBody", "#25272a"));

  // The foam gasket that seals the plate to the cup wall.
  add(
    group,
    ovalWasher(68.2, 69.6, [42.4, 38.4], [38.8, 34.8], side, 2.2),
    mat("rubber", "#121316"),
  );

  // The driver's mounting ring: a raised lip the driver's basket seats into.
  add(group, cylinder(22.4, 1.6, "x", 20.6, 56), mat("plasticBody", "#202226"), [
    side * 74.2,
    CUP.y,
    0,
  ]);
  add(group, cylinder(20.2, 0.5, "x", 18.6, 56), mat("acousticWeave", "#141518"), [
    side * 71.0,
    CUP.y,
    0,
  ]);

  // Six screw bosses, on the chamber side.
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const y = CUP.y + Math.sin(a) * 36;
    const z = Math.cos(a) * 32;
    add(group, cylinder(3.2, 4.6, "x", 0, 24), mat("plasticBody", "#212327"), [
      side * 75.2,
      y,
      z,
    ]);
    add(group, cylinder(1.1, 4.9, "x", 0, 16), mat("plasticShell", "#111214"), [
      side * 75.4,
      y,
      z,
    ]);
  }

  // A port for the feedback microphone, and its rubber grommet.
  add(group, cylinder(2.4, 2.6, "x", 0, 28), mat("rubber", "#111215"), [
    side * 72.2,
    CUP.y - 22,
    20,
  ]);
  add(group, cylinder(1.2, 2.8, "x", 0, 20), mat("plasticShell", "#08090a"), [
    side * 72.5,
    CUP.y - 22,
    20,
  ]);

  return settle(group, part);
}

export function buildHpDriver(part: Part): Group {
  const side = sideOf(part.id);
  const group = new Group();
  const mat = surfaces();
  const steel = mat("steelBrushed", "#77797b");
  const copper = mat("copper");
  const magnet = mat("neodymium");
  const film = mat("mylar");
  const rubber = mat("rubber", "#17171a");

  const at = (x: number): Vec3 => [side * x, CUP.y, 0];

  // Basket and surround: the outer frame the diaphragm is glued to.
  add(group, cylinder(21.2, 3.6, "x", 19.4, 64), steel, at(73.6));
  add(group, cylinder(19.9, 0.9, "x", 18.2, 64), rubber, at(72.4));
  const surround = new TorusGeometry(19.2, 1.15, 12, 72);
  surround.rotateY(Math.PI / 2);
  add(group, surround, rubber, at(72.3));

  // The cone. It widens towards the ear and meets a shallow dust cap at the
  // centre, which is the only part of the diaphragm you see when it is out.
  add(
    group,
    loftX(
      [
        { x: 72.35, ry: 18.6, rz: 18.6, exp: 2, y: CUP.y },
        { x: 74.1, ry: 15.7, rz: 15.7, exp: 2, y: CUP.y },
        { x: 75.6, ry: 11.4, rz: 11.4, exp: 2, y: CUP.y },
        { x: 76.5, ry: 8.3, rz: 8.3, exp: 2, y: CUP.y },
      ],
      side,
    ),
    film,
  );
  add(
    group,
    loftX(
      [
        { x: 75.7, ry: 2.6, rz: 2.6, exp: 2, y: CUP.y },
        { x: 75.9, ry: 5.4, rz: 5.4, exp: 2, y: CUP.y },
        { x: 76.15, ry: 7.2, rz: 7.2, exp: 2, y: CUP.y },
        { x: 76.45, ry: 8.3, rz: 8.3, exp: 2, y: CUP.y },
      ],
      side,
      { capStart: true },
    ),
    film,
  );

  // Coil, top plate, magnet and rear plate: the motor stack.
  add(group, cylinder(8.8, 3.4, "x", 7.5, 48), copper, at(77.7));
  add(group, cylinder(15, 1.3, "x", 0, 64), steel, at(79.6));
  add(group, cylinder(13.4, 5.0, "x", 0, 56), magnet, at(82.8));
  add(group, cylinder(15, 1.3, "x", 0, 64), steel, at(85.6));
  add(group, cylinder(13.8, 0.35, "x", 0, 48), mat("acousticWeave", "#16171a"), at(86.4));

  // Two tinsel leads from the coil to the terminals, flexible enough to move
  // with the diaphragm.
  for (const dz of [-9.6, 9.6]) {
    const wire = tube(
      [
        [side * 76.9, CUP.y + 2, dz * 0.45],
        [side * 77.8, CUP.y + 7.2, dz * 0.85],
        [side * 78.6, CUP.y + 12, dz],
      ],
      0.24,
      20,
    );
    add(group, wire, copper);
    add(
      group,
      roundedBoxGeometry([0.7, 2.2, 2.2], 0.25, 2),
      mat("gold"),
      [side * 78.8, CUP.y + 12.7, dz],
    );
  }

  // A vent behind the magnet, so the rear chamber is not a sealed second cup.
  add(group, cylinder(3.0, 0.6, "x", 2.1, 28), mat("acousticWeave", "#101114"), at(86.9));

  return settle(group, part);
}

export function buildHpMesh(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const cloth = mat("acousticWeave", "#181a1c");
  const ring = mat("plasticShell", "#141518");

  for (const side of [-1, 1] as Side[]) {
    add(group, cylinder(20.7, 0.5, "x", 0, 64), cloth, [side * 70.7, CUP.y, 0]);
    add(group, cylinder(21.5, 1.1, "x", 20.5, 64), ring, [side * 70.7, CUP.y, 0]);
    add(group, cylinder(19.5, 0.18, "x", 0, 48), cloth, [side * 70.35, CUP.y, 0]);
  }

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  Electronics                                                               */
/* -------------------------------------------------------------------------- */

export function buildHpMics(part: Part): Group {
  const side = sideOf(part.id);
  const group = new Group();
  const mat = surfaces();
  const epoxy = mat("epoxy", "#15161a");
  const rubber = mat("rubber", "#1b1c20");

  // Feed-forward, on the outside of the cup: hears the noise before you do.
  const feed: Vec3 = [side * 90.55, -18, 20];
  add(group, roundedBoxGeometry([1.15, 3.6, 2.9], 0.24, 2), epoxy, feed);
  add(group, cylinder(0.5, 0.55, "x", 0, 16), mat("plasticShell", "#08090a"), [
    side * 91.2,
    feed[1],
    feed[2],
  ]);
  const grommet = new TorusGeometry(1.35, 0.38, 8, 24);
  grommet.rotateY(Math.PI / 2);
  add(group, grommet, rubber, [side * 91.0, feed[1], feed[2]]);
  add(group, roundedBoxGeometry([0.3, 5.2, 4.2], 0.4, 2), mat("polyimide", "#a9792e"), [
    side * 89.6,
    feed[1] + 0.2,
    feed[2],
  ]);

  // Feedback, inside the cup beside the driver: hears what the driver makes.
  const feedBack: Vec3 = [side * 74.4, CUP.y - 26, 22];
  add(group, roundedBoxGeometry([1.15, 3.4, 2.7], 0.24, 2), epoxy, feedBack);
  add(group, cylinder(0.46, 0.55, "x", 0, 16), mat("plasticShell", "#08090a"), [
    side * 73.85,
    feedBack[1],
    feedBack[2],
  ]);
  const inner = new TorusGeometry(1.25, 0.35, 8, 24);
  inner.rotateY(Math.PI / 2);
  add(group, inner, rubber, [side * 74.05, feedBack[1], feedBack[2]]);
  add(group, roundedBoxGeometry([0.3, 4.4, 3.6], 0.35, 2), mat("polyimide", "#a9792e"), [
    side * 75.0,
    feedBack[1] - 0.2,
    feedBack[2],
  ]);

  return settle(group, part);
}

export function buildHpBattery(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const cell = mat("pouchCell", "#949aa2");

  /*
   * A 4 × 36 × 44 mm pouch in the left cup. The cell has to live behind the
   * driver — the driver's magnet finishes at x -86.9 and the cup's inner wall
   * is at -91.2 — so it is 4 mm thick, not the 5.2 mm a generic 700 mAh cell
   * would be. That is the packaging trade the real cup makes too.
   */
  add(group, roundedBoxGeometry([4.0, 36, 44], 1.2, 4), cell, [-88.9, CUP.y, 0]);

  // The printed label: a thin sheet on the cup side, with a stripe and a fold.
  add(group, roundedBoxGeometry([0.08, 29.5, 39], 0.28, 2), mat("silkscreen", "#d4d1c8"), [
    -90.94,
    CUP.y,
    0,
  ]);
  add(group, roundedBoxGeometry([0.09, 2.4, 27], 0.2, 2), mat("silkscreen", "#27272a"), [
    -90.97,
    CUP.y + 9.4,
    0,
  ]);
  for (let i = 0; i < 7; i += 1) {
    add(
      group,
      roundedBoxGeometry([0.1, 3.0, 0.42], 0.05, 1),
      mat("plasticShell", "#1a1a1c"),
      [-90.99, CUP.y - 2 + (i % 3) * 2.2, -9.5 + i * 1.8],
    );
  }

  // The protection board on the top edge, with its two tabs and a thermistor.
  add(group, roundedBoxGeometry([0.8, 6.8, 19], 0.6, 2), mat("solderMask", "#173f31"), [
    -88.9,
    -28.8,
    0,
  ]);
  add(group, cylinder(1.0, 0.9, "x", 0, 16), mat("epoxy", "#141518"), [-89.6, -28.8, -5]);
  add(group, cylinder(0.7, 0.9, "x", 0, 16), mat("epoxy", "#141518"), [-89.6, -28.8, 5]);
  for (const dz of [-7.5, 7.5]) {
    add(group, roundedBoxGeometry([0.25, 3.3, 5.2], 0.3, 2), mat("copper"), [
      -88.9,
      -30.6,
      dz,
    ]);
  }
  // The leads leave the protection board upwards, into the free space above the
  // driver; running them straight down would put them through the magnet.
  add(group, tube([[-88.4, -27.0, 8], [-88.0, -20, 7], [-87.4, -13, 6]], 0.28, 20), mat("nylonBraid", "#3a3630"));
  add(group, tube([[-88.4, -27.0, -8], [-88.0, -20, -7], [-87.3, -13, -6]], 0.28, 20), mat("copper"));

  return settle(group, part);
}

export function buildHpPcb(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const board = mat("solderMask", "#154a37");

  add(group, roundedBoxGeometry([0.85, 50, 44], 1.4, 3), board, [87.4, CUP.y, 0]);
  // Mounting holes at the four corners.
  for (const dy of [-21, 21]) {
    for (const dz of [-17, 17]) {
      add(group, cylinder(1.3, 1.1, "x", 0, 16), mat("epoxy", "#101214"), [87.4, CUP.y + dy, dz]);
      add(group, cylinder(0.65, 1.15, "x", 0, 12), mat("gold"), [87.4, CUP.y + dy, dz]);
    }
  }

  const put = (size: [number, number, number], id: MaterialId, tint: string | undefined, at: Vec3) => {
    add(group, roundedBoxGeometry(size, Math.min(size[0], size[1], size[2]) * 0.2, 2), mat(id, tint), at);
  };

  // The shielded radio section: a tin can over the Bluetooth SoC and crystal.
  put([1.9, 17, 15], "steelBrushed", "#9b9da0", [88.3, CUP.y + 9, 8]);
  for (let i = 0; i < 4; i += 1) {
    add(group, cylinder(0.55, 0.25, "x", 0, 12), mat("steelBrushed", "#6d7073"), [
      89.3,
      CUP.y + 3 + i * 4,
      1.4,
    ]);
  }
  put([1.2, 2.2, 2.6], "crystalCan", undefined, [88.1, CUP.y + 9, -1.5]);

  // The audio side: SoC, flash, USB bridge, passives.
  put([1.2, 8.5, 8.5], "epoxy", "#131518", [88.15, CUP.y - 3, -6]);
  add(group, cylinder(0.7, 0.15, "x", 0, 12), mat("silkscreen", "#d8d9d5"), [88.8, CUP.y - 1.2, -8.2]);
  put([1.0, 5.2, 6.4], "epoxy", "#191b1e", [88.1, CUP.y - 10, 10]);
  put([1.1, 6.0, 5.5], "epoxy", "#17191c", [88.15, CUP.y - 21, -3]);
  put([0.8, 3.4, 2.6], "crystalCan", undefined, [88.05, CUP.y - 16, 15]);

  // Decoupling and termination, scattered where the layout would put them.
  const passives: Array<[number, number]> = [
    [-6, -14], [-2, -14], [2, -14], [6, -14],
    [-6, -11], [6, -11], [-6, 18], [-2, 18], [2, 18], [6, 18],
    [-8, 4], [-8, 1], [12, 4], [12, 1],
  ];
  for (const [dy, dz] of passives) {
    put([0.55, 1.0, 0.55], "ceramic", "#b6a48f", [88.15, CUP.y + dy, dz]);
  }
  for (let i = 0; i < 5; i += 1) {
    put([0.5, 1.6, 0.8], "epoxy", "#111214", [88.1, CUP.y - 22 + i * 4, 19.2]);
  }

  // Connectors: battery, mics, button, touch, USB.
  put([1.5, 5.0, 12], "plasticShell", "#18191c", [88.2, CUP.y + 20, -12]);
  put([1.4, 4.2, 8.5], "plasticShell", "#18191c", [88.2, CUP.y - 22, 16]);
  put([1.2, 3.6, 6.5], "contactBlock", undefined, [88.2, CUP.y + 20, 10]);

  // Antenna trace along the free edge of the board.
  add(group, roundedBoxGeometry([0.18, 31, 1.4], 0.2, 2), mat("copper"), [87.12, CUP.y - 4, 20.2]);
  add(group, roundedBoxGeometry([0.18, 1.4, 14], 0.2, 2), mat("copper"), [87.12, CUP.y - 19, 14.2]);

  // A short flex tail to the USB-C and jack assembly below the board.
  add(group, roundedBoxGeometry([0.3, 15, 7], 0.5, 2), mat("polyimide", "#a9792e"), [
    87.0,
    CUP.y - 29,
    -8,
  ]);
  add(group, roundedBoxGeometry([0.3, 12, 6], 0.4, 2), mat("polyimide", "#a9792e"), [
    87.0,
    CUP.y - 29,
    9,
  ]);

  return settle(group, part);
}

export function buildHpTouch(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const film = mat("polyimide", "#b07a2d");

  add(group, loftX(
    [
      { x: 90.0, ry: 27.5, rz: 25, exp: 2.2, y: CUP.y },
      { x: 90.35, ry: 27.5, rz: 25, exp: 2.2, y: CUP.y },
    ],
    1,
    { capStart: true, capEnd: true },
  ), film);

  // The printed electrodes: three concentric copper loops on the outward face.
  for (const [ry, rz] of [
    [24.2, 21.8],
    [16.8, 15.0],
    [9.4, 8.4],
  ] as Array<[number, number]>) {
    add(group, ovalWasher(90.4, 90.52, [ry, rz], [ry - 0.9, rz - 0.9], 1, 2.2), mat("copper"));
  }

  // The tail to the main board, and the foam that presses the film against the
  // inside of the cup.
  add(group, roundedBoxGeometry([0.34, 1.6, 7], 0.4, 2), mat("polyimide", "#a9792e"), [89.6, CUP.y - 27, 6]);
  add(group, roundedBoxGeometry([0.34, 10, 7], 0.5, 2), mat("polyimide", "#a9792e"), [88.9, CUP.y - 32, 8]);
  add(group, loftX(
    [
      { x: 89.55, ry: 24.6, rz: 22.2, exp: 2.2, y: CUP.y },
      { x: 89.7, ry: 24.6, rz: 22.2, exp: 2.2, y: CUP.y },
    ],
    1,
    { capStart: true, capEnd: true },
  ), mat("acousticWeave", "#1a1a1e"));

  return settle(group, part);
}

export function buildHpFlex(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const ribbon = mat("polyimide", "#a9792e");

  const half = (50 * Math.PI) / 180;
  add(
    group,
    sweepArc(94.0, BAND.y, -half, half, section(0.32, 4.1, 5.0, 16), {
      segments: 88,
    }),
    ribbon,
  );
  // The copper ground plane on the back of the ribbon.
  add(
    group,
    sweepArc(93.7, BAND.y, -half + 0.01, half - 0.01, section(0.06, 3.7, 5.0, 12), {
      segments: 88,
    }),
    mat("copper"),
  );

  // Service loops where the ribbon leaves the band and enters each slider. The
  // two ends are what actually flex every time the headphones are adjusted.
  for (const side of [-1, 1] as Side[]) {
    const endX = side * 94 * Math.sin(half);
    const endY = BAND.y + 94 * Math.cos(half);
    add(
      group,
      sweepCurve(
        [
          [endX, endY, 0],
          [side * 77.8, 52, 0],
          [side * 81.4, 48, 0],
          [side * 82, 41, 0],
          [side * 81.9, 35.5, 0],
        ],
        section(0.3, 3.8, 5, 12),
        { samples: 28 },
      ),
      ribbon,
    );
    add(
      group,
      roundedBoxGeometry([0.45, 1.2, 4.2], 0.2, 2),
      mat("gold"),
      [side * 81.9, 34.8, 0],
    );
  }

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  Ports and controls                                                        */
/* -------------------------------------------------------------------------- */

export function buildHpUsbC(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const steel = mat("metalShell", "#b5b8bd");

  // The shell sits through the bottom of the right cup, its mouth at y -92.2.
  add(group, roundedBoxGeometry([3.8, 8.6, 9.6], 0.7, 3), steel, [84, -87.9, -8]);
  add(group, roundedBoxGeometry([2.8, 0.5, 7.8], 0.2, 2), mat("plasticShell", "#08090b"), [
    84,
    -92.15,
    -8,
  ]);
  add(group, roundedBoxGeometry([1.4, 1.1, 6.2], 0.2, 2), mat("contactBlock", "#e2ded4"), [
    84,
    -90.8,
    -8,
  ]);
  // Two rows of gold contacts, one on each face of the tongue.
  for (let i = 0; i < 10; i += 1) {
    const z = -8 - 2.6 + i * 0.58;
    add(group, roundedBoxGeometry([1.7, 0.1, 0.28], 0.03, 1), mat("gold"), [84, -90.2, z]);
    add(group, roundedBoxGeometry([1.7, 0.1, 0.28], 0.03, 1), mat("gold"), [84, -91.4, z]);
  }
  // Gasket, flange and two screws into the cup.
  add(group, roundedBoxGeometry([5.8, 0.6, 11.6], 0.5, 2), mat("rubber", "#121316"), [
    84,
    -89.6,
    -8,
  ]);
  for (const z of [-14.2, -1.8]) {
    add(group, cylinder(1.0, 0.5, "y", 0, 16), mat("steelBrushed", "#8c8f93"), [84, -89.4, z]);
    add(group, cylinder(0.35, 0.6, "y", 0, 12), mat("plasticShell", "#0a0b0c"), [84, -89.5, z]);
  }
  // The flex tail back to the main board.
  add(group, roundedBoxGeometry([0.32, 9, 6], 0.5, 2), mat("polyimide", "#a9792e"), [85.2, -84.2, -8]);
  add(group, roundedBoxGeometry([0.3, 2.2, 5], 0.3, 2), mat("gold"), [85.15, -80.2, -8]);

  return settle(group, part);
}

export function buildHpJack(part: Part): Group {
  const group = new Group();
  const mat = surfaces();

  // A 2.5 mm barrel beside the USB-C port, its mouth flush with the cup.
  add(group, cylinder(3.4, 6.0, "y", 0, 40), mat("metalShell", "#b3b6ba"), [84, -88.4, 8]);
  add(group, cylinder(2.0, 0.8, "y", 0, 36), mat("metalShell", "#d0d2d4"), [84, -91.2, 8]);
  add(group, cylinder(1.32, 6.2, "y", 0, 32), mat("plasticShell", "#08090a"), [84, -88.3, 8]);
  for (const [y, r] of [
    [-86.2, 1.9],
    [-87.6, 1.9],
    [-89.0, 1.65],
  ] as Array<[number, number]>) {
    const ring = new TorusGeometry(r, 0.28, 8, 28);
    ring.rotateX(Math.PI / 2);
    add(group, ring, mat("gold"), [84, y, 8]);
  }
  add(group, cylinder(4.0, 0.7, "y", 0, 36), mat("rubber", "#121316"), [84, -90.1, 8]);
  add(group, roundedBoxGeometry([0.32, 8, 5], 0.4, 2), mat("polyimide", "#a9792e"), [85.4, -84.6, 8]);

  return settle(group, part);
}

export function buildHpButton(part: Part): Group {
  const group = new Group();
  const mat = surfaces();

  // It sits on the curved lower wall of the right cup, so the bezel is tilted
  // a few degrees to lie against the shell instead of floating above it.
  const tilt = new Group();
  tilt.rotation.z = -0.28;
  group.add(tilt);

  add(tilt, roundedBoxGeometry([7.2, 1.0, 14.2], 0.5, 2), mat("steelBrushed", "#8d9094"), [0, 0, 0]);
  add(tilt, roundedBoxGeometry([5.9, 2.0, 12.4], 1.0, 3), mat("plasticShell", "#24262a"), [0, 1.0, 0]);
  add(tilt, roundedBoxGeometry([1.5, 0.7, 6.4], 0.3, 2), mat("plasticShell", "#323438"), [0, 2.1, 0]);
  add(tilt, roundedBoxGeometry([4.6, 0.8, 10.2], 0.4, 2), mat("rubber", "#131417"), [0, -0.7, 0]);

  tilt.position.set(87.2, -85.0, 22);
  return settle(group, part);
}

export function buildHpLed(part: Part): Group {
  const group = new Group();
  const mat = surfaces();

  add(group, cylinder(1.05, 0.9, "y", 0, 24), mat("ledLens", "#54e39a"), [78.5, -90.55, 0]);
  const bezel = new TorusGeometry(1.45, 0.32, 8, 24);
  bezel.rotateX(Math.PI / 2);
  add(group, bezel, mat("plasticShell", "#121315"), [78.5, -90.95, 0]);

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  Fasteners                                                                 */
/* -------------------------------------------------------------------------- */

export function buildHpScrews(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const head = mat("steelBrushed", "#585b5e");
  const dark = mat("plasticShell", "#0a0b0c");

  for (const side of [-1, 1] as Side[]) {
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + Math.PI / 6;
      const y = CUP.y + Math.sin(a) * 36;
      const z = Math.cos(a) * 32;
      add(group, cylinder(2.15, 0.7, "x", 0, 24), head, [side * 69.5, y, z]);
      add(group, cylinder(0.9, 0.45, "x", 0, 16), dark, [side * 69.85, y, z]);
      for (let k = 0; k < 6; k += 1) {
        const t = (k / 6) * TAU;
        add(
          group,
          roundedBoxGeometry([0.16, 0.22, 0.55], 0.04, 1),
          dark,
          [side * 69.9, y + Math.sin(t) * 0.9, z + Math.cos(t) * 0.9],
        );
      }
    }
  }

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */

export const HDB630_BUILDERS: Record<string, (part: Part, device: Device) => Group> = {
  "hp-band": buildHpBand,
  "hp-band-cushion": buildHpCushion,
  "hp-slider-left": buildHpSlider,
  "hp-slider-right": buildHpSlider,
  "hp-yoke-left": buildHpYoke,
  "hp-yoke-right": buildHpYoke,
  "hp-cup-left": buildHpCup,
  "hp-cup-right": buildHpCup,
  "hp-pad-left": buildHpPad,
  "hp-pad-right": buildHpPad,
  "hp-baffle-left": buildHpBaffle,
  "hp-baffle-right": buildHpBaffle,
  "hp-driver-left": buildHpDriver,
  "hp-driver-right": buildHpDriver,
  "hp-driver-mesh": buildHpMesh,
  "hp-mics-left": buildHpMics,
  "hp-mics-right": buildHpMics,
  "hp-battery": buildHpBattery,
  "hp-main-pcb": buildHpPcb,
  "hp-touch-sensor": buildHpTouch,
  "hp-headband-flex": buildHpFlex,
  "hp-usb-c": buildHpUsbC,
  "hp-analog-jack": buildHpJack,
  "hp-button": buildHpButton,
  "hp-led": buildHpLed,
  "hp-screws": buildHpScrews,
};
