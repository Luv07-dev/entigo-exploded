import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  Group,
  Mesh,
  Path,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type Object3D,
} from "three";
import {
  buildPartShape,
  extrudeFlat,
  roundedBoxGeometry,
  shapeFromPoints,
  slabGeometry,
} from "./build-part";
import { createMaterial, type MaterialId, type MaterialMaps } from "@/lib/materials";
import { chipMarkMap, matteNoiseNormal, pcbMaps } from "./textures";
import { planarUV } from "./uv";
import { PCB_TEXTURE_HEIGHT, PCB_TEXTURE_WIDTH, pcbPlan, variantSeed } from "@/lib/variant";
import {
  BUD_GEOMETRY,
  HEADSET_GAPS,
  budAt,
  headsetConfigFor,
  headsetLayout,
  nozzlePoint,
  nozzleReach,
  type HeadsetConfig,
  type HeadsetDims,
} from "@/lib/headset";
import type { Device, Part } from "@/lib/devices";

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

type Vec3 = [number, number, number];

/**
 * A section of a lofted surface: an ellipse, or a rounded rectangle when `exp`
 * is above 2, swept at its own height with its own centre.
 *
 * A moulding is not a box and not a cylinder — it is a shape that changes as it
 * rises — so the one primitive every shell here is drawn from is a stack of
 * these. It is also what makes a cut in a moulding cheap: a quad that is not
 * emitted is a real hole, which is how the case's port and its LED window are
 * openings rather than something drawn on the surface.
 */
interface Station {
  /** Height along the loft's own axis, before the transform. */
  y: number;
  /** Centre of this section, in the loft's own plane. */
  cx?: number;
  cz?: number;
  /** Semi-axes. */
  rx: number;
  rz: number;
  /** 2 is an ellipse; 4 and up flattens the sides towards a rectangle. */
  exp?: number;
}

interface LoftOptions {
  segments?: number;
  /** Pull the whole section in by this much, for the skin inside a skin. */
  inset?: number;
  /** Where the loft is drawn: along an axis, turned, or in a bud's frame. */
  transform?: (point: Vec3) => Vec3;
  /** Leave a quad out, so an opening can be cut clean through a wall. */
  skip?: (centre: Vec3) => boolean;
  /** Close the ends with a fan to each section's own centre. */
  cap?: "both" | "start" | "end" | "none";
}

const SEGMENTS = 64;

/** One ring of a loft, in the space the transform maps into. */
function ringPoints(
  station: Station,
  segments: number,
  inset: number,
  transform?: (point: Vec3) => Vec3,
): Vec3[] {
  const exp = Math.max(1.6, station.exp ?? 2);
  const e = 2 / exp;
  const rx = Math.max(0.05, station.rx - inset);
  const rz = Math.max(0.05, station.rz - inset);
  const cx = station.cx ?? 0;
  const cz = station.cz ?? 0;
  const points: Vec3[] = [];
  for (let i = 0; i < segments; i += 1) {
    const t = (i / segments) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const point: Vec3 = [
      cx + Math.sign(c) * Math.pow(Math.abs(c), e) * rx,
      station.y,
      cz + Math.sign(s) * Math.pow(Math.abs(s), e) * rz,
    ];
    points.push(transform ? transform(point) : point);
  }
  return points;
}

/** A lofted surface: the primitive every moulding here is built from. */
function loft(stations: Station[], options: LoftOptions = {}): BufferGeometry {
  const segments = options.segments ?? SEGMENTS;
  const inset = options.inset ?? 0;
  const positions: number[] = [];
  const indices: number[] = [];
  const rings = stations.map((station) => ringPoints(station, segments, inset, options.transform));
  for (const ring of rings) for (const point of ring) positions.push(point[0], point[1], point[2]);

  const index = (i: number, j: number) => i * segments + j;
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const j2 = (j + 1) % segments;
      const a = index(i, j);
      const b = index(i + 1, j);
      const c = index(i + 1, j2);
      const d = index(i, j2);
      if (options.skip) {
        const centre: Vec3 = [
          (positions[a * 3] + positions[c * 3]) / 2,
          (positions[a * 3 + 1] + positions[c * 3 + 1]) / 2,
          (positions[a * 3 + 2] + positions[c * 3 + 2]) / 2,
        ];
        if (options.skip(centre)) continue;
      }
      indices.push(a, b, c, a, c, d);
    }
  }

  const cap = options.cap ?? "none";
  if (cap !== "none") {
    const ends =
      cap === "both" ? [0, rings.length - 1] : cap === "start" ? [0] : [rings.length - 1];
    for (const end of ends) {
      const ring = rings[end] as Vec3[];
      const centre = new Vector3();
      for (const point of ring) centre.add(new Vector3(point[0], point[1], point[2]));
      centre.multiplyScalar(1 / ring.length);
      const base = positions.length / 3;
      positions.push(centre.x, centre.y, centre.z);
      for (let j = 0; j < segments; j += 1) {
        const j2 = (j + 1) % segments;
        const a = index(end, j);
        const b = index(end, j2);
        if (end === 0) indices.push(base, b, a);
        else indices.push(base, a, b);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** The band between two rings of the same length: a moulding's cut edge. */
function band(a: Vec3[], b: Vec3[]): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const segments = a.length;
  for (let j = 0; j < segments; j += 1) {
    const j2 = (j + 1) % segments;
    const base = positions.length / 3;
    const p1 = a[j] as Vec3;
    const p2 = a[j2] as Vec3;
    const p3 = b[j2] as Vec3;
    const p4 = b[j] as Vec3;
    positions.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2], p4[0], p4[1], p4[2]);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** A frame whose +Y runs from `a` to `b`, for lofts drawn along an arbitrary axis. */
function axisFrame(a: Vec3, b: Vec3): (point: Vec3) => Vec3 {
  const from = new Vector3(a[0], a[1], a[2]);
  const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const spin = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir);
  return (point) => {
    const mapped = new Vector3(point[0], point[1], point[2]).applyQuaternion(spin).add(from);
    return [mapped.x, mapped.y, mapped.z];
  };
}

/** A tapered tube between two points: a nozzle, a pin, a hinge barrel, a coil. */
function taper(
  a: Vec3,
  b: Vec3,
  r0: number,
  r1: number,
  options: LoftOptions & { exp0?: number; exp1?: number; segments?: number } = {},
): BufferGeometry {
  const length = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).length();
  return loft(
    [
      { y: 0, rx: r0, rz: r0, exp: options.exp0 ?? 2 },
      { y: length, rx: r1, rz: r1, exp: options.exp1 ?? 2 },
    ],
    { ...options, transform: axisFrame(a, b), cap: options.cap ?? "none" },
  );
}

/**
 * A taper whose two ends are ellipses rather than circles. A bud's nozzle is
 * wider than it is tall at the shell and nearly round at the mouth; a circular
 * tube either splits the difference or intersects the head.
 */
function taperedOval(
  a: Vec3,
  b: Vec3,
  r0x: number,
  r0z: number,
  r1x: number,
  r1z: number,
  segments = 36,
): BufferGeometry {
  const length = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).length();
  return loft(
    [
      { y: 0, rx: r0x, rz: r0z, exp: 2 },
      { y: length * 0.55, rx: budLerp(r0x, r1x, 0.55), rz: budLerp(r0z, r1z, 0.55), exp: 2 },
      { y: length, rx: r1x, rz: r1z, exp: 2 },
    ],
    { transform: axisFrame(a, b), cap: "none", segments },
  );
}

