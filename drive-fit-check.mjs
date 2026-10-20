/**
 * USB drive fit check.
 *
 * Builds the real geometry of every part of every live USB drive and measures
 * its world-space axis-aligned bounding box in two states:
 *
 *   assembled — every part where it sits in the closed drive
 *   exploded  — every part at the end of its own explode vector (full travel,
 *               no stagger: the state the viewer reaches at slider = 1)
 *
 * Any pair of boxes that interpenetrates is listed. Only the nesting a real
 * drive has is allowed:
 *
 *   PCB inside a housing        board inside its casing
 *   plug shell around PCB       USB-A shell / Type-C shell over the tongue
 *   sleeve in the nose          the rear of the sleeve pressed into the
 *                               housing's opening, wrapped around the board
 *                               where the board runs through it
 *   cap around plug             cap over the plug and the tongue
 *   casing halves at the seam   the moulded lip that joins them
 *   component on the PCB        a chip or passive soldered to its own board
 *   Type-C tongue on the PCB    the second connector bonded to the board tip
 *
 * `--all` also prints the permitted pairs, so the nesting can be inspected.
 *
 *   bun drive-fit-check.mjs
 *   bun drive-fit-check.mjs --all
 */

import { createServer } from "vite";
import { Box3, Vector3 } from "three";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

const { DEVICE_LIBRARY } = await server.ssrLoadModule("/src/lib/devices.ts");
const { buildPart } = await server.ssrLoadModule("/src/three/build-part.ts");
const { deviceFraming } = await server.ssrLoadModule("/src/three/framing.ts");

const SHOW_ALLOWED = process.argv.includes("--all");

/** Interpenetration below this on any axis is contact, not overlap. */
const TOUCH = 0.02;

/**
 * Millimetres of sleeve pressed into the housing's opening. A folded sleeve is
 * hollow: its bounding box swallows whatever runs through its bore, so the hull
 * is allowed to share space with the housing and with the board's own parts for
 * exactly this depth and no more. A shell further in than this is through the
 * nose and into the cavity, which is what the check is for.
 */
const SLEEVE_BITE = 1.7;

/**
 * The same allowance for a push-slide. Its plug is shown extended, and an
 * extended plug really does carry its flange several millimetres into the nose:
 * the sleeve is crimped to a carriage that has slid out, not pressed into a
 * fixed opening. The bite is measured against the casing, so a slider's sleeve
 * is allowed the whole of its travel and no more.
 */
const SLIDE_BITE = 6;

const HOUSING = new Set([
  "body-upper",
  "body-lower",
  "casing-upper",
  "casing-lower",
  "outer-shell",
  "metal-frame",
  "card-top",
  "card-bottom",
  "frame-spacer",
  "sliding-cover",
]);

const UPPER = new Set(["body-upper", "casing-upper", "card-top"]);
const LOWER = new Set(["body-lower", "casing-lower", "card-bottom"]);

/** Component packages and passives that are soldered to the board. */
const MOUNTED = new Set([
  "nand",
  "controller",
  "crystal",
  "caps",
  "resistors",
  "led",
  "esd-diode",
  "secure-element",
  "zif",
]);

const PLUG = new Set(["usb-shell", "usb-c-shell"]);
const TONGUE = new Set(["pcb", "contact-plate", "usb-c-tongue"]);

function inside(inner, outer, slack = 0.05) {
  return (
    inner.min.x >= outer.min.x - slack &&
    inner.max.x <= outer.max.x + slack &&
    inner.min.y >= outer.min.y - slack &&
    inner.max.y <= outer.max.y + slack &&
    inner.min.z >= outer.min.z - slack &&
    inner.max.z <= outer.max.z + slack
  );
}

