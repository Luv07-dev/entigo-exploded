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
 * Plain triangle data, like plug.js: no three, no textures.
 */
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
 */
function loft(rings, centreX) {
  const m = mesh();
  const at = (ring, p) => [centreX + p.x, ring.cy + p.y, ring.z];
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
  // End caps: a fan from the centre of the first and the last ring.
  const cap = (ring, nz) => {
    for (let i = 0; i < ring.ring.length; i += 1) {
      const j = (i + 1) % ring.ring.length;
      m.tri(
        [centreX, ring.cy, ring.z],
        at(ring, ring.ring[i]),
        at(ring, ring.ring[j]),
        [0, 0, nz],
      );
    }
  };
  cap(rings[0], -1);
  cap(rings[rings.length - 1], 1);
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

  /* ---- the overmould: a rounded body, then a cone into the cable ---- */
  const bodyFront = plugBackZ - 0.15;
  const bodyLength = 11;
  const bodyRear = bodyFront + bodyLength;
  const rearZ = Math.min(overmoldBox.max[2], bodyRear + 8.5);
  const body = roundedRect(12.7, 5.7, 2.1, 6);
  const neck = circle(2.1, 6);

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
  const overmold = loft(overmoldRings, centreX);

  /* ---- the cable: a cubic between the overmould and the boot ---- */
  const startZ = rearZ - 0.3;
  const endZ = bootBox.min[2] + 0.4;
  const p0 = [centreX, plugY, startZ];
  const p3 = [centreX, bootY, endZ];
  const span = endZ - startZ;
  const sag = Math.min(4.2, Math.max(2.2, Math.abs(bootY - plugY) * 0.55 + 1.6));
  const p1 = [centreX, plugY - sag * 0.7, startZ + span * 0.38];
  const p2 = [centreX, bootY - sag, startZ + span * 0.72];

  const cubic = (t) => {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      u * u * u * p0[2] + 3 * u * u * t * p1[2] + 3 * u * t * t * p2[2] + t * t * t * p3[2],
    ];
  };

  const cableMesh = mesh();
  const SIDES = 14;
  const STATIONS = 34;
  const radius = 1.85;
  const rings = [];
  for (let i = 0; i <= STATIONS; i += 1) {
    const t = i / STATIONS;
    const p = cubic(t);
    const ahead = cubic(Math.min(1, t + 0.01));
    const behind = cubic(Math.max(0, t - 0.01));
    const dir = [ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]];
    const dl = Math.hypot(...dir) || 1;
    const d = dir.map((v) => v / dl);
    // The curve stays in the YZ plane, so the ring's first axis is X: that makes
    // the seam a consistent line down one side, as a moulded cable has.
    const u = [1, 0, 0];
    const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const points = [];
    for (let s = 0; s < SIDES; s += 1) {
      const a = (s / SIDES) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      points.push({
        p: [p[0] + u[0] * ca * radius + v[0] * sa * radius,
            p[1] + u[1] * ca * radius + v[1] * sa * radius,
            p[2] + u[2] * ca * radius + v[2] * sa * radius],
        n: [u[0] * ca + v[0] * sa, u[1] * ca + v[1] * sa, u[2] * ca + v[2] * sa],
      });
    }
    rings.push(points);
  }
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let s = 0; s < SIDES; s += 1) {
      const t = (s + 1) % SIDES;
      const A = rings[i];
      const B = rings[i + 1];
      cableMesh.quad(A[s].p, A[t].p, B[t].p, B[s].p, A[s].n, A[t].n, B[t].n, B[s].n);
    }
  }
  // End discs, so the cable is not a pipe when seen head-on.
  for (const [ring, nz] of [[rings[0], -1], [rings[rings.length - 1], 1]]) {
    const centre = [
      ring.reduce((s, q) => s + q.p[0], 0) / SIDES,
      ring.reduce((s, q) => s + q.p[1], 0) / SIDES,
      ring.reduce((s, q) => s + q.p[2], 0) / SIDES,
    ];
    for (let s = 0; s < SIDES; s += 1) {
      const t = (s + 1) % SIDES;
      cableMesh.tri(centre, ring[s].p, ring[t].p, [0, 0, nz]);
    }
  }
  const cable = cableMesh.done();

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
    const r = lerp(2.15, 3.35, smooth(t)) + flare;
    bootRings.push({
      z: lerp(bootFront, bootRear, t),
      cy: bootY,
      ring: circle(r, 6),
    });
  }
  const boot = loft(bootRings, centreX);

  return {
    boot,
    cable,
    overmold,
    bounds: {
      boot: { y: bootY, z0: bootFront, z1: bootRear },
      plug: { y: plugY, z0: plugFrontZ, z1: plugBackZ },
      overmold: { y: plugY, z0: bodyFront, z1: rearZ },
    },
  };
}