function mesh(
  geometry: BufferGeometry,
  material: MaterialId,
  tint?: string,
  maps?: MaterialMaps,
): Mesh {
  const m = new Mesh(geometry, createMaterial(material, tint, maps)) as Mesh;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A slab at a position, in the space the part is being built in. */
function plate(
  length: number,
  thickness: number,
  width: number,
  at: Vec3,
  material: MaterialId,
  tint?: string,
  corner = 0.6,
): Mesh {
  const geometry = slabGeometry(length, thickness, width, corner);
  geometry.translate(at[0], at[1], at[2]);
  return mesh(geometry, material, tint);
}

/**
 * Anything put where it belongs in the part. A built sub-assembly is a `Group`
 * rather than a mesh, and both are placed the same way, so this takes either.
 */
function put(group: Group, node: Object3D, at?: Vec3): Object3D {
  if (at) node.position.set(at[0], at[1], at[2]);
  group.add(node);
  return node;
}

/** A shared material for the shells, shaded from both sides. */
function shellMaterial(part: Part, seed: string, normalScale = 0.08): ReturnType<typeof createMaterial> {
  const material = createMaterial(part.material, part.tint, {
    normalMap: matteNoiseNormal(variantSeed(seed, "shell")),
    normalScale,
  });
  // A moulding is a hollow skin you look into in every exploded view: without
  // both sides shaded, the inside of a bud is a hole rather than a surface.
  material.side = DoubleSide;
  return material;
}

/**
 * The part's own group, with the geometry built where it sits in the device and
 * then shifted back by the part's own position. The viewer places the group at
 * that position, so building in device millimetres and cancelling them here is
 * what keeps the two agreeing.
 */
function settle(built: Group, part: Part): Group {
  built.position.set(-part.position[0], -part.position[1], -part.position[2]);
  const group = new Group();
  group.add(built);
  return group;
}

function configFor(device: Device): HeadsetConfig | null {
  return headsetConfigFor(device.id) ?? null;
}

/** A point on a bud, from the bud's own millimetres to the device's. */
function onBud(dims: HeadsetDims, side: 0 | 1, local: Vec3): Vec3 {
  const bud = budAt(dims, side);
  return [
    bud.position[0] + local[0],
    bud.position[1] + local[1],
    bud.position[2] + (bud.mirror ? -local[2] : local[2]),
  ];
}

/**
 * A point on a bud's nozzle axis, `d` millimetres out from the head. The offset
 * is in the bud's own plane, so the two buds' nozzles come out pointing the ways
 * they actually point.
 */
function onNozzle(dims: HeadsetDims, side: 0 | 1, d: number, dx = 0, dz = 0): Vec3 {
  const [y, z] = nozzlePoint(d);
  return onBud(dims, side, [dx, y, z + dz]);
}

const SIDES: ReadonlyArray<0 | 1> = [0, 1];

function budLerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/* -------------------------------------------------------------------------- */
/*  The earbud's shell                                                        */
/* -------------------------------------------------------------------------- */

/**
 * The bud's stations, from the charging end of the stem to the crown of the
 * head: the one profile the shell and the frame inside it are both lofted from,
 * so the frame is thinner than the shell by exactly the wall and can never poke
 * through it.
 */
function budStations(config: HeadsetConfig): Station[] {
  const stem = BUD_GEOMETRY.stem;
  const head = BUD_GEOMETRY.head;
  const stations: Station[] = [];
  const stemStations = 10;
  for (let i = 0; i <= stemStations; i += 1) {
    const t = i / stemStations;
    // A stem is not a column: it tapers towards its charging end and rounds
    // over into the bottom. The very first ring is pulled in hard so the cap
    // closes it as a foot rather than as a cut-off box.
    const foot = 0.52 + 0.48 * Math.min(1, t / 0.16);
    stations.push({
      y: budLerp(stem.bottom, stem.top, t),
      cx: budLerp(stem.xBottom, stem.xTop, t),
      cz: stem.z,
      rx: budLerp(stem.halfX[1], stem.halfX[0], t) * foot,
      rz: budLerp(stem.halfZ[1], stem.halfZ[0], t) * foot,
      exp: 3.1,
    });
  }

  /*
   * The head, from the stem's shoulder to the crown. These are the fractions of
   * the head's own semi-axes at each height rather than typed radii: a Pro 3
   * head is narrower and deeper than a Pro 2's, and the same profile has to
   * scale to both without pushing the shell out through the wells. The widest
   * ring sits a third of the way up — an AirPod is bottom-heavy — and the last
   * 2 mm closes on a small top ring, which is the roundover that keeps the
   * crown from reading as a dome.
   */
  const crown = head.y + config.head.ry;
  const headProfile: Array<[number, number, number]> = [
    [stem.top + 0.3, 0.5, 0.52],
    [2.0, 0.76, 0.78],
    [4.0, 0.93, 0.94],
    [6.4, 1, 1],
    [9.0, 0.99, 0.99],
    [11.4, 0.88, 0.89],
    [13.4, 0.7, 0.72],
    [15.0, 0.44, 0.46],
    [crown - 0.4, 0.22, 0.24],
    [crown, 0.08, 0.09],
  ];
  for (const [y, fx, fz] of headProfile) {
    const rise = Math.max(0, (y - head.y) / Math.max(1, config.head.ry));
    stations.push({
      y,
      cx: 0,
      // The crown leans a touch towards the back, the way the shell does when
      // it is moulded over the driver.
      cz: head.z + 0.35 * rise,
      rx: config.head.rx * fx,
      rz: config.head.rz * fz,
      exp: 2.05,
    });
  }
  return stations;
}

export function buildBudShell(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const stations = budStations(config);
  const material = shellMaterial(part, config.id, 0.12);
  const dark = createMaterial("plasticShell", "#0e0f11");

  for (const side of SIDES) {
    const draw = (point: Vec3) => onBud(dims, side, point);
    put(group, new Mesh(loft(stations, { transform: draw, cap: "both" }), material));
    // The inner skin, inset by the wall and closed at both ends: the shell is
    // then a real 0.9 mm skin with an inside, not a solid lump.
    put(group, new Mesh(loft(stations, { transform: draw, inset: BUD_GEOMETRY.wall, cap: "both" }), material));

    // The nozzle: the sound outlet, rising out of the front of the head. It
    // starts inside the shell and stays wide where it leaves it, so the join is
    // a shoulder in the moulding rather than a tube stuck onto a ball.
    const nozzleBase = onNozzle(dims, side, -0.5, 0, 0.8);
    const nozzleTip = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length);
    put(
      group,
      new Mesh(
        taperedOval(nozzleBase, nozzleTip, 5.2, 4.4, 4.2, 3.8, 40),
        material,
      ),
    );
    // The seat the ear tip grips, which is why a tip can be pulled off by hand.
    put(
      group,
      new Mesh(
        taper(
          onNozzle(dims, side, BUD_GEOMETRY.nozzle.length - 0.7),
          nozzleTip,
          BUD_GEOMETRY.nozzle.r[1] + 0.2,
          BUD_GEOMETRY.nozzle.r[1] + 0.55,
          { cap: "none", segments: 36 },
        ),
        material,
      ),
    );
    // The acoustic grille across the outlet, and the dark throat behind it. A
    // tip is a user-removable part, so the mesh has to be there to be seen once
    // the silicone is off.
    const mouth = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length - 0.25);
    const throat = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length - 0.9);
    put(group, new Mesh(taper(throat, mouth, BUD_GEOMETRY.nozzle.r[1] - 0.3, BUD_GEOMETRY.nozzle.r[1] - 0.25, { cap: "both", segments: 36 }), dark));

    // The mic ports, drawn as two flush countersunk spots on the outside of the
    // head and the stem. They used to be short rods pushed right through the
    // shell, which is what showed as black specks floating in the casing.
    for (const spot of [
      { at: [config.head.rx - 0.12, 6.8, 0.2] as Vec3, r: 0.6 },
      { at: [2.86, -8.4, 0.3] as Vec3, r: 0.42 },
    ]) {
      const at = onBud(dims, side, spot.at);
      const out = onBud(dims, side, [spot.at[0] + 0.14, spot.at[1], spot.at[2]]);
      put(
        group,
        new Mesh(taper(at, out, spot.r, spot.r * 0.92, { cap: "both", segments: 20 }), dark),
      );
    }

    // The charging contact at the very bottom of the stem, and the dark sensor
    // window above it: two details that stop a white column reading as a stick.
    const foot = onBud(dims, side, [0, BUD_GEOMETRY.stem.bottom + 0.42, BUD_GEOMETRY.stem.z]);
    put(
      group,
      mesh(
        loft(
          [
            { y: -0.16, rx: 2.16, rz: 1.74, exp: 3.1 },
            { y: 0.02, rx: 2.34, rz: 1.9, exp: 3.1 },
            { y: 0.14, rx: 2.3, rz: 1.86, exp: 3.1 },
          ],
          {
            segments: 40,
            cap: "both",
            transform: (point) => [foot[0] + point[0], foot[1] + point[1], foot[2] + point[2]],
          },
        ),
        "metalShell",
        config.metalTint,
      ),
    );
    const sensorBand = onBud(dims, side, [0, -13.1, BUD_GEOMETRY.stem.z]);
    put(
      group,
      new Mesh(
        loft(
          [
            { y: -0.45, rx: 2.71, rz: 2.18, exp: 3.4 },
            { y: 0, rx: 2.78, rz: 2.24, exp: 3.4 },
            { y: 0.45, rx: 2.71, rz: 2.18, exp: 3.4 },
          ],
          {
            segments: 40,
            cap: "none",
            transform: (point) => [
              sensorBand[0] + point[0],
              sensorBand[1] + point[1],
              sensorBand[2] + point[2],
            ],
          },
        ),
        dark,
      ),
    );
  }

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  Nozzle furniture                                                          */
/* -------------------------------------------------------------------------- */

