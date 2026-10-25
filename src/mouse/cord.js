/* Entigo mouse cord — the boot at the mouse, the cable, and the overmould at the
 * USB-A plug.
 *
 * The scanned models carry their plug and overmould roughly eleven millimetres
 * off the boot's centreline and snake the cable across to reach it. Shifting the
 * whole cord sideways (which is what the viewer used to do) centres the boot but
 * leaves the plug out to one side and the cable kinked, so the cord is rebuilt
 * here instead: every piece is generated on the model's own centreline, from the
 * boot's and the plug's positions in the scan, and the cable is a real swept
 * tube rather than a shifted copy of the baked one.
 *
 * Plain triangle data, like plug.js: no three, no textures. The path and the
 * swept tube come from cable.js, which the keyboard cord shares — both cords
 * are the same cable with a coil in the middle.
 */
import { coilPoints, smoothPath, sweep } from "./cable.js";
/* -------------------------------------------------------------------------- */
/*  Mesh builder                                                              */
/* -------------------------------------------------------------------------- */

function packNormal(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  x /= l;
  y /= l;
  z /= l;
  const d = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / d;
  let v = y / d;
  if (z < 0) {
    // Both folded values have to come from the original pair: writing u first
    // and then folding with the new u rotated the normals on the whole lower
    // half of the cable, which shaded as a torn seam along one side.
    const su = u < 0 ? -1 : 1;
    const sv = v < 0 ? -1 : 1;
    const fu = (1 - Math.abs(v)) * su;
    const fv = (1 - Math.abs(u)) * sv;
    u = fu;
    v = fv;
  }
  const q = (n) => Math.max(-127, Math.min(127, Math.round(n * 127)));
  return [q(u), q(v)];
}

function mesh() {
  const positions = [];
  const normals = [];
  const indices = [];
  let count = 0;

  const vertex = (p, n) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(...packNormal(n[0], n[1], n[2]));
    return count++;
  };

  const quad = (p0, p1, p2, p3, n0, n1, n2, n3) => {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    const cx = ay * bz - az * by;
    const cy = az * bx - ax * bz;
    const cz = ax * by - ay * bx;
    const mx = (n0[0] + n1[0] + n2[0] + n3[0]) / 4;
    const my = (n0[1] + n1[1] + n2[1] + n3[1]) / 4;
    const mz = (n0[2] + n1[2] + n2[2] + n3[2]) / 4;
    const flip = cx * mx + cy * my + cz * mz < 0;
    const P = flip ? [p0, p3, p2, p1] : [p0, p1, p2, p3];
    const N = flip ? [n0, n3, n2, n1] : [n0, n1, n2, n3];
    const a = vertex(P[0], N[0]);
    const b = vertex(P[1], N[1]);
    const c = vertex(P[2], N[2]);
    const d = vertex(P[3], N[3]);
    indices.push(a, b, c, a, c, d);
  };

  const tri = (p0, p1, p2, n) => {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    const cx = ay * bz - az * by;
    const cy = az * bx - ax * bz;
    const cz = ax * by - ay * bx;
    const flip = cx * n[0] + cy * n[1] + cz * n[2] < 0;
    const P = flip ? [p0, p2, p1] : [p0, p1, p2];
    indices.push(vertex(P[0], n), vertex(P[1], n), vertex(P[2], n));
  };

  return {
    quad,
    tri,
    done: () => ({
      positions: new Float32Array(positions),
      normals: new Int8Array(normals),
      indices: new Uint32Array(indices),
    }),
  };
}

/* -------------------------------------------------------------------------- */
/*  Profiles                                                                  */
/* -------------------------------------------------------------------------- */

/** A rounded rectangle in XY as an ordered ring of points with outward normals. */
function roundedRect(width, height, radius, segments = 6) {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.max(0.001, Math.min(radius, hw, hh));
  const corners = [
    [hw - r, hh - r, 0],
    [-(hw - r), hh - r, Math.PI / 2],
    [-(hw - r), -(hh - r), Math.PI],
    [hw - r, -(hh - r), Math.PI * 1.5],
  ];
  const ring = [];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= segments; i += 1) {
      const a = a0 + (Math.PI / 2) * (i / segments);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      ring.push({ x: cx + nx * r, y: cy + ny * r, nx, ny });
    }
  }
  return ring;
}

