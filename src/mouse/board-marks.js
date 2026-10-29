/* Entigo board markings — the silkscreen a bare board carries, rebuilt from the
 * parts that are actually on it.
 *
 * A scanned circuit board is a flat green rectangle: its components are other
 * parts of the scan, so as soon as one of them is isolated the board is blank —
 * nothing says what sits where or what kind of thing it is. This prints the
 * same information a real board prints: an outline around each footprint and a
 * short reference beside it, in the same single-stroke font the key legends
 * use, laid on the board's own top face.
 *
 * Everything is in model millimetres and the mesh carries its own coordinates,
 * which is what `_uploadMesh` expects.
 */
import { drawLine, meshBuilder, textWidth } from "./legends.js";

/**
 * The reference the board would print for each kind of part, matched against
 * the scanned part's name. An empty string marks a part whose outline is worth
 * drawing but whose label would only repeat one already printed beside it (the
 * sensor's own lens, say); `null` is not returned — an unknown name falls back
 * to its first word.
 */
const KINDS = [
  [/switch & ic|switch bodies/i, "SWITCHES"],
  [/plunger|actuator/i, "ACTUATORS"],
  [/solder pads|gold contacts/i, "PADS"],
  [/shield|lever/i, "SHIELDS"],
  [/passive|resistor/i, "PASSIVES"],
  [/capacitor/i, "CAPS"],
  [/sensor (board|housing|lens)/i, "SENSOR"],
  [/sensor led/i, ""],
  [/controller/i, "CONTROLLER"],
  [/backlight/i, "BACKLIGHT"],
  [/optical emitters/i, "EMITTERS"],
  [/usb-c socket/i, "USB-C"],
  [/switch sub-board/i, "SWITCH BOARD"],
  [/touch film/i, "TOUCH FILM"],
];

function kindFor(name) {
  for (const [re, label] of KINDS) if (re.test(name)) return label;
  const first = name.split(/[\s&]/).find(Boolean) || name;
  return first.slice(0, 10).toUpperCase();
}

/** One silkscreen line: a flat bar of `2 * half` width on the board's face. */
function bar(mesh, ax, az, bx, bz, y, half) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const px = (-dz / len) * half;
  const pz = (dx / len) * half;
  mesh.quad(
    [ax + px, y, az + pz], [bx + px, y, bz + pz],
    [bx - px, y, bz - pz], [ax - px, y, az - pz],
    [0, 1, 0],
  );
}

/** The four sides of a footprint, drawn just proud of the mask. */
function outline(mesh, x0, z0, x1, z1, y, half) {
  bar(mesh, x0, z0, x1, z0, y, half);
  bar(mesh, x1, z0, x1, z1, y, half);
  bar(mesh, x1, z1, x0, z1, y, half);
  bar(mesh, x0, z1, x0, z0, y, half);
}

const overlaps = (a, b) =>
  a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/**
 * Print the markings for one board.
 *
 * @param {object} opts
 * @param {{min:number[],max:number[]}} opts.boardBox  the board, in model space
 * @param {Array<{name:string,box:{min:number[],max:number[]}}>} opts.items
 *        the parts soldered to it, already filtered to what belongs on it
 * @param {string} [opts.code]  a board code, printed when nothing else is
 * @returns {{mesh:{positions:Float32Array,normals:Int8Array,indices:Uint32Array},
 *            labels:Array<{text:string,x:number,z:number}>}}
 */
export function buildBoardMarks({ boardBox, items, code = "" }) {
  const mesh = meshBuilder();
  const labels = [];
  // A whisker above the mask, so the ink does not z-fight with the board.
  const y = boardBox.max[1] + 0.05;
  const half = 0.14;

  // What is already spoken for: every footprint, grown a little, and every
  // label printed so far. A reference printed under a component is a reference
  // nobody can read, so labels go in the gaps the plan leaves.
  const blocked = [];
  const rects = [];
  for (const item of items) {
    // A bar is drawn *centred* on its line, so an outline measured to the board
    // edge leaves half a stroke of ink hanging outside the board. Every real
    // silkscreen keeps its ink on the mask, and the overhang is what made white
    // lines look like they were floating beside the PCB rather than printed on it.
    const x0 = Math.max(item.box.min[0], boardBox.min[0]) + half;
    const x1 = Math.min(item.box.max[0], boardBox.max[0]) - half;
    const z0 = Math.max(item.box.min[2], boardBox.min[2]) + half;
    const z1 = Math.min(item.box.max[2], boardBox.max[2]) - half;
    if (x1 - x0 < 3 || z1 - z0 < 3) continue;
    rects.push([x0, z0, x1, z1]);
    outline(mesh, x0, z0, x1, z1, y, half);
    blocked.push([x0 - 0.35, z0 - 0.35, x1 + 0.35, z1 + 0.35]);
  }

  const inset = 1.2;
  const inside = (r) =>
    r[0] >= boardBox.min[0] + inset &&
    r[2] <= boardBox.max[0] - inset &&
    r[1] >= boardBox.min[2] + inset &&
    r[3] <= boardBox.max[2] - inset;
  const free = (r) => inside(r) && !blocked.some((b) => overlaps(r, b));

  /** Where a reference for this footprint can be read: beside it, not under it. */
  const place = (text, x0, z0, x1, z1) => {
    const height = Math.max(1.1, Math.min(2.3, (z1 - z0) * 0.34, (x1 - x0) * 0.34));
    const width = textWidth(text, height);
    if (width < 1 || width + 2 > boardBox.max[0] - boardBox.min[0]) return null;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const gap = 0.7;
    const candidates = [
      [cx, (z1 + z1) / 2 + gap + height / 2],           // in front of it
      [cx, z0 - gap - height / 2],                      // behind it
      [x1 + gap + width / 2, cz],                       // to its right
      [x0 - gap - width / 2, cz],                       // to its left
    ];
    for (const [x, z] of candidates) {
      const box = [x - width / 2, z - height / 2, x + width / 2, z + height / 2];
      if (free(box)) return { x, z, height, width, box };
    }
    return null;
  };

  // Biggest footprint first: the small passives are the ones that end up
  // sharing a gap with something else.
  const order = rects
    .map((r, i) => ({ r, i, area: (r[2] - r[0]) * (r[3] - r[1]) }))
    .sort((a, b) => b.area - a.area);

  for (const { r, i } of order) {
    const item = items[i];
    const label = kindFor(item.name);
    if (label === "") continue;
    if (labels.some((l) => l.text === label)) continue;
    const spot = place(label, r[0], r[1], r[2], r[3]);
    if (!spot) continue;
    drawLine(mesh, label, spot.x, spot.z, y + 0.04, spot.height, spot.width + 0.4);
    blocked.push(spot.box);
    labels.push({ text: label, x: spot.x, z: spot.z });
  }

  // A board with nothing recognised still gets the code every real board has.
  if (!labels.length && code) {
    const height = 2.2;
    const width = textWidth(code, height);
    const cx = (boardBox.min[0] + boardBox.max[0]) / 2;
    const cz = (boardBox.min[2] + boardBox.max[2]) / 2;
    const box = [cx - width / 2, cz - height / 2, cx + width / 2, cz + height / 2];
    if (free(box)) {
      drawLine(mesh, code, cx, cz, y + 0.04, height, boardBox.max[0] - boardBox.min[0] - 3);
      labels.push({ text: code, x: cx, z: cz });
    }
  }

  return { mesh: mesh.done(), labels };
}
