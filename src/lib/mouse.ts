import type { MaterialId } from "./materials";
import type { ChipMark, PcbPlacement, pcbPlan } from "./variant";
import type { Device, Part, PartShape } from "./devices";

/* -------------------------------------------------------------------------- */
/*  Config                                                                    */
/* -------------------------------------------------------------------------- */

export interface MouseConfig {
  id: string;
  maker: string;
  label: string;
  colour: string;
  bodyTint: string;
  pcbTint: string;
  shellMaterial: MaterialId;
  cableMaterial: MaterialId;
  switchMaterial: MaterialId;
  sensorMaterial: MaterialId;
}

/* -------------------------------------------------------------------------- */
/*  Copy                                                                      */
/* -------------------------------------------------------------------------- */

export interface PartCopy {
  name: string;
  materialUse: string;
  summary: string;
  detail: string;
  connectsTo: string;
}

const ROLE: Record<string, PartCopy> = {
  feet: {
    name: "PTFE feet",
    materialUse: "Machined PTFE glide pads, 0.5 mm thick",
    summary: "Four pads that let the mouse slide without dragging.",
    detail:
      "Two small rectangles on each side of the nose, bonded to the underside with a thin adhesive layer. PTFE is what makes a mouse feel weightless: it has one of the lowest coefficients of friction of any solid. The raised edge around each pad is what catches on a flipped mat first.",
    connectsTo:
      "Adhered to the underside of the bottom shell, out of the way of the cable exit and the grip pattern.",
  },
  screws: {
    name: "Shell screws",
    materialUse: "Stainless M1.4 pan head, flat on the bearing face",
    summary:
      "Four screws that hold the two halves together and disappear under the feet.",
    detail:
      "Hidden fasteners. The screws are short enough that the foot adhesive covers their heads, so the question 'how does this come apart?' has a real answer once you lift a foot.",
    connectsTo: "Thread into bosses on the bottom shell; clamp the top shell down over the buttons.",
  },
  bottomShell: {
    name: "Bottom shell",
    materialUse: "Injection-moulded ABS/PC, matte",
    summary: "The lower half of the case, with the cable gland, board seat and feet.",
    detail:
      "The body of the mouse is two pressed halves, not a single unibody. The bottom carries the rails the PCB drops onto, the cable clamp that grips the cord, and the pad of bosses the top shell screws into. Every mouse of this form factor is built this way.",
    connectsTo:
      "Mates to the top shell all around the seam. The PCB sits in its rails. The cable passes through the gland and is clamped inside.",
  },
  cableClamp: {
    name: "Cable clamp",
    materialUse: "Moulded polycarbonate, snap-in",
    summary:
      "A small cage inside the shell that grips the cable so it cannot work loose.",
    detail:
      "This is why the cord does not slowly pull itself out of the mouse while you drag it around. The clamp is a little cage with two fingers that bite the jacket; it is the part you have to release before you can pull the cable free for disposal.",
    connectsTo: "Snap-fits into a slot in the bottom shell, over the cable.",
  },
  pcb: {
    name: "PCB",
    materialUse: "FR-4 with solder mask",
    summary:
      "The one small board that hosts the sensor, the switches, the scroll encoder and the microcontroller.",
    detail:
      "A narrow board that runs the full length of the body and drops into the bottom shell rails. The sensor's window and the two switch actuators poke through it; the scroll encoder sits beside them on the top side and the microcontroller is tucked at the back.",
    connectsTo:
      "Drops into the bottom shell seat. The sensor looks down through its window, the switches sit under the button plates, and the scroll encoder posts up through the wheel slot.",
  },
  leftSwitch: {
    name: "Left click switch",
    materialUse: "Microswitch, metal lever actuator",
    summary:
      "One of the two primary switches, under the left button plate.",
    detail:
      "A small normally-open microswitch with a metal leaf-spring lever and a short actuator pin. Press the left button and the plate drives the actuator down, the leaf snaps over centre, and the contact closes. Release and the spring returns it.",
    connectsTo:
      "Soldered to the PCB, with its actuator through the board's switch opening and under the left button plate.",
  },
  rightSwitch: {
    name: "Right click switch",
    materialUse: "Microswitch, metal lever actuator",
    summary:
      "One of the two primary switches, under the right button plate.",
    detail:
      "Same family as the left switch. Two independent switches, one under each button, is the simplest way to give a mouse two distinct clicks and the reason the middle button can be a separate part.",
    connectsTo:
      "Soldered to the PCB, with its actuator through the board's switch opening and under the right button plate.",
  },
  wheelAssembly: {
    name: "Scroll wheel assembly",
    materialUse: "Slotted encoder + optical emitter/receiver + detent spring",
    summary:
      "The wheel, its rubber tyre, its slotted encoder and the pair of optical parts that read it.",
    detail:
      "A plastic tyre on a slotted disc. Two small LED-like emitters and their matching receivers sit on either side of the slots, so each passing slot interrupts a light beam and the microcontroller counts ticks. A tiny detent spring presses the axle so the wheel clicks into place between scrolls.",
    connectsTo:
      "Posts up through the wheel slot in the top shell. The encoder bodies are mounted on the PCB; the axle bridges them and the bracket holds the tyre centred.",
  },
  middleSwitch: {
    name: "Middle click switch",
    materialUse: "Microswitch, metal lever actuator",
    summary:
      "A third switch beneath the wheel, for middle-click.",
    detail:
      "A smaller switch than the two main ones, and a deliberately separate part so the scroll wheel and the middle button do not share the same actuator. Press the wheel down hard enough and this one clicks.",
    connectsTo:
      "Soldered to the PCB, directly under the wheel assembly, so pressing the wheel down against this switch fires middle-click.",
  },
  leftPlate: {
    name: "Left button plate",
    materialUse: "Moulded ABS/PC, tension arm",
    summary:
      "The left button, and the thin spring arm that drives the left switch.",
    detail:
      "A thin post-moulded plate, not cast as part of the shell. A small cantilever underneath presses against the left switch actuator, so the plate is what moves when you click, and the switch is what closes. A hairline gap on the outer edge is the cut line between this plate and the top shell.",
    connectsTo:
      "Snaps into a slot in the top shell along one edge and presses on the left switch with the other. The gap line is the visible split between shell and plate.",
  },
  rightPlate: {
    name: "Right button plate",
    materialUse: "Moulded ABS/PC, tension arm",
    summary:
      "The right button, and the thin spring arm that drives the right switch.",
    detail:
      "Mirror of the left plate. Same construction, same cantilever, same gap line on the outside — the two buttons are not sculpted as one piece with a centre split, they are two plates sitting in the shell.",
    connectsTo:
      "Snaps into a slot in the top shell along one edge and presses on the right switch with the other. Its gap line mirrors the left plate's.",
  },
  topShell: {
    name: "Top shell",
    materialUse: "Injection-moulded ABS/PC, matte, palm dish",
    summary:
      "The upper half of the case: the palm rest, the two button slots, the wheel slot and the sensor window.",
    detail:
      "The face you touch. It is a curved shell with a dished palm area under the arch, two slots the button plates drop into, the wheel slot the encoder posts up through, and a small window where the optical sensor looks out toward the floor. The seam around the whole edge is the parting line.",
    connectsTo:
      "Mates to the bottom shell all around the seam. Covers the buttons and the wheel. The sensor window is its only opening to the outside.",
  },
  sensor: {
    name: "Optical sensor",
    materialUse: "Moulded epoxy package, black, with lens",
    summary:
      "A small downward-facing optical sensor that images the surface and infers motion.",
    detail:
      "A black package with a tiny lens or light guide over its window, and a side-firing LED or laser beside it that illuminates the surface. The sensor itself does the looking; the emitter is what makes the surface bright enough to read. A pin-1 dot over the window is how you orient the package.",
    connectsTo:
      "Soldered to the PCB with its window through the sensor opening in the top shell, and its side emitter beside the sensor pointing at the mat.",
  },
  cable: {
    name: "Cable",
    materialUse: "Braided USB cable with strain relief",
    summary:
      "The cord, the strain-relief boot and the USB-A plug at the end.",
    detail:
      "A fixed cord, not a retracting one. The boot is a moulded sleeve that fills the gap between the cable jacket and the shell so the bend at the exit has something to bear on. Inside the cable the conductors are stranded; in X-ray you can see a cross-section of the wires rather than a solid core.",
    connectsTo:
      "Runs from the cable clamp inside the shell, out the cable exit, and into the USB-A plug at the other end.",
  },
  usbPlug: {
    name: "USB-A plug",
    materialUse: "Hollow stamped steel shell over a moulded tongue",
    summary:
      "The USB Type-A plug that mates the mouse to a host.",
    detail:
      "A hollow shell over a plastic tongue carrying the contacts. The shell is the same stamped-and-folded tube you see on any USB plug: four pressed walls, a flared lip at the mouth, retention dimples on the top and bottom, and a folded seam down one side. The tongue fits inside it and carries the gold contacts.",
    connectsTo:
      "Mates with a USB-A receptacle. The shell is the ground path and the tongue's contacts are the power and data.",
  },
};

