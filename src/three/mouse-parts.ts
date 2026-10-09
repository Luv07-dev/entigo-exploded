import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Path,
  Quaternion,
  Shape,
  Vector3,
} from "three";
import {
  buildPartShape,
  cylinderGeometry,
  extrudeFlat,
  roundedBoxGeometry,
  roundedRectPoints,
  shapeFromPoints,
  slabGeometry,
} from "./build-part";
import { createMaterial, type MaterialId, type MaterialMaps } from "@/lib/materials";
import { chipMarkMap, matteNoiseNormal, pcbMaps } from "./textures";
import { planarUV, topFacingUV } from "./uv";
import { PCB_TEXTURE_HEIGHT, PCB_TEXTURE_WIDTH, pcbPlan, variantSeed } from "@/lib/variant";
import {
  COMPONENT_LIBRARY,
  MOUSE_GAPS,
  anchorToMm,
  mouseConfigFor,
  mouseLayout,
  planHalfWidth,
  shellSurface,
  type MouseConfig,
  type MouseLayout,
} from "@/lib/mouse";
import type { Device, Part, PartShape } from "@/lib/devices";

/* -------------------------------------------------------------------------- */
/*  Shared helpers                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Every mouse builder needs the config it was generated from — the layout, the
 * palette and which variant it is. The part list carries the geometry, and the
 * device id carries the design, so nothing has to be threaded through by hand.
 */
function configFor(device: Device): MouseConfig | null {
  return mouseConfigFor(device.id) ?? null;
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

/** Where one copy of an instanced shape sits, in part-local millimetres. */
interface Placement {
  at: [number, number, number];
  /** Turn about the vertical axis — enough for a screw slot or a bracket. */
  rotationY?: number;
}

/**
 * One geometry, drawn many times.
 *
 * The four screws under a shell, the pads of a skate and the row of LEDs along
 * a light strip are the same shape in different places, and giving each one its
 * own mesh is how a mouse ends up with three hundred of them. They share a
 * single InstancedMesh instead: the same triangles, one draw call, one
 * material. Everything above this — the part list, the explode cascade, hover,
 * selection, X-ray, the section cut — is unchanged, because an instanced mesh
 * is still a mesh as far as the viewer is concerned.
 */
function instanced(
  geometry: BufferGeometry,
  material: MaterialId,
  transforms: Placement[],
  tint?: string,
  maps?: MaterialMaps,
): InstancedMesh {
  const result = new InstancedMesh(geometry, createMaterial(material, tint, maps), transforms.length);
  const matrix = new Matrix4();
  const position = new Vector3();
  const spin = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const up = new Vector3(0, 1, 0);
  transforms.forEach((transform, index) => {
    position.set(transform.at[0], transform.at[1], transform.at[2]);
    spin.setFromAxisAngle(up, transform.rotationY ?? 0);
    matrix.compose(position, spin, one);
    result.setMatrixAt(index, matrix);
  });
  result.instanceMatrix.needsUpdate = true;
  result.castShadow = true;
  result.receiveShadow = true;
  return result;
}

/** A slab at a position, in part-local millimetres. */
function plate(
  length: number,
  thickness: number,
  width: number,
  at: [number, number, number],
  material: MaterialId,
  tint?: string,
  corner = 1.2,
  maps?: MaterialMaps,
): Mesh {
  const m = mesh(slabGeometry(length, thickness, width, corner), material, tint, maps);
  m.position.set(at[0], at[1], at[2]);
  return m;
}

/** A polygonal ring, extruded along Y and then turned so its axis can be X or Z. */
function ringGeometry(
  outer: number,
  inner: number,
  thickness: number,
  segments = 32,
  axis: "x" | "y" | "z" = "y",
): BufferGeometry {
  const outline = circleShape(outer, segments);
  outline.holes.push(circleShape(inner, segments, true));
  const geometry = extrudeFlat(outline, thickness);
  if (axis === "x") geometry.rotateZ(Math.PI / 2);
  if (axis === "z") geometry.rotateX(Math.PI / 2);
  return geometry;
}

function circleShape(radius: number, segments = 32, reverse = false): Shape {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return shapeFromPoints(points, reverse);
}

/** A hexagon outline, flat topped, used for the honeycomb skin. */
function hexShape(radius: number): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  return points;
}

/* -------------------------------------------------------------------------- */
/*  The shell surface                                                         */
/* -------------------------------------------------------------------------- */

/** How much of the palm dish applies at this point along the body. */
function dishWindow(config: MouseConfig, t: number): number {
  // The dish is the rear slope of the crown, where the heel of the hand rests:
  // it is deliberately behind the highest point so the shell does not lose its
  // own crown to the hollow.
  const centre = config.body.form === "vertical" ? 0.42 : 0.3;
  const half = 0.24;
  const d = Math.abs(t - centre) / half;
  return Math.max(0, 1 - d * d);
}


/**
 * The height of the shell's outer surface above the seam at (x, z), in
 * millimetres. Everything about the shape lives here: the crown profile along
 * the body, the narrow plan towards the nose, the fullness of the cross-section
 * and the palm dish. The skins, the cutouts, the honeycomb rims and the inside
 * details all read it, so nothing can disagree about where the surface is.
 */
function surfaceY(config: MouseConfig, halfH: number, x: number, z: number): number {
  // One surface, defined in the config library: the shelf the crown would
  // reach is normalised there so the assembled shell is exactly the height the
  // variant declares, and every part reads the same function.
  return shellSurface(config, x, z);
}

