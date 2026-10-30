import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Shape,
  TorusGeometry,
  Vector2,
} from "three";
import { createMaterial, type MaterialId } from "@/lib/materials";
import type { Device, Part } from "@/lib/devices";
import {
  cylinderGeometry,
  extrudeFlat,
  roundedBoxGeometry,
  roundedRectPoints,
  shapeFromPoints,
} from "./build-part";
import { watchFaceMap } from "./watch-face";

/* -------------------------------------------------------------------------- */
/*  Samsung Galaxy Watch 8                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The watch is drawn in device millimetres with the dial facing +Y: X across the
 * wrist, Z along the strap, Y out of the screen. That is the same convention as
 * every other device in the library, and it is why the explode is a stack along
 * one axis — a watch is a sandwich, not a clamshell.
 *
 * Published numbers: 43.7 × 46.0 × 8.6 mm, 34 g, a 1.47-inch 480 × 480 AMOLED,
 * a 435 mAh cell. Samsung does not publish the inside, so the layer heights are
 * derived from those totals and from the parts themselves: a pouch cell that
 * size, a board with an Exynos W1000 on it, and a sensor stack deep enough to
 * reach the skin.
 */
const W = 43.7;
/** The case is the full published length; the Dynamic Lug band plugs into it. */
const L = 46.0;
const CORNER = 12.5;
const RIM = 2.5;
const FLOOR = -3.1;
const OPENING = 19.2;
const TAU = Math.PI * 2;

type Vec3 = [number, number, number];

/* ---- small geometry helpers ---------------------------------------------- */

function circlePoints(radius: number, count = 64): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * TAU;
    out.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return out;
}

function squircleShape(
  width: number,
  length: number,
  corner: number,
  hole?: number,
): Shape {
  const outline = shapeFromPoints(roundedRectPoints(width, length, corner, 8));
  if (hole) {
    outline.holes.push(shapeFromPoints(circlePoints(hole), true));
  }
  return outline;
}

function squirclePlate(
  width: number,
  length: number,
  corner: number,
  thickness: number,
  hole?: number,
): BufferGeometry {
  return extrudeFlat(squircleShape(width, length, corner, hole), thickness);
}

function disc(radius: number, height: number, segments = 64): BufferGeometry {
  return cylinderGeometry(radius, height, segments);
}

function ring(
  outer: Array<[number, number]>,
  inner: Array<[number, number]>,
  thickness: number,
): BufferGeometry {
  const shape = shapeFromPoints(outer);
  shape.holes.push(shapeFromPoints(inner, true));
  return extrudeFlat(shape, thickness);
}

/**
 * The sloping top shoulder: from the full case outline at the wall's top up to
 * a circular lip around the crystal. This broad, bright surface is what makes
 * the case read as a machined cushion instead of a flat plate with a hole.
 */
