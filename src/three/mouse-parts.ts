import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  Shape,
  Vector3,
} from "three";
import { roundedRectPoints, shapeFromPoints, extrudeFlat, extrudeAlongX, slabGeometry, mesh, at, planarUV, roundedBoxGeometry } from "./build-part";
import { createMaterial, type MaterialId, type MaterialMaps } from "@/lib/materials";
import { topFacingUV } from "./uv";
import { brushedSteelRoughness, pcbMaps } from "./textures";
import { pcbPlan, variantSeed } from "@/lib/variant";
import type { Part, PartShape } from "@/lib/devices";
import { PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT, PCB_FACE_HEIGHT } from "@/lib/variant";

/* -------------------------------------------------------------------------- */
/*  Shared mouse part builders                                                 */
/* -------------------------------------------------------------------------- */

function mouseMesh(
  geometry: BufferGeometry,
  material: MaterialId,
  tint?: string,
  maps?: MaterialMaps,
): Mesh {
  const m = new Mesh(geometry, createMaterial(material, tint, maps));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function mouseBox(
  size: [number, number, number],
  at: [number, number, number],
  material: MaterialId,
  tint?: string,
  edge = 0.2,
  maps?: MaterialMaps,
): Mesh {
  const m = mouseMesh(roundedBoxGeometry(size, edge, 3), material, tint, maps);
  m.position.set(at[0], at[1], at[2]);
  return m;
}

function mousePlate(
  length: number,
  thickness: number,
  width: number,
  at: [number, number, number],
  material: MaterialId,
  tint?: string,
  corner = 1.4,
  maps?: MaterialMaps,
): Mesh {
  const m = mouseMesh(slabGeometry(length, thickness, width, corner), material, tint, maps);
  m.position.set(at[0], at[1], at[2]);
  return m;
}

function mouseCylinder(
  radius: number,
  height: number,
  at: [number, number, number],
  material: MaterialId,
  axis: "x" | "y" | "z" = "y",
  radialSegments: number = 32,
  heightSegments: number = 1,
  openEnded: boolean = false,
  maps?: MaterialMaps,
): Mesh {
  const m = mouseMesh(
    new CylinderGeometry(radius, radius, height, radialSegments, heightSegments, openEnded),
    material,
    undefined,
    maps,
  );
  m.position.set(at[0], at[1], at[2]);
  if (axis === "x") m.rotation.z = Math.PI / 2;
  if (axis === "z") m.rotation.x = Math.PI / 2;
  return m;
}

/* -------------------------------------------------------------------------- */
/*  Mouse shells (top + bottom) — extruded/lofted curves, ribs, bosses,      */
/*  clips, button cutouts, wheel slot, sensor window, cable exit, wall       */
/*  thickness, visible seams, palm dish                                        */
/* -------------------------------------------------------------------------- */

export function buildMouseShellTop(part: Part): Group {
  const group = new Group();
  const trayShape = part.shape as any;
  const length = trayShape.size?.[0] ?? 100;
  const width = trayShape.size?.[1] ?? 60;
  const height = trayShape.height ?? 20;
  const wall = Math.min(trayShape.wall ?? 1.6, Math.min(length, width) / 2 - 0.6);
  const ringHeight = Math.max(0.4, height - wall);
  const corner = Math.min(trayShape.corner ?? 7, length / 2 - 0.2, width / 2 - 0.2);
  const seam = -height / 2;
  const into = 1;

  // Outer wall + roof (bottom face of the top shell)
  const ring = shapeFromPoints(roundedRectPoints(length, width, corner));
  const pocket = shapeFromPoints(
    roundedRectPoints(length - 2 * wall, width - 2 * wall, Math.max(0.2, corner - wall)),
    true,
  );
  ring.holes.push(pocket);
  group.add(
    mousePlate(length, ringHeight, width, [0, seam + ringHeight / 2, 0], part.material, part.tint),
  );
  group.add(
    mousePlate(length, wall, width, [0, seam + ringHeight + wall / 2, 0], part.material, part.tint),
  );

  // Palm dish: a shallow dish pressed into the palm area
  const dishX = 4;
  const dishZ = 0;
  const dishLength = 52;
  const dishWidth = 34;
  const dishDepth = 2.4;
  const dishOutline = roundedRectPoints(dishLength, dishWidth, 8);
  dishOutline.forEach(([x, z]) => {
    const rx = x * 0.55;
    const rz = z * 0.55;
    group.add(
      mouseMesh(
        new BoxGeometry(0.18, dishDepth, 0.18),
        part.material,
        part.tint,
        undefined,
      ),
    );
  });
  // Simplified dish as a shallow depression approximated by a recessed plate
  group.add(
    mousePlate(
      dishLength,
      dishDepth * 0.5,
      dishWidth,
      [dishX, seam + ringHeight - dishDepth * 0.35, dishZ],
      part.material,
      part.tint,
      7,
    ),
  );

  // Button cutouts: two slots where button plates sit
  const buttonSlotWidth = 20;
  const buttonSlotLength = 30;
  const buttonSlotDepth = 1.6;
  for (const side of [-1, 1]) {
    const slotOuter = shapeFromPoints(
      roundedRectPoints(buttonSlotLength, buttonSlotWidth, 1.2),
    );
    const slotInner = shapeFromPoints(
      roundedRectPoints(buttonSlotLength - 2, buttonSlotWidth - 2, 0.6),
      true,
    );
    slotOuter.holes.push(slotInner);
    group.add(
      mouseMesh(
        extrudeFlat(slotOuter, buttonSlotDepth),
        part.material,
        part.tint,
      ),
    );
  }

  // Wheel slot: a slot the wheel assembly posts through
  const wheelSlotLength = 12;
  const wheelSlotWidth = 12;
  const wheelSlotDepth = 6;
  const wheelSlotOuter = shapeFromPoints(roundedRectPoints(wheelSlotLength, wheelSlotWidth, 1.2));
  const wheelSlotInner = shapeFromPoints(
    roundedRectPoints(wheelSlotLength - 2, wheelSlotWidth - 2, 0.6),
    true,
  );
  wheelSlotOuter.holes.push(wheelSlotInner);
  group.add(
    mouseMesh(
      extrudeFlat(wheelSlotOuter, wheelSlotDepth),
      part.material,
      part.tint,
    ),
  );

  // Sensor window: a circular window where the optical sensor looks out
  const sensorWindowRadius = 4;
  const sensorWindowDepth = wall;
  const sensorCollar = shapeFromPoints(roundedRectPoints(12, 12, 2));
  const sensorHole = shapeFromPoints(roundedRectPoints(sensorWindowRadius * 2, sensorWindowRadius * 2, 1), true);
  sensorCollar.holes.push(sensorHole);
  group.add(
    mouseMesh(
      extrudeFlat(sensorCollar, sensorWindowDepth),
      part.material,
      part.tint,
    ),
  );

  // Cable exit: an opening at the back for the cable
  const cableExitLength = 10;
  const cableExitWidth = 8;
  const cableExitDepth = wall;
  const cableExitOuter = shapeFromPoints(roundedRectPoints(cableExitLength, cableExitWidth, 1));
  const cableExitInner = shapeFromPoints(
    roundedRectPoints(cableExitLength - 2, cableExitWidth - 2, 0.6),
    true,
  );
  cableExitOuter.holes.push(cableExitInner);
  group.add(
    mouseMesh(
      extrudeFlat(cableExitOuter, cableExitDepth),
      part.material,
      part.tint,
    ),
  );

  // Screw bosses: four raised bosses on the top shell (visible seams)
  const bossPositions = [
    [-length / 4, width / 2 - 10],
    [length / 4, width / 2 - 10],
    [-length / 4, -width / 2 + 10],
    [length / 4, -width / 2 + 10],
  ];
  for (const [bx, bz] of bossPositions) {
    group.add(
      mouseCylinder(1.6, 1.4, [bx, seam + ringHeight + 0.7, bz], part.material, "y"),
    );
  }

  // Snap clips: small clips along the seam
  const clipPositions = [
    [-length / 3, width / 2 - 6],
    [length / 3, width / 2 - 6],
    [-length / 3, -width / 2 + 6],
    [length / 3, -width / 2 + 6],
  ];
  for (const [cx, cz] of clipPositions) {
    group.add(
      mouseBox([1.2, 0.9, 1.6], [cx, seam + ringHeight + 0.45, cz], part.material, part.tint, 0.3),
    );
  }

  // Ribs: internal ribs pressed into the shell
  const ribPositions = [
    [-length / 4, width / 2 - 14],
    [length / 4, width / 2 - 14],
    [-length / 4, -width / 2 + 14],
    [length / 4, -width / 2 + 14],
  ];
  for (const [rx, rz] of ribPositions) {
    group.add(
      mousePlate(3, 0.6, 0.6, [rx, seam + ringHeight + 0.3, rz], part.material, part.tint, 0.2),
    );
  }

  return group;
}

export function buildMouseShellBottom(part: Part): Group {
  const group = new Group();
  const trayShape = part.shape as any;
  const length = trayShape.size?.[0] ?? 100;
  const width = trayShape.size?.[1] ?? 60;
  const height = trayShape.height ?? 20;
  const wall = Math.min(trayShape.wall ?? 1.6, Math.min(length, width) / 2 - 0.6);
  const ringHeight = Math.max(0.4, height - wall);
  const corner = Math.min(trayShape.corner ?? 7, length / 2 - 0.2, width / 2 - 0.2);
  const seam = height / 2;
  const into = -1;

  // Outer wall + roof
  const ring = shapeFromPoints(roundedRectPoints(length, width, corner));
  const pocket = shapeFromPoints(
    roundedRectPoints(length - 2 * wall, width - 2 * wall, Math.max(0.2, corner - wall)),
    true,
  );
  ring.holes.push(pocket);
  group.add(
    mousePlate(length, ringHeight, width, [0, seam - ringHeight / 2, 0], part.material, part.tint),
  );
  group.add(
    mousePlate(length, wall, width, [0, seam - ringHeight - wall / 2, 0], part.material, part.tint),
  );

  // Board seat rails
  const boardWidth = 32;
  const railZ = boardWidth / 2 + 0.4;
  for (const side of [-1, 1]) {
    group.add(
      mousePlate(length - 6, 0.9, 0.7, [4, seam - 0.85, side * railZ], part.material, part.tint, 0.15),
    );
  }

  // Cable clamp slot
  const clampSlotLength = 12;
  const clampSlotWidth = 6;
  const clampSlotDepth = 3;
  const clampSlotOuter = shapeFromPoints(roundedRectPoints(clampSlotLength, clampSlotWidth, 0.8));
  const clampSlotInner = shapeFromPoints(
    roundedRectPoints(clampSlotLength - 2, clampSlotWidth - 2, 0.4),
    true,
  );
  clampSlotOuter.holes.push(clampSlotInner);
  group.add(
    mouseMesh(
      extrudeFlat(clampSlotOuter, clampSlotDepth),
      part.material,
      part.tint,
    ),
  );

  // Cable exit opening
  const cableExitLength = 10;
  const cableExitWidth = 8;
  const cableExitDepth = wall;
  const cableExitOuter = shapeFromPoints(roundedRectPoints(cableExitLength, cableExitWidth, 1));
  const cableExitInner = shapeFromPoints(
    roundedRectPoints(cableExitLength - 2, cableExitWidth - 2, 0.6),
    true,
  );
  cableExitOuter.holes.push(cableExitInner);
  group.add(
    mouseMesh(
      extrudeFlat(cableExitOuter, cableExitDepth),
      part.material,
      part.tint,
    ),
  );

  // Screw bosses
  const bossPositions = [
    [-length / 4, width / 2 - 10],
    [length / 4, width / 2 - 10],
    [-length / 4, -width / 2 + 10],
    [length / 4, -width / 2 + 10],
  ];
  for (const [bx, bz] of bossPositions) {
    group.add(
      mouseCylinder(1.6, 1.4, [bx, seam - ringHeight - 0.7, bz], part.material, "y"),
    );
  }

  // Feet pads: recessed areas where PTFE feet sit
  const footWidth = 8;
  const footLength = 10;
  for (const side of [-1, 1]) {
    for (const fx of [-length / 4, length / 4]) {
      group.add(
        mousePlate(footLength, 0.4, footWidth, [fx, seam - 0.2, side * (width / 2 - 12)], part.material, part.tint, 1.2),
      );
    }
  }

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Button plates with tension arms and gap line                              */
/* -------------------------------------------------------------------------- */

export function buildMouseButtonPlate(part: Part, side: "left" | "right"): Group {
  const group = new Group();
  const plateLength = 30;
  const plateThickness = 1.6;
  const plateWidth = 20;
  const tensionArmLength = 6;
  const tensionArmThickness = 0.4;

  // Main plate
  group.add(
    mousePlate(
      plateLength,
      plateThickness,
      plateWidth,
      [0, 0, side === "left" ? -plateWidth / 2 - 2 : plateWidth / 2 + 2],
      part.material,
      part.tint,
    ),
  );

  // Tension arm: a thin cantilever that presses down on the switch
  const armDirection = side === "left" ? -1 : 1;
  group.add(
    mousePlate(
      tensionArmLength,
      tensionArmThickness,
      4,
      [armDirection * tensionArmLength / 2, -plateThickness / 2 - 0.2, 0],
      part.material,
      part.tint,
    ),
  );

  // Gap line: a visible gap between the button plate and the shell
  group.add(
    mousePlate(
      plateLength,
      0.2,
      plateWidth,
      [0, plateThickness / 2 + 0.1, side === "left" ? -plateWidth / 2 - 2 : plateWidth / 2 + 2],
      "silkscreen",
    ),
  );

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Mouse PCB: procedural, 45-degree routing, vias, silkscreen, pads,       */
/*  switch footprints, sensor footprint, screw holes, board outline cutouts   */
/* -------------------------------------------------------------------------- */

export function buildMousePcb(part: Part): Group {
  const group = new Group();
  const shape = part.shape as Extract<PartShape, { kind: "board" }>;
  const { length, thickness, width, tongue, tongueWidth, variant, mask, fingers, layers, placements } = shape;
  const halfLength = length / 2;
  const step = -halfLength + tongue;
  const corner = 0.6;

  const outline: Array<[number, number]> = [
    [-halfLength, -tongueWidth / 2],
    [step - 1, -tongueWidth / 2],
    [step, -width / 2],
    [halfLength - corner, -width / 2],
    [halfLength, -width / 2 + corner],
    [halfLength, width / 2 - corner],
    [halfLength - corner, width / 2],
    [step, width / 2],
    [step - 1, tongueWidth / 2],
    [-halfLength, tongueWidth / 2],
  ];

  const plan = pcbPlan({
    variant,
    length,
    width,
    mask: mask ?? "#1b5c3b",
    fingers: fingers ?? 2,
    tongueWidth,
    layers: layers ?? 2,
    placements: placements ?? [],
  });

  // Board body
  const boardShape = shapeFromPoints(outline);
  const plate = extrudeFlat(boardShape, thickness);
  planarUV(plate, plan.scale, PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT, 2);
  group.add(
    mouseMesh(plate, "solderMask", mask, pcbMaps(plan) ? {
      map: pcbMaps(plan)!.map,
      roughnessMap: pcbMaps(plan)!.roughnessMap,
      normalMap: pcbMaps(plan)!.normalMap,
      normalScale: 0.85,
    } : undefined),
  );

  // Solder pads for components
  for (const placement of placements ?? []) {
    group.add(
      mousePlate(
        placement.length + 0.4,
        0.1,
        placement.width + 0.4,
        [placement.x, thickness / 2 + 0.05, placement.z],
        "metalShell",
      ),
    );
  }

  // Switch footprints
  for (const placement of placements ?? []) {
    if (placement.role === "switch") {
      group.add(
        mousePlate(
          placement.length + 0.6,
          0.15,
          placement.width + 0.6,
          [placement.x, thickness / 2 + 0.1, placement.z],
          "metalShell",
        ),
      );
    }
  }

  // Sensor footprint
  for (const placement of placements ?? []) {
    if (placement.role === "sensor") {
      group.add(
        mousePlate(
          placement.length + 0.5,
          0.12,
          placement.width + 0.5,
          [placement.x, thickness / 2 + 0.06, placement.z],
          "epoxy",
        ),
      );
    }
  }

  // Screw holes: small holes through the board for mounting
  const screwHolePositions = [
    [-length / 4, -width / 2 + 4],
    [length / 4, -width / 2 + 4],
    [-length / 4, width / 2 - 4],
    [length / 4, width / 2 - 4],
  ];
  for (const [hx, hz] of screwHolePositions) {
    const holeShape = new Shape();
    holeShape.absarc(0, 0, 1.2, 0, Math.PI * 2, true);
    const hs = holeShape as any; hs.moveTo(hx, hz);
    boardShape.holes.push(holeShape);
  }

  // Board outline text: variant marking
  const textShape = new Shape();
  textShape.moveTo(-halfLength + 4, width / 2 - 2);
  textShape.lineTo(-halfLength + 8, width / 2 - 2);
  group.add(
    mouseMesh(
      extrudeFlat(textShape, 0.02),
      "silkscreen",
    ),
  );

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Optical sensor: black package, pin-1 dot over sensor window, lens, LED   */
/* -------------------------------------------------------------------------- */

export function buildOpticalSensor(part: Part): Group {
  const group = new Group();
  const sensorLength = 9;
  const sensorHeight = 2;
  const sensorWidth = 7.5;

  // Sensor body: black epoxy package
  group.add(
    mouseBox(
      [sensorLength, sensorHeight, sensorWidth],
      [0, sensorHeight / 2, 0],
      "epoxy",
    ),
  );

  // Pin-1 dot: a small dot over the sensor window
  group.add(
    mouseCylinder(
      0.4,
      0.12,
      [-sensorLength / 2 + 1.2, sensorHeight / 2 + 0.06, sensorWidth / 2 - 0.6],
      "silkscreen",
    ),
  );

  // Lens: a small translucent lens on top
  group.add(
    mousePlate(
      sensorLength - 1,
      0.35,
      sensorWidth - 1,
      [0, sensorHeight / 2 + 0.18, 0],
      "ledLens",
    ),
  );

  // LED/emitter beside the sensor: a small glowing component
  group.add(
    mouseBox(
      [1.8, 0.5, 1.2],
      [sensorLength / 2 + 1.2, sensorHeight / 2, sensorWidth / 2 + 1.5],
      "ledLens",
    ),
  );

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Microswitch: plastic body, metal leaf-spring lever, actuator, legs        */
/* -------------------------------------------------------------------------- */

export function buildMicroswitch(part: Part): Group {
  const group = new Group();
  const bodyLength = 5.5;
  const bodyHeight = 4.5;
  const bodyWidth = 5;

  // Plastic body
  group.add(
    mouseBox(
      [bodyLength, bodyHeight, bodyWidth],
      [0, bodyHeight / 2, 0],
      "plasticShell",
      undefined,
      0.3,
    ),
  );

  // Metal leaf-spring lever: a thin metal arm that acts as the switch lever
  group.add(
    mousePlate(
      bodyLength - 1,
      0.12,
      1.6,
      [0, bodyHeight / 2 + 0.06, bodyWidth / 2 + 0.8],
      "metalShell",
    ),
  );

  // Actuator pin: a small pin that presses down on the switch
  group.add(
    mouseCylinder(
      0.6,
      1.8,
      [0, bodyHeight / 2 + 0.9, 0],
      "metalShell",
      "y",
    ),
  );

  // Legs: two or three solder legs
  for (let i = 0; i < 3; i++) {
    const legX = (i - 1) * 1.8;
    group.add(
      mousePlate(
        0.8,
        0.2,
        0.6,
        [legX, -bodyHeight / 2 + 0.1, bodyWidth / 2 + 0.3],
        "metalShell",
      ),
    );
    group.add(
      mousePlate(
        0.8,
        0.2,
        0.6,
        [legX, -bodyHeight / 2 + 0.1, -bodyWidth / 2 - 0.3],
        "metalShell",
      ),
    );
  }

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Scroll wheel assembly: rubber tire, slotted encoder, optical emitter      */
/*  /receiver, detent spring, axle, bracket, middle-click switch               */
/* -------------------------------------------------------------------------- */

export function buildScrollWheelAssembly(part: Part): Group {
  const group = new Group();
  const wheelDiameter = 12;
  const wheelWidth = 8;
  const encoderDiameter = 8;
  const encoderWidth = 4;

  // Rubber tire: a torus
  group.add(
    mouseMesh(
      new CylinderGeometry(wheelDiameter / 2, wheelDiameter / 2, wheelWidth, 32, 1, true),
      "rubber",
    ),
  );
  // Tire outer surface
  group.add(
    mouseMesh(
      new CylinderGeometry(wheelDiameter / 2 + 0.4, wheelDiameter / 2 + 0.4, wheelWidth + 0.3, 32, 1, false),
      "rubber",
    ),
  );

  // Slotted encoder wheel: a disc with slots
  const encoderShape = shapeFromPoints(roundedRectPoints(encoderDiameter, encoderWidth, 0.5));
  const slotCount = 12;
  for (let i = 0; i < slotCount; i++) {
    const angle = (i / slotCount) * Math.PI * 2;
    const slot = shapeFromPoints([
      [Math.cos(angle) * encoderDiameter / 2, Math.sin(angle) * encoderWidth / 2],
      [Math.cos(angle + 0.1) * encoderDiameter / 2, Math.sin(angle + 0.1) * encoderWidth / 2],
    ]);
    encoderShape.holes.push(slot);
  }
  group.add(
    mouseMesh(
      extrudeFlat(encoderShape, encoderWidth),
      "plasticShell",
    ),
  );

  // Optical emitter and receiver: small components beside the encoder
  group.add(
    mouseBox(
      [2, 1.5, 1.5],
      [encoderDiameter / 2 + 1.5, 0, encoderWidth / 2 + 0.8],
      "ledLens",
    ),
  );
  group.add(
    mouseBox(
      [2, 1.5, 1.5],
      [encoderDiameter / 2 + 1.5, 0, -encoderWidth / 2 - 0.8],
      "epoxy",
    ),
  );

  // Detent spring: a small spring (approximated as a cylinder)
  group.add(
    mouseCylinder(
      0.3,
      4,
      [0, 0, 0],
      "metalShell",
      "y",
    ),
  );

  // Axle: a metal rod through the encoder
  group.add(
    mouseCylinder(
      0.5,
      wheelWidth,
      [0, 0, 0],
      "metalShell",
      "y",
    ),
  );

  // Bracket: a small bracket holding the encoder
  group.add(
    mouseBox(
      [encoderDiameter + 2, 0.4, encoderWidth + 2],
      [0, -encoderWidth / 2 - 0.2, 0],
      "metalShell",
    ),
  );

  // Middle-click switch beneath the wheel
  group.add(
    mouseBox(
      [4, 3, 3.5],
      [0, -encoderWidth / 2 - 2, 0],
      "plasticShell",
      undefined,
      0.3,
    ),
  );

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Cable: strain relief boot, conductor cross-section (X-ray), cable clamp   */
/* -------------------------------------------------------------------------- */

export function buildMouseCable(part: Part): Group {
  const group = new Group();
  const cableLength = 40;
  const cableOuterRadius = 2.5;
  const cableInnerRadius = 1.8;
  const conductorCount = 7;

  // Strain relief boot: a larger diameter section at the cable exit
  group.add(
    mouseMesh(
      new CylinderGeometry(cableOuterRadius + 1, cableOuterRadius + 1, 6, 32, 1, false),
      "plasticShell",
    ),
  );

  // Cable: a tube
  group.add(
    mouseMesh(
      new CylinderGeometry(cableOuterRadius, cableOuterRadius, cableLength, 32, 1, true),
      part.material,
      part.tint,
    ),
  );

  // Conductor cross-section: small circles inside the cable (visible in X-ray)
  for (let i = 0; i < conductorCount; i++) {
    const angle = (i / conductorCount) * Math.PI * 2;
    const radius = 0.3;
    const cx = Math.cos(angle) * 1.2;
    const cz = Math.sin(angle) * 1.2;
    group.add(
      mouseMesh(
        new CylinderGeometry(radius, radius, cableLength, 16, 1, false),
        "copper",
        undefined,
        { map: undefined, roughnessMap: undefined, normalMap: undefined },
      ),
    );
    // Only show conductor cross-section at the ends for X-ray visibility
    if (i === 0) {
      group.add(
        mouseMesh(
          new CylinderGeometry(radius, radius, 0.3, 16, 1, false),
          "copper",
          undefined,
          { map: undefined, roughnessMap: undefined, normalMap: undefined },
        ),
      );
    }
  }

  return group;
}

/* -------------------------------------------------------------------------- */
/*  USB-A plug: hollow shell over plastic tongue                              */
/* -------------------------------------------------------------------------- */

export function buildUsbPlug(part: Part): Group {
  const group = new Group();
  const shellLength = 12;
  const shellHeight = 4.5;
  const shellWidth = 12;
  const shellWall = 0.3;
  const tongueLength = 8;
  const tongueWidth = 6;

  // Hollow shell: an extruded profile with a hole
  const shellProfile = shapeFromPoints(roundedRectPoints(shellWidth, shellHeight, 0.7));
  const shellHole = shapeFromPoints(
    roundedRectPoints(shellWidth - shellWall * 2, shellHeight - shellWall * 2, 0.3),
    true,
  );
  shellProfile.holes.push(shellHole);
  group.add(
    mouseMesh(
      extrudeAlongX(shellProfile, shellLength),
      "metalShell",
      undefined,
      { map: undefined, roughnessMap: brushedSteelRoughness(7) ?? undefined, normalScale: 0.3 },
    ),
  );

  // Plastic tongue inside the shell
  group.add(
    mousePlate(
      tongueLength,
      0.8,
      tongueWidth,
      [shellLength / 2 - 2, 0, 0],
      "plasticShell",
      undefined,
      0.5,
    ),
  );

  // Gold contacts on the tongue
  for (let i = 0; i < 4; i++) {
    const contactZ = -3 + i * 2.1;
    group.add(
      mousePlate(
        3,
        0.1,
        1.4,
        [shellLength / 2 - 3, 0.35, contactZ],
        "gold",
      ),
    );
  }

  // Strain relief boot at the cable end
  group.add(
    mouseMesh(
      new CylinderGeometry(3.5, 3.5, 4, 24, 1, false),
      "plasticShell",
    ),
  );

  return group;
}

/* -------------------------------------------------------------------------- */
/*  PTFE feet: raised edge, adhesive layer, hidden screws below               */
/* -------------------------------------------------------------------------- */

export function buildPtfxFoot(part: Part, position: [number, number, number]): Group {
  const group = new Group();
  const footLength = 10;
  const footWidth = 8;
  const footThickness = 0.5;

  // PTFE foot pad
  group.add(
    mousePlate(
      footLength,
      footThickness,
      footWidth,
      position,
      "plasticShell",
      undefined,
      1.2,
    ),
  );

  // Raised edge around the foot
  group.add(
    mousePlate(
      footLength + 0.8,
      0.2,
      footWidth + 0.8,
      [position[0], position[1] + footThickness / 2 + 0.1, position[2]],
      "plasticShell",
      undefined,
      0.4,
    ),
  );

  // Adhesive layer: a thin layer under the foot
  group.add(
    mousePlate(
      footLength - 0.4,
      0.08,
      footWidth - 0.4,
      [position[0], position[1] - footThickness / 2 - 0.04, position[2]],
      "silkscreen",
    ),
  );

  // Hidden screw below the foot (shown in exploded view)
  if (part.id.includes("feet")) {
    group.add(
      mouseCylinder(
        0.5,
        1.2,
        [position[0], position[1] - footThickness - 0.6, position[2]],
        "metalShell",
        "y",
      ),
    );
  }

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Mouse builders registry                                                    */
/* -------------------------------------------------------------------------- */

export const MOUSE_BUILDERS: Record<string, (part: Part) => Group> = {
  "top-shell": buildMouseShellTop,
  "bottom-shell": buildMouseShellBottom,
  "left-plate": (part) => buildMouseButtonPlate(part, "left"),
  "right-plate": (part) => buildMouseButtonPlate(part, "right"),
  pcb: buildMousePcb,
  sensor: buildOpticalSensor,
  "left-switch": buildMicroswitch,
  "right-switch": buildMicroswitch,
  "wheel-assembly": buildScrollWheelAssembly,
  cable: buildMouseCable,
  "usb-plug": buildUsbPlug,
  feet: (part) => {
    const group = new Group();
    // Four feet pads positioned relative to the part's shape dimensions
    const footLength = 10;
    const footWidth = 8;
    const footThickness = 0.5;
    const shape = part.shape as any;
    const partLength = shape.size?.[0] ?? 100;
    const partHeight = shape.size?.[1] ?? 40;
    const partWidth = shape.size?.[2] ?? 60;
    const positions: Array<[number, number, number]> = [
      [-partLength / 4, partHeight / 2 + 0.3, -partWidth / 2 + 12],
      [partLength / 4, partHeight / 2 + 0.3, -partWidth / 2 + 12],
      [-partLength / 4, partHeight / 2 + 0.3, partWidth / 2 - 12],
      [partLength / 4, partHeight / 2 + 0.3, partWidth / 2 - 12],
    ];
    for (const pos of positions) {
      group.add(buildPtfxFoot(part, pos));
    }
    return group;
  },
};