/** A rectangle of the surface to cut away, in the shell's own millimetres. */
interface CutBox {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

interface ShellCuts {
  /** Holes through the crown: the wheel slot, the button slots, the windows. */
  skin?: CutBox[];
  /** Openings in the wall at the seam: the cable exit, the port opening. */
  rim?: CutBox[];
  /** A honeycomb skin: cell size and rib width. */
  honeycomb?: { cell: number; gap: number; x0: number; x1: number; z0: number; z1: number };
}

function inBox(boxes: CutBox[] | undefined, x: number, z: number): boolean {
  if (!boxes) return false;
  for (const box of boxes) {
    if (x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1) return true;
  }
  return false;
}

/** The honeycomb cells of a skin, in the shell's own coordinates. */
function hexCells(honeycomb: NonNullable<ShellCuts["honeycomb"]>): Array<{ x: number; z: number }> {
  const { cell, gap, x0, x1, z0, z1 } = honeycomb;
  const radius = cell / 2;
  const pitchX = radius * 1.5 + gap;
  const pitchZ = radius * Math.sqrt(3) + gap;
  const cells: Array<{ x: number; z: number }> = [];
  let column = 0;
  for (let x = x0; x <= x1; x += pitchX, column += 1) {
    const offset = column % 2 === 0 ? 0 : pitchZ / 2;
    for (let z = z0 + offset; z <= z1; z += pitchZ) {
      cells.push({ x, z });
    }
  }
  return cells;
}

/**
 * A point-inside test for a regular hexagon with its points on the x axis.
 * Three half-plane tests, one per pair of opposite edges, which is what makes
 * the cutout a real hexagon rather than a rectangle that looks like one.
 */
function insideHex(cx: number, cz: number, radius: number, x: number, z: number): boolean {
  const dx = x - cx;
  const dz = z - cz;
  const reach = radius * Math.cos(Math.PI / 6);
  return (
    Math.abs(dz) <= reach &&
    Math.abs(Math.cos(Math.PI / 6) * dx + 0.5 * dz) <= reach &&
    Math.abs(-Math.cos(Math.PI / 6) * dx + 0.5 * dz) <= reach
  );
}

/* -------------------------------------------------------------------------- */
/*  Shell                                                                     */
/* -------------------------------------------------------------------------- */

/** The maps every moulded shell shares: a fine mould texture, nothing more. */
function shellMaps(config: MouseConfig, part: Part): MaterialMaps {
  const gloss = config.body.form === "angular" || config.body.form === "gaming";
  return {
    normalMap: matteNoiseNormal(variantSeed(config.id, `shell-${part.id}`)),
    normalScale: gloss ? 0.18 : 0.42,
  };
}

interface Skin {
  outer: BufferGeometry;
  inner: BufferGeometry;
  rim: BufferGeometry;
}

/**
 * Lofts one shell half as two skins plus the wall between them.
 *
 * The surface is a height field over the plan, which is what lets a cutout be a
 * real hole: a quad is simply not emitted, and because both skins are indexed
 * the same way the hole lines up through both of them and you can see the board
 * through it. The rim is the band around the boundary — the seam, the nose and
 * the tail — and it is what makes the wall thickness visible from underneath.
 */
function buildShellSkin(
  config: MouseConfig,
  dims: MouseLayout,
  height: number,
  wall: number,
  sign: 1 | -1,
  cuts: ShellCuts,
): Skin {
  const L = dims.L;
  const nx = 72;
  const nz = 48;
  const halfH = dims.halfH;

  const cellRadius = cuts.honeycomb ? cuts.honeycomb.cell / 2 : 0;
  const cells = cuts.honeycomb ? hexCells(cuts.honeycomb) : [];

  const outerPositions: number[] = [];
  const outerIndices: number[] = [];
  const innerPositions: number[] = [];
  const innerIndices: number[] = [];

  // The loft is built in seam space (y = 0 at the seam) and lifted at the end,
  // so the group's own origin is the middle of its own height — which is where
  // the viewer puts it.
  const lift = -sign * (height / 2);

  const outerAt = (i: number, j: number): [number, number, number] => {
    const t = i / nx;
    const x = (t - 0.5) * L;
    const s = -1 + (2 * j) / nz;
    const w = planHalfWidth(config, x);
    const z = w * s;
    return [x, sign * surfaceY(config, halfH, x, z), z];
  };

  const innerAt = (i: number, j: number): [number, number, number] => {
    const t = i / nx;
    const x = (t - 0.5) * L;
    const s = -1 + (2 * j) / nz;
    const w = Math.max(wall + 0.4, planHalfWidth(config, x) - wall);
    const z = w * s;
    const y = Math.max(0.14, surfaceY(config, halfH, x, w * s) - wall);
    return [x, sign * y, z];
  };

  /** The middle of a quad in the shell's own coordinates. */
  const quadCentre = (i: number, j: number): [number, number] => {
    const a = outerAt(i, j);
    const b = outerAt(i + 1, j + 1);
    return [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
  };

  const skipped = (i: number, j: number): boolean => {
    const [cx, cz] = quadCentre(i, j);
    if (inBox(cuts.skin, cx, cz)) return true;
    if (cuts.honeycomb) {
      for (const cell of cells) {
        if (insideHex(cell.x, cell.z, cellRadius * 1.08, cx, cz)) return true;
      }
    }
    return false;
  };

  for (let i = 0; i <= nx; i += 1) {
    for (let j = 0; j <= nz; j += 1) {
      const o = outerAt(i, j);
      outerPositions.push(o[0], o[1], o[2]);
      const n = innerAt(i, j);
      innerPositions.push(n[0], n[1], n[2]);
    }
  }

  const index = (i: number, j: number) => i * (nz + 1) + j;
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      const a = index(i, j);
      const b = index(i + 1, j);
      const c = index(i + 1, j + 1);
      const d = index(i, j + 1);
      // Both skins are indexed the same way, so a cut runs through the wall and
      // the hole lines up on the inside as well as the outside.
      if (!skipped(i, j)) {
        // Wound so the outer skin's normals come out pointing away from the
        // body, and the inner skin's pointing into the cavity it lines.
        outerIndices.push(a, d, c, a, c, b);
        innerIndices.push(a, b, c, a, c, d);
      }
    }
  }

  /* ---- the honeycomb's rims: the holes have thickness, not just edges ----- */
  const rimPositions: number[] = [];
  const rimIndices: number[] = [];
  if (cuts.honeycomb) {
    for (const cell of cells) {
      if (
        cell.x < cuts.honeycomb.x0 ||
        cell.x > cuts.honeycomb.x1 ||
        cell.z < cuts.honeycomb.z0 ||
        cell.z > cuts.honeycomb.z1
      ) {
        continue;
      }
      const corners = hexShape(cellRadius);
      const base = rimPositions.length / 3;
      for (const [ox, oz] of corners) {
        const x = cell.x + ox;
        const z = cell.z + oz;
        const y = surfaceY(config, halfH, x, z);
        rimPositions.push(x, sign * y, z);
        rimPositions.push(x, sign * Math.max(0.1, y - wall), z);
      }
      for (let k = 0; k < 6; k += 1) {
        const k2 = (k + 1) % 6;
        const o1 = base + k * 2;
        const i1 = base + k * 2 + 1;
        const o2 = base + k2 * 2;
        const i2 = base + k2 * 2 + 1;
        rimIndices.push(o1, o2, i2, o1, i2, i1);
      }
    }
  }

  /* ---- the boundary band: seam, nose and tail ---------------------------- */
  const boundary: Array<[number, number]> = [];
  for (let j = 0; j <= nz; j += 1) boundary.push([0, j]);
  for (let i = 1; i <= nx; i += 1) boundary.push([i, nz]);
  for (let j = nz - 1; j >= 0; j -= 1) boundary.push([nx, j]);
  for (let i = nx - 1; i >= 0; i -= 1) boundary.push([i, 0]);

  for (let k = 0; k < boundary.length; k += 1) {
    const [i1, j1] = boundary[k];
    const [i2, j2] = boundary[(k + 1) % boundary.length];
    const o1 = outerAt(i1, j1);
    const o2 = outerAt(i2, j2);
    const cx = (o1[0] + o2[0]) / 2;
    const cz = (o1[2] + o2[2]) / 2;
    if (inBox(cuts.rim, cx, cz)) continue;
    const base = rimPositions.length / 3;
    const n1 = innerAt(i1, j1);
    const n2 = innerAt(i2, j2);
    rimPositions.push(o1[0], o1[1], o1[2]);
    rimPositions.push(o2[0], o2[1], o2[2]);
    rimPositions.push(n2[0], n2[1], n2[2]);
    rimPositions.push(n1[0], n1[1], n1[2]);
    rimIndices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const make = (positions: number[], indices: number[]): BufferGeometry => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometry.translate(0, lift, 0);
    return geometry;
  };

  const outer = make(outerPositions, outerIndices);
  const inner = make(innerPositions, innerIndices);
  const rim = make(rimPositions, rimIndices);

  /*
   * The lower half is the same loft with the dome turned down, which mirrors
   * the surface: without reversing the winding, its outside would be shaded as
   * if it were the inside.
   */
  if (sign < 0) {
    for (const geometry of [outer, inner, rim]) {
      const attr = geometry.getIndex();
      if (attr) {
        const array = attr.array as Uint16Array | Uint32Array;
        for (let i = 0; i < array.length; i += 3) {
          const swap = array[i];
          array[i] = array[i + 2];
          array[i + 2] = swap;
        }
        attr.needsUpdate = true;
      }
      geometry.computeVertexNormals();
    }
  }

