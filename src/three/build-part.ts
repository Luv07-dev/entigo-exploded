import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Shape,
  TorusGeometry,
} from "three";
import { createMaterial } from "@/lib/materials";
import type { Device, Part, PartShape } from "@/lib/devices";

/* -------------------------------------------------------------------------- */
/*  Geometry helpers                                                          */
/* -------------------------------------------------------------------------- */

/**
 * A rounded rectangular slab whose length runs along X, thickness along Y and
 * width along Z. Built as an extruded rounded rectangle so the corners catch
 * light the way a moulded part does.
 */
export function slabGeometry(
  length: number,
  thickness: number,
  width: number,
  corner: number,
  segments = 8,
): BufferGeometry {
  const r = Math.min(corner, length / 2, width / 2);
  const x0 = -length / 2;
  const y0 = -width / 2;
  const shape = new Shape();

  shape.moveTo(x0 + r, y0);
  shape.lineTo(x0 + length - r, y0);
  shape.quadraticCurveTo(x0 + length, y0, x0 + length, y0 + r);
  shape.lineTo(x0 + length, y0 + width - r);
  shape.quadraticCurveTo(x0 + length, y0 + width, x0 + length - r, y0 + width);
  shape.lineTo(x0 + r, y0 + width);
  shape.quadraticCurveTo(x0, y0 + width, x0, y0 + width - r);
  shape.lineTo(x0, y0 + r);
  shape.quadraticCurveTo(x0, y0, x0 + r, y0);

  return extrudeFlat(shape, thickness, segments);
}