const circle = (radius, segments = 6) =>
  roundedRect(radius * 2, radius * 2, radius, segments);

/**
 * Loft a list of rings into a closed surface. Each ring is `{ z, cy, ring }` in
 * model millimetres; every ring must have the same number of points.
 *
 * `inner` gives, for the first and the last ring, the radius of the hole to
 * leave around the cable (0 closes the end with a disc). A boot whose taper
 * stops dead in a flat disc around a thinner cable reads as a washer pushed
 * onto it; ending the ring at the cable's own radius, with a hairline annulus,
 * lets the moulding grow out of the cable instead.
 */
function loft(rings, centreX, inner = [0, 0]) {
  const m = mesh();
  const at = (ring, p) => [centreX + p.x, ring.cy + p.y, ring.z];
  // The same point pulled in to `r` from the ring's centre, for the annulus.
  const holeAt = (ring, p, r) => {
    const l = Math.hypot(p.x, p.y) || 1;
    return [centreX + (p.x / l) * r, ring.cy + (p.y / l) * r, ring.z];
  };
  for (let s = 0; s < rings.length - 1; s += 1) {
    const A = rings[s];
    const B = rings[s + 1];
    for (let i = 0; i < A.ring.length; i += 1) {
      const j = (i + 1) % A.ring.length;
      const a = A.ring[i];
      const b = A.ring[j];
      const c = B.ring[j];
      const d = B.ring[i];
      m.quad(
        at(A, a),
        at(A, b),
        at(B, c),
        at(B, d),
        [a.nx, a.ny, 0],
        [b.nx, b.ny, 0],
        [c.nx, c.ny, 0],
        [d.nx, d.ny, 0],
      );
    }
  }
  // End caps: a disc, or an annulus out to the cable when the cable leaves here.
  const cap = (ring, nz, hole) => {
    for (let i = 0; i < ring.ring.length; i += 1) {
      const j = (i + 1) % ring.ring.length;
      const a = at(ring, ring.ring[i]);
      const b = at(ring, ring.ring[j]);
      if (hole > 0) {
        m.quad(
          holeAt(ring, ring.ring[i], hole), holeAt(ring, ring.ring[j], hole), b, a,
          [0, 0, nz], [0, 0, nz], [0, 0, nz], [0, 0, nz],
        );
      } else {
        m.tri([centreX, ring.cy, ring.z], a, b, [0, 0, nz]);
      }
    }
  };
  cap(rings[0], -1, inner[0]);
  cap(rings[rings.length - 1], 1, inner[1]);
  return m.done();
}

/* -------------------------------------------------------------------------- */
/*  Cord                                                                      */
/* -------------------------------------------------------------------------- */

/** A ring interpolated between two rounded-rect profiles. */
function blend(a, b, t) {
  return a.map((p, i) => {
    const q = b[i];
    return {
      x: p.x + (q.x - p.x) * t,
      y: p.y + (q.y - p.y) * t,
      nx: p.nx + (q.nx - p.nx) * t,
      ny: p.ny + (q.ny - p.ny) * t,
    };
  });
}

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Build the three pieces of a mouse cord, in model millimetres.
 *
 * `bootBox` is the baked strain relief at the mouse, `shellBox` the baked USB-A
 * sleeve, `overmoldBox` the baked overmould. Only their extents are used: the
 * pieces themselves are drawn on `centreX`, because that is where a real cord
 * leaves a mouse.
 */