export function buildEarTip(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const side: 0 | 1 = part.id.startsWith("right") ? 1 : 0;
  const tip = BUD_GEOMETRY.tip;

  const start = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length - 0.8);
  const end = onNozzle(dims, side, nozzleReach(config));
  const length = new Vector3(end[0] - start[0], end[1] - start[1], end[2] - start[2]).length();
  const frame = axisFrame(start, end);

  const silicone = createMaterial("silicone", part.tint, {
    normalMap: matteNoiseNormal(variantSeed(config.id, "ear-tip")),
    normalScale: 0.3,
  });

  // The funnel: a seat that grips the nozzle, and a mouth that flares out to
  // seal. The flare is not decoration — it is what an ear canal needs.
  put(
    group,
    new Mesh(
      loft(
        [
          { y: 0, rx: tip.r[0], rz: tip.r[0], exp: 2 },
          { y: length * 0.35, rx: tip.r[0] + 0.4, rz: tip.r[0] + 0.4, exp: 2 },
          {
            y: length * 0.75,
            rx: budLerp(tip.r[0], tip.r[1], 0.72),
            rz: budLerp(tip.r[0], tip.r[1], 0.72),
            exp: 2,
          },
          { y: length, rx: tip.r[1], rz: tip.r[1], exp: 2 },
          { y: length + 0.5, rx: tip.r[1] - 0.6, rz: tip.r[1] - 0.6, exp: 2 },
        ],
        { transform: frame, segments: 40, cap: "start" },
      ),
      silicone,
    ),
  );

  // The bore: what you see looking down the tip, and where wax collects.
  put(
    group,
    new Mesh(
      loft(
        [
          { y: 0.9, rx: 3.1, rz: 3.1, exp: 2 },
          { y: length + 0.4, rx: tip.r[1] - 0.9, rz: tip.r[1] - 0.9, exp: 2 },
        ],
        { transform: frame, segments: 32, cap: "both" },
      ),
      createMaterial("plasticShell", "#141518"),
    ),
  );

  // The acoustic mesh bonded into the mouth.
  put(
    group,
    mesh(
      loft(
        [
          { y: length * 0.72, rx: tip.r[1] - 0.7, rz: tip.r[1] - 0.7, exp: 2 },
          { y: length * 0.72 + 0.3, rx: tip.r[1] - 0.7, rz: tip.r[1] - 0.7, exp: 2 },
        ],
        { transform: frame, segments: 32, cap: "both" },
      ),
      "metalShell",
      config.metalTint,
    ),
  );

  return settle(group, part);
}

export function buildNozzleMesh(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const side: 0 | 1 = part.id.startsWith("right") ? 1 : 0;
  const inner = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length - 0.9);
  const outer = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length - 0.2);
  put(
    group,
    mesh(
      taper(inner, outer, BUD_GEOMETRY.nozzle.r[1] + 0.05, BUD_GEOMETRY.nozzle.r[1] + 0.05, {
        cap: "both",
        segments: 32,
      }),
      part.material,
      part.tint,
    ),
  );
  // The crimped ring that holds it in its seat.
  put(
    group,
    mesh(
      taper(inner, outer, BUD_GEOMETRY.nozzle.r[1] + 0.4, BUD_GEOMETRY.nozzle.r[1] + 0.4, {
        cap: "none",
        segments: 32,
      }),
      "metalShell",
      config.metalTint,
    ),
  );
  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  The driver                                                                */
/* -------------------------------------------------------------------------- */

/** Draw a geometry through a loft frame, so a dome can be aimed like a tube. */
function applyFrame(geometry: BufferGeometry, frame: (point: Vec3) => Vec3): BufferGeometry {
  const position = geometry.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const mapped = frame([position.getX(i), position.getY(i), position.getZ(i)]);
    position.setXYZ(i, mapped[0], mapped[1], mapped[2]);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

export function buildDriver(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const side: 0 | 1 = part.id.startsWith("right") ? 1 : 0;

  // The motor sits just inside the nozzle, firing down it.
  const back = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length / 2 + 1.6, 1.4);
  const front = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length / 2 - 1.4, -1.6);
  put(group, mesh(taper(back, front, 5.5, 5.5, { cap: "both", segments: 40 }), "metalShell", config.metalTint));
  // The neodymium magnet and the pole piece it pushes against.
  put(
    group,
    mesh(
      taper(
        onNozzle(dims, side, BUD_GEOMETRY.nozzle.length / 2 + 0.9, 0.7),
        onNozzle(dims, side, BUD_GEOMETRY.nozzle.length / 2 - 0.7, -1.2),
        3.4,
        3.4,
        { cap: "both", segments: 28 },
      ),
      "epoxy",
    ),
  );
  // The voice coil, sitting in the gap.
  put(
    group,
    mesh(
      taper(
        onNozzle(dims, side, BUD_GEOMETRY.nozzle.length / 2 + 0.1, -0.1),
        onNozzle(dims, side, BUD_GEOMETRY.nozzle.length / 2 - 1.7, -2.0),
        3.1,
        3.1,
        { cap: "none", segments: 28 },
      ),
      "copper",
    ),
  );
  // The diaphragm: a shallow dome on its suspension ring, facing the outlet.
  const domeFrom = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length / 2 - 2.0, -2.4);
  const domeTo = onNozzle(dims, side, BUD_GEOMETRY.nozzle.length / 2 - 3.4, -4.0);
  const dome = new SphereGeometry(5.5, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, 0.4, 1);
  put(group, new Mesh(applyFrame(dome, axisFrame(domeFrom, domeTo)), createMaterial("polyimide", "#cdd5dc")));
  put(group, mesh(taper(domeFrom, domeTo, 5.5, 5.5, { cap: "none", segments: 32 }), "rubber"));
  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  Inside the bud                                                            */
/* -------------------------------------------------------------------------- */

/** Where each mic capsule sits, in the bud's own millimetres. */
const MIC_SPOTS: Vec3[] = [
  [2.4, -4.6, 3.1],
  [1.0, -13.4, -1.7],
  [-1.2, 3.6, -6.6],
];