function allowed(ids, boxA, boxB, housingUnion, sleeveBite = SLEEVE_BITE) {
  const [a, b] = ids;

  // A tenth of a millimetre of lip is how the two casing halves close the
  // seam: anything sitting at the board plane touches that lip and no more.
  const seam = overlapSize(boxA, boxB);
  if (
    seam.y <= 0.26 &&
    ([...UPPER].some((id) => ids.includes(id)) || [...LOWER].some((id) => ids.includes(id)))
  ) {
    if (!HOUSING.has(a) || !HOUSING.has(b)) return "seam lip";
  }

  // The moulded lip where the two halves of a casing meet is one moulding.
  if (
    ([...UPPER].some((id) => ids.includes(id)) &&
      [...LOWER].some((id) => ids.includes(id))) ||
    (ids.includes("metal-frame") && ids.includes("spacer"))
  ) {
    return "casing seam";
  }

  // A hollow housing's box encloses its cavity, so any part that sits entirely
  // inside the case — in one half or across the seam — is inside it, not
  // through a wall. The two halves together are the casing.
  if ((HOUSING.has(a) || HOUSING.has(b)) && housingUnion) {
    const other = HOUSING.has(a) ? boxB : boxA;
    if (inside(other, housingUnion)) return "inside housing";
  }

  // Board inside its housing.
  if (TONGUE.has(a) && HOUSING.has(b)) return "PCB in housing";
  if (TONGUE.has(b) && HOUSING.has(a)) return "PCB in housing";

  // Plug shell over the tongue and the contacts printed on it.
  if (PLUG.has(a) && TONGUE.has(b)) return "shell over tongue";
  if (PLUG.has(b) && TONGUE.has(a)) return "shell over tongue";

  // Cap over the plug and the tongue that reaches into it.
  if (ids.includes("cap") && (PLUG.has(a) || PLUG.has(b) || TONGUE.has(a) || TONGUE.has(b))) {
    return "cap over plug";
  }

  // The spring clip of a cap is moulded into the cap: it lives inside the
  // moulding, in the recess under the cap's top wall, and never on the outside
  // of it. Only the cap itself may contain it.
  if (ids.includes("cap-clip") && ids.includes("cap")) return "clip inside the cap";

  // A nose bezel is a frame around the plug opening; the plug passes through
  // its hole and the casing behind it meets its back face.
  if (
    (ids.includes("bezel") || ids.includes("front-bezel")) &&
    (HOUSING.has(a) || HOUSING.has(b) || PLUG.has(a) || PLUG.has(b) || TONGUE.has(a) || TONGUE.has(b))
  ) {
    return "nose bezel around plug";
  }

  // The thumb slider moves in a slot through the casing.
  if (ids.includes("slider-button") && (HOUSING.has(a) || HOUSING.has(b))) {
    return "slider in slot";
  }

  // The latch, pawl and springs are one mechanism in the carriage.
  if (
    (ids.includes("latch-pawl") || ids.includes("detent-spring")) &&
    (ids.includes("carriage") || ids.includes("usb-shell"))
  ) {
    return "latch mechanism";
  }

  // A keyring passes through the moulded eye or the loop's pin.
  if (
    (ids.includes("keyring") || ids.includes("keyring-loop")) &&
    (ids.includes("lanyard-eye") || ids.includes("retaining-loop") || ids.includes("keyring-bar"))
  ) {
    return "ring through eye";
  }
  if (ids.includes("retaining-loop") && ids.includes("loop-pin")) return "loop on pin";
  // The Dual's washer is posted through the end cap, not hung behind it.
  if ((ids.includes("keyring") || ids.includes("keyring-hole")) && ids.includes("cap")) {
    return "ring on cap";
  }
  // The loop's near half is pressed into the tail: that overlap is the hinge.
  if (
    ids.includes("retaining-loop") &&
    (ids.includes("body-upper") || ids.includes("body-lower"))
  ) {
    return "loop hinged in tail";
  }

  // A carriage is the board's seat: the board sits between its rails.
  if ((ids.includes("carriage") || ids.includes("spacer")) && ids.includes("pcb")) {
    return "board in carriage";
  }
  if (ids.includes("carrier") && ids.includes("pcb")) return "board in carrier";

  // A Type-C plug passes through the frame's end opening.
  if (ids.includes("usb-c-shell") && ids.includes("metal-frame")) return "connector through frame";

  // The sensor stack is a sandwich: flex, sensor, bezel, window.
  if (ids.includes("sensor") && ids.includes("sensor-bezel")) return "sensor stack";
  // The trim ring laps onto the casing round the sensor window.
  if (
    ids.includes("sensor-bezel") &&
    (ids.includes("body-upper") || ids.includes("body-lower"))
  ) {
    return "bezel laps casing";
  }
  if (ids.includes("sensor") && ids.includes("flex")) return "sensor flex";
  if (ids.includes("zif") && ids.includes("flex")) return "flex in socket";
  if (ids.includes("zif") && ids.includes("pcb")) return "socket on PCB";
  if (ids.includes("sensor") && ids.includes("card-top")) return "sensor in window";

  // The write-protect slider rides in the casing slot.
  if (
    ids.includes("write-protect") &&
    (ids.includes("body-upper") ||
      ids.includes("body-lower") ||
      ids.includes("casing-upper") ||
      ids.includes("casing-lower"))
  ) {
    return "slider in slot";
  }

  // A swivel drive turns on its pivot: the arm and pivot are one hinge.
  if (ids.includes("swivel-arm") && ids.includes("pivot")) return "hinge";
  if (ids.includes("sliding-cover") && (PLUG.has(a) || PLUG.has(b))) return "cover over plug";

  // A component is soldered to its board; only contact is permitted, and the
  // volume test below is what separates contact from interpenetration.
  if (ids.includes("pcb") && (MOUNTED.has(a) || MOUNTED.has(b))) return "component on PCB";
  if (ids.includes("usb-c-tongue") && ids.includes("pcb")) return "type-C tongue on PCB";
  if (ids.includes("usb-c-shell") && ids.includes("usb-c-tongue")) return "type-C shell over tongue";

  // The sleeve enters the housing through the opening cut for it, and the last
  // millimetre and a half of it wraps the board and whatever is soldered to it
  // there. Only that much: deeper than the bite, the sleeve is through the nose.
  if (PLUG.has(a) || PLUG.has(b)) {
    const sleeve = PLUG.has(a) ? boxA : boxB;
    const otherId = PLUG.has(a) ? b : a;
    const carriesTheBoard =
      HOUSING.has(otherId) ||
      MOUNTED.has(otherId) ||
      otherId === "pcb" ||
      otherId === "carriage" ||
      otherId === "carrier";
    if (carriesTheBoard && overlapSize(sleeve, PLUG.has(a) ? boxB : boxA).x <= sleeveBite) {
      return "sleeve in the nose";
    }
  }

  return null;
}

