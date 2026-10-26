/* Temp: where does anything poke out of a pendrive's casing? */
import { DEVICE_LIBRARY } from "./src/lib/devices.ts";
import { SLIDE_MECHANISM } from "./src/lib/pendrive.ts";

const f = (v) => (v == null ? "  -  " : v.toFixed(2).padStart(6));
const half = (shape, axis) => {
  // axis: 0 = x (length), 1 = y (height), 2 = z (width)
  if (!shape) return null;
  if (shape.kind === "tray") {
    const [length, width] = shape.size;
    const h = shape.height;
    return [length / 2, h / 2, width / 2][axis];
  }
  if (shape.size) return shape.size[axis] / 2;
  if (shape.radius != null && axis !== 0) return shape.radius;
  return null;
};

for (const device of DEVICE_LIBRARY.devices) {
  if (device.status !== "live" || device.category !== "pendrive") continue;
  console.log(`\n=== ${device.id}  envelope ${device.envelope.join(" × ")}`);

  const casing = device.parts.find((p) => /^body-|outer-shell|card-(top|bottom)|metal-frame/.test(p.id));
  if (casing) {
    const [len] = casing.shape.size ?? [null, null];
    console.log(
      `  casing ${casing.id.padEnd(14)} centre ${f(casing.position[0])} len ${f(len)} ` +
        `→ x [${f(casing.position[0] - len / 2)} .. ${f(casing.position[0] + len / 2)}]  ` +
        `width ${f(casing.shape.size?.[1])}`,
    );
  }

  const pcb = device.parts.find((p) => p.shape.kind === "board");
  if (pcb && casing) {
    const [clen] = casing.shape.size;
    const cFront = casing.position[0] - clen / 2;
    const cBack = casing.position[0] + clen / 2;
    const halfLen = pcb.shape.length / 2;
    const step = pcb.position[0] - halfLen + pcb.shape.tongue; // where the board goes full width
    console.log(
      `  pcb            centre ${f(pcb.position[0])} len ${f(pcb.shape.length)} width ${f(pcb.shape.width)} ` +
        `tongue ${f(pcb.shape.tongue)} tongueWidth ${f(pcb.shape.tongueWidth ?? pcb.shape.width)}`,
    );
    console.log(
      `      board x [${f(pcb.position[0] - halfLen)} .. ${f(pcb.position[0] + halfLen)}]  ` +
        `full-width starts at ${f(step)}  (casing nose ${f(cFront)})`,
    );
    console.log(
      `      step ${step < cFront ? "INSIDE casing by " + f(cFront - step) : "!! OUTSIDE past nose by " + f(step - cFront)} mm; ` +
        `board tail ${pcb.position[0] + halfLen > cBack ? "POKES TAIL by " + f(pcb.position[0] + halfLen - cBack) : "inside tail by " + f(cBack - (pcb.position[0] + halfLen))}`,
    );
    const shell = device.parts.find((p) => /usb-shell/.test(p.id));
    if (shell) {
      console.log(
        `      shell      centre ${f(shell.position[0])} size ${JSON.stringify(shell.shape.size ?? shell.shape)} ` +
          `x [${f(shell.position[0] - half(shell.shape, 0))} .. ${f(shell.position[0] + half(shell.shape, 0))}]`,
      );
    }
  }

  // Anything whose rest or slide position leaves the casing in x.
  if (device.id === "slide-retract-64") {
    console.log(`  -- slide states: out (carried ${-SLIDE_MECHANISM.extend}) / shut (carried +${SLIDE_MECHANISM.travel})`);
    const cFront = casing.position[0] - casing.shape.size[0] / 2;
    const cBack = casing.position[0] + casing.shape.size[0] / 2;
    for (const part of device.parts) {
      const hx = half(part.shape, 0);
      if (hx == null) {
        // springs: axis x, height along axis
        if (part.shape.kind === "spring") {
          const halfLen = part.shape.height / 2;
          for (const carried of [-SLIDE_MECHANISM.extend, 0, SLIDE_MECHANISM.travel]) {
            const moved = SLIDE_MECHANISM.ids.includes(part.id);
            const lo = part.position[0] + (moved ? carried : 0) - halfLen;
            const hi = part.position[0] + (moved ? carried : 0) + halfLen;
            if (lo < cFront - 0.05 || hi > cBack + 0.05) {
              console.log(
                `      !! ${part.id.padEnd(16)} carried ${f(carried)} x [${f(lo)} .. ${f(hi)}] vs casing [${f(cFront)} .. ${f(cBack)}]`,
              );
            }
          }
        }
        continue;
      }
      for (const carried of [-SLIDE_MECHANISM.extend, 0, SLIDE_MECHANISM.travel]) {
        const moved = SLIDE_MECHANISM.ids.includes(part.id);
        const lo = part.position[0] + (moved ? carried : 0) - hx;
        const hi = part.position[0] + (moved ? carried : 0) + hx;
        if (lo < cFront - 0.05 || hi > cBack + 0.05) {
          console.log(
            `      !! ${part.id.padEnd(16)} carried ${f(carried)} x [${f(lo)} .. ${f(hi)}] vs casing [${f(cFront)} .. ${f(cBack)}]`,
          );
        }
      }
    }
    // The slot and button roof geometry.
    const btn = device.parts.find((p) => p.id === "slider-button");
    console.log(
      `      slot/button: button centre ${f(btn.position[0])}, base length ${btn.shape.base?.length}, ` +
        `casing centre ${f(casing.position[0])} (slot cut at casing centre, length ${casing.shape.slot?.length})`,
    );
  }
}