/** Extrude a 2D outline (in X/Z) into a flat plate with thickness along Y. */
export function extrudeFlat(shape: Shape, thickness: number, segments = 4): BufferGeometry {
  const geo = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: segments,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** A board outline from a polygon in the X/Z plane. */
function polygonPlate(points: Array<[number, number]>, thickness: number): BufferGeometry {
  const shape = new Shape();
  points.forEach(([x, z], index) => {
    if (index === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();
  return extrudeFlat(shape, thickness);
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
  const shape: PartShape = part.shape;

  let geometry: BufferGeometry;
  switch (shape.kind) {
    case "box":
      geometry = new BoxGeometry(shape.size[0], shape.size[1], shape.size[2]);
      break;
    case "plate":
      geometry = slabGeometry(
        shape.size[0],
        shape.thickness,
        shape.size[1],
        shape.corner,
      );
      break;
    case "cylinder": {
      geometry = new CylinderGeometry(shape.radius, shape.radius, shape.height, 28);
      const axis = shape.axis ?? "y";
      if (axis === "x") geometry.rotateZ(Math.PI / 2);
      if (axis === "z") geometry.rotateX(Math.PI / 2);
      break;
    }
    case "torus":
      geometry = new TorusGeometry(shape.radius, shape.tube, 16, 36);
      break;
  }

  group.add(mesh(geometry, part.material, part.tint));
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
    group.add(at(mesh(new BoxGeometry(15, 0.8, 13.6), M.plastic), 0, 2.8, 0));
    group.add(at(mesh(new BoxGeometry(15, 0.8, 13.6), M.plastic), 0, -2.8, 0));
    group.add(at(mesh(new BoxGeometry(15, 4.8, 0.8), M.plastic), 0, 0, -6.4));
    group.add(at(mesh(new BoxGeometry(15, 4.8, 0.8), M.plastic), 0, 0, 6.4));
    group.add(at(mesh(new BoxGeometry(0.8, 4.8, 12), M.plastic), -7.1, 0, 0));
    group.add(at(mesh(new BoxGeometry(1.2, 4.2, 0.5), M.plastic), 4, 0, -5.6));
    group.add(at(mesh(new BoxGeometry(1.2, 4.2, 0.5), M.plastic), 4, 0, 5.6));
    return group;
  },

  /** Upper half, with a raised label pad on the outside face. */
  "casing-upper": () => {
    const group = new Group();
    group.add(mesh(slabGeometry(44, 4.4, 18, 3.6), M.body));
    group.add(at(mesh(slabGeometry(30, 0.1, 10, 2.5), M.plastic), 0, 2.25, 0));
    return group;
  },

  /** Lower half, with a soft-touch pad underneath so it does not slide. */
  "casing-lower": () => {
    const group = new Group();
    group.add(mesh(slabGeometry(44, 4.4, 18, 3.6), M.body));
    group.add(at(mesh(slabGeometry(26, 0.12, 9, 2), "rubber"), 0, -2.25, 0));
    return group;
  },

  /** Split ring plus the moulded eye it posts through. */
  "keyring-loop": () => {
    const group = new Group();
    const ring = new Mesh(new TorusGeometry(3.4, 1.1, 16, 40), createMaterial(M.shell));
    ring.castShadow = true;
    group.add(ring);
    group.add(at(mesh(new BoxGeometry(6, 5.4, 7), M.plastic), -5.5, 0, 0));
    return group;
  },

  /** Four folded walls. The dimples are the click you feel in a port. */
  "usb-shell": () => {
    const group = new Group();
    group.add(at(mesh(new BoxGeometry(12, 0.4, 12), M.shell), 0, 2.05, 0));
    group.add(at(mesh(new BoxGeometry(12, 0.4, 12), M.shell), 0, -2.05, 0));
    group.add(at(mesh(new BoxGeometry(12, 4.5, 0.4), M.shell), 0, 0, -5.8));
    group.add(at(mesh(new BoxGeometry(12, 4.5, 0.4), M.shell), 0, 0, 5.8));
    for (const z of [-2, 2]) {
      group.add(at(mesh(new BoxGeometry(1.4, 0.5, 0.5), M.shell), 2.5, 2.3, z));
    }
    return group;
  },

  /** Amber stiffener with four gold pads at USB pitch. */
  "contact-plate": () => {
    const group = new Group();
    group.add(at(mesh(new BoxGeometry(7.2, 0.16, 11.6), M.poly), 0, -0.08, 0));
    for (const z of [-3.9, -1.3, 1.3, 3.9]) {
      group.add(at(mesh(new BoxGeometry(6, 0.36, 1.7), M.gold), 0, 0.2, z));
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
      group.add(at(mesh(new BoxGeometry(13, 0.03, 0.22), M.gold), -14.5, 0.47, z));
    }
    // Vias.
    for (const [x, z] of [
      [-8, -2.6],
      [-8, 2.6],
      [7.5, -2],
      [7.5, 2],
    ]) {
      const via = mesh(new CylinderGeometry(0.34, 0.34, 0.06, 16), M.gold);
      group.add(at(via, x, 0.47, z));
    }
    // Silkscreen footprint for each chip — the outline a technician follows.
    const outlineBox = (cx: number, cz: number, len: number, wid: number) => {
      const t = 0.22;
      group.add(at(mesh(new BoxGeometry(len, 0.03, t), M.ink), cx, 0.47, cz - wid / 2));
      group.add(at(mesh(new BoxGeometry(len, 0.03, t), M.ink), cx, 0.47, cz + wid / 2));
      group.add(at(mesh(new BoxGeometry(t, 0.03, wid), M.ink), cx - len / 2, 0.47, cz));
      group.add(at(mesh(new BoxGeometry(t, 0.03, wid), M.ink), cx + len / 2, 0.47, cz));
    };
    outlineBox(16, 0, 16.5, 12.2);
    outlineBox(3, 0, 8.4, 8.4);
    return group;
  },

  /** TSOP-48 flash with gull-wing legs down both long edges. */
  nand: () => {
    const group = new Group();
    group.add(mesh(new BoxGeometry(15, 1.2, 11), M.chip));
    for (let i = 0; i < 8; i += 1) {
      const x = -6.3 + i * 1.8;
      for (const z of [-6, 6]) {
        group.add(at(mesh(new BoxGeometry(0.5, 0.2, 1.4), M.shell), x, -0.5, z));
      }
    }
    const dot = mesh(new CylinderGeometry(0.45, 0.45, 0.06, 14), M.ink);
    group.add(at(dot, -6.2, 0.62, 4.2));
    return group;
  },

  /** QFN package: pads underneath, so only the body and index mark show. */
  controller: () => {
    const group = new Group();
    group.add(mesh(new BoxGeometry(7, 1.1, 7), M.chip));
    const dot = mesh(new CylinderGeometry(0.4, 0.4, 0.06, 14), M.ink);
    group.add(at(dot, -2.8, 0.57, 2.8));
    return group;
  },

  /** 3225 SMD crystal, low enough to fit under a 4.4 mm casing half. */
  crystal: () => {
    const group = new Group();
    group.add(mesh(new BoxGeometry(3.2, 0.8, 2.5), M.crystal));
    for (const x of [-1, 1]) {
      group.add(at(mesh(new BoxGeometry(0.9, 0.12, 1.9), M.gold), x, -0.45, 0));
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
        group.add(at(mesh(new BoxGeometry(1.6, 0.9, 0.8), M.ceramic), x, y, z));
      } else {
        group.add(at(mesh(new CylinderGeometry(0.5, 0.5, 1.0, 18), M.ceramic), x, y, z));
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
      group.add(at(mesh(new BoxGeometry(1.0, 0.6, 2.0), M.chip), x, y, z));
      for (const dx of [-0.34, 0.34]) {
        group.add(at(mesh(new BoxGeometry(0.32, 0.64, 2.04), M.shell), x + dx, y, z));
      }
    });
    return group;
  },

  /** Activity LED: dark body with a glowing lens on top. */
  led: () => {
    const group = new Group();
    group.add(mesh(new BoxGeometry(1.6, 0.5, 0.8), M.chip));
    group.add(at(mesh(new BoxGeometry(1.4, 0.3, 0.7), M.led), 0, 0.36, 0));
    return group;
  },

  /** Write-protect slide: a moulded thumb grip and the foot it moves. */
  "write-protect": () => {
    const group = new Group();
    group.add(mesh(new BoxGeometry(6, 3.2, 2.4), M.plastic));
    group.add(at(mesh(new BoxGeometry(4.4, 1.2, 0.7), M.plastic), 0, 0, -1.4));
    group.add(at(mesh(new BoxGeometry(1.6, 0.7, 0.8), M.gold), 0, 0, 1.5));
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
      return shape.size[1] / 2;
    case "plate":
      return shape.thickness / 2;
    case "cylinder":
      return (shape.axis === "y" || shape.axis === undefined ? shape.height : shape.radius * 2) / 2;
    case "torus":
      return shape.radius + shape.tube;
    default:
      return 2;
  }
}
