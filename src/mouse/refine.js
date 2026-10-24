/* Entigo mouse refinement — one more generation of triangles for the scans.
 *
 * The scanned mice are coarse: the G502's upper shell is 2,123 triangles over a
 * 132 mm body, so at the zoom the part viewer allows the silhouette reads as
 * flat runs and the shading as creases. The drives and keyboards on the site
 * were built at a much finer pitch. This module subdivides a scanned shell with
 * Loop's scheme — the standard smooth subdivision for triangle meshes — and
 * recomputes its vertex normals, so those surfaces can meet the rest of the
 * library at the same quality.
 *
 * Two details matter for a scan:
 *
 *  - Its vertices are duplicated wherever the scan stores a normal seam. The
 *    same position arrives several times, so the mesh is welded by position
 *    first; without that, every seam is a boundary and pinning boundaries would
 *    leave the crease exactly where the subdivision was meant to smooth it.
 *  - The shells are open at their hidden edges (a scan has no back face). A
 *    Loop boundary vertex would pull the rim in, opening a gap against the part
 *    it meets, so boundary vertices are pinned and only interior vertices move.
 *    The rim keeps its exact size; the visible surface gains curvature.
 *
 * Everything is in model millimetres — the caller un-quantises the scan first —
 * and comes back as a ready-to-upload indexed mesh with smooth normals.
 */

/** Loop's vertex weight for a valence-n interior vertex. */
function loopBeta(n) {
  const t = 3 / 8 + (1 / 4) * Math.cos((2 * Math.PI) / n);
  return (5 / 8 - t * t) / n;
}

/** Rounded key so two quantised copies of a vertex weld to one. */
function keyOf(p, i) {
  return `${Math.round(p[i] * 1000)},${Math.round(p[i + 1] * 1000)},${Math.round(p[i + 2] * 1000)}`;
}

/**
 * Weld by position, drop degenerate triangles, and one-index faces into the
 * welded vertex array.
 */
function weld(positions, indices) {
  const lookup = new Map();
  const remap = new Uint32Array(positions.length / 3);
  const verts = [];
  for (let i = 0; i < positions.length; i += 3) {
    const key = keyOf(positions, i);
    let w = lookup.get(key);
    if (w == null) {
      w = verts.length / 3;
      lookup.set(key, w);
      verts.push(positions[i], positions[i + 1], positions[i + 2]);
    }
    remap[i / 3] = w;
  }
  const faces = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = remap[indices[i]];
    const b = remap[indices[i + 1]];
    const c = remap[indices[i + 2]];
    if (a === b || b === c || c === a) continue;
    faces.push(a, b, c);
  }
  return { positions: Float64Array.from(verts), indices: Uint32Array.from(faces) };
}

