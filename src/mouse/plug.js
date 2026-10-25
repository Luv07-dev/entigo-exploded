/* Entigo mouse plug — a USB Type-A plug built from the library's own spec.
 *
 * The scanned mice ship with their plug baked into the model file. That mesh is
 * a solid 12 × 4.5 mm block with a slab tongue and one flat gold plate, and its
 * vertices are quantised to ten bits across a 250 mm model, so the plug cannot
 * be any finer than a quarter of a millimetre. The drives on the same site draw
 * their plug from USB_A_PLUG in src/lib/usb-a-plug.ts: a folded 0.3 mm sleeve
 * with an open bore, a tongue lying on the floor of it and four separate pads.
 *
 * This module builds that plug as plain triangle data — no three, no textures —
 * so the standalone viewer can swap it in for the baked one at load time. Every
 * number comes from the same spec the drives use; only the placement (where the
 * plug sits on this particular cable) is read from the model.
 */
import { USB_A_PLUG, USB_A_PLUG_TONGUE_STACK } from "../lib/usb-a-plug";

const SPEC = {
  width: USB_A_PLUG.width,
  height: USB_A_PLUG.height,
  length: USB_A_PLUG.length,
  wall: USB_A_PLUG.wall,
  corner: USB_A_PLUG.corner,
  // 0.1 mm of air to each bore wall: a board that exactly matched the bore would
  // share a face with it and stripe when the two are drawn at the same depth.
  tongueWidth: USB_A_PLUG.tongueWidth - 0.2,
  tongueStack: USB_A_PLUG_TONGUE_STACK,
  tongueClearance: USB_A_PLUG.tongueClearance,
  tongueSetback: USB_A_PLUG.tongueSetback,
  // The sleeve, less the nose setback and the end wall behind the tongue.
  tongueLength: USB_A_PLUG.length - USB_A_PLUG.tongueSetback - 0.7,
  contactCount: USB_A_PLUG.contactCount,
  contactPitch: USB_A_PLUG.contactPitch,
  contactWidth: USB_A_PLUG.contactWidth,
  contactLength: USB_A_PLUG.contactLength,
  contactThickness: 0.1,
  // The two stamped windows in the top face, read from the drives' own spec.
  window: USB_A_PLUG.window,
};

/* -------------------------------------------------------------------------- */
/*  Small mesh builder                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Two int8 per normal, octahedral: the same packing the baked models use, which
 * the viewer's shader decodes with `1 - |x| - |y|` and a fold below the equator.
 */
function packNormal(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  x /= l;
  y /= l;
  z /= l;
  const d = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / d;
  let v = y / d;
  if (z < 0) {
    const su = u < 0 ? -1 : 1;
    const sv = v < 0 ? -1 : 1;
    const uu = (1 - Math.abs(v)) * su;
    const vv = (1 - Math.abs(u)) * sv;
    u = uu;
    v = vv;
  }
  const q = (n) => Math.max(-127, Math.min(127, Math.round(n * 127)));
  return [q(u), q(v)];
}

function mesh() {
  const positions = [];
  const normals = [];
  const indices = [];
  const n = { length: 0 };

  const vertex = (p, nrm) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(...packNormal(nrm[0], nrm[1], nrm[2]));
    return n.length++;
  };

  /** A quad with explicit corner normals; winding is fixed against their mean. */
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

  /** A triangle with one normal; winding is fixed the same way. */
  const tri = (p0, p1, p2, nrm) => {
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    const cx = ay * bz - az * by;
    const cy = az * bx - ax * bz;
    const cz = ax * by - ay * bx;
    const flip = cx * nrm[0] + cy * nrm[1] + cz * nrm[2] < 0;
    const P = flip ? [p0, p2, p1] : [p0, p1, p2];
    const a = vertex(P[0], nrm);
    const b = vertex(P[1], nrm);
    const c = vertex(P[2], nrm);
    indices.push(a, b, c);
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

/**
 * A rounded rectangle as an ordered ring of points and outward normals, in the
 * XY plane. The straight runs fall out of the corner arcs: each arc ends where
 * the flat face begins, so consecutive points already describe the edge.
 */
function roundedRect(width, height, radius, segments = 4) {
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
    for (let i = 0; i <= segments; i++) {
      const a = a0 + (Math.PI / 2) * (i / segments);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      ring.push({ x: cx + nx * r, y: cy + ny * r, nx, ny });
    }
  }
  return ring;
}