export function buildBudMics(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);

  for (const side of SIDES) {
    for (const spot of MIC_SPOTS.slice(0, config.micCount)) {
      const at = onBud(dims, side, spot);
      const towards = onBud(dims, side, [spot[0], spot[1] - 1.1, spot[2] - 1.1]);
      put(group, mesh(taper(at, towards, 1.5, 1.5, { cap: "both", segments: 20 }), part.material, part.tint));
      // The port the sound goes in through, on the side that faces the shell.
      put(
        group,
        mesh(
          taper([at[0] - 1.4, at[1], at[2]], [at[0] + 1.4, at[1], at[2]], 0.5, 0.5, {
            cap: "none",
            segments: 16,
          }),
          "plasticShell",
          "#0d0e10",
        ),
      );
    }
  }
  return settle(group, part);
}

export function buildBudChassis(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const crown = BUD_GEOMETRY.head.y + config.head.ry;
  const stations = budStations(config)
    // The frame stops short of the shell's own ends: the shell closes over it.
    .filter((station) => station.y > BUD_GEOMETRY.stem.bottom + 1.4 && station.y < crown - 1.2)
    .map((station) => ({
      ...station,
      rx: Math.max(0.7, station.rx - 0.5),
      rz: Math.max(0.7, station.rz - 0.5),
    }));

  for (const side of SIDES) {
    const draw = (point: Vec3) => onBud(dims, side, point);
    put(
      group,
      new Mesh(
        loft(stations, { transform: draw, inset: BUD_GEOMETRY.wall + 0.2, cap: "both" }),
        shellMaterial(part, config.id, 0.28),
      ),
    );
    // The rib that separates the chamber in front of the driver from the one
    // behind it. Without it the two are one space and the bass cancels itself.
    const ribAt = onBud(dims, side, [0, BUD_GEOMETRY.head.y - 6.6, BUD_GEOMETRY.head.z]);
    const rib = plate(config.head.rz * 1.4, 0.6, 3.6, ribAt, part.material, part.tint, 1.2);
    rib.rotation.y = Math.PI / 2;
    group.add(rib);
    // The pressure vent: a moulded channel from the front chamber out through
    // the nozzle side, which is what stops a sealed ear pressurising.
    put(
      group,
      mesh(
        taper(
          onBud(dims, side, [-3.6, 2.6, -4.4]),
          onBud(dims, side, [-4.2, 0.2, -8.0]),
          0.8,
          0.8,
          { cap: "none", segments: 16 },
        ),
        part.material,
        part.tint,
      ),
    );
  }
  return settle(group, part);
}

export function buildBudFlex(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);

  for (const side of SIDES) {
    // Head run, the fold at the shoulder, then the run down the stem: one
    // ribbon folded twice, which is the only way it fits in a 5 mm stem.
    put(
      group,
      mesh(
        taper(
          onBud(dims, side, [2.2, 2.4, 1.4]),
          onBud(dims, side, [2.4, -1.0, 0.8]),
          1.5,
          1.5,
          { cap: "none", segments: 12, exp0: 4, exp1: 4 },
        ),
        part.material,
        part.tint,
      ),
    );
    put(
      group,
      mesh(
        taper(
          onBud(dims, side, [2.3, -1.6, 0.7]),
          onBud(dims, side, [0.9, -14.8, 0.6]),
          1.4,
          1.2,
          { cap: "none", segments: 12, exp0: 4, exp1: 4 },
        ),
        part.material,
        part.tint,
      ),
    );
    // The gold pad it lands on at the charging end.
    put(
      group,
      plate(4.6, 0.3, 3.4, onBud(dims, side, [0.9, -15.2, 0.6]), "gold", undefined, 1.2),
    );
  }
  return settle(group, part);
}

export function buildBudTouchSensor(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const stem = BUD_GEOMETRY.stem;

  for (const side of SIDES) {
    const at = onBud(dims, side, [stem.xTop - 0.4, stem.top - 7.0, stem.z]);
    // A thin laminate on the stem's flat outer face, so its length runs up it.
    const pad = slabGeometry(12, 0.4, 5.2, 1.4);
    pad.rotateZ(Math.PI / 2);
    const padMesh = mesh(pad, part.material, part.tint);
    put(group, padMesh, at);
    // The force-sensing layer underneath, drawn as the strip it is.
    const gauge = slabGeometry(6.4, 0.22, 1.6, 0.4);
    gauge.rotateZ(Math.PI / 2);
    const gaugeMesh = mesh(gauge, "copper");
    put(group, gaugeMesh, [at[0] - 0.33, at[1] - 1.6, at[2]]);
  }
  return settle(group, part);
}

export function buildBudSkinSensor(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);

  for (const side of SIDES) {
    // Emitter and detector, looking down the nozzle into the ear canal.
    const body = onBud(dims, side, [config.head.rx - 4.6, BUD_GEOMETRY.head.y - 4.4, BUD_GEOMETRY.head.z - 5.4]);
    const window = onBud(dims, side, [config.head.rx - 4.6, BUD_GEOMETRY.head.y - 4.4, BUD_GEOMETRY.head.z - 8.4]);
    put(group, mesh(taper(body, window, 1.5, 1.5, { cap: "both", segments: 18 }), "ledLens", config.shellTint));
    put(
      group,
      mesh(
        taper(
          body,
          onBud(dims, side, [config.head.rx - 4.0, BUD_GEOMETRY.head.y - 6.0, BUD_GEOMETRY.head.z - 4.6]),
          0.7,
          0.7,
          { cap: "none", segments: 12 },
        ),
        part.material,
        part.tint,
      ),
    );
  }
  return settle(group, part);
}

export function buildBudHeartRate(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);

  for (const side of SIDES) {
    // The package sits on the nozzle axis, behind the window the light leaves
    // through. Two dies side by side: one emits, one listens.
    const base = onBud(dims, side, [0.3, BUD_GEOMETRY.nozzle.y + 0.2, -4.2]);
    const face = onBud(dims, side, [0.3, BUD_GEOMETRY.nozzle.y + 0.2, -6.6]);
    put(
      group,
      mesh(
        taper(base, face, 2.1, 2.0, { cap: "both", segments: 28 }),
        "epoxy",
      ),
    );
    for (const dx of [-0.8, 0.8]) {
      put(
        group,
        mesh(
          taper(
            onBud(dims, side, [0.3 + dx, BUD_GEOMETRY.nozzle.y + 0.2, -6.1]),
            onBud(dims, side, [0.3 + dx, BUD_GEOMETRY.nozzle.y + 0.2, -6.9]),
            0.72,
            0.55,
            { cap: "both", segments: 18 },
          ),
          part.material,
          part.tint,
        ),
      );
    }
    // The clear window over both dies, and the flex that carries them back to
    // the stem.
    put(
      group,
      mesh(
        taper(
          onBud(dims, side, [0.3, BUD_GEOMETRY.nozzle.y + 0.2, -6.75]),
          onBud(dims, side, [0.3, BUD_GEOMETRY.nozzle.y + 0.2, -7.0]),
          2.0,
          1.95,
          { cap: "both", segments: 28 },
        ),
        "plasticClear",
        "#6d7c86",
      ),
    );
    put(
      group,
      plate(1.4, 0.22, 3.4, onBud(dims, side, [2.0, BUD_GEOMETRY.nozzle.y - 0.4, -4.6]), "polyimide", undefined, 0.5),
    );
  }
  return settle(group, part);
}

export function buildBudAccelerometers(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const spots: Vec3[] = [
    [config.head.rx - 3.6, BUD_GEOMETRY.head.y + 2.6, BUD_GEOMETRY.head.z + 4.6],
    [config.head.rx - 6.2, BUD_GEOMETRY.head.y + 1.0, BUD_GEOMETRY.head.z + 3.4],
  ];

  for (const side of SIDES) {
    for (const spot of spots) {
      const built = buildPartShape(
        { kind: "chip", size: [2, 0.8, 2], legs: "none", dot: true },
        part.material,
        part.tint,
      );
      built.position.set(...onBud(dims, side, spot));
      group.add(built);
    }
  }
  return settle(group, part);
}