/* -------------------------------------------------------------------------- */
/*  Variant 1                                                                  */
/* -------------------------------------------------------------------------- */

export const MOUSE_VARIANTS: MouseConfig[] = [
  {
    id: "wired-office-grey",
    maker: "Entigo",
    label: "Wired office mouse",
    colour: "matte grey",
    bodyTint: "#9aa0a6",
    pcbTint: "#1b5c3b",
    shellMaterial: "plasticBody",
    cableMaterial: "plasticShell",
    switchMaterial: "metalShell",
    sensorMaterial: "epoxy",
  },
];

/* -------------------------------------------------------------------------- */
/*  EMC wordmark — a small invented mark, never a real brand logo            */
/* -------------------------------------------------------------------------- */

export const MOUSE_WORDMARK: ChipMark = {
  maker: "ENTIGO",
  part: "GAMING",
  date: "",
  extra: "MOUSE",
};

/* -------------------------------------------------------------------------- */
/*  buildMouse                                                                 */
/* -------------------------------------------------------------------------- */

export function buildMouse(config: MouseConfig): Device {
  const boardVariant = `mouse-${config.id}`;
  const length = 122;
  const width = 66;
  const height = 38;
  const shellWall = 1.6;
  const corner = 7;

  const bodyCentre = 0;
  const boardHalfLength = length / 2 - shellWall;
  const boardThickness = 1.1;
  const boardWidth = 32;

  const sensorX = length / 2 - 22;
  const sensorZ = 0;
  const switchLeftZ = -12;
  const switchRightZ = 12;
  const wheelX = -length / 2 + 40;
  const wheelZ = 0;

  const buttonPlateGap = 2.2;
  const buttonSlotWidth = 20;

  const parts: Part[] = [
    // Teardown order 1: feet
    {
      id: "feet",
      name: ROLE.feet.name,
      spec: "PTFE · 4 × 8 × 0.5 mm pads",
      material: "plasticShell",
      materialUse: ROLE.feet.materialUse,
      summary: ROLE.feet.summary,
      detail: ROLE.feet.detail,
      connectsTo: ROLE.feet.connectsTo,
      position: [0, -height / 2 - 0.3, 0],
      explode: [0, -14, 0],
      teardownOrder: 1,
      shape: { kind: "box", size: [length - 8, 0.55, width - 16] },
      features: ["raised edge", "adhesive layer", "hidden screws below"],
    },
    // Teardown order 2: screws
    {
      id: "screws",
      name: ROLE.screws.name,
      spec: "M1.4 × 4 · 1.6 mm head",
      material: "metalShell",
      materialUse: ROLE.screws.materialUse,
      summary: ROLE.screws.summary,
      detail: ROLE.screws.detail,
      connectsTo: ROLE.screws.connectsTo,
      position: [length / 4 - 2, -height / 2 + 0.2, width / 2 - 8],
      explode: [length / 4 - 2, -10, width / 2 - 8],
      teardownOrder: 2,
      shape: { kind: "cylinder", radius: 1, height: 2.4, axis: "z" },
    },
    // Teardown order 3: bottom shell
    {
      id: "bottom-shell",
      name: ROLE.bottomShell.name,
      spec: `${config.colour} · ${length} × ${height / 2} × ${width} mm`,
      material: config.shellMaterial,
      tint: config.bodyTint,
      materialUse: ROLE.bottomShell.materialUse,
      summary: ROLE.bottomShell.summary,
      detail: ROLE.bottomShell.detail,
      connectsTo: ROLE.bottomShell.connectsTo,
      position: [bodyCentre, -height / 4, 0],
      explode: [bodyCentre, -height / 2 - 6, 0],
      teardownOrder: 3,
      shape: {
        kind: "tray",
        size: [length, width],
        height: height / 2,
        wall: shellWall,
        corner,
        open: "up",
        seatWidth: boardWidth + 4,
        ribs: true,
        clips: 4,
        bosses: 4,
        weld: true,
        plugExit: { height: 6, width: 10 },
      },
    },
    // Teardown order 4: cable clamp
    {
      id: "cable-clamp",
      name: ROLE.cableClamp.name,
      spec: "PC · 12 × 4 × 6 mm cage",
      material: config.cableMaterial,
      materialUse: ROLE.cableClamp.materialUse,
      summary: ROLE.cableClamp.summary,
      detail: ROLE.cableClamp.detail,
      connectsTo: ROLE.cableClamp.connectsTo,
      position: [-length / 2 + 14, -height / 4 + 2, 0],
      explode: [-length / 2 + 6, -height / 2 - 4, 20],
      teardownOrder: 4,
      shape: { kind: "box", size: [12, 4, 6], chamfer: 0.6 },
    },
    // Teardown order 5: PCB
    {
      id: "pcb",
      name: ROLE.pcb.name,
      spec: `FR-4 · ${length - 4} × ${boardThickness} × ${boardWidth} mm, 2 layer`,
      material: "solderMask",
      tint: config.pcbTint,
      materialUse: ROLE.pcb.materialUse,
      summary: ROLE.pcb.summary,
      detail: ROLE.pcb.detail,
      connectsTo: ROLE.pcb.connectsTo,
      position: [bodyCentre, -height / 4 + boardThickness / 2, 0],
      explode: [bodyCentre, -height / 2 - 10, 0],
      teardownOrder: 5,
      shape: {
        kind: "board",
        length: length - 4,
        thickness: boardThickness,
        width: boardWidth,
        tongue: 8,
        tongueWidth: boardWidth - 4,
        variant: boardVariant,
        mask: config.pcbTint,
        fingers: 4,
        layers: 2,
        placements: [
          {
            id: "sensor",
            role: "sensor",
            x: sensorX,
            z: sensorZ,
            length: 9,
            width: 7.5,
            side: "front",
            designator: "U1",
          },
          {
            id: "led",
            role: "led",
            x: sensorX + 10,
            z: sensorZ + 9,
            length: 2,
            width: 1.2,
            side: "front",
            designator: "D1",
          },
          {
            id: "left-switch",
            role: "switch",
            x: -length / 4,
            z: switchLeftZ,
            length: 5.5,
            width: 4.5,
            side: "front",
            designator: "S1",
          },
          {
            id: "right-switch",
            role: "switch",
            x: -length / 4,
            z: switchRightZ,
            length: 5.5,
            width: 4.5,
            side: "front",
            designator: "S2",
          },
          {
            id: "encoder",
            role: "encoder",
            x: wheelX - 2,
            z: wheelZ,
            length: 9,
            width: 6,
            side: "front",
            designator: "U2",
          },
          {
            id: "middle-switch",
            role: "switch",
            x: wheelX + 4,
            z: wheelZ,
            length: 4,
            width: 3.5,
            side: "front",
            designator: "S3",
          },
          {
            id: "mcu",
            role: "controller",
            x: -length / 2 + 26,
            z: 0,
            length: 7,
            width: 7,
            side: "front",
            designator: "U3",
          },
          {
            id: "crystal",
            role: "crystal",
            x: -length / 2 + 38,
            z: 7,
            length: 3.2,
            width: 2.5,
            side: "front",
            designator: "Y1",
          },
          {
            id: "cap-1",
            role: "cap",
            x: -length / 2 + 44,
            z: -5,
            length: 0.9,
            width: 0.5,
            side: "front",
            designator: "C1",
          },
          {
            id: "cap-2",
            role: "cap",
            x: -length / 2 + 44,
            z: -3,
            length: 0.9,
            width: 0.5,
            side: "front",
            designator: "C2",
          },
          {
            id: "cap-3",
            role: "cap",
            x: -length / 2 + 44,
            z: 3,
            length: 0.9,
            width: 0.5,
            side: "front",
            designator: "C3",
          },
          {
            id: "cap-4",
            role: "cap",
            x: -length / 2 + 44,
            z: 5,
            length: 0.9,
            width: 0.5,
            side: "front",
            designator: "C4",
          },
        ],
      },
    },
    // Teardown order 6: left switch
    {
      id: "left-switch",
      name: ROLE.leftSwitch.name,
      spec: `Microswitch · 5.5 × 4.5 × 5 mm`,
      material: config.switchMaterial,
      materialUse: ROLE.leftSwitch.materialUse,
      summary: ROLE.leftSwitch.summary,
      detail: ROLE.leftSwitch.detail,
      connectsTo: ROLE.leftSwitch.connectsTo,
      position: [-length / 4, -height / 4 + 2, switchLeftZ],
      explode: [-length / 4, -height / 2 - 8, switchLeftZ - 22],
      teardownOrder: 6,
      shape: { kind: "chip", size: [5.5, 4.5, 5], legs: "none", dot: true, pins: 3 },
    },
    // Teardown order 6: right switch (mirror)
    {
      id: "right-switch",
      name: ROLE.rightSwitch.name,
      spec: `Microswitch · 5.5 × 4.5 × 5 mm`,
      material: config.switchMaterial,
      materialUse: ROLE.rightSwitch.materialUse,
      summary: ROLE.rightSwitch.summary,
      detail: ROLE.rightSwitch.detail,
      connectsTo: ROLE.rightSwitch.connectsTo,
      position: [-length / 4, -height / 4 + 2, switchRightZ],
      explode: [-length / 4, -height / 2 - 8, switchRightZ + 22],
      teardownOrder: 6,
      shape: { kind: "chip", size: [5.5, 4.5, 5], legs: "none", dot: true, pins: 3 },
    },
    // Teardown order 7: wheel assembly
    {
      id: "wheel-assembly",
      name: ROLE.wheelAssembly.name,
      spec: "Slotted encoder + optical pair + detent spring",
      material: config.shellMaterial,
      materialUse: ROLE.wheelAssembly.materialUse,
      summary: ROLE.wheelAssembly.summary,
      detail: ROLE.wheelAssembly.detail,
      connectsTo: ROLE.wheelAssembly.connectsTo,
      position: [wheelX, -height / 4 + 4, wheelZ],
      explode: [wheelX, -height / 2 - 14, wheelZ],
      teardownOrder: 7,
      shape: {
        kind: "chip",
        size: [10, 6, 8],
        legs: "none",
        dot: true,
        pins: 0,
        mark: MOUSE_WORDMARK,
      },
    },
    // Teardown order 8: left button plate
    {
      id: "left-plate",
      name: ROLE.leftPlate.name,
      spec: `ABS/PC · ${buttonSlotWidth} × 2.2 × ${buttonPlateGap} mm`,
      material: config.shellMaterial,
      tint: config.bodyTint,
      materialUse: ROLE.leftPlate.materialUse,
      summary: ROLE.leftPlate.summary,
      detail: ROLE.leftPlate.detail,
      connectsTo: ROLE.leftPlate.connectsTo,
      position: [-length / 4, height / 4 - 1.8, switchLeftZ],
      explode: [-length / 4, height / 2 + 8, switchLeftZ - 22],
      teardownOrder: 8,
      shape: {
        kind: "box",
        size: [buttonSlotWidth, 2.2, buttonPlateGap + 4],
        chamfer: 0.8,
      },
    },
    // Teardown order 8: right button plate (mirror)
    {
      id: "right-plate",
      name: ROLE.rightPlate.name,
      spec: `ABS/PC · ${buttonSlotWidth} × 2.2 × ${buttonPlateGap} mm`,
      material: config.shellMaterial,
      tint: config.bodyTint,
      materialUse: ROLE.rightPlate.materialUse,
      summary: ROLE.rightPlate.summary,
      detail: ROLE.rightPlate.detail,
      connectsTo: ROLE.rightPlate.connectsTo,
      position: [-length / 4, height / 4 - 1.8, switchRightZ],
      explode: [-length / 4, height / 2 + 8, switchRightZ + 22],
      teardownOrder: 8,
      shape: {
        kind: "box",
        size: [buttonSlotWidth, 2.2, buttonPlateGap + 4],
        chamfer: 0.8,
      },
    },
    // Teardown order 9: top shell
    {
      id: "top-shell",
      name: ROLE.topShell.name,
      spec: `${config.colour} · ${length} × ${height / 2} × ${width} mm`,
      material: config.shellMaterial,
      tint: config.bodyTint,
      materialUse: ROLE.topShell.materialUse,
      summary: ROLE.topShell.summary,
      detail: ROLE.topShell.detail,
      connectsTo: ROLE.topShell.connectsTo,
      position: [bodyCentre, height / 4, 0],
      explode: [bodyCentre, height / 2 + 6, 0],
      teardownOrder: 9,
      shape: {
        kind: "tray",
        size: [length, width],
        height: height / 2,
        wall: shellWall,
        corner,
        open: "down",
        seatWidth: boardWidth + 4,
        ribs: true,
        clips: 4,
        weld: true,
        plugExit: { height: 6, width: 10 },
      },
    },
    // Teardown order 9 (shell exposes the sensor)
    {
      id: "sensor",
      name: ROLE.sensor.name,
      spec: `Epoxy · 9 × 2 × 7.5 mm, pin-1 dot`,
      material: config.sensorMaterial,
      materialUse: ROLE.sensor.materialUse,
      summary: ROLE.sensor.summary,
      detail: ROLE.sensor.detail,
      connectsTo: ROLE.sensor.connectsTo,
      position: [sensorX, -height / 4 + boardThickness + 0.5, sensorZ],
      explode: [sensorX, -height / 2 - 10, sensorZ - 22],
      teardownOrder: 9,
      shape: {
        kind: "chip",
        size: [9, 2, 7.5],
        legs: "none",
        dot: true,
        pins: 8,
        mark: MOUSE_WORDMARK,
        lens: true,
      },
    },
    // Teardown order 10: cable + USB-A plug
    {
      id: "cable",
      name: ROLE.cable.name,
      spec: "Braided USB cable, PVC jacket, copper conductors",
      material: config.cableMaterial,
      materialUse: ROLE.cable.materialUse,
      summary: ROLE.cable.summary,
      detail: ROLE.cable.detail,
      connectsTo: ROLE.cable.connectsTo,
      position: [-length / 2 + 8, 0, 0],
      explode: [-length / 2 - 30, 4, 0],
      teardownOrder: 10,
      shape: { kind: "tube", size: [40, 5, 5], wall: 0.9, open: "+x", ribs: true },
      features: ["strain relief", "conductor cross-section in X-ray", "cable clamp"],
    },
    {
      id: "usb-plug",
      name: ROLE.usbPlug.name,
      spec: `Steel · 12 × 4.5 × 12 mm, hollow shell`,
      material: "metalShell",
      materialUse: ROLE.usbPlug.materialUse,
      summary: ROLE.usbPlug.summary,
      detail: ROLE.usbPlug.detail,
      connectsTo: ROLE.usbPlug.connectsTo,
      position: [-length / 2 + 8 - 26, 0, 0],
      explode: [-length / 2 - 40, 10, 0],
      teardownOrder: 10,
      shape: { kind: "plugShell", length: 12, height: 4.5, width: 12, wall: 0.3, dimples: true },
    },
  ];

  return {
    id: config.id,
    name: config.label,
    category: "mouse",
    status: "live",
    tagline: `A typical ${config.label}: one board, two switches, a scroll encoder and a sensor.`,
    description: `A typical ${config.colour} wired office mouse. Two button plates drive two microswitches, a scroll wheel assembly sits forward of them, and an optical sensor with a side-firing LED looks out through the top shell's sensor window. This is a typical ${config.label} design for that model.`,
    specs: [
      { label: "connection", value: "USB-A, fixed cable" },
      { label: "switches", value: "3 microswitches" },
      { label: "sensor", value: "optical, side-firing LED" },
      { label: "parts", value: `${parts.length}` },
      { label: "board", value: "2-layer FR-4" },
    ],
    envelope: [length, height, width],
    parts,
    usbIds: [
      { vendorId: "046d", productId: "c539", label: "Entigo Wired Office Mouse" },
    ],
  };
}