  return { outer, inner, rim };
}

/**
 * A shell half: the lofted skins, the wall between them, and the inside details
 * a real moulding carries — seat rails, ribs, screw bosses and snap clips.
 */
export function buildMouseShell(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = mouseLayout(config);
  const tray = part.shape as Extract<PartShape, { kind: "tray" }>;
  const height = tray.height ?? dims.halfH;
  const wall = tray.wall ?? config.body.wall ?? COMPONENT_LIBRARY.shell.wall;
  const sign: 1 | -1 = part.id === "bottom-shell" ? -1 : 1;

  const wheelSlot: CutBox = {
    x0: dims.wheelX - dims.wheel.tyre / 2 - 2,
    x1: dims.wheelX + dims.wheel.tyre / 2 + 2,
    z0: -dims.wheelSlotHalf,
    z1: dims.wheelSlotHalf,
  };
  /*
   * The plate's slot is cut in the shell from the plate's own footprint plus
   * the declared seam gap, so the opening and the plate that drops into it are
   * the same two numbers. The plate's inner edge is one gap away from the wheel
   * slot, which is why the cut reaches the wheel slot's edge exactly.
   */
  const plateSlot = (side: 1 | -1): CutBox => {
    const gap = MOUSE_GAPS.plate;
    const halfLength = (dims.plateLength + 1.2) / 2;
    const inner = dims.plateZ - dims.plateHalfWidth - gap;
    const outer = dims.plateZ + dims.plateHalfWidth + gap;
    return {
      x0: dims.plateX - halfLength - gap,
      x1: dims.plateX + halfLength + gap,
      z0: side > 0 ? inner : -outer,
      z1: side > 0 ? outer : -inner,
    };
  };
  const sensorWindow: CutBox = {
    x0: dims.sensorX - 6,
    x1: dims.sensorX + 6,
    z0: -4.4,
    z1: 4.4,
  };
  const portOpening: CutBox = {
    x0: dims.halfL - 12,
    x1: dims.halfL + 1,
    z0: -5,
    z1: 5,
  };
  const bayOpening: CutBox = {
    x0: dims.batteryX - 29,
    x1: dims.batteryX + 29,
    z0: -16,
    z1: 16,
  };
  const sliderOpening: CutBox = {
    x0: dims.L * 0.3 - 5,
    x1: dims.L * 0.3 + 5,
    z0: -2.4,
    z1: 2.4,
  };

  /*
   * Where each half is opened up. The cuts are the shell's own openings: the
   * wheel slot and the button slots in the top half, the sensor window and the
   * battery bay in the bottom one, and the port notch through the nose wall of
   * both. They are real holes in the mesh, which is what makes the board
   * visible through a honeycomb skin and the wheel visible through its slot.
   */
  const noBatteryBay = !config.battery || config.battery.kind !== "aa";
  const line = (box: CutBox, include: boolean) => (include ? [box] : []);
  const cuts: ShellCuts =
    sign < 0
      ? {
          skin: [sensorWindow, ...line(bayOpening, !noBatteryBay)],
          rim: [
            ...line(portOpening, config.connection.wired || Boolean(config.usbC)),
            ...line(sliderOpening, Boolean(config.battery)),
          ],
        }
      : {
          skin: [wheelSlot, plateSlot(1), plateSlot(-1)],
          rim: line(portOpening, config.connection.wired || Boolean(config.usbC)),
          honeycomb: config.perforated
            ? {
                cell: config.perforated.cell,
                gap: config.perforated.gap,
                x0: -dims.halfL + 18,
                x1: dims.plateX - dims.plateLength / 2 - 4,
                z0: -dims.halfW * 0.44,
                z1: dims.halfW * 0.44,
              }
            : undefined,
        };

  const skin = buildShellSkin(config, dims, height, wall, sign, cuts);
  const material = createMaterial(part.material, part.tint, shellMaps(config, part));
  // A shell is an open moulding: you look into it in every exploded view, so it
  // has to be shaded from both sides or the inside reads as a hole.
  material.side = DoubleSide;
  const gloss = config.body.form === "angular" || config.body.form === "gaming";
  if (gloss) {
    material.clearcoat = 0.45;
    material.clearcoatRoughness = 0.28;
  }

  /*
   * The loft is built with the seam at y = 0; the part's own origin is the
   * middle of its own height, because the viewer places the group at the part
   * position and adds the explosion on top. So the geometry is lifted here, not
   * the group.
   */
  const lift = -sign * (height / 2);
  const add = (geometry: BufferGeometry) => {
    const m = new Mesh(geometry, material);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  };
  add(skin.outer);
  add(skin.inner);
  if (skin.rim.getAttribute("position")) add(skin.rim);

  /** Adds a detail mesh that was positioned in seam space. */
  const detail = (m: Mesh) => {
    m.position.y += lift;
    group.add(m);
  };

  /* ---- inside the moulding --------------------------------------------- */
  // Everything inside a half lives in its own cavity, which is on the far side
  // of the seam from the crown: above the seam for the upper half, below it for
  // the lower one.
  const railY = sign * wall * 0.9;
  for (const side of [-1, 1]) {
    detail(
      plate(
        dims.L * 0.6,
        1.2,
        1.8,
        [0, railY, side * (dims.pcbWidth / 2 + 1.6)],
        part.material,
        part.tint,
        0.4,
      ),
    );
  }
  // The ribs press the board down onto its seat, so it cannot rattle.
  for (let i = -1; i <= 1; i += 1) {
    detail(
      plate(
        1.6,
        1.1,
        dims.pcbWidth * 0.86,
        [i * dims.L * 0.16, railY - sign * 1.4, 0],
        part.material,
        part.tint,
        0.3,
      ),
    );
  }
  // Screw bosses: a post standing from the crown up to the seam, drilled for the
  // screw the foot hides.
  // The lower half takes the thread, so its posts are the longer ones; the upper
  // half only needs enough of a post to keep the screw's shank straight.
  const bossLength = sign > 0 ? 4.4 : 7;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const boss = mesh(cylinderGeometry(2.6, bossLength, 20, 0.7), part.material, part.tint);
      boss.position.set(
        sx * (dims.L / 2 - 13),
        sign * (wall + bossLength / 2),
        sz * (dims.W / 2 - 11),
      );
      detail(boss);
    }
  }
  // Snap clips: two along each side wall, moulded as part of the same shot.
  for (const side of [-1, 1]) {
    for (const along of [-1, 1]) {
      const clip = mesh(roundedBoxGeometry([7, 1.6, wall * 0.7], 0.3, 2), part.material, part.tint);
      const x = along * dims.L * 0.22;
      const w = planHalfWidth(config, x) - wall * 0.5;
      clip.position.set(x, sign * height * 0.16, side * w);
      detail(clip);
    }
  }

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Feet, screws, plates                                                      */
/* -------------------------------------------------------------------------- */

export function buildMouseFeet(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = mouseLayout(config);
  const padLength = dims.L * 0.24;
  const padWidth = Math.max(6, dims.W * 0.16);
  const spots: Array<[number, number]> = [
    [dims.L * 0.28, -(dims.W / 2 - 10)],
    [dims.L * 0.28, dims.W / 2 - 10],
    [-dims.L * 0.28, -(dims.W / 2 - 10)],
    [-dims.L * 0.28, dims.W / 2 - 10],
  ];
  // Four skates built from the same three layers: four draws, not sixteen.
  const at = (y: number): Placement[] => spots.map(([x, z]) => ({ at: [x, y, z] }));
  group.add(instanced(slabGeometry(padLength, 0.5, padWidth, 1.6), "plasticShell", at(0.1), config.accentTint));
  // The raised edge is what catches on a flipped mat before anything else.
  group.add(
    instanced(slabGeometry(padLength + 0.9, 0.18, padWidth + 0.9, 0.5), "plasticShell", at(0.4), config.accentTint),
  );
  // Adhesive under the pad, and the screw head it hides.
  group.add(instanced(slabGeometry(padLength - 0.6, 0.1, padWidth - 0.6, 1.2), "silkscreen", at(-0.2)));
  group.add(instanced(cylinderGeometry(1.5, 0.5, 16), "metalShell", at(-0.5)));
  return group;
}