/** One Loop subdivision step with pinned boundaries. */
function subdivide(positions, indices) {
  const vertexCount = positions.length / 3;
  const edgeMap = new Map();
  const edges = [];

  const edgeFor = (a, b) => {
    const key = a < b ? a * vertexCount + b : b * vertexCount + a;
    let e = edgeMap.get(key);
    if (e == null) {
      e = { a: Math.min(a, b), b: Math.max(a, b), faces: [] };
      edgeMap.set(key, e);
      edges.push(e);
    }
    return e;
  };

  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    edgeFor(a, b).faces.push(c);
    edgeFor(b, c).faces.push(a);
    edgeFor(c, a).faces.push(b);
  }

  // Neighbour sets, and the subset of neighbours joined by a boundary edge.
  const neighbours = Array.from({ length: vertexCount }, () => new Set());
  const boundaryNeighbours = Array.from({ length: vertexCount }, () => []);
  for (const e of edges) {
    neighbours[e.a].add(e.b);
    neighbours[e.b].add(e.a);
    if (e.faces.length === 1) {
      boundaryNeighbours[e.a].push(e.b);
      boundaryNeighbours[e.b].push(e.a);
    }
  }

  // Original vertices: interior ones follow Loop, boundary ones stay put.
  const out = new Array(vertexCount * 3);
  for (let v = 0; v < vertexCount; v++) {
    const ns = neighbours[v];
    const boundary = boundaryNeighbours[v].length > 0;
    if (boundary || ns.size < 3) {
      out[v * 3] = positions[v * 3];
      out[v * 3 + 1] = positions[v * 3 + 1];
      out[v * 3 + 2] = positions[v * 3 + 2];
      continue;
    }
    const beta = loopBeta(ns.size);
    let sx = 0, sy = 0, sz = 0;
    for (const n of ns) {
      sx += positions[n * 3];
      sy += positions[n * 3 + 1];
      sz += positions[n * 3 + 2];
    }
    const keep = 1 - ns.size * beta;
    out[v * 3] = positions[v * 3] * keep + sx * beta;
    out[v * 3 + 1] = positions[v * 3 + 1] * keep + sy * beta;
    out[v * 3 + 2] = positions[v * 3 + 2] * keep + sz * beta;
  }

  // One new vertex per edge.
  const edgeIndex = new Map();
  for (const e of edges) {
    const i = out.length / 3;
    edgeIndex.set(e, i);
    const { a, b, faces } = e;
    if (faces.length === 2) {
      const c = faces[0], d = faces[1];
      out.push(
        (3 * (positions[a * 3] + positions[b * 3]) + positions[c * 3] + positions[d * 3]) / 8,
        (3 * (positions[a * 3 + 1] + positions[b * 3 + 1]) + positions[c * 3 + 1] + positions[d * 3 + 1]) / 8,
        (3 * (positions[a * 3 + 2] + positions[b * 3 + 2]) + positions[c * 3 + 2] + positions[d * 3 + 2]) / 8,
      );
    } else {
      out.push(
        (positions[a * 3] + positions[b * 3]) / 2,
        (positions[a * 3 + 1] + positions[b * 3 + 1]) / 2,
        (positions[a * 3 + 2] + positions[b * 3 + 2]) / 2,
      );
    }
  }

  const outIdx = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const ab = edgeIndex.get(edgeFor(a, b));
    const bc = edgeIndex.get(edgeFor(b, c));
    const ca = edgeIndex.get(edgeFor(c, a));
    outIdx.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return { positions: out, indices: Uint32Array.from(outIdx) };
}

/** Area-weighted smooth normals for an indexed triangle mesh. */
function normalsFor(positions, indices) {
  const normals = new Float64Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ux = positions[b] - positions[a];
    const uy = positions[b + 1] - positions[a + 1];
    const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a];
    const vy = positions[c + 1] - positions[a + 1];
    const vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) {
      normals[o] += nx;
      normals[o + 1] += ny;
      normals[o + 2] += nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (l < 1e-8) {
      // A vertex that ended up on no non-degenerate face still needs a normal;
      // up is the safe one, rather than a black hole in the shading.
      normals[i] = 0; normals[i + 1] = 1; normals[i + 2] = 0;
      continue;
    }
    normals[i] /= l;
    normals[i + 1] /= l;
    normals[i + 2] /= l;
  }
  return normals;
}

/**
 * Refine one scanned part.
 *
 * `positions` are model-space millimetres, `indices` the triangle list. The
 * result is in the same space. `iterations` is clamped to two: each step
 * quadruples the triangle count, and the scans are already fine enough for a
 * third step to cost more than it looks.
 */
export function refineScan(positions, indices, iterations = 2) {
  let mesh = weld(positions, indices);
  const steps = Math.max(1, Math.min(2, iterations));
  for (let i = 0; i < steps; i += 1) {
    mesh = subdivide(mesh.positions, mesh.indices);
  }
  const normals = normalsFor(mesh.positions, mesh.indices);
  return {
    positions: Float32Array.from(mesh.positions),
    normals: Float32Array.from(normals),
    indices: mesh.indices,
  };
}
