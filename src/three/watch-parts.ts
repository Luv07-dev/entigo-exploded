import {
  BufferAttribute,
  BufferGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  Shape,
  TorusGeometry,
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
/** The body alone. The lugs take the overall length out to 46 mm. */
const L = 42.6;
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
 * The band's centreline. It leaves the lug almost flat and curves down towards
 * the wrist, dropping 9.5 mm over 62 mm — a whole band's worth of wrap, which is
 * what stops it standing out like a plank in the assembled view.
 */
function bandStations(side: -1 | 1): Station[] {
  const count = 18;
  const stations: Station[] = [];
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const z = side * (23 + 62 * t);
    const y = -0.9 - 9.5 * t * t;
    const halfWidth = 10 - 3.2 * t;
    const halfThickness = 1.6 - 0.35 * t;
    // dy/dz of the centreline, so each section stays square to the band.
    const tilt = Math.atan2((-19 * t) / 62, 1);
    stations.push({ z, y, halfWidth, halfThickness, tilt });
  }
  return stations;
}

function bandGeometry(stations: Station[]): BufferGeometry {
  const per = 5;
  const section = roundedRectPoints(2, 2, 0.55, per).map(
    ([px, py]) => [px, py] as [number, number],
  );
  const positions: number[] = [];
  const index: number[] = [];
  const ringSize = section.length;

  for (const station of stations) {
    const cos = Math.cos(station.tilt);
    const sin = Math.sin(station.tilt);
    for (const [ux, uy] of section) {
      const x = ux * station.halfWidth;
      const y = uy * station.halfThickness;
      positions.push(x, station.y + y * cos, station.z + y * sin);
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

  add(group, bandGeometry(stations), mat("silicone", "#26272b"));

  // A moulded keeper near the lug, wrapped around the band.
  if (side === -1) {
    const keeper = stations[13];
    const outer = shapeFromPoints(roundedRectPoints(21.6, 4.6, 2.2, 5));
    outer.holes.push(shapeFromPoints(roundedRectPoints(19.6, 3.0, 1.4, 5), true));
    add(
      group,
      extrudeXY(outer, 4.5),
      mat("silicone", "#2c2d31"),
      [0, keeper.y, keeper.z],
    );

    // The punched holes: dark discs just proud of the surface read as openings
    // on a moulding this thin, and they stay holes when the part explodes.
    for (let i = 0; i < 5; i += 1) {
      const station = stations[9 + i];
      add(
        group,
        disc(1.45, 0.12, 28),
        mat("plasticShell", "#090a0b"),
        [0, station.y + station.halfThickness * Math.cos(station.tilt), station.z],
      );
    }
  }

  // The buckle slot at the far end of the lower band.
  if (side === 1) {
    const end = stations[stations.length - 1];
    add(
      group,
      roundedBoxGeometry([13, 1.1, 3.4], 0.5, 2),
      mat("plasticShell", "#0b0c0d"),
      [0, end.y + 0.2, end.z],
    );
  }

  return settle(group, part);
}

export function buildWatchBuckle(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const steel = mat("steelBrushed", "#8a8d92");
  const dark = mat("plasticShell", "#101113");

  const outer = shapeFromPoints(roundedRectPoints(19, 15, 3.2, 6));
  outer.holes.push(shapeFromPoints(roundedRectPoints(14, 9.4, 2.6, 6), true));
  add(group, extrudeFlat(outer, 2.2), steel, [0, -7, 79]);

  // Hinge bar at the frame's back edge, and the tang that goes through a hole.
  add(group, cylinderGeometry(0.85, 16, 20, 0, "x"), steel, [0, -7, 85.6]);
  add(group, roundedBoxGeometry([1.1, 1.1, 13], 0.4, 2), steel, [0, -7, 77.6]);
  add(group, cylinderGeometry(0.55, 1.1, 12, 0, "z"), dark, [0, -7, 71.2]);

  // The keeper that holds the tail flat against the band.
  const keeper = shapeFromPoints(roundedRectPoints(21, 6.2, 2.6, 5));
  keeper.holes.push(shapeFromPoints(roundedRectPoints(17.6, 3.8, 1.6, 5), true));
  add(group, extrudeXY(keeper, 4.4), mat("silicone", "#2a2b2f"), [0, -8.1, 73.4]);

  return settle(group, part);
}

/* -------------------------------------------------------------------------- */
/*  Face                                                                      */
/* -------------------------------------------------------------------------- */

export function buildWatchCrystal(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const glass = mat("sapphireGlass");

  // The flat face, then the shallow 2.5D roll into the case.
  add(group, disc(20.4, 0.55), glass, [0, 3.15, 0]);
  add(group, disc(19.95, 0.35), glass, [0, 3.6, 0]);
  const edge = new TorusGeometry(19.95, 0.18, 8, 72);
  edge.rotateX(Math.PI / 2);
  add(group, edge, glass, [0, 3.43, 0]);

  return settle(group, part);
}

export function buildWatchDisplay(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const ink = mat("plasticShell", "#07080a");
  const steel = mat("steelBrushed", "#8d9095");
  const mint = mat("ledLens", "#7ff0c0");

  add(group, disc(19.0, 0.5), ink, [0, 2.6, 0]);

  // A watch face: a chapter ring, twelve ticks and two hands. It is drawn, not
  // textured, so it stays crisp at any zoom and reads through the sapphire.
  const chapter = new TorusGeometry(17.8, 0.09, 6, 80);
  chapter.rotateX(Math.PI / 2);
  add(group, chapter, steel, [0, 2.88, 0]);

  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    const long = i % 3 === 0;
    add(
      group,
      roundedBoxGeometry([long ? 0.5 : 0.28, 0.06, long ? 2.2 : 1.3], 0.03, 2),
      steel,
      [Math.sin(a) * 15.6, 2.88, Math.cos(a) * 15.6],
    );
  }

  const minute = new Mesh(
    roundedBoxGeometry([0.34, 0.08, 11.6], 0.1, 2),
    steel,
  );
  minute.position.set(0, 2.9, -5.8);
  minute.rotation.y = -0.62;
  group.add(minute);

  const hour = new Mesh(
    roundedBoxGeometry([0.48, 0.08, 8.1], 0.12, 2),
    steel,
  );
  hour.position.set(0, 2.92, -4.05);
  hour.rotation.y = 0.9;
  group.add(hour);

  add(group, disc(0.65, 0.1, 20), mint, [0, 2.95, 0]);

  // Seconds arc, in the accent colour the watch uses for activity.
  const arc = new TorusGeometry(14.4, 0.22, 6, 48, Math.PI * 0.5);
  arc.rotateX(Math.PI / 2);
  add(group, arc, mint, [0, 2.9, 0]).rotation.y = -0.9;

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
    add(group, disc(2.3, 0.2, 28), mat("gold"), [x, -4.28, 1]);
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
  const metal = mat("anodizedAluminium", "#2b2d31");
  const window = mat("plasticShell", "#101216");
  const gold = mat("gold");
  const rubber = mat("rubber", "#0b0c0d");

  add(group, squirclePlate(41.4, 40.6, 11.5, 0.9), metal, [0, -4.1, 0]);

  // The sensor boss: a raised ring with a polymer window in the middle. It has
  // to open wider than the sensor so the ECG ring is exposed to the skin.
  const boss = shapeFromPoints(circlePoints(14.6, 64));
  boss.holes.push(shapeFromPoints(circlePoints(12.4, 64), true));
  add(group, extrudeFlat(boss, 0.55), metal, [0, -4.55, 1]);
  add(group, disc(12.35, 0.18), window, [0, -4.52, 1]);

  // ECG pad, BIA pads, and the four screws that compress the gasket.
  add(group, disc(2.1, 0.18, 28), gold, [0, -4.61, -9.7]);
  for (const x of [-9.6, 9.6]) {
    add(group, disc(2.3, 0.18, 28), gold, [x, -4.61, 1]);
  }
  const gasket = new TorusGeometry(19.4, 0.42, 6, 64);
  add(group, gasket, rubber, [0, -3.77, 0]).rotation.x = Math.PI / 2;
  for (const x of [-17.6, 17.6]) {
    for (const z of [-14.8, 14.8]) {
      add(group, disc(0.95, 0.25, 16), mat("steelBrushed", "#5a5d62"), [x, -4.5, z]);
    }
  }

  return settle(group, part);
}

export function buildWatchCase(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const metal = mat("anodizedAluminium", "#3c3f44");
  const polish = mat("anodizedAluminium", "#575b61");

  // The body: a 1.8 mm wall with a lip at the top and a shelf at the bottom,
  // so the case reads as a machined shell rather than a solid block with a
  // hole punched through it. The opening is the real display aperture.
  const outer = squircleShape(W, L, CORNER);
  const inner = roundedRectPoints(W - 3.6, L - 3.6, CORNER - 1.8, 8);
  outer.holes.push(shapeFromPoints(inner, true));
  add(group, extrudeFlat(outer, RIM - FLOOR), metal, [0, (RIM + FLOOR) / 2, 0]);

  // The lip the display and crystal sit on, and the shelf the back cover closes
  // against. Both are rings under the wall, never across the cavity.
  const lip = shapeFromPoints(inner);
  lip.holes.push(shapeFromPoints(circlePoints(OPENING, 64), true));
  add(group, extrudeFlat(lip, 0.45), metal, [0, RIM - 0.225, 0]);
  const shelf = shapeFromPoints(roundedRectPoints(W, L, CORNER, 8));
  shelf.holes.push(shapeFromPoints(inner, true));
  add(group, extrudeFlat(shelf, 0.35), metal, [0, FLOOR + 0.175, 0]);

  // The polished bezel that the crystal is bonded into.
  const bezel = shapeFromPoints(circlePoints(21.6, 64));
  bezel.holes.push(shapeFromPoints(circlePoints(20.35, 64), true));
  add(group, extrudeFlat(bezel, 0.4), polish, [0, RIM + 0.2, 0]);
  add(group, disc(21.7, 0.2), metal, [0, RIM + 0.05, 0]);

  // Lugs at 12 and 6, integral with the case, set 20 mm apart for the band.
  for (const z of [-20.9, 20.9]) {
    for (const x of [-12.6, 12.6]) {
      add(group, roundedBoxGeometry([5.2, 2.6, 4.6], 0.9, 4), metal, [x, -0.9, z]);
    }
  }
  // Spring-bar pockets, dark against the lug's metal.
  for (const z of [-21.6, 21.6]) {
    for (const x of [-12.6, 12.6]) {
      add(group, cylinderGeometry(1.0, 4.8, 16, 0, "x"), mat("plasticShell", "#0a0b0c"), [x, -1.1, z]);
    }
  }

  // The button boss on the right-hand side.
  add(group, roundedBoxGeometry([1.6, 4.0, 13], 0.7, 4), metal, [21.5, 0.0, -1]);

  // The plastic antenna window in the side wall, opposite the keys.
  add(group, roundedBoxGeometry([0.5, 2.4, 12], 0.2, 2), mat("plasticShell", "#121417"), [-21.6, 0.4, -1]);

  return settle(group, part);
}

export function buildWatchButtons(part: Part): Group {
  const group = new Group();
  const mat = surfaces();
  const metal = mat("anodizedAluminium", "#43464b");
  const dark = mat("plasticShell", "#0b0c0d");

  // Home / power: the longer key at 2 o'clock.
  add(group, roundedBoxGeometry([3.6, 4.6, 4.2], 1.1, 4), metal, [21.2, 0.0, -6.5]);
  add(group, roundedBoxGeometry([0.5, 3.9, 2.6], 0.45, 2), dark, [22.95, 0.0, -6.5]);
  // Back: shorter, one notch down the case.
  add(group, roundedBoxGeometry([3.4, 3.8, 3.4], 1.0, 4), metal, [21.2, 0.0, 4.5]);
  add(group, roundedBoxGeometry([0.5, 3.2, 2.2], 0.4, 2), dark, [22.85, 0.0, 4.5]);

  // The O-rings on the shafts, and the switch flex behind them.
  for (const z of [-6.5, 4.5]) {
    add(group, cylinderGeometry(1.5, 0.5, 20, 0, "x"), mat("rubber", "#0c0d0e"), [19.8, 0.0, z]);
  }
  add(group, roundedBoxGeometry([0.15, 3.8, 14.5], 0.06, 2), mat("polyimide"), [19.0, 0.0, -1]);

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

  const outer = shapeFromPoints(roundedRectPoints(38, 36, 10, 8));
  outer.holes.push(shapeFromPoints(roundedRectPoints(32, 30, 8, 8), true));
  add(group, extrudeFlat(outer, 0.16), film, [0, -2.76, -4]);

  // The loop itself, a couple of turns on the film.
  for (const inset of [0.9, 1.9]) {
    const loop = shapeFromPoints(roundedRectPoints(37 - inset * 2, 35 - inset * 2, 9.5 - inset, 8));
    loop.holes.push(shapeFromPoints(roundedRectPoints(33 - inset * 2, 31 - inset * 2, 8.5 - inset, 8), true));
    add(group, extrudeFlat(loop, 0.05), copper, [0, -2.63, -4]);
  }

  // Matching network and the tail to the board.
  add(group, roundedBoxGeometry([2.4, 0.3, 1.6], 0.1, 2), mat("ceramic", "#4a4c50"), [0, -2.65, 10]);
  add(group, roundedBoxGeometry([4.4, 0.08, 6], 0.1, 2), film, [0, -2.7, -20]);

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
