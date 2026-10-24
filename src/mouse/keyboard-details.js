/* Entigo keyboard details — the printed marks a scan does not carry.
 *
 * The G413 Carbon has two things on its top bezel that no mesh in the scan
 * models: the white Logitech G badge at the back right, and the two status
 * indicators (caps lock and game mode) beside it. They are surface decals a
 * fraction of a millimetre thick, drawn here on the plate's own centreline so
 * they travel with it when the model is exploded.
 *
 * Plain triangle data in model millimetres, like plug.js: no three, no textures.
 */

/** Two int8 per normal, octahedral — the packing `_uploadMesh` unpacks. */
function packNormal(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  x /= l; y /= l; z /= l;
  const d = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / d, v = y / d;
  if (z < 0) {
    const su = u < 0 ? -1 : 1, sv = v < 0 ? -1 : 1;
    const fu = (1 - Math.abs(v)) * su, fv = (1 - Math.abs(u)) * sv;
    u = fu; v = fv;
  }
  const q = (n) => Math.max(-127, Math.min(127, Math.round(n * 127)));
  return [q(u), q(v)];
}

function mesh() {
  const positions = [];
  const normals = [];
  const indices = [];
  let count = 0;
  const vertex = (x, y, z, nx, ny, nz) => {
    positions.push(x, y, z);
    normals.push(...packNormal(nx, ny, nz));
    return count++;
  };
  /** A flat quad, wound so its normal agrees with (nx, ny, nz). */
  const quad = (a, b, c, d, n) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const wx = uy * vz - uz * vy, wy = uz * vx - ux * vz, wz = ux * vy - uy * vx;
    const P = wx * n[0] + wy * n[1] + wz * n[2] < 0 ? [a, d, c, b] : [a, b, c, d];
    const i0 = vertex(P[0][0], P[0][1], P[0][2], n[0], n[1], n[2]);
    const i1 = vertex(P[1][0], P[1][1], P[1][2], n[0], n[1], n[2]);
    const i2 = vertex(P[2][0], P[2][1], P[2][2], n[0], n[1], n[2]);
    const i3 = vertex(P[3][0], P[3][1], P[3][2], n[0], n[1], n[2]);
    indices.push(i0, i1, i2, i0, i2, i3);
  };
  return {
    quad,
    /** A flat annulus segment (a "G" without its bar), extruded by `t`. */
    ringArc(cx, y, cz, rOuter, rInner, t, from, to, steps) {
      for (let s = 0; s < steps; s += 1) {
        const a0 = from + (to - from) * (s / steps);
        const a1 = from + (to - from) * ((s + 1) / steps);
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);
        const o0 = [cx + c0 * rOuter, y, cz + s0 * rOuter];
        const o1 = [cx + c1 * rOuter, y, cz + s1 * rOuter];
        const i0 = [cx + c0 * rInner, y, cz + s0 * rInner];
        const i1 = [cx + c1 * rInner, y, cz + s1 * rInner];
        // top and bottom faces
        quad(o0, o1, i1, i0, [0, 1, 0]);
        quad(o0, o1, i1, i0, [0, -1, 0]);
        // outer and inner walls
        quad(
          [o0[0], y + t, o0[2]], [o1[0], y + t, o1[2]],
          [o1[0], y, o1[2]], [o0[0], y, o0[2]],
          [(c0 + c1) / 2, 0, (s0 + s1) / 2],
        );
        quad(
          [i0[0], y + t, i0[2]], [i1[0], y + t, i1[2]],
          [i1[0], y, i1[2]], [i0[0], y, i0[2]],
          [-(c0 + c1) / 2, 0, -(s0 + s1) / 2],
        );
        // the two ends of the arc
        if (s === 0) quad([o0[0], y + t, o0[2]], [i0[0], y + t, i0[2]], [i0[0], y, i0[2]], [o0[0], y, o0[2]], [-s0, 0, c0]);
        if (s === steps - 1) quad([o1[0], y + t, o1[2]], [i1[0], y + t, i1[2]], [i1[0], y, i1[2]], [o1[0], y, o1[2]], [s1, 0, -c1]);
      }
    },
    /** A flat rounded bar, extruded by `t`: the crossbar of the G. */
    bar(cx, y, cz, halfX, halfZ, t) {
      const a = [cx - halfX, y + t, cz - halfZ], b = [cx + halfX, y + t, cz - halfZ];
      const c = [cx + halfX, y + t, cz + halfZ], d = [cx - halfX, y + t, cz + halfZ];
      quad(a, b, c, d, [0, 1, 0]);
      quad([a[0], y, a[2]], [d[0], y, d[2]], [c[0], y, c[2]], [b[0], y, b[2]], [0, -1, 0]);
      quad(a, b, [b[0], y, b[2]], [a[0], y, a[2]], [0, 0, -1]);
      quad(c, d, [d[0], y, d[2]], [c[0], y, c[2]], [0, 0, 1]);
      quad(b, c, [c[0], y, c[2]], [b[0], y, b[2]], [1, 0, 0]);
      quad(d, a, [a[0], y, a[2]], [d[0], y, d[2]], [-1, 0, 0]);
    },
    done: () => ({
      positions: new Float32Array(positions),
      normals: new Int8Array(normals),
      indices: new Uint32Array(indices),
    }),
  };
}

/**
 * Build the badge and the two indicators for the G413.
 *
 * `y` is the plate's top surface and `x`, `z` the badge centre; everything is in
 * model millimetres. The badge is a bold G of 5 mm radius — 10 mm from edge to
 * edge, the size it is on the real plate — and the two indicators are 2.6 × 1.6
 * mm windows to its left, above the numpad. The G413 has two of them, caps lock
 * and game mode; there is no num lock or scroll lock lamp on this board.
 *
 * The mark is a ring with a wide opening at the upper right, closed at mid
 * height by a crossbar that runs out to the ring's outer edge. The earlier ring
 * was too thin and the bar too low and short, so at model size it read as a C.
 */
export function buildLogitechDetails({ x, y, z, radius = 5.0 }) {
  const badge = mesh();
  const r = radius;
  // Ring: 270° of arc, with the gap centred on the upper right. The stroke is
  // 2.6 mm — more than half the radius — which is what makes the mark read at
  // this size.
  badge.ringArc(x, y, z, r, r * 0.48, 0.08, Math.PI * 0.25, Math.PI * 1.75, 64);
  // Crossbar: from the ring's inner edge out through the gap, at mid-height.
  // 2.8 mm thick, flush with the outer edge, so the mark ends in a flat G.
  badge.bar(x + r * 0.7, y, z + r * 0.02, r * 0.3, r * 0.28, 0.08);

  // Two indicators, 7 mm apart, each a dark window with a smaller lens in it.
  const bezels = mesh();
  const lenses = mesh();
  const pitch = 7;
  for (let i = 0; i < 2; i += 1) {
    const lx = x - radius - 8.5 - i * pitch;
    bezels.bar(lx, y, z, 1.65, 1.15, 0.16);
    // The lens is a separate, smaller block sitting on the bezel's top face, so
    // its sides are visible as a rim rather than sharing the bezel's top plane.
    lenses.bar(lx, y + 0.16, z, 1.15, 0.7, 0.14);
  }
  return { badge: badge.done(), bezels: bezels.done(), lenses: lenses.done() };
}