/* -------------------------------------------------------------------------- */
/*  Plug                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Build the three meshes that make up a plug, in model millimetres.
 *
 * `mouthZ` is the front face along −Z, `bottomY` the underside of the sleeve and
 * `centerX` the middle of the bore — all read from the baked shell so the new
 * plug sits exactly where the old one did, on this model's cable.
 */
export function buildUsbPlug({ mouthZ, bottomY, centerX }) {
  const { width, height, length, wall, corner } = SPEC;
  const zFront = mouthZ;
  const zBack = mouthZ + length;
  const cy = bottomY + height / 2;

  /* ---- the folded sleeve: outer wall, bore, and the rims ---- */
  const shell = mesh();
  // Both rings carry the same number of points: the rims pair them up one for one.
  const SEGMENTS = 4;
  // The one ring segment that spans the flat top face. It is left undrawn so a
  // roof plate can close the top and carry the windows as real openings.
  const TOP = SEGMENTS;
  const inner = roundedRect(
    width - wall * 2,
    height - wall * 2,
    Math.max(0.03, corner - 0.2),
    SEGMENTS,
  );

  const ringAt = (r, z) => r.map((p) => [centerX + p.x, cy + p.y, z]);
  const ringNormals = (r, sign) => r.map((p) => [p.nx * sign, p.ny * sign, 0]);

  /*
   * The drive's sleeve, band for band: a 0.15 mm lead-in at the mouth — the lip
   * that lets a plug find a port instead of catching on it — then the straight
   * 12 × 4.5 run. The drive's proud back flange is what sits inside its casing;
   * here the moulded boot is the casing over that end, so the sleeve stops at
   * the boot face and the two meet flush.
   */
  const lead = Math.min(0.15, wall * 0.6, corner * 0.6);
  const bands = [
    { z0: zFront, z1: zFront + lead, roof: false, ring: roundedRect(width - lead * 2, height - lead * 2, Math.max(0.05, corner - lead), SEGMENTS) },
    { z0: zFront + lead, z1: zBack, roof: true, ring: roundedRect(width, height, corner, SEGMENTS) },
  ];

  for (const { z0, z1, ring, roof } of bands) {
    const A = ringAt(ring, z0);
    const B = ringAt(ring, z1);
    const N = ringNormals(ring, 1);
    for (let i = 0; i < ring.length; i++) {
      // The flat top of the straight run is the roof plate's job; the lead-in
      // keeps its own lip, which is what eases the plug into a port.
      if (roof && i === TOP) continue;
      const j = (i + 1) % ring.length;
      shell.quad(A[i], A[j], B[j], B[i], N[i], N[j], N[j], N[i]);
    }
  }

  // The bore, facing inward, from the mouth all the way to the end wall. Its
  // ceiling is left to the roof plate, except over the lead-in lip where the
  // plate has not started yet.
  {
    const A = ringAt(inner, zFront);
    const B = ringAt(inner, zBack);
    const N = ringNormals(inner, -1);
    for (let i = 0; i < inner.length; i++) {
      if (i === TOP) continue;
      const j = (i + 1) % inner.length;
      shell.quad(A[i], A[j], B[j], B[i], N[i], N[j], N[j], N[i]);
    }
    const ceiling = bottomY + height - wall;
    const half = width / 2 - corner + 0.01;
    shell.quad(
      [centerX - half, ceiling, zFront],
      [centerX + half, ceiling, zFront],
      [centerX + half, ceiling, zFront + lead],
      [centerX - half, ceiling, zFront + lead],
      [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0],
    );
  }

  /** An annulus at one z, between two rings, facing forward (−Z) or back (+Z). */
  const rim = (outerRing, outerZ, innerRing, innerZ, nz, skipTop = false) => {
    const O = ringAt(outerRing, outerZ);
    const I = ringAt(innerRing, innerZ);
    const n = [0, 0, nz];
    for (let i = 0; i < O.length; i++) {
      if (skipTop && i === TOP) continue;
      const j = (i + 1) % O.length;
      shell.quad(O[i], O[j], I[j], I[i], n, n, n, n);
    }
  };

  // Mouth: the lead-in face between the drawn-in outer ring and the bore.
  rim(bands[0].ring, bands[0].z0, inner, zFront, -1);
  // The step where the lead-in meets the straight run. Its top segment is where
  // the roof plate's front face sits, so it is left to the plate.
  rim(bands[1].ring, bands[1].z0, bands[0].ring, bands[1].z0, -1, true);
  // The back is closed 0.03 mm inside the boot face, so the two never share a
  // plane and cannot stripe against each other.
  rim(bands[1].ring, zBack - 0.03, inner, zBack - 0.03, 1);

  /* ---- the tongue: a plate on the floor of the bore ---- */
  const tongue = mesh();
  const tW = SPEC.tongueWidth;
  const tL = SPEC.tongueLength;
  const tBottom = bottomY + wall + SPEC.tongueClearance;
  const tTop = tBottom + SPEC.tongueStack;
  const tFront = zFront + SPEC.tongueSetback;
  const tCenterZ = tFront + tL / 2;
  const tongueRing = roundedRect(tW, tL, 0.4, 4);

  // Sides: the ring lives in (x, z); its normals point away from the plate.
  const sideA = tongueRing.map((p) => [centerX + p.x, tBottom, tCenterZ + p.y]);
  const sideB = tongueRing.map((p) => [centerX + p.x, tTop, tCenterZ + p.y]);
  const sideN = tongueRing.map((p) => [p.nx, 0, p.ny]);
  for (let i = 0; i < tongueRing.length; i++) {
    const j = (i + 1) % tongueRing.length;
    tongue.quad(sideA[i], sideA[j], sideB[j], sideB[i],
      sideN[i], sideN[j], sideN[j], sideN[i]);
  }

  // Caps: a fan from the centre. The profile is convex, so a fan is enough.
  const cap = (y, ny) => {
    const centre = [centerX, y, tCenterZ];
    for (let i = 0; i < tongueRing.length; i++) {
      const j = (i + 1) % tongueRing.length;
      tongue.tri(
        centre,
        [centerX + tongueRing[i].x, y, tCenterZ + tongueRing[i].y],
        [centerX + tongueRing[j].x, y, tCenterZ + tongueRing[j].y],
        [0, ny, 0],
      );
    }
  };
  cap(tTop, 1);
  cap(tBottom, -1);

  // The back of the bore: a dark insulator, not a plate of steel. It belongs to
  // the tongue's material because a metal wall there is what made the mouth
  // read as a bright box with a white slab in it.
  const endZ = zBack - 0.55;
  const endRing = ringAt(inner, endZ);
  for (let i = 0; i < endRing.length; i++) {
    const j = (i + 1) % endRing.length;
    tongue.tri([centerX, cy, endZ], endRing[i], endRing[j], [0, 0, -1]);
  }

  /* ---- the roof plate, with the stamped windows cut through it ---- */
  /*
   * Two small openings side by side, well back from the lip, where a port's
   * spring fingers come down onto the sleeve. They are real holes: the flat top
   * of the sleeve is a plate, and the plate is built as the steel that is left
   * around them, so its 0.3 mm thickness is the four sides of each opening and
   * you look straight through into the bore.
   */
  {
    const roofTop = bottomY + height;
    const roofBottom = roofTop - wall;
    const halfFlat = width / 2 - corner + 0.01;
    const roofX0 = centerX - halfFlat;
    const roofX1 = centerX + halfFlat;
    const roofZ0 = zFront + lead;
    const roofZ1 = zBack;
    const win = SPEC.window;
    const zc = zFront + win.inset;
    const wz0 = zc - win.length / 2;
    const wz1 = zc + win.length / 2;
    const wa = win.pitch / 2 + win.width / 2;
    const wb = win.pitch / 2 - win.width / 2;

    /** A rectangular block of steel, six flat quads. */
    const block = (x0, x1, z0, z1) => {
      const y0 = roofBottom;
      const y1 = roofTop;
      shell.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
        [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
      shell.quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0],
        [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
      shell.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
        [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
      shell.quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1],
        [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
      shell.quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1],
        [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
      shell.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0],
        [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
    };

    // Strip by strip along the plug: in front of the windows, the window band
    // (where only the middle and the outer edges are steel), and behind them.
    block(roofX0, roofX1, roofZ0, wz0);
    block(roofX0, centerX - wa, wz0, wz1);
    block(centerX - wb, centerX + wb, wz0, wz1);
    block(centerX + wa, roofX1, wz0, wz1);
    block(roofX0, roofX1, wz1, roofZ1);
  }

  /* ---- four gold pads on the tongue's upper face ---- */
  const contacts = mesh();
  const { contactCount, contactPitch, contactWidth, contactLength, contactThickness } = SPEC;
  const padY0 = tTop - 0.02;
  const padY1 = tTop + contactThickness - 0.02;
  const padZ0 = tFront + 0.35;
  const padZ1 = padZ0 + contactLength;
  for (let i = 0; i < contactCount; i++) {
    const x = centerX + (i - (contactCount - 1) / 2) * contactPitch;
    const x0 = x - contactWidth / 2;
    const x1 = x + contactWidth / 2;
    // Top, bottom and the four rims, as six flat quads.
    contacts.quad([x0, padY1, padZ0], [x1, padY1, padZ0], [x1, padY1, padZ1], [x0, padY1, padZ1],
      [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    contacts.quad([x0, padY0, padZ0], [x1, padY0, padZ0], [x1, padY0, padZ1], [x0, padY0, padZ1],
      [0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
    contacts.quad([x0, padY0, padZ0], [x1, padY0, padZ0], [x1, padY1, padZ0], [x0, padY1, padZ0],
      [0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]);
    contacts.quad([x0, padY0, padZ1], [x1, padY0, padZ1], [x1, padY1, padZ1], [x0, padY1, padZ1],
      [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]);
    contacts.quad([x0, padY0, padZ0], [x0, padY0, padZ1], [x0, padY1, padZ1], [x0, padY1, padZ0],
      [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]);
    contacts.quad([x1, padY0, padZ0], [x1, padY0, padZ1], [x1, padY1, padZ1], [x1, padY1, padZ0],
      [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]);
  }

  return { shell: shell.done(), tongue: tongue.done(), contacts: contacts.done() };
}

/** A circle as a rounded rect whose radius is half its width. */
function circle(radius, segments = 10) {
  return roundedRect(radius * 2, radius * 2, radius, segments);
}

/**
 * The moulded boot between a keyboard's Type-A plug and its cable.
 *
 * The scanned keyboards ship with a bare sleeve and a thin rod running into its
 * back face: no overmould, no strain relief. A real cable ends in a rubber boot
 * that is wider than the sleeve at the front, tapers over about a centimetre and
 * grips the cable — exactly the piece the scanning mice have, rebuilt in cord.js.
 * This is that piece, sized off the Type-A spec so it fits any keyboard's plug:
 * a rounded 12.4 × 5.6 mm body just proud of the sleeve, then a taper down to the
 * cable.
 *
 * `backZ` is the back face of the steel sleeve; the boot starts a fraction of a
 * millimetre in front of it, so the two overlap instead of sharing a plane.
 * `centerY` is the middle of the sleeve's section and `cableY` the middle of the
 * cable at the back of the boot; both are in model millimetres.
 */
/** The boot's two lengths, so a caller that has to meet the cable at its back
 * face knows where that face is without guessing. */
export const PLUG_BOOT = { body: 7.5, taper: 12.5 };

export function buildPlugOvermold({
  backZ,
  centerX,
  centerY,
  cableY = centerY,
  cableRadius = 2.2,
  // Just proud of the sleeve on each side: a moulded boot is a strain relief,
  // not a lump, and the old +1.2 / +1.1 read as a bulb behind the plug.
  width = USB_A_PLUG.width + 0.7,
  height = USB_A_PLUG.height + 0.5,
  bodyLength = PLUG_BOOT.body,
  taperLength = PLUG_BOOT.taper,
}) {
  const body = roundedRect(width, height, Math.min(width, height) * 0.42, 6);
  // Same point count and corner order as the body, so the loft pairs point for
  // point; a finer circle would not blend with a coarser rounded rect.
  // Just over the cable, not a collar around it: a bigger lip leaves a ring the
  // cable is visibly threaded through instead of moulded into.
  const neck = circle(cableRadius + 0.06, 6);
  const z0 = backZ - 0.25;
  const z1 = z0 + bodyLength;
  const z2 = z1 + taperLength;
  const M = 14;
  const rings = [];
  for (let j = 0; j <= M; j += 1) {
    const t = j / M;
    const k = Math.max(0, Math.min(1, (t - 0.42) / 0.58));
    const ease = k * k * (3 - 2 * k);
    const z = z0 + (z2 - z0) * t;
    const cy = centerY + (cableY - centerY) * ease;
    // A hint of barrel over the body, like a moulded rubber boot, then the
    // straight taper of the strain relief.
    const swell = t < 0.42 ? 1 + 0.012 * Math.sin((t / 0.42) * Math.PI) : 1;
    const ring = body.map((p, i) => {
      const q = neck[i % neck.length];
      const nx = p.nx + (q.nx - p.nx) * ease;
      const ny = p.ny + (q.ny - p.ny) * ease;
      const nl = Math.hypot(nx, ny) || 1;
      return {
        x: centerX + (p.x + (q.x - p.x) * ease) * swell,
        y: cy + (p.y + (q.y - p.y) * ease) * swell,
        z,
        nx: nx / nl,
        ny: ny / nl,
      };
    });
    ring.cy = cy;
    rings.push(ring);
  }

  const over = mesh();
  const N = body.length;
  // Smooth normals from the lofted surface, not the 2D profile: the taper's
  // normals have to lean back along Z or the boot shades like a cylinder.
  const ringNormal = (j, i) => {
    const ring = rings[j];
    const prev = rings[Math.max(0, j - 1)];
    const next = rings[Math.min(rings.length - 1, j + 1)];
    const a = ring[(i + 1) % N];
    const b = ring[(i - 1 + N) % N];
    const ux = a.x - b.x, uy = a.y - b.y, uz = a.z - b.z;
    const vx = next[i].x - prev[i].x, vy = next[i].y - prev[i].y, vz = next[i].z - prev[i].z;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    // Point it away from the boot's axis.
    const rx = ring[i].x - centerX, ry = ring[i].y - ring.cy;
    if (nx * rx + ny * ry < 0) { nx = -nx; ny = -ny; nz = -nz; }
    return [nx, ny, nz];
  };
  for (let j = 0; j < rings.length - 1; j += 1) {
    for (let i = 0; i < N; i += 1) {
      const k = (i + 1) % N;
      const A = rings[j], B = rings[j + 1];
      over.quad(
        [A[i].x, A[i].y, A[i].z], [A[k].x, A[k].y, A[k].z],
        [B[k].x, B[k].y, B[k].z], [B[i].x, B[i].y, B[i].z],
        ringNormal(j, i), ringNormal(j, k), ringNormal(j + 1, k), ringNormal(j + 1, i),
      );
    }
  }

  // Close the back of the boot with a narrow annulus around the cable, so the
  // moulding is not an open pipe when it is seen end-on.
  const last = rings[rings.length - 1];
  const inner = cableRadius - 0.02;
  for (let i = 0; i < N; i += 1) {
    const k = (i + 1) % N;
    const a = last[i], b = last[k];
    over.quad(
      [centerX + Math.cos(Math.atan2(a.y - cableY, a.x - centerX)) * inner, cableY + Math.sin(Math.atan2(a.y - cableY, a.x - centerX)) * inner, a.z],
      [centerX + Math.cos(Math.atan2(b.y - cableY, b.x - centerX)) * inner, cableY + Math.sin(Math.atan2(b.y - cableY, b.x - centerX)) * inner, b.z],
      [b.x, b.y, b.z], [a.x, a.y, a.z],
      [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1],
    );
  }

  return over.done();
}

export const USB_PLUG_SPEC = SPEC;
