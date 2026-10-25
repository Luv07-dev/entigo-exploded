/* Entigo keyboard cord — one long cable, coiled on the desk.
 *
 * The scans give each keyboard a cable that runs almost straight out of the back
 * and stops at the plug twenty centimetres later. At the size the board is drawn
 * that reads as a stub, so the cord is rebuilt here: the lead leaves the case,
 * falls to the desk, laps itself into a flat spiral two turns deep, and runs out
 * of the rim to the plug — the way a keyboard cable is actually stored. The
 * plug is part of the same rebuild: it moves to wherever the cable ends, so the
 * two can never drift apart.
 *
 * Everything is in model millimetres, as plain triangles, like cord.js.
 */
import { USB_A_PLUG } from "../lib/usb-a-plug";
import { PLUG_BOOT } from "./plug.js";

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
const mix = (a, b, t) => a + (b - a) * t;

/** Barry–Goldman evaluation of one centripetal Catmull–Rom span. */
function span(p0, p1, p2, p3, t) {
  const knot = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])));
  const d01 = knot(p0, p1);
  const d12 = knot(p1, p2);
  const d23 = knot(p2, p3);
  const t0 = 0, t1 = t0 + d01, t2 = t1 + d12, t3 = t2 + d23;
  const tt = mix(t1, t2, t);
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
function smoothPath(control, step = 2.6) {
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
 * where the path turns from the desk to the coil.
 */
function sweep(path, radius, sides) {
  const m = mesh();
  const n = path.length;
  const tangentAt = (i) => unit(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
  const first = tangentAt(0);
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

/* -------------------------------------------------------------------------- */
/*  Cord                                                                      */
/* -------------------------------------------------------------------------- */

export const KEYBOARD_CORD = {
  // A real keyboard cable is 3.8 mm over the braid. The scans model a 4.4 mm
  // one, which at this size reads as hose rather than cable.
  radius: 1.9,
  // The moulded boot around the plug is taller than the sleeve, so the sleeve
  // has to ride a little above the desk for the boot to be able to sit on it.
  plugBottom: 0.6,
  lead: 20,
  bootBody: PLUG_BOOT.body,
  bootTaper: PLUG_BOOT.taper,
};

/**
 * Build the keyboard's cord and say where its plug now sits.
 *
 * @param {object} opts
 * @param {{x:number,y:number,z:number}} opts.exit  where the cable leaves the case
 * @param {number} opts.rear    z of the case's back face
 * @param {{min:number[],max:number[]}} opts.shellBox  the baked plug sleeve
 * @param {number} opts.boardWidth  the keyboard's width, for scaling the coil
 * @returns {{cable:object, path:number[][],
 *            plug:{mouthZ:number,bottomY:number,centerX:number},
 *            coil:{x:number,y:number,z:number,radius:number},
 *            bootRear:number, box:{min:number[],max:number[]}}}
 */
export function buildKeyboardCord({ exit, rear, shellBox, boardWidth = 440 }) {
  const radius = KEYBOARD_CORD.radius;
  // The cable centreline resting on the desk, and the height it rides at while
  // it comes in over the coil on its way to the middle. The coil itself is flat,
  // so the crossing has the same clearance at every lap — just enough to keep
  // the two surfaces apart, so the loose end looks laid on the coil, not above it.
  const desk = radius + 0.16;
  const bridge = desk + 2 * radius + 0.55;

  const centerX = (shellBox.min[0] + shellBox.max[0]) / 2;
  const oldMouthZ = shellBox.min[2];
  const plugBottom = KEYBOARD_CORD.plugBottom;
  const plugY = plugBottom + USB_A_PLUG.height / 2;
  const bootLength = KEYBOARD_CORD.bootBody + KEYBOARD_CORD.bootTaper;

  // Coil size follows the board: a 60 % keyboard gets a smaller loop than a
  // full-size one, but both are the same shape. Two whole laps, so the spiral
  // ends pointing straight back at the plug instead of across its own rim, and
  // a hole in the middle wide enough for the cable to lie down into.
  const r1 = Math.max(24, Math.min(28, boardWidth * 0.058));
  const pitch = 7.2;
  const r0 = r1 - 2 * pitch;
  const turns = 2;
  // The coil sits where its own inner end lines up with the cable's exit, so the
  // lead runs straight into it instead of stepping sideways at the last moment.
  const coilX = exit.x - r0;
  // A cable leaving high at the back needs room to come down before the coil;
  // one that already leaves at desk height does not.
  const drop = Math.abs(exit.y - bridge);
  const lead = Math.max(KEYBOARD_CORD.lead, Math.min(34, drop * 3.2));
  const coilZ = rear - lead - r1;
  const tail = Math.max(34, r1 * 1.7);
  // The plug goes wherever the cable ends, but never forward of where the scan
  // put it: a cord that grew should not also drag the plug into the case.
  const mouthZ = Math.min(oldMouthZ, coilZ - r1 - tail - USB_A_PLUG.length - bootLength);
  const bootRear = mouthZ + USB_A_PLUG.length + bootLength;

  const points = [];
  // From inside the case, out through the back wall.
  const rimZ = coilZ + r1;
  points.push([exit.x, exit.y, exit.z + 3]);
  // Fall behind the case, and be down at the coil's own height by the time it
  // reaches the near rim — spread over the whole run, not dropped in one step.
  points.push([exit.x, mix(exit.y, bridge, 0.34), mix(exit.z, rimZ, 0.45)]);
  points.push([exit.x, bridge, mix(exit.z, rimZ, 0.82)]);
  points.push([exit.x, bridge, rimZ + 2]);

  // The spiral: it starts at the inner end, at the height the lead arrives at,
  // and settles onto the desk over its first lap — inside its own hole, so
  // nothing is underneath it while it drops. Then two flat laps outward.
  const N = Math.ceil(turns * 40);
  // Spread the drop over most of a lap, so the cable eases onto the desk instead
  // of kinking where the lead meets the coil.
  const settle = 0.32;
  for (let i = 0; i <= N; i += 1) {
    const k = i / N;
    const ang = -Math.PI * 2 * turns * k;
    const t = Math.max(0, Math.min(1, k / settle));
    const ease = t * t * (3 - 2 * t);
    // A little hand-coiled wobble: no real cable laps itself at a constant
    // radius on a perfectly flat plane. It is far too small to close a gap.
    const rr = mix(r0, r1, k) * (1 + 0.03 * Math.sin(2.4 * ang + 0.9));
    const lift = 0.3 * (0.5 + 0.5 * Math.sin(1.9 * ang + 1.3)) * ease;
    const y = bridge + (desk - bridge) * ease + lift;
    points.push([coilX + rr * Math.cos(ang), y, coilZ + rr * Math.sin(ang)]);
  }

  // Off the rim, then one long bend back onto the plug's axis: the sideways
  // shift and the small rise to the sleeve are both eased over the whole run,
  // and the last stretch is dead straight, so the cable enters the boot true
  // instead of kinking at its mouth the way a hand-bent wire does.
  const outX = coilX + r1;
  const tailStart = coilZ - 8;
  const tailEnd = bootRear + 16;
  const run = tailStart - tailEnd;
  for (const t of [0.18, 0.42, 0.66, 0.87]) {
    const e = t * t * (3 - 2 * t);
    points.push([
      centerX + (outX - centerX) * (1 - e),
      desk + (plugY - desk) * e,
      tailStart - run * t,
    ]);
  }
  points.push([centerX, plugY, bootRear + 6]);
  points.push([centerX, plugY, bootRear - 1.5]);

  const path = smoothPath(points, 2.5);
  const cable = sweep(path, radius, 10);

  let mn = [1e9, 1e9, 1e9];
  let mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < cable.positions.length; i += 3) {
    for (let a = 0; a < 3; a += 1) {
      const v = cable.positions[i + a];
      if (v < mn[a]) mn[a] = v;
      if (v > mx[a]) mx[a] = v;
    }
  }

  return {
    cable,
    path,
    plug: { mouthZ, bottomY: plugBottom, centerX },
    coil: { x: coilX, y: desk, z: coilZ, radius: r1 },
    bootRear,
    box: { min: mn, max: mx },
  };
}