export function buildBudBattery(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);

  for (const side of SIDES) {
    // The cell stands across the head, which is the only way a 10.5 mm coin fits
    // in a head this shallow.
    const at = onBud(dims, side, [0.2, BUD_GEOMETRY.head.y - 0.6, BUD_GEOMETRY.head.z - 1.2]);
    const cell = buildPartShape(part.shape, part.material, part.tint);
    cell.position.set(...at);
    group.add(cell);
    // The two leads welded to the can, and the adhesive pad under it.
    for (const sign of [-1, 1]) {
      put(
        group,
        plate(1.4, 0.2, 3.4, onBud(dims, side, [0.2 + sign * 2.0, BUD_GEOMETRY.head.y + 1.4, BUD_GEOMETRY.head.z - 1.2]), "copper", undefined, 0.3),
      );
    }
    put(
      group,
      plate(7.4, 0.3, 7.4, onBud(dims, side, [0.2, BUD_GEOMETRY.head.y - 2.6, BUD_GEOMETRY.head.z - 1.2]), "rubber", undefined, 3),
    );
  }
  return settle(group, part);
}

export function buildBudSip(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);

  for (const side of SIDES) {
    const at = onBud(dims, side, [0.2, BUD_GEOMETRY.head.y + 0.6, BUD_GEOMETRY.head.z + 3.6]);
    // The package itself, carrying its own laser marking.
    const built = buildPartShape(part.shape, part.material, part.tint);
    built.position.set(...at);
    group.add(built);
    // Its substrate, on the board behind the cell.
    put(group, plate(9.6, 0.35, 9.6, [at[0], at[1] - 1.15, at[2]], "solderMask", config.pcbTint, 2));
  }
  return settle(group, part);
}

