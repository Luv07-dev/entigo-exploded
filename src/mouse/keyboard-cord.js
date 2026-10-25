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
 * The path and the swept tube come from cable.js; `coilPoints` there draws the
 * same spiral for the mice in cord.js.
 *
 * Everything is in model millimetres, as plain triangles, like cord.js.
 */
import { USB_A_PLUG } from "../lib/usb-a-plug";
import { PLUG_BOOT } from "./plug.js";
import { coilPoints, smoothPath, sweep } from "./cable.js";

const mix = (a, b, t) => a + (b - a) * t;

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
  points.push(...coilPoints({ centre: [coilX, 0, coilZ], r0, r1, turns, from: bridge, to: desk }));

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