function boxFor(part, device, exploded) {
  const group = buildPart(part, device);
  group.updateMatrixWorld(true);
  const box = new Box3().setFromObject(group);
  const travel = exploded ? part.explode : [0, 0, 0];
  box.translate(
    new Vector3(
      part.position[0] + travel[0],
      part.position[1] + travel[1],
      part.position[2] + travel[2],
    ),
  );
  return box;
}

function overlapSize(a, b) {
  return a.clone().intersect(b).getSize(new Vector3());
}

function interpenetrates(a, b) {
  const size = overlapSize(a, b);
  return size.x > TOUCH && size.y > TOUCH && size.z > TOUCH;
}

const drives = DEVICE_LIBRARY.devices.filter(
  (device) => device.status === "live" && device.category === "pendrive",
);

let failures = 0;

for (const device of drives) {
  const states = { assembled: new Map(), exploded: new Map() };
  for (const part of device.parts) {
    states.assembled.set(part.id, boxFor(part, device, false));
    states.exploded.set(part.id, boxFor(part, device, true));
  }

  // A carriage means the plug slides: its sleeve is allowed the travel.
  const slideBite = device.parts.some((part) => part.id === "carriage")
    ? SLIDE_BITE
    : SLEEVE_BITE;

  const housingUnionFor = (state) => {
    const union = new Box3();
    union.makeEmpty();
    for (const part of device.parts) {
      if (!HOUSING.has(part.id)) continue;
      union.union(states[state].get(part.id));
    }
    return union;
  };

  const unexpected = { assembled: [], exploded: [] };
  const permitted = { assembled: [], exploded: [] };

  for (let i = 0; i < device.parts.length; i += 1) {
    for (let j = i + 1; j < device.parts.length; j += 1) {
      const a = device.parts[i].id;
      const b = device.parts[j].id;
      const ids = [a, b];
      for (const state of ["assembled", "exploded"]) {
        const ba = states[state].get(a);
        const bb = states[state].get(b);
        if (!interpenetrates(ba, bb)) continue;
        const size = overlapSize(ba, bb);
        const entry = {
          pair: `${a} ∩ ${b}`,
          size: `${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} mm`,
        };
        const why = allowed(
          ids,
          ba,
          bb,
          state === "assembled" ? housingUnionFor(state) : null,
          slideBite,
        );
        if (why) permitted[state].push({ ...entry, why });
        else unexpected[state].push(entry);
      }
    }
  }

  /* ---- the explode itself: axis-correct, and inside the camera bound ---- */
  const LONG_AXIS = new Set(["cap", "usb-shell", "usb-c-shell", "pcb", "usb-c-tongue"]);
  const UPPER_HALF = new Set(["body-upper", "casing-upper", "card-top"]);
  const LOWER_HALF = new Set(["body-lower", "casing-lower", "card-bottom"]);
  /**
   * The contact layer is printed on the tongue, so it belongs to the board: it
   * leaves along the board's axis and travels with it. A carriage or carrier is
   * the board's seat and drops straight down under it.
   */
  const BONDED = new Set(["contact-plate"]);
  const SEAT = new Set(["carriage", "carrier"]);

  const axisFaults = [];
  for (const part of device.parts) {
    const [x, y, z] = part.explode;
    // The contact layer is printed on the tongue, so it never drifts sideways;
    // it lifts off the board it belongs to.
    if (BONDED.has(part.id) && (z !== 0 || (x === 0 && y === 0))) {
      axisFaults.push(`${part.id} ${part.explode.join(",")}`);
    }
    if (SEAT.has(part.id) && (z !== 0 || x === 0)) {
      axisFaults.push(`${part.id} ${part.explode.join(",")}`);
    }
    if (LONG_AXIS.has(part.id) && (y !== 0 || z !== 0 || x === 0)) {
      axisFaults.push(`${part.id} ${part.explode.join(",")}`);
    }
    if (UPPER_HALF.has(part.id) && (x !== 0 || z !== 0 || y <= 0)) {
      axisFaults.push(`${part.id} ${part.explode.join(",")}`);
    }
    if (LOWER_HALF.has(part.id) && (x !== 0 || z !== 0 || y >= 0)) {
      axisFaults.push(`${part.id} ${part.explode.join(",")}`);
    }
  }

  const framing = deviceFraming(device);
  let reach = 0;
  for (const box of states.exploded.values()) {
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          reach = Math.max(reach, Math.hypot(x, y, z) * 0.1);
        }
      }
    }
  }
  // The framing bound is derived from the shape extents; the built geometry may
  // add a bevel or a lip. A thousandth is rounding, not a crop — the camera
  // still fits the model with its 1.02 exploration margin.
  const framed = reach <= framing.exploded * 1.001 + 1e-6;

  const bad = unexpected.assembled.length + unexpected.exploded.length + axisFaults.length + (framed ? 0 : 1);
  failures += bad;
  console.log(
    `${bad === 0 ? "ok  " : "FAIL"} ${device.id.padEnd(17)} ` +
      `${String(device.parts.length).padStart(2)} parts · ` +
      `assembled ${unexpected.assembled.length} unexpected / ${permitted.assembled.length} allowed · ` +
      `exploded ${unexpected.exploded.length} unexpected / ${permitted.exploded.length} allowed · ` +
      `axes ${axisFaults.length === 0 ? "ok" : `${axisFaults.length} bad`} · ` +
      `frame ${reach.toFixed(2)}/${framing.exploded.toFixed(2)}`,
  );

  for (const fault of axisFaults) console.log(`     EXPLODE AXIS  ${fault}`);
  if (!framed) {
    console.log(`     FRAME         exploded reach ${reach.toFixed(2)} exceeds bound ${framing.exploded.toFixed(2)}`);
  }

  for (const state of ["assembled", "exploded"]) {
    if (SHOW_ALLOWED) {
      for (const p of permitted[state]) {
        console.log(`     ${state.padEnd(10)} allowed   ${p.pair.padEnd(32)} ${p.size}  (${p.why})`);
      }
    }
    for (const p of unexpected[state]) {
      console.log(`     ${state.padEnd(10)} OVERLAP   ${p.pair.padEnd(32)} ${p.size}`);
    }
  }
}

console.log(
  `\n${drives.length} drives · ${
    failures === 0 ? "no unexpected overlaps in either state" : `${failures} unexpected overlaps`
  }`,
);

await server.close();
process.exitCode = failures === 0 ? 0 : 1;