export function buildMouseScrews(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = mouseLayout(config);
  const shafts: Placement[] = [];
  const heads: Placement[] = [];
  const slots: Placement[] = [];
  /*
   * The four screws sit where the moulding has bosses, taken from the config's
   * own anchors: the fastener follows the part it threads into rather than a
   * spread of the shell's size, which is what keeps them under the feet.
   */
  const anchors = config.anchors.bosses.map((anchor) => anchorToMm(config, anchor));
  const midX = anchors.reduce((sum, point) => sum + point[0], 0) / anchors.length;
  const midZ = anchors.reduce((sum, point) => sum + point[2], 0) / anchors.length;
  for (const point of anchors) {
    // Offsets from the group's own origin, which is the middle of the four.
    const x = point[0] - midX;
    const z = point[2] - midZ;
    // Shaft down into the boss, head up against the underside of the shell.
    shafts.push({ at: [x, -0.6, z] });
    heads.push({ at: [x, 1.5, z] });
    // A Phillips cross, so the head reads as a fastener and not a pin.
    for (const angle of [0, Math.PI / 2]) slots.push({ at: [x, 2, z], rotationY: angle });
  }
  group.add(instanced(cylinderGeometry(0.7, 3.4, 12), "metalShell", shafts));
  group.add(instanced(cylinderGeometry(1.5, 1, 18), "metalShell", heads));
  group.add(instanced(slabGeometry(2.1, 0.24, 0.4, 0.1), "metalShell", slots));
  return group;
}

export function buildMouseButtonPlate(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = mouseLayout(config);
  const side: 1 | -1 = part.id === "right-plate" ? 1 : -1;

  const length = dims.plateLength;
  const width = dims.plateHalfWidth * 2;
  const thickness = 2.2;

  group.add(plate(length, thickness, width, [0, 0, 0], part.material, part.tint, 3.4));
  // The gap line: the hairline edge that separates the plate from the shell.
  // It is drawn inside the plate's own footprint, so the plate measures as the
  // plate and the seam it keeps is the declared gap rather than its shadow.
  group.add(
    plate(length - 0.4, 0.3, width - 0.4, [0, -thickness / 2 - 0.05, 0], "silkscreen", "#0b0c0d", 3.6),
  );
  // The tension arm is a cantilever, not a spring: it presses the switch.
  const armLength = length * 0.34;
  group.add(
    plate(armLength, 0.45, 3.2, [-length * 0.1, -thickness / 2 - 0.6, side * -width * 0.22], part.material, part.tint, 0.4),
  );
  group.add(
    plate(1.4, 1.3, 3.2, [-length * 0.1 - armLength / 2 + 0.6, -thickness / 2 - 1.2, side * -width * 0.22], part.material, part.tint, 0.3),
  );
  // The hinge lugs at the rear edge, where the plate clips into the shell.
  for (const s of [-1, 1]) {
    group.add(
      plate(2.4, 1.1, 2.2, [length / 2 - 1.6, -thickness / 2 - 0.4, s * width * 0.28], part.material, part.tint, 0.3),
    );
  }
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Board                                                                     */
/* -------------------------------------------------------------------------- */

export function buildMousePcb(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = mouseLayout(config);
  const shape = part.shape as Extract<PartShape, { kind: "board" }>;
  const { length, thickness, width, variant, mask, placements } = shape;
  const halfLength = length / 2;

  /*
   * A mouse board is cut to the inside of the shell, not to a rectangle: wide
   * under the buttons, scalloped where the screw bosses come through, with a
   * window at the front for the sensor to look through.
   */
  const outline: Array<[number, number]> = [
    [-halfLength, -width / 2],
    [halfLength - 14, -width / 2],
    [halfLength - 11, -width / 2 + 3],
    [halfLength - 11, -6],
    [halfLength - 5, -6],
    [halfLength - 5, 6],
    [halfLength - 11, 6],
    [halfLength - 11, width / 2 - 3],
    [halfLength - 14, width / 2],
    [-halfLength + 3, width / 2],
    [-halfLength, width / 2 - 3],
  ];
  const board = shapeFromPoints(outline);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const hole = new Path();
      hole.absarc(sx * (halfLength - 8), 0, 1.3, 0, Math.PI * 2, true);
      board.holes.push(hole);
    }
  }
  // Two slots that let the side-button switches sit flush in the edge.
  if (config.sideButtons) {
    for (let i = 0; i < config.sideButtons; i += 1) {
      const slot = new Path();
      const x = -halfLength + 24 + i * 11;
      slot.moveTo(x - 3, -width / 2);
      slot.lineTo(x + 3, -width / 2);
      slot.lineTo(x + 3, -width / 2 + 3.4);
      slot.lineTo(x - 3, -width / 2 + 3.4);
      slot.closePath();
      board.holes.push(slot);
    }
  }

  const plan = pcbPlan({
    variant,
    length,
    width,
    mask: mask ?? "#1b5c3b",
    fingers: 0,
    tongueWidth: width,
    layers: shape.layers ?? 2,
    placements: placements ?? [],
  });

  const boardGeometry = extrudeFlat(board, thickness);
  planarUV(boardGeometry, plan.scale, PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT, 2);
  const maps = pcbMaps(plan);
  const boardMesh = mesh(
    boardGeometry,
    "solderMask",
    mask,
    maps
      ? {
          map: maps.map,
          roughnessMap: maps.roughnessMap,
          normalMap: maps.normalMap,
          normalScale: 0.8,
        }
      : undefined,
  );
  group.add(boardMesh);

  // Footprints: the geometry the drawing pass routed to, so the pads in the
  // texture always have a package standing on them. A footprint that would
  // overhang the board's own outline is left to the drawing instead.
  for (const placement of placements ?? []) {
    if (placement.role === "cap" || placement.role === "resistor") continue;
    if (Math.abs(placement.x) + (placement.length + 0.5) / 2 > halfLength - 0.6) continue;
    group.add(
      plate(
        placement.length + 0.5,
        0.16,
        placement.width + 0.5,
        [placement.x, thickness / 2 + 0.08, placement.z],
        "gold",
        undefined,
        0.3,
      ),
    );
  }
  // The row of test pads a factory probes before the board ever sees a shell.
  const testPads: Placement[] = [];
  for (let i = 0; i < 6; i += 1) {
    testPads.push({ at: [-halfLength + 8 + i * 3.2, thickness / 2 + 0.06, -width / 2 + 3.4] });
  }
  group.add(instanced(slabGeometry(1.6, 0.12, 1.6, 0.2), "gold", testPads));
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Sensor                                                                    */
/* -------------------------------------------------------------------------- */