function shoulderRing(
  innerRadius: number,
  outerY: number,
  innerY: number,
  outerScale = 1,
): BufferGeometry {
  const outer = roundedRectPoints(W * outerScale, L * outerScale, CORNER * outerScale, 15);
  const positions: number[] = [];
  const index: number[] = [];
  for (const [ox, oz] of outer) {
    const angle = Math.atan2(oz, ox);
    positions.push(ox, outerY, oz);
    positions.push(Math.cos(angle) * innerRadius, innerY, Math.sin(angle) * innerRadius);
  }
  for (let i = 0; i < outer.length; i += 1) {
    const j = (i + 1) % outer.length;
    const a = i * 2;
    const b = a + 1;
    const c = j * 2;
    const d = c + 1;
    index.push(a, b, d, a, d, c);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A strip of surface between two rounded-rect plans at different heights, used
 * for the case's bottom taper.
 */
function chamferLoft(
  width: number,
  length: number,
  corner: number,
  fromY: number,
  fromScale: number,
  toY: number,
  toScale: number,
): BufferGeometry {
  const bottom = roundedRectPoints(width * fromScale, length * fromScale, corner * fromScale, 8);
  const top = roundedRectPoints(width * toScale, length * toScale, corner * toScale, 8);
  const positions: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < bottom.length; i += 1) {
    positions.push(bottom[i][0], fromY, bottom[i][1]);
    positions.push(top[i][0], toY, top[i][1]);
  }
  for (let i = 0; i < bottom.length; i += 1) {
    const j = (i + 1) % bottom.length;
    const a = i * 2;
    const b = a + 1;
    const c = j * 2;
    const d = c + 1;
    index.push(a, b, d, a, d, c);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Extrude a profile drawn in (x, y) along Z, centred on the part's origin. */
function extrudeXY(shape: Shape, depth: number): BufferGeometry {
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 6,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function surfaces() {
  const cache = new Map<string, MeshPhysicalMaterial>();
  return (id: MaterialId, tint?: string): MeshPhysicalMaterial => {
    const key = `${id}:${tint ?? ""}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const material = createMaterial(id, tint);
    material.side = 2;
    cache.set(key, material);
    return material;
  };
}

/**
 * Bead-blasted aluminium for the watch case. The phone metals are mirror-bright
 * because a phone is; a watch case is satin, and a mirror finish here picks up
 * the stage's blue rim light until the whole watch reads navy.
 */
function watchMetal(tint = "#25272b"): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({
    color: tint,
    metalness: 0.55,
    roughness: 0.5,
    envMapIntensity: 0.55,
  });
  material.side = 2;
  return material;
}

/** Matte silicone, for a band that is rubber rather than painted plastic. */
function watchRubber(tint = "#17181b"): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({
    color: tint,
    metalness: 0,
    roughness: 0.9,
    clearcoat: 0.02,
    sheen: 0.08,
    sheenRoughness: 0.9,
  });
  material.side = 2;
  return material;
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

/* -------------------------------------------------------------------------- */
/*  Band                                                                      */
/* -------------------------------------------------------------------------- */

interface Station {
  z: number;
  y: number;
  halfWidth: number;
  halfThickness: number;
  tilt: number;
}

/**
 * The band's centreline. It leaves the lug with a slightly thicker end piece
 * and curves down towards the wrist, dropping 10.5 mm over 58 mm — enough wrap
 * that the band reads as rubber with a memory rather than a flat stick.
 *
 * The long (12 o'clock) half finishes in a rounded tip; the short half ends
 * square because the buckle is pinned over it.
 */
function bandStations(side: -1 | 1): Station[] {
  const count = 22;
  const start = 24.2;
  const reach = 56;
  const drop = 18;
  const stations: Station[] = [];
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const z = side * (start + reach * t);
    // A wrist-sized arc, not a flat tail: the band drops 18 mm over its 58 mm
    // length, which is what makes it read as rubber with a memory.
    const y = -drop * t * t;
    const halfWidth = 10 - 1.5 * t;
    const halfThickness = 1.6 - 0.3 * t;
    // dy/dx of the centreline, signed for the side, so each section stays
    // square to the band.
    const tilt = Math.atan((2 * drop * t) / (reach * side));
    stations.push({ z, y, halfWidth, halfThickness, tilt });
  }

  if (side === -1) {
    const last = stations[stations.length - 1];
    const tip: Array<[number, number, number]> = [
      [1.2, 0.74, 0.74],
      [2.2, 0.5, 0.56],
      [3.0, 0.2, 0.34],
    ];
    for (const [dz, widthFactor, thicknessFactor] of tip) {
      stations.push({
        z: last.z - dz,
        y: last.y - 0.1 * dz * dz,
        halfWidth: last.halfWidth * widthFactor,
        halfThickness: last.halfThickness * thicknessFactor,
        tilt: last.tilt,
      });
    }
  }

  return stations;
}

function bandGeometry(stations: Station[]): BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  let ringSize = 0;

  for (const station of stations) {
    // A rounded rectangle in real millimetres: a flat top, flat underside and
    // a generous rolled edge. That is the section of a moulded Sport Band.
    const section = roundedRectPoints(
      station.halfWidth * 2,
      station.halfThickness * 2,
      Math.min(1.2, station.halfThickness * 0.8),
      8,
    );
    ringSize = section.length;
    const cos = Math.cos(station.tilt);
    const sin = Math.sin(station.tilt);
    for (const [px, py] of section) {
      positions.push(px, station.y + py * cos, station.z + py * sin);
    }
  }

  for (let s = 0; s < stations.length - 1; s += 1) {
    for (let i = 0; i < ringSize; i += 1) {
      const next = (i + 1) % ringSize;
      const a = s * ringSize + i;
      const b = s * ringSize + next;
      const c = (s + 1) * ringSize + next;
      const d = (s + 1) * ringSize + i;
      index.push(a, b, c, a, c, d);
    }
  }

  // Caps: a fan around each end's centre, so the band is a closed solid.
  for (const end of [0, stations.length - 1]) {
    const station = stations[end];
    const base = end * ringSize;
    const centre = positions.length / 3;
    positions.push(0, station.y, station.z);
    for (let i = 0; i < ringSize; i += 1) {
      const next = (i + 1) % ringSize;
      if (end === 0) index.push(centre, base + next, base + i);
      else index.push(centre, base + i, base + next);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}

export function buildWatchStrap(part: Part): Group {
  const side: -1 | 1 = part.id.endsWith("upper") ? -1 : 1;
  const group = new Group();
  const mat = surfaces();
  const stations = bandStations(side);
  const rubber = watchRubber();
  const trim = watchRubber("#131417");
  const dark = mat("plasticShell", "#060708");

  add(group, bandGeometry(stations), rubber);

  /*
   * The Dynamic Lug end. There is no spring bar and no lug sticking out of the
   * case: the band finishes in a rigid connector that slides into the case's
   * channel, and the release button faces the wrist. This block is what you see
   * where a conventional watch would show a lug.
   */
  const collar: Station[] = [
    { z: side * 19.0, y: 0, halfWidth: 10.3, halfThickness: 2.0, tilt: 0 },
    { z: side * 22.0, y: 0, halfWidth: 10.3, halfThickness: 2.0, tilt: 0 },
    { z: side * 24.0, y: 0, halfWidth: 10.2, halfThickness: 1.85, tilt: 0 },
    { z: side * 25.8, y: 0, halfWidth: 10.0, halfThickness: 1.6, tilt: 0 },
  ];
  add(group, bandGeometry(collar), trim);
  add(group, roundedBoxGeometry([7.0, 0.6, 2.4], 0.3, 3), dark, [0, -2.1, side * 23.6]);

  // The punched holes on the long half: oblong, not round, and dark enough to
  // read as a way through the rubber rather than a printed dot.
  if (side === -1) {
    for (let i = 0; i < 5; i += 1) {
      const station = stations[13 + i * 2];
      const lift = station.halfThickness + 0.015;
      const slot = add(
        group,
        roundedBoxGeometry([2.0, 0.1, 4.6], 0.9, 2),
        dark,
        [
          0,
          station.y + lift * Math.cos(station.tilt),
          station.z + lift * Math.sin(station.tilt),
        ],
      );
      slot.rotation.x = station.tilt;
    }
  }

  // The floating keeper that holds the tail down, on the short half just
  // behind the buckle.
  if (side === 1) {
    const station = stations[18];
    const outer = shapeFromPoints(
      roundedRectPoints(station.halfWidth * 2 + 1.6, station.halfThickness * 2 + 1.8, 1.2, 5),
    );
    outer.holes.push(
      shapeFromPoints(
        roundedRectPoints(station.halfWidth * 2 + 0.2, station.halfThickness * 2 + 0.4, 0.9, 5),
        true,
      ),
    );
    const keeper = add(group, extrudeXY(outer, 4.2), trim, [0, station.y, station.z]);
    keeper.rotation.x = station.tilt;
  }

  return settle(group, part);
}

export function buildWatchBuckle(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const frameMat = mat("anodizedAluminium", "#2c2e33");
  const steel = mat("steelBrushed", "#7e8288");

  /*
   * A pin buckle, drawn flat and then laid on the band's end at the band's own
   * angle. The frame is a stamped plate with a bevel, not bent wire: that flat, 
   * slightly softened rectangle is the shape you see on the real Sport Band.
   */
  const buckle = new Group();

  const outline = shapeFromPoints(roundedRectPoints(18.5, 13, 3, 8));
  outline.holes.push(shapeFromPoints(roundedRectPoints(14, 8, 2.2, 6), true));
  const frame = new ExtrudeGeometry(outline, {
    depth: 1.1,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.14,
    bevelSegments: 2,
    curveSegments: 4,
  });
  frame.translate(0, 0, -0.55);
  frame.rotateX(-Math.PI / 2);
  add(buckle, frame, frameMat);

  // The hinge bar sits in the band's end, and the tang crosses the opening.
  add(buckle, cylinderGeometry(0.42, 17, 24, 0, "x"), steel, [0, -0.2, -6.2]);
  const tang = add(buckle, roundedBoxGeometry([0.7, 0.7, 8.2], 0.3, 2), steel, [0, -0.4, -1.5]);
  tang.rotation.x = 0.06;
  add(buckle, cylinderGeometry(0.34, 1.2, 12, 0, "z"), steel, [0, -0.72, 3.2]);

  buckle.position.set(0, -15.6, 79.5);
  buckle.rotation.x = 0.56;
  group.add(buckle);

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  Face                                                                      */
/* -------------------------------------------------------------------------- */

export function buildWatchCrystal(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const glass = mat("sapphireGlass");

  /*
   * One lathed crystal: a flat top, a 2.5D roll and a short vertical edge. The
   * previous stack of discs put two tinted layers and two shadow casters over
   * the dial, which is why the face read as a black hole; one surface is both
   * physically right and actually clear.
   */
  const profile = [
    new Vector2(0, 4.08),
    new Vector2(17.3, 4.04),
    new Vector2(18.5, 3.94),
    new Vector2(19.0, 3.78),
    new Vector2(19.3, 3.58),
    new Vector2(19.35, 3.2),
    new Vector2(19.25, 3.02),
    new Vector2(18.7, 2.96),
  ];
  const mesh = add(group, new LatheGeometry(profile, 96), glass);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  return settle(group, part);
}

export function buildWatchDisplay(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const ink = mat("plasticShell", "#07080a");

  add(group, disc(18.6, 0.5), ink, [0, 2.54, 0]);

  /*
   * The face is Samsung's own analog watch face — the one the Watch 8 ships
   * with — drawn into a canvas: four batons, heart rate on the left, day and
   * date on the right, steps at the bottom. The hands are separate meshes on
   * top, so the dial is a lit surface and the hands catch the scene light.
   */
  const map = watchFaceMap();
  const faceMaterial = new MeshStandardMaterial({
    color: map ? "#ffffff" : "#0a0b0d",
    map: map ?? null,
    emissive: map ? "#ffffff" : "#000000",
    emissiveMap: map ?? null,
    emissiveIntensity: map ? 0.95 : 0,
    roughness: 0.46,
    metalness: 0,
    // A screen is self-lit; tone mapping would grey the white complications.
    toneMapped: false,
  });
  const face = new Mesh(new CircleGeometry(18.15, 96), faceMaterial);
  face.geometry.rotateX(-Math.PI / 2);
  face.position.y = 2.82;
  group.add(face);

  const white = new MeshPhysicalMaterial({
    color: "#eef0f2",
    roughness: 0.38,
    metalness: 0.02,
  });
  const orange = new MeshPhysicalMaterial({
    color: "#ff6a2c",
    emissive: "#ff4a10",
    emissiveIntensity: 0.3,
    roughness: 0.4,
    metalness: 0.02,
  });

  /** A hand pointing at twelve, pivoted at the dial's centre. */
  const hand = (
    length: number,
    width: number,
    angle: number,
    material: MeshPhysicalMaterial,
    y: number,
  ): Mesh => {
    const geometry = roundedBoxGeometry([width, 0.045, length], width * 0.42, 2);
    geometry.translate(0, 0, -length / 2);
    const mesh = new Mesh(geometry, material);
    mesh.position.y = y;
    mesh.rotation.y = angle;
    group.add(mesh);
    return mesh;
  };

  // Ten past ten: the hour hand at ten, the minute at two.
  hand(10.1, 2.15, Math.PI / 3, white, 2.87);
  hand(14.8, 1.4, -Math.PI / 3, white, 2.878);

  /*
   * The seconds hand, a group of its own because it carries a diamond near its
   * tip and a tail past the pivot — the detail that makes the face recognisably
   * a Watch 8 face and not a generic analog dial.
   */
  const seconds = new Group();
  seconds.position.y = 2.898;
  seconds.rotation.y = Math.PI;
  const needle = roundedBoxGeometry([0.4, 0.04, 15.6], 0.17, 2);
  needle.translate(0, 0, -7.8);
  seconds.add(new Mesh(needle, orange));
  const diamond = new Mesh(roundedBoxGeometry([1.15, 0.05, 1.15], 0.06, 2), orange);
  diamond.position.z = -13.0;
  diamond.rotation.y = Math.PI / 4;
  diamond.position.y = 0.01;
  seconds.add(diamond);
  const tail = roundedBoxGeometry([0.5, 0.04, 4.2], 0.19, 2);
  tail.translate(0, 0, 2.1);
  seconds.add(new Mesh(tail, orange));
  group.add(seconds);

  add(group, disc(0.9, 0.05, 28), white, [0, 2.885, 0]);
  add(group, disc(0.4, 0.03, 24), orange, [0, 2.91, 0]);

  // The flex that folds down behind the panel to the board.
  add(group, roundedBoxGeometry([7, 0.12, 8], 0.2, 2), mat("polyimide"), [0, 2.45, -13.5]);

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  Inside                                                                    */
/* -------------------------------------------------------------------------- */

export function buildWatchBoard(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const mask = mat("solderMask", "#14372a");
  const can = mat("steelBrushed", "#9aa0a6");
  const epoxy = mat("plasticShell", "#111316");
  const gold = mat("gold");

  add(group, squirclePlate(30, 26, 7, 0.7), mask, [0, 1.5, 0]);

  // Exynos W1000 and its memory package, under the two shield cans.
  add(group, roundedBoxGeometry([8.5, 0.5, 8.5], 0.12, 2), epoxy, [0, 2.1, 2]);
  add(group, roundedBoxGeometry([6.2, 0.42, 5.6], 0.1, 2), epoxy, [-0.6, 2.06, -5.8]);
  add(group, roundedBoxGeometry([4.6, 0.36, 4.2], 0.1, 2), epoxy, [7.4, 2.03, -8.6]);
  add(group, roundedBoxGeometry([11, 0.5, 7], 0.18, 2), can, [-8.4, 2.1, -7]);
  add(group, roundedBoxGeometry([7, 0.46, 5], 0.16, 2), can, [9, 2.08, 7]);
  add(group, roundedBoxGeometry([6, 0.46, 2.4], 0.16, 2), can, [0, 2.08, 11]);

  // Passives, in two loose rows: enough to read as a populated board.
  for (let i = 0; i < 8; i += 1) {
    const x = -12 + (i % 4) * 3.4;
    const z = i < 4 ? 9.5 : 5.6;
    add(group, roundedBoxGeometry([1.6, 0.28, 0.9], 0.06, 1), gold, [x, 2.04, z]);
  }

  // Connectors along the edge, and the flex to the display.
  add(group, roundedBoxGeometry([5, 0.4, 1.4], 0.1, 2), mat("contactBlock", "#d9d5cb"), [8.5, 2.0, -12]);
  add(group, roundedBoxGeometry([4, 0.4, 1.4], 0.1, 2), mat("contactBlock", "#d9d5cb"), [-9, 2.0, 12]);
  add(group, roundedBoxGeometry([8, 0.12, 6], 0.2, 2), mat("polyimide"), [0, 1.94, -14]);

  // Screw bosses, so the board reads as mounted rather than floating.
  for (const x of [-12.5, 12.5]) {
    for (const z of [-9.5, 9.5]) {
      add(group, cylinderGeometry(1.1, 0.35, 20), can, [x, 2.0, z]);
    }
  }

  return settle(group, part);
}

export function buildWatchBattery(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const foil = mat("pouchCell", "#70757c");
  const tape = mat("rubber", "#0c0d0e");
  const copper = mat("copper");

  add(group, roundedBoxGeometry([27, 3.4, 22], 1.1, 5), foil, [0, -0.85, 1]);
  // The folded seam around the edge, and the tape that doubles as a pull tab.
  add(group, roundedBoxGeometry([25.4, 0.16, 20.4], 0.08, 2), mat("pouchCell", "#5b6067"), [0, 0.9, 1]);
  add(group, roundedBoxGeometry([6, 0.12, 22.4], 0.05, 2), tape, [8, 0.92, 1]);

  // Tabs out of the top edge, to the protection circuit.
  add(group, roundedBoxGeometry([3, 0.12, 5], 0.04, 2), copper, [-9, 0.94, -8]);
  add(group, roundedBoxGeometry([3, 0.12, 5], 0.04, 2), copper, [9, 0.94, -8]);
  add(group, roundedBoxGeometry([8, 0.5, 4], 0.15, 2), mat("solderMask", "#163a2a"), [0, 0.9, -8]);

  return settle(group, part);
}

export function buildWatchSensor(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const board = mat("solderMask", "#14372a");
  const plastic = mat("plasticShell", "#0f1114");
  const steel = mat("steelBrushed", "#969ba2");
  const lens = mat("sapphireGlass");
  const green = mat("ledLens", "#79f0b4");
  const red = mat("ledLens", "#ff5a5a");
  const infrared = mat("ledLens", "#6b3f52");

  // From the battery down: a flex board, a spacer, the optics, a window.
  add(group, disc(11.6, 0.35), board, [0, -2.95, 1]);
  const ringSpacer = new TorusGeometry(10.6, 0.5, 8, 48);
  ringSpacer.rotateX(Math.PI / 2);
  add(group, ringSpacer, plastic, [0, -3.3, 1]);
  add(group, disc(10.4, 0.35), plastic, [0, -3.35, 1]);

  add(group, disc(6.4, 0.45), lens, [0, -3.64, 1]);
  add(group, disc(6.5, 0.12), plastic, [0, -3.88, 1]);

  // Three optical channels and the photodiodes between them.
  const sources: Array<[number, number, string, MeshPhysicalMaterial]> = [
    [-4.3, -4.5, "g", green],
    [4.3, -4.5, "r", red],
    [0, 4.6, "ir", infrared],
  ];
  for (const [x, z, , material] of sources) {
    add(group, disc(1.15, 0.28, 20), material, [x, -3.79, 1 + z]);
  }
  add(group, disc(1.9, 0.2, 24), plastic, [0, -3.82, -1.9]);
  add(group, disc(1.9, 0.2, 24), plastic, [0, -3.82, 3.9]);

  // The ECG electrode ring and the two BIA pads.
  const electrode = new TorusGeometry(11.9, 0.42, 8, 64);
  electrode.rotateX(Math.PI / 2);
  add(group, electrode, steel, [0, -4.0, 1]);
  for (const x of [-8.6, 8.6]) {
    add(group, disc(2.3, 0.2, 28), mat("steelBrushed", "#6f7378"), [x, -4.28, 1]);
  }

  return settle(group, part);
}

export function buildWatchCoil(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const copper = mat("copper");
  const ferrite = mat("ceramic", "#2f3033");
  const magnet = mat("neodymium");

  // Sits in the 0.4 mm between the battery's underside and the back cover.
  add(group, disc(15.2, 0.22), ferrite, [0, -2.78, 1]);
  for (let i = 0; i < 5; i += 1) {
    const coil = new TorusGeometry(13.1 + i * 0.62, 0.22, 6, 72);
    coil.rotateX(Math.PI / 2);
    add(group, coil, copper, [0, -3.02, 1]);
  }
  // The alignment magnet ring sits outside the winding.
  const mag = new TorusGeometry(16.1, 0.36, 8, 64);
  mag.rotateX(Math.PI / 2);
  add(group, mag, magnet, [0, -3.12, 1]);

  // Leads to the charging circuit.
  add(group, roundedBoxGeometry([4, 0.1, 0.55], 0.04, 2), copper, [4.8, -3.0, -10.4]);
  add(group, roundedBoxGeometry([4, 0.1, 0.55], 0.04, 2), copper, [8.4, -3.0, -9.2]);

  return settle(group, part);
}

export function buildWatchBack(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const plastic = mat("plasticShell", "#111318");
  const groove = mat("plasticShell", "#08090b");
  const metal = mat("steelBrushed", "#4f5358");
  const window = mat("sensorGlass");

  /*
   * Hard black plastic, as on the real watch — not a metal plate. The case's
   * bottom taper closes onto it, so the seam is hidden under the case rather
   * than left as a hairline for the inside to shine through.
   */
  add(group, squirclePlate(42.2, 44.4, 12.2, 1.2, 11), plastic, [0, -3.65, 0]);

  // One fine groove around the plate; the real back is otherwise blank.
  const ring = new TorusGeometry(19.2, 0.09, 6, 72);
  ring.rotateX(Math.PI / 2);
  add(group, ring, groove, [0, -4.26, 0]);

  /*
   * The BioActive pod: a black boss, a polished metal ring and a small dark
   * window. It is deliberately much smaller than the plate: on the watch it is
   * a disc under the sensor, not the whole back.
   */
  const boss = shapeFromPoints(circlePoints(13, 64));
  boss.holes.push(shapeFromPoints(circlePoints(11, 64), true));
  add(group, extrudeFlat(boss, 0.55), plastic, [0, -4.5, 0]);
  const collar = shapeFromPoints(circlePoints(11.1, 64));
  collar.holes.push(shapeFromPoints(circlePoints(9.6, 64), true));
  add(group, extrudeFlat(collar, 0.1), metal, [0, -4.7, 0]);
  add(group, disc(9.7, 0.14), window, [0, -4.7, 0]);

  return settle(group, part);
}

export function buildWatchCase(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const metal = watchMetal();
  const polish = mat("anodizedAluminium", "#5a5e64");
  const dark = mat("plasticShell", "#07080a");

  /*
   * The mid-frame is a pebble: a short vertical wall between a wide, sloping
   * top shoulder and a taper at the bottom. The shoulder is the piece that was
   * missing before — without it the glass covered almost the whole plan and the
   * watch read as a sheet of glass with a painted edge.
   */
  const outer = squircleShape(W, L, CORNER);
  const inner = roundedRectPoints(W - 3.6, L - 3.6, CORNER - 1.8, 8);
  outer.holes.push(shapeFromPoints(inner, true));
  add(group, extrudeFlat(outer, 2.18 + 2.4), metal, [0, -0.11, 0]);
  add(group, chamferLoft(W, L, CORNER, -2.4, 1.0, -3.15, 0.965), metal);
  // A bright chamfer around the top edge: the line that separates the case's
  // side from its shoulder in every product photo.
  add(group, chamferLoft(W, L, CORNER, 2.18, 1.0, 2.28, 0.99), polish);
  add(group, shoulderRing(20.15, 2.28, 2.56, 0.99), metal);

  // The black border between the active display and the polished ring. On the
  // real watch this is the dark bezel you see under the glass, not bare metal.
  const border = shapeFromPoints(circlePoints(19.4, 72));
  border.holes.push(shapeFromPoints(circlePoints(18.85, 72), true));
  add(group, extrudeFlat(border, 0.04), dark, [0, 2.52, 0]);

  // The raised polished ring the sapphire is bonded into. It stands 0.44 mm
  // proud of the shoulder, which is the bright circle around the glass.
  const bezel = shapeFromPoints(circlePoints(20.15, 72));
  bezel.holes.push(shapeFromPoints(circlePoints(19.25, 72), true));
  add(group, extrudeFlat(bezel, 0.44), polish, [0, 2.78, 0]);

  /*
   * The key housings are part of the case: two raised oval pads on the right,
   * with the pill caps sitting in them. That is what gives the buttons a body
   * instead of leaving two tabs stuck to a flat wall.
   */
  add(group, roundedBoxGeometry([3.0, 4.4, 8.2], 1.8, 6), metal, [20.8, 0.1, -5.4]);
  add(group, roundedBoxGeometry([2.8, 4.2, 7.6], 1.7, 6), metal, [20.8, 0.1, 4.6]);
  add(group, roundedBoxGeometry([1.2, 3.6, 6.6], 0.5, 3), dark, [21.4, 0.1, -5.4]);
  add(group, roundedBoxGeometry([1.1, 3.4, 6.0], 0.45, 3), dark, [21.4, 0.1, 4.6]);

  // The antenna window in the side wall, opposite the keys.
  add(group, roundedBoxGeometry([0.5, 2.2, 11], 0.2, 2), dark, [-21.75, 0.4, -1]);

  return settle(group, part);
}

export function buildWatchButtons(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const metal = watchMetal("#34373c");
  const dark = mat("plasticShell", "#0b0c0d");

  // Two low pill caps in the case's raised housings.
  add(group, roundedBoxGeometry([2.4, 3.4, 6.0], 1.6, 6), metal, [21.65, 0.1, -5.4]);
  add(group, roundedBoxGeometry([2.4, 3.2, 5.4], 1.5, 6), metal, [21.65, 0.1, 4.6]);

  // The O-rings on the shafts, and the switch flex behind them.
  for (const z of [-5.4, 4.6]) {
    add(group, cylinderGeometry(1.3, 0.5, 20, 0, "x"), mat("rubber", "#0c0d0e"), [20.4, 0.0, z]);
  }
  add(group, roundedBoxGeometry([0.15, 3.6, 13.5], 0.06, 2), mat("polyimide"), [19.0, 0.0, -1]);

  return settle(group, part);
}

export function buildWatchHaptic(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const steel = mat("steelBrushed", "#5a5d62");
  const copper = mat("copper");
  const dark = mat("plasticShell", "#0c0d0e");

  add(group, roundedBoxGeometry([8, 3.0, 6], 0.7, 3), steel, [0, 0.6, 17.8]);
  add(group, roundedBoxGeometry([6.2, 0.4, 4.2], 0.3, 2), copper, [0, 2.05, 17.8]);
  add(group, roundedBoxGeometry([4.4, 0.3, 2.6], 0.2, 2), dark, [0, 2.3, 17.8]);
  add(group, roundedBoxGeometry([5, 0.12, 4], 0.1, 2), mat("polyimide"), [0, 1.6, 13.2]);

  return settle(group, part);
}

export function buildWatchSpeaker(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const plastic = mat("plasticShell", "#1b1d20");
  const dark = mat("plasticShell", "#08090a");
  const film = mat("mylar");

  add(group, roundedBoxGeometry([9, 4.4, 7], 0.9, 4), plastic, [0, 0.3, -17.8]);
  add(group, disc(3.1, 0.18, 32), film, [0, 2.6, -17.8]);
  // The port grille, on the face that meets the case.
  for (let i = 0; i < 6; i += 1) {
    const x = -2.6 + (i % 3) * 2.6;
    const y = 0.0 + Math.floor(i / 3) * 1.4;
    add(group, disc(0.48, 0.14, 16), dark, [x, y, -21.4]);
  }

  return settle(group, part);
}

export function buildWatchMic(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const can = mat("metalShell", "#a2a7ad");
  const boot = mat("rubber", "#0c0d0e");

  add(group, roundedBoxGeometry([2.6, 1.2, 2.0], 0.25, 2), can, [-18, 0.9, -6]);
  add(group, roundedBoxGeometry([3.4, 0.7, 2.8], 0.3, 2), boot, [-18, 0.2, -6]);
  add(group, roundedBoxGeometry([4.4, 0.12, 2.4], 0.1, 2), mat("polyimide"), [-15.4, 0.5, -6]);
  add(group, disc(0.5, 0.1, 16), mat("plasticShell", "#060708"), [-18, 1.56, -6]);

  return settle(group, part);
}

export function buildWatchNfc(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const film = mat("polyimide");
  const copper = mat("copper");

  // The loop is kept inside the case's footprint: an antenna corner that pokes
  // out under a lug shows as a copper glint from below.
  const outer = shapeFromPoints(roundedRectPoints(36, 34, 9.5, 8));
  outer.holes.push(shapeFromPoints(roundedRectPoints(30, 28, 7.5, 8), true));
  add(group, extrudeFlat(outer, 0.16), film, [0, -2.76, -3]);

  // The loop itself, a couple of turns on the film.
  for (const inset of [0.9, 1.9]) {
    const loop = shapeFromPoints(roundedRectPoints(35 - inset * 2, 33 - inset * 2, 8.5 - inset, 8));
    loop.holes.push(shapeFromPoints(roundedRectPoints(31 - inset * 2, 29 - inset * 2, 7.5 - inset, 8), true));
    add(group, extrudeFlat(loop, 0.05), copper, [0, -2.63, -3]);
  }

  // Matching network and the tail to the board.
  add(group, roundedBoxGeometry([2.4, 0.3, 1.6], 0.1, 2), mat("ceramic", "#4a4c50"), [0, -2.65, 10]);
  add(group, roundedBoxGeometry([4.4, 0.08, 5], 0.1, 2), film, [0, -2.7, -18]);

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */

export const WATCH_BUILDERS: Record<string, (part: Part, device: Device) => Group> = {
  "w8-strap-upper": buildWatchStrap,
  "w8-strap-lower": buildWatchStrap,
  "w8-buckle": buildWatchBuckle,
  "w8-crystal": buildWatchCrystal,
  "w8-display": buildWatchDisplay,
  "w8-board": buildWatchBoard,
  "w8-battery": buildWatchBattery,
  "w8-sensor": buildWatchSensor,
  "w8-coil": buildWatchCoil,
  "w8-back": buildWatchBack,
  "w8-buttons": buildWatchButtons,
  "w8-haptic": buildWatchHaptic,
  "w8-speaker": buildWatchSpeaker,
  "w8-mic": buildWatchMic,
  "w8-nfc": buildWatchNfc,
  "w8-case": buildWatchCase,
};