export function buildBudAntenna(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const stem = BUD_GEOMETRY.stem;

  for (const side of SIDES) {
    const top = onBud(dims, side, [stem.xTop - 1.6, stem.top - 0.4, stem.z - 0.4]);
    const bottom = onBud(dims, side, [stem.xBottom + 1.2, stem.bottom + 2.4, stem.z - 0.6]);
    // The carrier the copper is structured onto.
    put(
      group,
      mesh(
        taper(top, bottom, 2.2, 1.9, { cap: "both", segments: 14, exp0: 3.4, exp1: 3.4 }),
        "plasticShell",
        "#2c3034",
      ),
    );
    // The radiating trace, the ground trace beside it, and the feed in between:
    // copper geometry rather than a part, which is what an LDS antenna is.
    for (const [offset, radius] of [
      [-1.3, 0.18],
      [0, 0.16],
      [1.3, 0.18],
    ] as Array<[number, number]>) {
      const a = onBud(dims, side, [stem.xTop - 1.8 + offset, stem.top - 1.2, stem.z - 1.6]);
      const b = onBud(dims, side, [stem.xBottom + 1.0 + offset, stem.bottom + 3.0, stem.z - 1.6]);
      put(group, mesh(taper(a, b, radius, radius, { cap: "both", segments: 8 }), "copper"));
    }
    // The feed pad, at the end nearest the head.
    put(group, plate(1.6, 0.3, 1.6, onBud(dims, side, [stem.xTop - 1.8, stem.top - 2.4, stem.z - 2.6]), "gold", undefined, 0.2));
  }
  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  The case                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * A section of the case's moulding, offset inwards by a real millimetre
 * distance.
 *
 * The lid and the body are not scaled down towards their crowns: a moulding has
 * straight walls and a rounded edge of a fixed radius. Scaling both axes by one
 * factor turns a 60 x 22 mm case into a pillow, because it shrinks the depth far
 * faster than the width. An offset moves the whole outline in by the same
 * amount everywhere, which is what a router bit does and what a roundover looks
 * like.
 */
function caseProfileStation(y: number, inset: number, exp: number, dims: HeadsetDims): Station {
  return {
    y,
    rx: Math.max(0.5, dims.case.halfDepth - inset),
    rz: Math.max(0.5, dims.case.halfWidth - inset),
    exp,
  };
}

/**
 * How far the surface has moved in, at height `y`, on a roundover of `radius`
 * that ends at `top`. Zero along the wall, the full radius at the flat top.
 */
function roundoverInset(y: number, top: number, radius: number): number {
  const dy = Math.max(0, Math.min(radius, y - (top - radius)));
  return radius - Math.sqrt(Math.max(0, radius * radius - dy * dy));
}

/** The same roundover at the bottom edge, where the wall starts above it. */
function footInset(y: number, bottom: number, radius: number): number {
  const dy = Math.max(0, Math.min(radius, y - bottom));
  return radius - Math.sqrt(Math.max(0, radius * radius - (radius - dy) * (radius - dy)));
}

/**
 * Whether a quad lies in one of the openings through the case's wall. The port
 * and the LED window are cut in the front wall; the eyelet's slot is in the side
 * wall of the model that has one.
 */
function openingSkip(dims: HeadsetDims, config: HeadsetConfig) {
  const port = dims.port;
  const led = dims.led;
  const front = -dims.case.interiorX;
  return (centre: Vec3): boolean => {
    const [x, y, z] = centre;
    if (x < front + 0.4) {
      if (Math.abs(y - port[1]) < 2.4 && Math.abs(z) < 4.8) return true;
      if (Math.abs(y - led[1]) < 1.9 && Math.abs(z) < 2.9) return true;
    }
    if (config.case.lanyard && z > dims.case.interiorZ - 0.8) {
      if (Math.abs(y - dims.lanyard[1]) < 2.6 && Math.abs(x - dims.lanyard[0]) < 3.4) return true;
    }
    return false;
  };
}

export function buildCaseBody(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const { bottom, seam, floorY, wellFloor, top } = dims.case;
  const height = top - bottom;
  const wall = HEADSET_GAPS.wall;
  const skip = openingSkip(dims, config);
  const material = shellMaterial(part, `${config.id}-body`, 0.07);

  // The foot's roundover, then a wall with a very slight outward bow. The seam
  // ring is a hair inside the lid's, so the two mouldings meet on a lip rather
  // than on a razor edge.
  const footRadius = 3.4;
  const outer: Station[] = [
    caseProfileStation(bottom, footInset(bottom, bottom, footRadius), 4.6, dims),
    caseProfileStation(bottom + 0.6, footInset(bottom + 0.6, bottom, footRadius), 4.8, dims),
    caseProfileStation(bottom + 1.4, footInset(bottom + 1.4, bottom, footRadius), 5, dims),
    caseProfileStation(bottom + 2.6, footInset(bottom + 2.6, bottom, footRadius), 5.2, dims),
    caseProfileStation(bottom + footRadius, 0, 5.3, dims),
    caseProfileStation(bottom + height * 0.36, -0.35, 5.4, dims),
    caseProfileStation(seam - 2.2, -0.22, 5.4, dims),
    caseProfileStation(seam, 0, 5.2, dims),
  ];
  const inner: Station[] = [
    caseProfileStation(floorY, 0, 4.8, dims),
    caseProfileStation(floorY + 1.6, -0.2, 5, dims),
    caseProfileStation(seam, 0, 5, dims),
  ];

  put(group, new Mesh(loft(outer, { cap: "start", skip }), material));
  put(group, new Mesh(loft(inner, { cap: "start", inset: wall, skip }), material));
  // The seam's cut edge, which is what tells you the case is two mouldings.
  put(
    group,
    new Mesh(
      band(
        ringPoints(outer[outer.length - 1] as Station, SEGMENTS, 0),
        ringPoints(inner[inner.length - 1] as Station, SEGMENTS, wall),
      ),
      material,
    ),
  );

  /* ---- the two charging wells ------------------------------------------ */
  const wellWall = 1;
  for (const pitch of [-dims.wells.pitch, dims.wells.pitch]) {
    const opening: Station = {
      y: seam,
      cz: pitch,
      rx: dims.wells.halfX + 0.1,
      rz: dims.wells.halfZ + 0.1,
      exp: 3.4,
    };
    const pocket: Station[] = [
      {
        y: wellFloor,
        cz: pitch,
        rx: dims.wells.halfX - wellWall,
        rz: dims.wells.halfZ - wellWall,
        exp: 3.4,
      },
      {
        y: wellFloor + 2.4,
        cz: pitch,
        rx: dims.wells.halfX - wellWall * 0.6,
        rz: dims.wells.halfZ - wellWall * 0.6,
        exp: 3.4,
      },
      {
        y: seam,
        cz: pitch,
        rx: dims.wells.halfX - wellWall * 0.2,
        rz: dims.wells.halfZ - wellWall * 0.2,
        exp: 3.4,
      },
    ];
    put(group, new Mesh(loft(pocket, { cap: "start" }), material));
    // The mouth's rim: what makes the well read as a pocket in a floor rather
    // than a hole through it.
    put(
      group,
      new Mesh(
        band(
          ringPoints(pocket[pocket.length - 1] as Station, SEGMENTS, 0),
          ringPoints(opening, SEGMENTS, 0),
        ),
        material,
      ),
    );
  }

  /* ---- the port's recess, and the hinge seats -------------------------- */
  const recess = put(
    group,
    mesh(roundedBoxGeometry([3.4, 4.8, 9.4], 0.6, 2), "plasticShell", "#17191c"),
  );
  recess.position.set(dims.port[0] + 0.4, dims.port[1], dims.port[2]);
  const seat = put(
    group,
    mesh(roundedBoxGeometry([4.6, 2.8, dims.case.halfWidth * 1.04], 0.8, 2), "plasticShell", "#2c3035"),
  );
  seat.position.set(dims.hinge.x - 0.8, dims.hinge.y, 0);

  return settle(group, part);
}

export function buildCaseLid(part: Part, device: Device): Group {
  const config = configFor(device);
  const built = new Group();
  if (!config) return built;
  const dims = headsetLayout(config);
  const { seam: bodySeam, top } = dims.case;
  // A hair of clearance on the seam: two mouldings shut on each other need it,
  // and it also stops the lid's cut edge and the body's from being coplanar.
  const seam = bodySeam + 0.12;
  const lidWall = HEADSET_GAPS.wall + 0.1;
  const material = shellMaterial(part, `${config.id}-lid`, 0.07);

  /*
   * The lid is a box with one radiused edge, not a dome. Its walls stand almost
   * straight out of the seam, then a 5 mm roundover turns them over into a
   * broad, flat crown. The old profile scaled both plan axes down towards the
   * top, which turned a 60 x 22 mm lid into a pillow and left the body looking
   * like a crate underneath it.
   */
  const crownRadius = 5;
  const rimTop = top - crownRadius;
  const outer: Station[] = [
    caseProfileStation(seam, 0, 5.2, dims),
    caseProfileStation(seam + 1.6, -0.25, 5.4, dims),
    caseProfileStation(seam + 5.4, -0.25, 5.4, dims),
    caseProfileStation(seam + 9.6, -0.12, 5.4, dims),
    caseProfileStation(seam + 12.6, 0, 5.3, dims),
    caseProfileStation(rimTop - 1.6, 0.06, 5.2, dims),
    caseProfileStation(rimTop, 0, 5.2, dims),
    caseProfileStation(rimTop + 1.0, roundoverInset(rimTop + 1.0, top, crownRadius), 5, dims),
    caseProfileStation(rimTop + 2.0, roundoverInset(rimTop + 2.0, top, crownRadius), 4.9, dims),
    caseProfileStation(rimTop + 3.0, roundoverInset(rimTop + 3.0, top, crownRadius), 4.8, dims),
    caseProfileStation(rimTop + 3.8, roundoverInset(rimTop + 3.8, top, crownRadius), 4.7, dims),
    caseProfileStation(rimTop + 4.4, roundoverInset(rimTop + 4.4, top, crownRadius), 4.6, dims),
    caseProfileStation(rimTop + 4.8, roundoverInset(rimTop + 4.8, top, crownRadius), 4.5, dims),
    caseProfileStation(top, crownRadius, 4.4, dims),
  ];
  const innerTop = top - lidWall - 0.35;
  const inner: Station[] = [
    caseProfileStation(seam, lidWall, 5, dims),
    caseProfileStation(seam + 2.4, lidWall - 0.15, 5.2, dims),
    caseProfileStation(seam + 10, lidWall, 5.2, dims),
    caseProfileStation(innerTop - 3.4, lidWall + 0.1, 5.1, dims),
    caseProfileStation(innerTop - 1.6, lidWall + 0.7, 4.9, dims),
    caseProfileStation(innerTop, lidWall + 1.6, 4.7, dims),
  ];

  put(built, new Mesh(loft(outer, { cap: "end" }), material));
  put(built, new Mesh(loft(inner, { cap: "end", inset: lidWall }), material));
  put(
    built,
    new Mesh(
      band(
        ringPoints(outer[0] as Station, SEGMENTS, 0),
        ringPoints(inner[0] as Station, SEGMENTS, lidWall),
      ),
      material,
    ),
  );

  // The mark inside the lid, which is the one place the product names itself.
  const mark = chipMarkMap({ maker: "AirPods", part: config.chip.name, date: "", extra: "" });
  const stamp = plate(15, 0.3, 4, [0, seam + 15.4, 0], part.material, part.tint, 0.6);
  if (mark) {
    (stamp.material as unknown as { map?: unknown }).map = mark;
  }
  put(built, stamp);

  // The lid's half of the magnet pair. The hinge barrels themselves belong to
  // the hinge part: drawing them here as well gave the shut case two concentric
  // barrels in the same place, which is what sparkled along the back edge.
  const magnet = put(built, mesh(roundedBoxGeometry([5, 2.4, 4.2], 0.4, 2), "metalShell", "#828a93"));
  magnet.position.set(-dims.case.halfDepth + 3.2, seam + 2.4, 0);

  // The moulding is swung about its hinge, so the lid's two states — shut and
  // open — are one geometry and one rotation.
  const pivot = new Group();
  pivot.position.set(dims.lid.pivot[0], dims.lid.pivot[1], 0);
  pivot.rotation.z = dims.lid.angle;
  const offset = new Group();
  offset.position.set(-dims.lid.pivot[0], -dims.lid.pivot[1], 0);
  offset.add(built);
  pivot.add(offset);
  return settle(pivot, part);
}

export function buildCasePairingButton(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const y = dims.case.seam - 6;
  const back = dims.case.halfDepth;

  // The cap: a shallow disc set almost flush with the back wall.
  put(
    group,
    mesh(
      taper([back - 0.4, y, 0], [back + 0.25, y, 0], 3, 3, {
        cap: "both",
        segments: 36,
      }),
      part.material,
      part.tint,
    ),
  );
  // The metal dome that gives it its click, and the switch body behind it.
  put(
    group,
    mesh(taper([back - 1.1, y, 0], [back - 0.3, y, 0], 2.2, 2.2, { cap: "both", segments: 28 }), "steelBrushed"),
  );
  put(
    group,
    mesh(roundedBoxGeometry([2.2, 2.4, 2.4], 0.35, 2), "plasticShell", "#17191c"),
    [back - 2.0, y, 0],
  );
  // The short flex that carries the switch to the case's board.
  put(group, plate(0.25, 3.4, 2.2, [back - 2.2, y - 1.2, 0], "polyimide", undefined, 0.5));
  return settle(group, part);
}

export function buildCaseHinge(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const { x, y, radius, pin } = dims.hinge;
  const span = dims.case.halfWidth * 0.52;

  put(
    group,
    mesh(
      taper([x, y, -span * 1.1], [x, y, span * 1.1], pin, pin, { cap: "both", segments: 24 }),
      "metalShell",
      config.metalTint,
    ),
  );
  for (const side of [-1, 1]) {
    put(
      group,
      mesh(
        taper(
          [x, y, side * span * 0.24],
          [x, y, side * span * 0.52],
          radius,
          radius,
          { cap: "both", segments: 28 },
        ),
        part.material,
        part.tint,
      ),
    );
    // The bracket that braces the barrel against the back wall.
    const bracket = put(group, mesh(slabGeometry(5.4, 1.4, 3.6, 0.6), "metalShell", config.metalTint));
    bracket.position.set(x - 2.6, y - 1.4, side * span * 0.4);
  }
  // The bistable strap: a thin leaf of spring steel bent so that it holds two
  // positions instead of one, which is the click the lid makes.
  const strap = new TubeGeometry(
    new CatmullRomCurve3([
      new Vector3(x - 3.4, y + 3.6, -span * 0.7),
      new Vector3(x - 5.6, y + 1.0, -span * 0.4),
      new Vector3(x - 5.4, y - 1.2, 0),
      new Vector3(x - 5.6, y + 1.0, span * 0.4),
      new Vector3(x - 3.4, y + 3.6, span * 0.7),
    ]),
    48,
    0.55,
    8,
    false,
  );
  put(group, mesh(strap, "steelBrushed"));
  return settle(group, part);
}

export function buildCaseChassis(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const bottom = dims.case.floorY;
  const height = dims.case.wellFloor - bottom;
  const midY = bottom + height / 2;
  const halfWidth = dims.case.interiorZ;

  for (const side of [-1, 1]) {
    const rail = put(group, mesh(slabGeometry(dims.case.interiorX * 2 - 1.6, height * 0.82, 1.6, 0.5), part.material, part.tint));
    rail.position.set(0, midY, side * (halfWidth - 1.2));
  }
  const floor = put(group, mesh(slabGeometry(dims.case.interiorX * 2 - 1.6, 0.9, halfWidth * 2 - 1.4, 1.4), part.material, part.tint));
  floor.position.set(0, bottom + 0.6, 0);
  // The shield between the coil and the radio, which is the reason a charger in
  // the floor does not deafen the Find My link above it.
  const shield = put(group, mesh(slabGeometry(dims.case.interiorX * 2 - 2.6, 0.4, halfWidth * 1.6, 1.2), "metalShell", config.metalTint));
  shield.position.set(0, dims.layers.coil + 1.5, 0);
  for (const pitch of [-dims.wells.pitch, dims.wells.pitch]) {
    const post = put(group, mesh(slabGeometry(1.8, height * 0.9, 1.8, 0.4), part.material, part.tint));
    post.position.set(0, midY, pitch);
  }
  return settle(group, part);
}

export function buildCasePcb(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const shape = part.shape;
  if (shape.kind !== "board") return settle(group, part);
  const { length, thickness, width, variant, mask, placements } = shape;
  const halfLength = length / 2;

  // The board is shaped around the supports under the wells: notched at both
  // ends, so it fits between them and still reaches both pogo flexes.
  const outline: Array<[number, number]> = [
    [-halfLength, -width / 2],
    [halfLength - 4, -width / 2],
    [halfLength, -width / 2 + 4],
    [halfLength, -8],
    [halfLength - 3, -6],
    [halfLength - 3, 6],
    [halfLength, 8],
    [halfLength, width / 2 - 4],
    [halfLength - 4, width / 2],
    [-halfLength, width / 2],
  ];
  const board = shapeFromPoints(outline);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const hole = new Path();
      hole.absarc(sx * (halfLength - 2.2), sz * (width / 2 - 5), 1.1, 0, Math.PI * 2, true);
      board.holes.push(hole);
    }
  }

  const plan = pcbPlan({
    variant,
    length,
    width,
    mask: mask ?? "#1d3a2c",
    fingers: 0,
    tongueWidth: width,
    layers: shape.layers ?? 4,
    placements: placements ?? [],
  });
  const geometry = extrudeFlat(board, thickness);
  planarUV(geometry, plan.scale, PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT, 2);
  const maps = pcbMaps(plan);
  const boardMesh = mesh(
    geometry,
    "solderMask",
    mask,
    maps
      ? { map: maps.map, roughnessMap: maps.roughnessMap, normalMap: maps.normalMap, normalScale: 0.7 }
      : undefined,
  );
  put(group, boardMesh, [0, dims.layers.pcb, 0]);

  // The packages, standing on the pads the board's own drawing routed for them.
  for (const placement of placements ?? []) {
    if (placement.role === "cap" || placement.role === "resistor") continue;
    put(
      group,
      plate(
        placement.length + 0.5,
        0.16,
        placement.width + 0.5,
        [placement.x, dims.layers.pcb + thickness / 2 + 0.08, placement.z],
        "gold",
        undefined,
        0.3,
      ),
    );
    const body = put(group, mesh(roundedBoxGeometry([placement.length - 0.6, 0.9, placement.width - 0.6], 0.12, 2), "epoxy"));
    body.position.set(placement.x, dims.layers.pcb + thickness / 2 + 0.6, placement.z);
  }
  // The row of test pads a factory probes before the case is ever closed.
  for (let i = 0; i < 6; i += 1) {
    put(
      group,
      plate(1.2, 0.12, 1.2, [-halfLength + 3 + i * 1.6, dims.layers.pcb + thickness / 2 + 0.06, -width / 2 + 3.6], "gold", undefined, 0.2),
    );
  }
  return settle(group, part);
}