export function buildOpticalSensor(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const mark = chipMarkMap({ maker: config.marks.word, part: config.marks.code, date: "", extra: `${config.sensor.dpi[1]} DPI` });

  const body = roundedBoxGeometry([9, 2.4, 7.5], 0.2, 3);
  if (mark) topFacingUV(body, 9, 7.5, 0.06);
  group.add(mesh(body, "epoxy", undefined, mark ? { map: mark } : undefined));
  // Pin 1: the dot that orients the package on the board.
  const dot = mesh(cylinderGeometry(0.34, 0.08, 16), "silkscreen");
  dot.position.set(-3.6, 1.24, -2.9);
  group.add(dot);
  // The moulded lens under the package, and the window it looks through.
  group.add(plate(8.4, 0.6, 6.4, [0, -1.1, 0], "ledLens", config.ledTint, 1.4));
  const barrel = mesh(cylinderGeometry(1.7, 1, 20), "plasticShell", "#101113");
  barrel.position.set(0, -1.9, 0);
  group.add(barrel);
  // The emitter: beside the package, aimed at the mat rather than at the wall.
  const emitter = mesh(cylinderGeometry(1.2, 1.6, 18), "ledLens", config.ledTint);
  emitter.position.set(5.2, -1.2, 0);
  group.add(emitter);
  group.add(plate(1.4, 0.8, 1.4, [5.2, -0.2, 0], "plasticShell", "#141518", 0.3));
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Switches                                                                  */
/* -------------------------------------------------------------------------- */

export function buildMicroswitch(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const optical = config.switches.kind === "optical";
  /*
   * The body is the library's switch, not a scaled-down sketch of one: a
   * microswitch is a 13 mm shell and this is what 13 mm looks like next to the
   * board it sits on. The lever above it and the folded legs below are part of
   * the same envelope, which is what the part's declared shape bounds.
   */
  const module = optical ? COMPONENT_LIBRARY.opticalSwitch : COMPONENT_LIBRARY.microswitch;
  const length = module.length;
  const height = module.height;
  const width = module.width;
  const half = { x: length / 2, y: height / 2, z: width / 2 };

  const body = roundedBoxGeometry([length - 0.4, height, width], 0.5, 3);
  group.add(mesh(body, "plasticShell", optical ? config.accentTint : "#1a1c1f"));
  // Two tin-plated clips, and the lid seam across the top of the body.
  for (const side of [-1, 1]) {
    group.add(plate(0.7, height - 0.4, width + module.clips, [side * (half.x - 0.5), 0, 0], "metalShell", undefined, 0.2));
  }
  group.add(plate(length - 0.4, 0.2, width + 0.2, [0, half.y, 0], "plasticShell", "#26292d", 0.4));

  if (optical) {
    // Emitter and receiver sit across the gap; the blade on the button cuts the
    // beam, so there is no contact to wear and nothing to debounce.
    const towers: Array<[number, MaterialId, string | undefined]> = [
      [-1, "ledLens", config.ledTint],
      [1, "epoxy", undefined],
    ];
    for (const [side, material, tint] of towers) {
      const tower = roundedBoxGeometry([3.4, 3.4, width - 1], 0.3, 2);
      const m = mesh(tower, material, tint);
      m.position.set(side * (half.x * 0.4), half.y + 1.2, 0);
      group.add(m);
    }
    group.add(plate(1.2, 2.6, 3, [0, half.y + 0.6, 0], "metalShell", undefined, 0.1));
    group.add(plate(length - 1.4, 0.25, 3, [0, half.y + 1.6, 0], "plasticShell", "#101113", 0.2));
  } else {
    // The metal leaf-spring lever: the part that snaps over centre.
    const lever = plate(length * 0.66, 0.25, width * 0.5, [length * 0.06, half.y + module.lever, 0], "metalShell", undefined, 0.2);
    lever.rotation.z = -0.14;
    group.add(lever);
    const actuator = mesh(cylinderGeometry(0.6, 1.3, 14), "plasticShell", "#0f1012");
    actuator.position.set(half.x * 0.7, half.y + 0.9, 0);
    group.add(actuator);
  }

  // Three solder legs, folded down the sides the way a real switch is mounted.
  const legTops: Placement[] = [];
  const legSides: Placement[] = [];
  const legZ = half.z + module.clips * 0.5;
  for (let i = 0; i < module.pins; i += 1) {
    const x = (i - (module.pins - 1) / 2) * (length * 0.34);
    for (const side of [-1, 1]) {
      legTops.push({ at: [x, -half.y - 0.35, side * legZ] });
      legSides.push({ at: [x, -half.y - 0.35 - module.legDrop / 2, side * legZ] });
    }
  }
  group.add(instanced(slabGeometry(1.2, 0.25, module.clips + 0.4, 0.1), "metalShell", legTops));
  group.add(instanced(slabGeometry(1.2, module.legDrop, 0.25, 0.1), "metalShell", legSides));
  return group;
}

export function buildMiddleSwitch(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  group.add(mesh(roundedBoxGeometry([4.6, 3.2, 4.2], 0.24, 3), "plasticShell", "#1a1c1f"));
  group.add(plate(3.6, 0.2, 1.2, [0, 1.7, 1.5], "metalShell", undefined, 0.2));
  const actuator = mesh(cylinderGeometry(0.45, 0.9, 14), "plasticShell", "#0f1012");
  actuator.position.set(0, 2.0, 1.5);
  group.add(actuator);
  const legs: Placement[] = [];
  for (let i = 0; i < 3; i += 1) {
    const x = (i - 1) * 1.4;
    for (const side of [-1, 1]) legs.push({ at: [x, -1.7, side * 2.2] });
  }
  group.add(instanced(slabGeometry(0.6, 0.2, 0.9, 0.1), "metalShell", legs));
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Scroll wheel assembly                                                     */
/* -------------------------------------------------------------------------- */

export function buildScrollWheelAssembly(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = mouseLayout(config);
  const radius = dims.wheel.tyre / 2;
  const width = dims.wheel.tyreWidth;

  // Tyre, with a moulded ridge and a groove either side of it.
  const tyre = ringGeometry(radius, radius * 0.34, width, 40, "z");
  group.add(mesh(tyre, "rubber", config.wheel.tint ?? config.accentTint));
  group.add(mesh(ringGeometry(radius + 0.25, radius * 0.5, width * 0.28, 32, "z"), "rubber", config.accentTint));

  // The slotted encoder disc: one slot per detent the variant is built with.
  const slots = dims.wheel.detents;
  const disc = circleShape(radius * 0.62, 48);
  for (let i = 0; i < slots; i += 1) {
    const slot = new Path();
    const a0 = (i / slots) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / slots / 2.4;
    const inner = radius * 0.36;
    const outer = radius * 0.6;
    slot.moveTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    slot.lineTo(Math.cos(a0) * outer, Math.sin(a0) * outer);
    slot.lineTo(Math.cos(a1) * outer, Math.sin(a1) * outer);
    slot.lineTo(Math.cos(a1) * inner, Math.sin(a1) * inner);
    slot.closePath();
    disc.holes.push(slot);
  }
  const encoder = extrudeFlat(disc, width * 0.7);
  encoder.rotateX(Math.PI / 2);
  group.add(mesh(encoder, "plasticShell", "#15171a"));

  // The readout: an emitter one side of the slots and a receiver the other.
  const optical = config.switches.kind === "optical" || config.rgb;
  for (const side of [-1, 1]) {
    const tower = roundedBoxGeometry([2.2, 4.6, 1.6], 0.2, 2);
    const m = mesh(tower, optical && side < 0 ? "ledLens" : "epoxy", side < 0 ? config.ledTint : undefined);
    m.position.set(0, radius * 0.1, side * (width * 0.72));
    group.add(m);
  }
  // Mechanical contact readout, on the wheels that use it instead.
  if (!optical) {
    for (const side of [-1, 1]) {
      group.add(plate(3.4, 0.3, 0.5, [0, -radius * 0.2, side * (width * 0.62)], "metalShell", undefined, 0.1));
    }
  }

  // Detent spring: the click between scrolls is this coil being pushed aside.
  for (let i = 0; i < 7; i += 1) {
    const coil = mesh(ringGeometry(1.1, 0.62, 0.42, 14, "z"), "metalShell");
    coil.position.set(-radius * 0.5 + i * 0.9, -radius * 0.72, 0);
    group.add(coil);
  }
  group.add(plate(4.4, 0.32, 0.32, [-radius * 0.5 - 1.8, -radius * 0.72, 0], "metalShell", undefined, 0.1));

  // Axle and bracket: the axle bridges the two towers and the bracket holds it.
  group.add(
    mesh(cylinderGeometry(1.1, width + 2.6, 16, 0, "z"), "metalShell"),
  );
  for (const side of [-1, 1]) {
    group.add(
      plate(4.6, 1.2, 5.4, [0, radius * 0.14, side * (width / 2 + 1.1)], "plasticShell", "#1d2023", 0.3),
    );
  }
  group.add(plate(5.4, 0.9, width + 3, [-1.2, -radius * 0.5, 0], "plasticShell", "#1d2023", 0.3));
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Side buttons, DPI, lighting                                               */
/* -------------------------------------------------------------------------- */

export function buildSideButtons(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const count = Math.max(1, config.sideButtons);
  for (let i = 0; i < count; i += 1) {
    const x = (i - (count - 1) / 2) * 11;
    const cap = roundedBoxGeometry([10.4, 6.4, 2.6], 1.1, 3);
    const capMesh = mesh(cap, part.material, part.tint);
    capMesh.position.set(x, 0.6, 0);
    group.add(capMesh);
    // Stem, then the tactile switch it presses.
    const stem = mesh(cylinderGeometry(1.1, 3.4, 12), "plasticShell", "#15171a");
    stem.position.set(x, 0.4, -2.2);
    group.add(stem);
    const switchBody = roundedBoxGeometry([4.4, 3.6, 3], 0.2, 2);
    const switchMesh = mesh(switchBody, "plasticShell", "#1a1c1f");
    switchMesh.position.set(x, -0.4, -3.6);
    group.add(switchMesh);
    for (const side of [-1, 1]) {
      group.add(plate(0.6, 0.18, 0.8, [x + side * 1.6, -2.2, -4.4], "metalShell", undefined, 0.1));
    }
  }
  // The slot the caps drop into, so the gap around them is a real edge.
  group.add(plate(count * 11 + 3, 0.6, 1.4, [0, -2.6, 1.4], "silkscreen", "#0b0c0d", 0.3));
  return group;
}

export function buildDpiButton(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  group.add(mesh(roundedBoxGeometry([6.2, 2.4, 3.4], 0.7, 3), part.material, part.tint));
  const stem = mesh(cylinderGeometry(0.9, 2.4, 12), "plasticShell", "#15171a");
  stem.position.set(0, -0.8, 0);
  group.add(stem);
  const led = mesh(roundedBoxGeometry([1.6, 1.2, 1.6], 0.3, 2), "ledLens", config.ledTint);
  led.position.set(3.4, -0.4, 0);
  group.add(led);
  return group;
}

export function buildLedStrip(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = mouseLayout(config);
  const stripY = -2.4;

  const pipes: Placement[] = [];
  const diffusers: Placement[] = [];
  // The strip itself runs the inside of the seam, front to tail.
  for (const side of [-1, 1]) {
    group.add(
      plate(
        dims.L * 0.78,
        0.9,
        1.6,
        [0, stripY, side * (dims.halfW - 3.4)],
        "plasticShell",
        "#141518",
        0.3,
      ),
    );
    // Light pipes carry the glow up the side of the shell, and a diffuser
    // spreads each one so the light reads as a band rather than as dots.
    for (let i = -2; i <= 2; i += 1) {
      pipes.push({ at: [i * dims.L * 0.14, stripY + 3.4, side * (dims.halfW - 3)] });
      diffusers.push({ at: [i * dims.L * 0.14, stripY + 6.6, side * (dims.halfW - 3)] });
    }
  }
  group.add(instanced(slabGeometry(3.4, 6.4, 1.1, 0.3), "plasticClear", pipes, config.ledTint));
  group.add(instanced(slabGeometry(4.4, 2.2, 0.5, 0.4), "plasticClear", diffusers, config.ledTint));
  // Addressable LEDs along the strip: each one is its own zone.
  const leds: Placement[] = [];
  for (let i = -5; i <= 5; i += 1) {
    for (const side of [-1, 1]) {
      leds.push({ at: [i * dims.L * 0.07, stripY, side * (dims.halfW - 3.4)] });
    }
  }
  group.add(instanced(roundedBoxGeometry([1.5, 0.7, 0.9], 0.15, 2), "ledLens", leds, config.ledTint));
  // The strip wraps the nose between the light pipes, where the glow reads
  // under the buttons.
  group.add(
    plate(dims.L * 0.26, 0.9, 1.6, [dims.halfL - dims.L * 0.2, stripY, 0], "plasticShell", "#141518", 0.3),
  );
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Power: battery, cover, slider                                             */
/* -------------------------------------------------------------------------- */

export function buildBattery(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config?.battery) return group;

  if (config.battery.kind === "aa") {
    // The cell itself: a can, a wrapper and a raised button terminal.
    const cell = cylinderGeometry(7.25, 50.5, 32, 0, "x");
    group.add(mesh(cell, "plasticShell", config.battery.tint));
    group.add(
      mesh(cylinderGeometry(7.05, 30, 32, 0, "x"), "nylonBraid", "#1b1c1e"),
    );
    const button = mesh(cylinderGeometry(2.4, 1.6, 20), "metalShell");
    button.rotation.z = Math.PI / 2;
    button.position.set(26, 0, 0);
    group.add(button);
    group.add(mesh(cylinderGeometry(6.9, 0.5, 32, 0, "x"), "metalShell").translateX(-25.4));
    // The bay: a holder, a spring at the negative end and a flat contact.
    for (const side of [-1, 1]) {
      group.add(plate(56, 3.2, 1.4, [0, -7.4, side * 8.6], "plasticShell", config.accentTint, 0.3));
    }
    group.add(plate(56, 1.2, 17, [0, -8.6, 0], "plasticShell", config.accentTint, 0.4));
    for (let i = 0; i < 6; i += 1) {
      const coil = mesh(ringGeometry(3.1, 2.2, 0.7, 16, "x"), "metalShell");
      coil.position.set(-28 + i * 1.4, 0, 0);
      group.add(coil);
    }
    group.add(plate(2.6, 0.5, 9, [-27.6, 0, 0], "metalShell", undefined, 0.3));
    group.add(plate(1.2, 9, 9, [26.4, 0, 0], "metalShell", undefined, 0.3));
    return group;
  }

  // A LiPo pouch: a soft cell, a small protection board and two leads.
  group.add(mesh(roundedBoxGeometry([44, 5.6, 28], 1.4, 3), "plasticShell", config.battery.tint));
  group.add(plate(43, 5.8, 27, [0, 0.1, 0], "nylonBraid", "#212327", 1.2));
  group.add(mesh(roundedBoxGeometry([7, 1.4, 12], 0.3, 2), "plasticShell", "#1f5d3a").translateX(24));
  const chip = mesh(roundedBoxGeometry([2.4, 0.9, 2.4], 0.2, 2), "epoxy");
  chip.position.set(24, 1.1, -3.4);
  group.add(chip);
  for (const side of [-1, 1]) {
    const lead = mesh(cylinderGeometry(0.55, 12, 12, 0, "x"), "copper");
    lead.position.set(28, 0.4, side * 3.4);
    group.add(lead);
  }
  group.add(mesh(roundedBoxGeometry([4, 2, 6], 0.3, 2), "plasticClear", "#e8e6df").translateX(33));
  return group;
}

export function buildBatteryCover(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  group.add(plate(52, 1.1, 30, [0, 0, 0], part.material, part.tint, 2.6));
  for (const side of [-1, 1]) {
    group.add(plate(52, 1.6, 1.2, [0, -0.9, side * 13], part.material, part.tint, 0.3));
  }
  // The grip ridges you push on, and the detent that holds it closed.
  for (let i = -2; i <= 2; i += 1) {
    group.add(plate(1.4, 0.5, 24, [i * 6, 0.7, 0], "nylonBraid", "#1e2023", 0.3));
  }
  const catch1 = mesh(roundedBoxGeometry([4, 1.2, 3], 0.3, 2), part.material, part.tint);
  catch1.position.set(26, -0.4, 0);
  group.add(catch1);
  return group;
}

export function buildPowerSlider(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  group.add(plate(8, 1.2, 3, [0, 0, 0], part.material, config.accentTint, 0.4));
  group.add(plate(3.2, 1.4, 3.2, [-1.6, 1, 0], part.material, config.accentTint, 0.6));
  for (let i = -1; i <= 1; i += 1) {
    group.add(plate(0.5, 0.5, 3.4, [-1.6 + i * 1.1, 1.8, 0], "nylonBraid", "#15171a", 0.1));
  }
  for (const side of [-1, 1]) {
    group.add(plate(2.2, 0.4, 1.2, [2.6, -0.4, side * 1.2], "gold", undefined, 0.1));
  }
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Radio and connectors                                                      */
/* -------------------------------------------------------------------------- */

export function buildRadio(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const mark = chipMarkMap({ maker: config.marks.word, part: `${config.marks.code}-R`, date: "" });
  const body = roundedBoxGeometry([5, 1, 5], 0.12, 3);
  if (mark) topFacingUV(body, 5, 5, 0.08);
  group.add(mesh(body, "epoxy", undefined, mark ? { map: mark } : undefined));
  const dot = mesh(cylinderGeometry(0.24, 0.06, 12), "silkscreen");
  dot.position.set(-2, 0.53, -2);
  group.add(dot);
  // The antenna is copper geometry, not a part: a meander along the board edge.
  for (let i = 0; i < 5; i += 1) {
    group.add(plate(0.32, 0.1, 2.6, [0, 0.6, -6.4 + i * 1.4], "copper", undefined, 0.1));
    group.add(plate(1.4, 0.1, 0.32, [-0.5, 0.6, -6.4 + i * 1.4 + 0.7], "copper", undefined, 0.1));
  }
  group.add(plate(0.32, 0.1, 7, [1.2, 0.6, -3], "copper", undefined, 0.1));
  // Its own crystal and two matching capacitors.
  group.add(mesh(roundedBoxGeometry([2.6, 0.8, 2], 0.2, 2), "crystalCan").translateX(-4.4));
  for (const side of [-1, 1]) {
    group.add(mesh(roundedBoxGeometry([1, 0.5, 0.6], 0.1, 2), "ceramic").translateX(-2.4).translateZ(side * 3));
  }
  return group;
}

export function buildReceiver(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config?.receiver) return group;
  const dock = config.receiver.kind === "dock";

  // The dongle: its own complete device, with its own board and antenna.
  group.add(plate(15, 5.4, 11, [0, 0, 0], part.material, part.tint, 1.4));
  group.add(plate(6.4, 3.6, 9, [10.4, 0, 0], "plasticShell", "#15171a", 0.6));
  for (let i = 0; i < 4; i += 1) {
    group.add(plate(3.4, 0.16, 1.2, [10.4, 1.9, -3 + i * 2], "gold", undefined, 0.15));
  }
  group.add(plate(12, 0.7, 9, [0, 2.9, 0], "solderMask", config.pcbTint, 0.4));
  const chip = mesh(roundedBoxGeometry([2.4, 0.7, 2.2], 0.15, 2), "epoxy");
  chip.position.set(-2.4, 3.4, 0);
  group.add(chip);
  for (let i = 0; i < 4; i += 1) {
    group.add(plate(0.3, 0.5, 2.2, [2 + i * 0.9, 3, 0], "copper", undefined, 0.1));
  }
  // The cap over the contacts you press to pair it.
  group.add(mesh(cylinderGeometry(1, 0.7, 16), "plasticShell", "#26292d").translateX(-6));

  if (dock) {
    // A cradle at the tail: the dongle parks in it and charges through two pins.
    group.add(plate(16, 1.4, 16, [0, -4.6, 0], "plasticShell", config.accentTint, 1.6));
    for (const side of [-1, 1]) {
      group.add(plate(16, 7, 1.6, [0, -1, side * 7], "plasticShell", config.accentTint, 0.6));
    }
    for (const side of [-1, 1]) {
      const pin = mesh(cylinderGeometry(0.5, 2.6, 12), "gold");
      pin.rotation.z = Math.PI / 2;
      pin.position.set(-6, -2.6, side * 2.4);
      group.add(pin);
    }
  }
  return group;
}

export function buildUsbCPort(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  // The shell: an oval ring, so you can see into the opening. The profile is
  // drawn in the plan and then stood up, so the port is 9 mm wide, 3.6 mm tall
  // and 8.4 mm deep, open towards the nose.
  const outer = shapeFromPoints(roundedRectPoints(3.6, 9, 1.7));
  const inner = shapeFromPoints(roundedRectPoints(2.9, 8.2, 1.5), true);
  outer.holes.push(inner);
  const shell = extrudeFlat(outer, 8.4);
  shell.rotateZ(-Math.PI / 2);
  group.add(mesh(shell, "metalShell"));
  // The moulded tongue, with its two rows of pins.
  group.add(plate(6, 1.1, 6.6, [0.6, 0, 0], "plasticShell", "#15171a", 0.5));
  for (let i = 0; i < 8; i += 1) {
    for (const side of [-1, 1]) {
      group.add(plate(2.2, 0.16, 0.42, [0.4, side * 0.62, -3 + i * 0.86], "gold", undefined, 0.1));
    }
  }
  // Through-hole legs down into the board, because charging force arrives
  // sideways and a surface-mount pad tears off first.
  for (const side of [-1, 1]) {
    for (const z of [-3.4, 3.4]) {
      const leg = mesh(cylinderGeometry(0.5, 3, 10), "metalShell");
      leg.position.set(-4.4, -1.6 + side * 0.2, z * 0.6);
      group.add(leg);
    }
  }
  return group;
}

export function buildCableClamp(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  for (const side of [-1, 1]) {
    group.add(plate(11, 4.2, 1.2, [0, 0, side * 2.6], part.material, config.accentTint, 0.3));
  }
  group.add(plate(11, 1.1, 6, [0, -2.1, 0], part.material, config.accentTint, 0.3));
  // The two fingers that bite the jacket: what stops the cable pulling out.
  for (const side of [-1, 1]) {
    const finger = plate(4.6, 4.4, 0.9, [side * 2.6, 0.4, side * 0.8], part.material, config.accentTint, 0.3);
    finger.rotation.y = side * 0.22;
    group.add(finger);
  }
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Cable and plug                                                            */
/* -------------------------------------------------------------------------- */

export function buildMouseCable(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const jacketMaterial: MaterialId = config.connection.braided ? "nylonBraid" : part.material;
  const jacketTint = config.connection.braided ? config.accentTint : part.tint;
  const radius = config.body.form === "esports" ? 2.1 : 2.6;

  /*
   * The cord is exactly as long as the run the part list declares, and that run
   * is the distance between the board it leaves and the plug it reaches. A boot
   * that was drawn at a fixed length would leave an end floating whenever the
   * body changed size, which is the fault this end of the assembly test looks
   * for.
   */
  const shape = part.shape as Extract<PartShape, { kind: "tube" }>;
  const run = Math.max(12, shape.size[0]);
  const tail = -run / 2;

  // The strain-relief boot fills the gap between jacket and shell, and its
  // rings are what give the bend at the exit something to work against.
  const bootLength = Math.min(24, run * 0.4);
  const boot = cylinderGeometry(radius + 1.6, bootLength, 24, radius + 0.2, "x");
  const bootMesh = mesh(boot, "rubber", config.accentTint);
  bootMesh.position.x = tail + bootLength / 2;
  group.add(bootMesh);
  for (let i = 0; i < 3; i += 1) {
    const ring = mesh(ringGeometry(radius + 1.8, radius + 0.6, 0.8, 20, "x"), "rubber", config.accentTint);
    ring.position.x = tail + 2.5 + i * 2.2;
    group.add(ring);
  }

  // The jacket, hollow, so the conductors inside are visible in X-ray.
  const jacket = cylinderGeometry(radius, run, 24, radius - 0.5, "x");
  const jacketMesh = mesh(jacket, jacketMaterial, jacketTint);
  group.add(jacketMesh);

  // Conductors: two power, four signal and a drain, in the positions they hold
  // in a real cable, ending in a cross-section at the cut end.
  const conductors: Array<[number, number, string]> = [
    [0, 0, "copper"],
    [0.9, 0.9, "copper"],
    [-0.9, 0.9, "copper"],
    [0.9, -0.9, "copper"],
    [-0.9, -0.9, "copper"],
    [0, 1.4, "copper"],
    [0, -1.4, "copper"],
  ];
  for (const [z, y, material] of conductors) {
    const core = cylinderGeometry(radius * 0.26, run, 10, 0, "x");
    const m = mesh(core, material as MaterialId);
    m.position.set(0, y * (radius * 0.5), z * (radius * 0.5));
    group.add(m);
  }
  const foil = cylinderGeometry(radius - 0.9, Math.min(12, run * 0.4), 20, radius - 1.4, "x");
  const foilMesh = mesh(foil, "polyimide");
  foilMesh.position.x = tail + Math.min(6, run * 0.2);
  group.add(foilMesh);
  return group;
}

export function buildUsbPlug(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  // The shell is the same stamped tube a plug always is, drawn by the generic
  // plug-shell builder so the mouse and the drives cannot disagree about one.
  const shell = buildPartShape({ kind: "plugShell", length: 12, height: 4.5, width: 12, wall: 0.3, dimples: true });
  shell.position.set(3, 0, 0);
  group.add(shell);
  // The tongue inside it, with the four contacts on its face.
  group.add(plate(9, 1.7, 6.2, [4, 0, 0], "plasticShell", "#1d2024", 0.5));
  for (let i = 0; i < 4; i += 1) {
    group.add(plate(3.6, 0.14, 1.3, [3.4, 1, -3.9 + i * 2.6], "gold", undefined, 0.15));
  }
  // Where the cable enters the back of the plug.
  const boot = mesh(cylinderGeometry(3.1, 6, 20, 2.2, "x"), "rubber", config.accentTint);
  boot.position.x = -6;
  group.add(boot);
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Weight tray, thumb rest, wordmark, passives                               */
/* -------------------------------------------------------------------------- */

export function buildWeightTray(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const dims = mouseLayout(config);
  const tray = buildPartShape({
    kind: "tray",
    size: [dims.L * 0.46, dims.W * 0.5],
    height: 3,
    wall: 1.1,
    corner: 4,
    open: "up",
    ribs: false,
  });
  group.add(tray);
  // The steel plate that is the whole point of the tray.
  group.add(plate(dims.L * 0.4, 1.6, dims.W * 0.42, [0, -0.6, 0], "metalShell", undefined, 1.6));
  group.add(plate(2.4, 0.8, 6, [dims.L * 0.23, 1.2, 0], "plasticShell", config.accentTint, 0.3));
  const screw = mesh(cylinderGeometry(1.2, 0.9, 14), "metalShell");
  screw.position.set(-dims.L * 0.21, 1.4, 0);
  group.add(screw);
  return group;
}

export function buildThumbRest(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const body = roundedBoxGeometry([34, 22, 4], 2.6, 4);
  group.add(
    mesh(body, part.material, part.tint, {
      normalMap: matteNoiseNormal(variantSeed(config.id, "thumb")),
      normalScale: 0.9,
    }),
  );
  // A moulded rim, so the pad reads as overmoulded rather than laid on.
  group.add(plate(31, 1.6, 1, [0, 0, -1.5], part.material, part.tint, 0.6));
  // The end walls run up the pad's other axis, so the overmoulding has a lip
  // on all four sides rather than two.
  group.add(plate(1, 21, 1, [15.6, 0, -1.5], part.material, part.tint, 0.6));
  group.add(plate(1, 21, 1, [-15.6, 0, -1.5], part.material, part.tint, 0.6));
  return group;
}

export function buildWordmark(part: Part, device: Device): Group {
  const config = configFor(device);
  const group = new Group();
  if (!config) return group;
  const mark = chipMarkMap({
    maker: config.marks.word,
    part: config.marks.code,
    date: "typical",
    extra: config.colour.toUpperCase(),
    light: true,
  });
  const body = roundedBoxGeometry([26, 0.5, 7], 0.5, 2);
  if (mark) topFacingUV(body, 26, 7, 0.04);
  group.add(mesh(body, part.material, config.accentTint, mark ? { map: mark } : undefined));
  return group;
}

/* -------------------------------------------------------------------------- */
/*  Registry                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * The builders a mouse part can claim. `buildPart` only consults this table for
 * a device in the mouse category, so a board called `pcb` on a flash drive is
 * still the drive's own board.
 */
export const MOUSE_BUILDERS: Record<string, (part: Part, device: Device) => Group> = {
  "top-shell": buildMouseShell,
  "bottom-shell": buildMouseShell,
  feet: buildMouseFeet,
  screws: buildMouseScrews,
  "left-plate": buildMouseButtonPlate,
  "right-plate": buildMouseButtonPlate,
  pcb: buildMousePcb,
  sensor: buildOpticalSensor,
  "left-switch": buildMicroswitch,
  "right-switch": buildMicroswitch,
  "middle-switch": buildMiddleSwitch,
  "wheel-assembly": buildScrollWheelAssembly,
  "side-buttons": buildSideButtons,
  "dpi-button": buildDpiButton,
  "led-strip": buildLedStrip,
  battery: buildBattery,
  "battery-cover": buildBatteryCover,
  "power-slider": buildPowerSlider,
  radio: buildRadio,
  receiver: buildReceiver,
  "usb-c-port": buildUsbCPort,
  "cable-clamp": buildCableClamp,
  cable: buildMouseCable,
  "usb-plug": buildUsbPlug,
  "weight-tray": buildWeightTray,
  "thumb-rest": buildThumbRest,
  wordmark: buildWordmark,
};

