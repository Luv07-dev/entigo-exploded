/* Entigo cable geometry — the path and the swept tube both cords are built on.
 *
 * A cord that has to run around a coil cannot be swept along a single arc: it
 * turns in every axis at once, so the ring has to be carried from station to
 * station instead of from a fixed up-vector. This module is that sweep, plus the
 * centripetal Catmull–Rom that turns a handful of control points into a cable
 * with no corners in it.
 *
 * Plain triangle data, in model millimetres, like cord.js.
 */

/* -------------------------------------------------------------------------- */
/*  Mesh                                                                      */
/* -------------------------------------------------------------------------- */

/** Two int8 per normal, octahedral — the packing `_uploadMesh` unpacks. */
function packNormal(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  x /= l; y /= l; z /= l;
  const d = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / d;
  let v = y / d;
  if (z < 0) {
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
/*  Path                                                                      */
/* -------------------------------------------------------------------------- */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Barry–Goldman evaluation of one centripetal Catmull–Rom span. */
function span(p0, p1, p2, p3, t) {
  const knot = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])));
  const d01 = knot(p0, p1);
  const d12 = knot(p1, p2);
  const d23 = knot(p2, p3);
  const t0 = 0, t1 = t0 + d01, t2 = t1 + d12, t3 = t2 + d23;
  const tt = t1 + (t2 - t1) * t;
  const lerp4 = (a, b, ta, tb) => {
    const w = (tb - tt) / (tb - ta);
    return [a[0] * w + b[0] * (1 - w), a[1] * w + b[1] * (1 - w), a[2] * w + b[2] * (1 - w)];
  };
  const A1 = lerp4(p0, p1, t0, t1);
  const A2 = lerp4(p1, p2, t1, t2);
  const A3 = lerp4(p2, p3, t2, t3);
  const B1 = lerp4(A1, A2, t0, t2);
  const B2 = lerp4(A2, A3, t1, t3);
  return lerp4(B1, B2, t1, t2);
}

/** Sample a Catmull–Rom curve through `control` at roughly `step` millimetres. */
export function smoothPath(control, step = 2.6) {
  const pts = [control[0], ...control, control[control.length - 1]];
  const out = [];
  for (let i = 1; i < pts.length - 2; i += 1) {
    const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2];
    const chord = Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]);
    const steps = Math.max(2, Math.ceil(chord / step));
    for (let s = 0; s < steps; s += 1) out.push(span(p0, p1, p2, p3, s / steps));
  }
  out.push(control[control.length - 1]);
  return out;
}

/**
 * Sweep a round cable along a polyline. The frame is carried from station to
 * station rather than rebuilt from a fixed up-vector, so the tube does not twist
 * where the path turns from the desk to the coil, and it does not collapse
 * where the cable doubles back over itself.
 */
export function sweep(path, radius, sides) {
  const m = mesh();
  const n = path.length;
  const first = unit(sub(path[Math.min(1, n - 1)], path[0]));
  // Start the frame on the axis least aligned with the path, so the seam never
  // starts on a degenerate cross product.
  let normal = Math.abs(first[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  normal = unit(sub(normal, mul(first, dot(normal, first))));
  const rings = [];
  for (let i = 0; i < n; i += 1) {
    const T = unit(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
    normal = unit(sub(normal, mul(T, dot(normal, T))));
    const binormal = unit(cross(T, normal));
    const ring = [];
    for (let s = 0; s < sides; s += 1) {
      const a = (s / sides) * Math.PI * 2;
      const dir = add(mul(normal, Math.cos(a)), mul(binormal, Math.sin(a)));
      ring.push({ p: add(path[i], mul(dir, radius)), n: dir });
    }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i += 1) {
    for (let s = 0; s < sides; s += 1) {
      const t = (s + 1) % sides;
      const A = rings[i];
      const B = rings[i + 1];
      m.quad(A[s].p, A[t].p, B[t].p, B[s].p, A[s].n, A[t].n, B[t].n, B[s].n);
    }
  }
  // End discs, so the cable is not a pipe when seen head-on.
  for (let e = 0; e < 2; e += 1) {
    const ring = rings[e === 0 ? 0 : n - 1];
    const centre = path[e === 0 ? 0 : n - 1];
    const T = unit(sub(path[Math.min(n - 1, 1)], path[0]));
    const outward = e === 0 ? mul(T, -1) : T;
    for (let s = 0; s < sides; s += 1) {
      const t = (s + 1) % sides;
      m.tri(centre, ring[s].p, ring[t].p, outward);
    }
  }
  return m.done();
}

/**
 * A flat spiral of cable lying on the desk, as a list of points from the inner
 * end outward. `settle` is the fraction of the lap over which it drops from
 * `from` to `to`; the little wobble in radius and height is what stops it
 * looking drawn with a compass.
 */
export function coilPoints({ centre, r0, r1, turns, samples = 40, from, to, settle = 0.32, wobble = 0.03, lift = 0.3 }) {
  const out = [];
  const N = Math.max(8, Math.ceil(turns * samples));
  for (let i = 0; i <= N; i += 1) {
    const k = i / N;
    const ang = -Math.PI * 2 * turns * k;
    const t = Math.max(0, Math.min(1, k / settle));
    const ease = t * t * (3 - 2 * t);
    const rr = (r0 + (r1 - r0) * k) * (1 + wobble * Math.sin(2.4 * ang + 0.9));
    const y = from + (to - from) * ease + lift * (0.5 + 0.5 * Math.sin(1.9 * ang + 1.3)) * ease;
    out.push([centre[0] + rr * Math.cos(ang), y, centre[2] + rr * Math.sin(ang)]);
  }
  return out;
}