export function buildCaseBattery(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const thickness = dims.layers.cellThickness;
  const pitches = config.case.cells === 2 ? [-dims.layers.cellZ, dims.layers.cellZ] : [0];
  const pouchWidth = config.case.cells === 2 ? 14 : 24;

  for (const pitch of pitches) {
    const cell = put(group, mesh(roundedBoxGeometry([13, thickness, pouchWidth], 0.5, 3), part.material, part.tint));
    cell.position.set(0, dims.layers.cell, pitch);
    // The seam around the pouch's edge, where the foil is folded and sealed.
    const seam = put(group, mesh(roundedBoxGeometry([13.6, thickness * 0.45, pouchWidth + 0.6], 0.4, 2), part.material, part.tint));
    seam.position.set(0, dims.layers.cell, pitch);
    for (const sign of [-1, 1]) {
      put(group, plate(1.6, 0.3, 3.2, [sign * 6.9, dims.layers.cell, pitch], "gold", undefined, 0.3));
    }
    // The protection board on one cell, with its thermistor.
    if (pitch >= 0) {
      put(
        group,
        plate(4.4, 0.5, 3, [0, dims.layers.cell + thickness / 2 + 0.3, pitch + pouchWidth / 2 - 2], "solderMask", config.pcbTint),
      );
    }
  }
  return settle(group, part);
}

export function buildWirelessCoil(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const y = dims.layers.coil;

  // An oval winding: the case is a third as deep as it is wide, and a round
  // coil simply does not fit in it. The turns are spaced by a hair more than
  // the wire is thick, so the windings read as separate turns instead of one
  // solid copper plate.
  const turns = 10;
  const steps = turns * 24;
  const points: Vector3[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    points.push(
      new Vector3(
        Math.cos(angle) * budLerp(3.0, 8.0, t),
        y + 0.28,
        Math.sin(angle) * budLerp(5.6, 15.6, t),
      ),
    );
  }
  put(
    group,
    mesh(new TubeGeometry(new CatmullRomCurve3(points), steps, 0.22, 8, false), part.material),
  );
  // The ferrite plate behind the winding, and the receiver board beside it.
  const ferrite = put(
    group,
    mesh(roundedBoxGeometry([16.4, 0.7, 32], 2.4, 4), "ceramic", "#4c4a46"),
  );
  ferrite.position.set(0, y - 0.28, 0);
  put(group, plate(6, 0.8, 11, [0, y + 0.2, 19.6], "solderMask", config.pcbTint, 1.2));
  // The two tails that leave the winding for the receiver.
  for (const x of [-8.1, 8.1]) {
    put(
      group,
      mesh(
        taper([x, y + 0.28, 0], [x * 0.3, y + 0.1, 19.4], 0.22, 0.22, {
          cap: "none",
          segments: 10,
        }),
        part.material,
      ),
    );
  }
  return settle(group, part);
}