export function buildCord({ bootBox, shellBox, overmoldBox, centreX }) {
  const bootY = (bootBox.min[1] + bootBox.max[1]) / 2;
  const plugY = (shellBox.min[1] + shellBox.max[1]) / 2 - 0.1;
  const plugFrontZ = shellBox.min[2];
  const plugBackZ = shellBox.max[2];
  const radius = 1.85;

  /* ---- the overmould: a rounded body, then a cone into the cable ---- */
  const bodyFront = plugBackZ - 0.15;
  const bodyLength = 11;
  const bodyRear = bodyFront + bodyLength;
  const rearZ = Math.min(overmoldBox.max[2], bodyRear + 8.5);
  const body = roundedRect(12.7, 5.7, 2.1, 6);
  // The neck is the cable's own diameter, not 2.1: the boot has to finish on the
  // cable it is gripping, with nothing left over to read as a collar.
  const neck = circle(radius + 0.14, 6);

  const overmoldRings = [];
  const stations = 9;
  for (let i = 0; i <= stations; i += 1) {
    const t = i / stations;
    const ring = blend(body, neck, smooth(Math.min(1, Math.max(0, (t - 0.42) / 0.58))));
    // A gentle barrel over the body, then the straight taper of the strain
    // relief; the last two rings shrink a touch so the cable enters smoothly.
    const scale = t < 0.42 ? 0.985 + 0.015 * Math.sin((t / 0.42) * Math.PI) : 1;
    overmoldRings.push({
      z: lerp(bodyFront, rearZ, t),
      cy: lerp(plugY, plugY, t),
      ring: ring.map((p) => ({ ...p, x: p.x * scale, y: p.y * scale })),
    });
  }
  const overmold = loft(overmoldRings, centreX, [0, radius - 0.06]);

  /* ---- the cable: out of the boot, onto the desk, round a coil, to the plug ---- */
  const desk = radius + 0.16;
  const bridge = desk + 2 * radius + 0.55;
  // The mice get the same coil the keyboards do: a flat spiral lying on the
  // desk, entered over the top and left from the rim. It has to fit between the
  // boot at the mouse's nose and the overmould behind the plug, so the coil is
  // sized from that run — and the plug itself never has to move for it.
  const run = bootBox.min[2] - rearZ;
  const r1 = Math.max(15, Math.min(21, run * 0.21));
  const pitch = 6.2;
  const r0 = r1 - 2 * pitch;
  const turns = 2;
  const coilZ = bootBox.min[2] - 13 - r1;
  // The coil sits where its inner end lines up with the cable's exit, so the
  // lead runs straight in instead of stepping sideways.
  const coilX = centreX - r0;
  const points = [
    [centreX, bootY, bootBox.max[2] - 2],
    [centreX, bootY, bootBox.min[2] - 3],
    [centreX, (bootY + bridge) / 2, (bootBox.min[2] + coilZ + r1) / 2],
    [centreX, bridge, coilZ + r1 + 2],
  ];
  points.push(...coilPoints({ centre: [coilX, 0, coilZ], r0, r1, turns, from: bridge, to: desk }));
  // Off the rim, then one eased bend back onto the plug's axis, straight in.
  const outX = coilX + r1;
  const tailStart = coilZ - 8;
  const tailEnd = rearZ + 10;
  const tailRun = tailStart - tailEnd;
  for (const t of [0.18, 0.42, 0.66, 0.87]) {
    const e = t * t * (3 - 2 * t);
    points.push([
      centreX + (outX - centreX) * (1 - e),
      desk + (plugY - desk) * e,
      tailStart - tailRun * t,
    ]);
  }
  points.push([centreX, plugY, rearZ + 4]);
  points.push([centreX, plugY, rearZ - 0.3]);
  const path = smoothPath(points, 2.2);
  const cable = sweep(path, radius, 12);

  /* ---- the boot at the mouse: a flared sleeve that grips the cable ---- */
  const bootFront = bootBox.min[2];
  const bootRear = bootBox.max[2];
  const bootRings = [];
  const bootStations = 7;
  for (let i = 0; i <= bootStations; i += 1) {
    const t = i / bootStations;
    // Wide where it meets the shell, round where it meets the cable, with the
    // little flare at the shell end that a moulded strain relief has.
    const flare = Math.exp(-((t - 0.86) ** 2) / 0.012) * 0.55;
    // It starts on the cable it is moulded onto and swells to the shell, so the
    // sleeve grows out of the cord rather than being a sleeve pushed over it.
    const r = lerp(radius + 0.16, 3.35, smooth(t)) + flare;
    bootRings.push({
      z: lerp(bootFront, bootRear, t),
      cy: bootY,
      ring: circle(r, 6),
    });
  }
  const boot = loft(bootRings, centreX, [radius - 0.06, 0]);

  return {
    boot,
    cable,
    path,
    overmold,
    bounds: {
      boot: { y: bootY, z0: bootFront, z1: bootRear },
      plug: { y: plugY, z0: plugFrontZ, z1: plugBackZ },
      overmold: { y: plugY, z0: bodyFront, z1: rearZ },
    },
  };
}
