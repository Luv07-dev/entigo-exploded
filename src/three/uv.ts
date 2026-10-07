import { BufferAttribute, type BufferGeometry } from "three";

/**
 * UVs for flat, generated parts.
 *
 * An extruded plate comes out of three with cap UVs in world millimetres and
 * wall UVs at whatever the extrusion chose, which is useless for a texture that
 * was drawn in board millimetres. These helpers write the mapping the drawing
 * pass assumes, so a via lands on the via it was drawn from and a chip's
 * marking sits on the top of the package.
 *
 * `scale` is pixels per millimetre of the texture the part will be painted
 * with, and it has to be the same number the drawing pass used.
 */

/** Plan mapping: +Y faces get the top half, −Y faces the bottom half. */
export function planarUV(
  geometry: BufferGeometry,
  scale: number,
  textureWidth: number,
  textureHeight: number,
  faces = 1,
): BufferGeometry {
  const position = geometry.attributes.position;
  if (!position) return geometry;
  const normal = geometry.attributes.normal;
  if (!geometry.attributes.uv) {
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array(position.count * 2), 2));
  }
  const attribute = geometry.attributes.uv;

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const ny = normal ? normal.getY(i) : 1;
    let v = 0.5 + (z * scale) / textureHeight;
    // The underside of the plate shows the other half of the texture, which is
    // where the back-side copper and silkscreen are drawn.
    if (faces > 1 && ny < -0.5) v += 0.5;
    attribute.setXY(i, 0.5 + (x * scale) / textureWidth, v);
  }
  attribute.needsUpdate = true;
  return geometry;
}

/** Whole-surface mapping for a small part: its own box, edge to edge. */
export function topFacingUV(
  geometry: BufferGeometry,
  length: number,
  width: number,
  inset = 0.06,
): BufferGeometry {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  if (!position) return geometry;
  if (!geometry.attributes.uv) {
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array(position.count * 2), 2));
  }
  const attribute = geometry.attributes.uv;
  const usable = 1 - inset * 2;

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const ny = normal ? normal.getY(i) : 1;
    const u = Math.min(1, Math.max(0, inset + (x / length + 0.5) * usable));
    const v = Math.min(1, Math.max(0, inset + (z / width + 0.5) * usable));
    // Only the top face carries the marking; the sides take a sliver of it,
    // which at package height is thinner than a pixel row.
    attribute.setXY(i, u, ny > 0.5 ? v : 0.001);
  }
  attribute.needsUpdate = true;
  return geometry;
}