export function buildCoilMagnets(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const y = dims.layers.coil + 0.4;

  // Four magnets around the coil, so that a charger is pulled into line evenly
  // instead of having to be placed on the case.
  for (const [ax, az] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as Array<[number, number]>) {
    const magnet = put(group, mesh(roundedBoxGeometry([3.6, 1.6, 5.4], 0.3, 2), part.material, part.tint));
    magnet.position.set(ax * 9, y, az * 19);
    magnet.rotation.y = Math.atan2(ax, az);
  }
  // The case-side half of the lid's own pair, in the front lip.
  const lip = put(group, mesh(roundedBoxGeometry([4.6, 2.2, 4], 0.3, 2), part.material, part.tint));
  lip.position.set(-dims.case.halfDepth + 3, dims.case.seam + 1.2, 0);
  return settle(group, part);
}

export function buildPort(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const at = dims.port;

  // The receptacle's own shell, drawn by the shared Type-C builder.
  const shell = buildPartShape(part.shape, part.material, part.tint);
  put(group, shell, at);
  put(group, plate(6.4, 0.9, 5.6, [at[0] + 0.6, at[1], at[2]], "contactBlock"));
  for (let i = 0; i < 6; i += 1) {
    put(group, plate(1.2, 0.12, 0.5, [at[0] - 2 + i * 1.1, at[1] + 0.5, at[2]], "gold", undefined, 0.1));
  }
  // The flex it sits on, which is what absorbs a cable being wrenched out.
  const flex = put(group, plate(14, 0.25, 7, [at[0] + 11, at[1] + 0.2, at[2]], "polyimide", undefined, 1.2));
  flex.rotation.z = 0.12;
  const bracket = put(group, mesh(roundedBoxGeometry([3, 4.4, 9.6], 0.5, 2), "metalShell", config.metalTint));
  bracket.position.set(at[0] - 1.4, at[1] + 1.6, at[2]);
  return settle(group, part);
}

export function buildCaseLed(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const at = dims.led;

  // The emitter on the board, and the moulded pipe that carries its light
  // forward to the window in the front wall.
  const die = buildPartShape({ kind: "chip", size: [1.6, 0.7, 1.2], legs: "none", lens: true }, "ledLens", part.tint);
  put(group, die, [at[0] + 7, dims.layers.pcb + 1.1, at[2]]);
  const pipe = buildPartShape({ kind: "lightPipe", size: [12, 2.2, 3.4], bend: 1.6 }, part.material, part.tint);
  put(group, pipe, [at[0] + 3.4, at[1], at[2]]);
  const flex = put(group, plate(10, 0.2, 4.4, [at[0] + 10, at[1] + 0.4, at[2]], "polyimide", undefined, 1));
  flex.rotation.z = 0.08;
  return settle(group, part);
}

export function buildCaseSpeaker(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const at = dims.speaker;

  // A small driver lying flat: back can, magnet, diaphragm and grille.
  put(
    group,
    mesh(taper([at[0], at[1] - 1.6, at[2]], [at[0], at[1] + 1.6, at[2]], 5.4, 5.4, { cap: "both", segments: 32 }), part.material, part.tint),
  );
  put(group, mesh(taper([at[0], at[1] - 0.4, at[2]], [at[0], at[1] + 0.8, at[2]], 3.2, 3.2, { cap: "both", segments: 24 }), "epoxy"));
  const dome = new SphereGeometry(4.6, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, 0.35, 1);
  put(group, new Mesh(dome, createMaterial("polyimide", "#c9d1d8")), [at[0], at[1] + 1.4, at[2]]);
  put(group, plate(10.4, 0.3, 10.4, [at[0], at[1] + 2.4, at[2]], "metalShell", config.metalTint, 3));
  return settle(group, part);
}

export function buildLanyard(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const at = dims.lanyard;

  const eye = buildPartShape(part.shape, part.material, part.tint);
  // The eye's plane is the case's side wall, so it turns to face outwards.
  eye.rotation.x = Math.PI / 2;
  put(group, eye, [at[0], at[1], at[2] - 2.2]);
  // The tail: from the eye, in through the wall, to the pad around the port.
  put(
    group,
    mesh(
      taper(
        [at[0] + 1.6, at[1], at[2] - 4.6],
        [-dims.case.halfDepth + 5.4, dims.case.seam - 6.0, 8.0],
        1.5,
        1.1,
        { cap: "both", segments: 14, exp0: 3, exp1: 3 },
      ),
      part.material,
      part.tint,
    ),
  );
  return settle(group, part);
}

export function buildCaseContacts(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = headsetLayout(config);
  const floor = dims.wells.floor;

  for (const pitch of [-dims.wells.pitch, dims.wells.pitch]) {
    for (const offset of [-1.8, 1.8]) {
      const x = dims.bud.x + offset;
      // The plunger, the spring behind it that takes up the play between a
      // moulding and a bud, and the barrel it rides in.
      put(group, mesh(taper([x, floor + 0.4, pitch], [x, floor + 1.7, pitch], 0.55, 0.55, { cap: "both", segments: 16 }), part.material));
      const spring = buildPartShape({ kind: "spring", radius: 0.75, height: 1.2, wire: 0.16, coils: 5, axis: "y" }, "steelBrushed");
      put(group, spring, [x, floor + 0.9, pitch]);
      put(group, mesh(taper([x, floor + 0.15, pitch], [x, floor + 2.5, pitch], 0.42, 0.42, { cap: "none", segments: 12 }), part.material));
    }
    // The flex the pins sit on, running out of the well towards the board.
    put(group, plate(9, 0.25, 5.4, [dims.bud.x, floor + 0.12, pitch], "polyimide", undefined, 1.2));
    put(group, plate(5, 0.2, 2, [dims.bud.x, floor + 0.3, pitch - dims.wells.halfZ + 1.4], "gold", undefined, 0.4));
  }
  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  Dispatch                                                                  */
/* -------------------------------------------------------------------------- */

export const HEADSET_BUILDERS: Record<string, (part: Part, device: Device) => Group> = {
  "bud-shell": buildBudShell,
  "bud-chassis": buildBudChassis,
  "bud-flex": buildBudFlex,
  "bud-mics": buildBudMics,
  "bud-touch-sensor": buildBudTouchSensor,
  "bud-skin-sensor": buildBudSkinSensor,
  "bud-heart-rate": buildBudHeartRate,
  "bud-accelerometers": buildBudAccelerometers,
  "bud-sip": buildBudSip,
  "bud-battery": buildBudBattery,
  "bud-antenna": buildBudAntenna,
  "left-ear-tip": buildEarTip,
  "right-ear-tip": buildEarTip,
  "left-nozzle-mesh": buildNozzleMesh,
  "right-nozzle-mesh": buildNozzleMesh,
  "left-driver": buildDriver,
  "right-driver": buildDriver,
  "case-lid": buildCaseLid,
  "case-body": buildCaseBody,
  "case-hinge": buildCaseHinge,
  "case-pairing-button": buildCasePairingButton,
  "case-chassis": buildCaseChassis,
  "case-pcb": buildCasePcb,
  "case-battery": buildCaseBattery,
  "wireless-coil": buildWirelessCoil,
  "coil-magnets": buildCoilMagnets,
  "case-contacts": buildCaseContacts,
  "case-speaker": buildCaseSpeaker,
  "case-led": buildCaseLed,
  "case-lanyard": buildLanyard,
  "usb-c-port": buildPort,
  "lightning-port": buildPort,
};
