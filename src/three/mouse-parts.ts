import { BoxGeometry, BufferGeometry, ExtrudeGeometry, Group, MeshStandardMaterial, Mesh, Shape, Vector2, Color, type MeshStandardMaterialParameters } from "three";
import { slabGeometry, shapeFromPoints, extrudeFlat, extrudeAlongX, roundedBoxGeometry, roundedRectPoints, loftedShell, buildPartShape } from "./build-part";
import { createMaterial, type MaterialId, type MaterialMaps } from "@/lib/materials";
import { topFacingUV } from "./uv";
import { brushedSteelRoughness, pcbMaps } from "./textures";
import { pcbPlan, variantSeed } from "@/lib/variant";
import type { Device, Part, PartShape } from "@/lib/devices";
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
  const m = new Mesh(geometry, createMaterial(material, tint, maps)) as Mesh;
  m.castShadow = true;
  m.receiveShadow = true;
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

function revolvedCylinder(radius: number, height: number, segments = 24): BufferGeometry {
  const shape = new Shape();
  shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  return extrudeFlat(shape, height);
}

/* -------------------------------------------------------------------------- */
/*  Mouse shells (top + bottom) — now lofted                                 */
/* -------------------------------------------------------------------------- */

function shellMaterial(part: Part): MaterialMaps {
  return {
    roughnessMap: brushedSteelRoughness ? brushedSteelRoughness(9) ?? undefined : undefined,
    normalMap: undefined,
    normalScale: 0.18,
  };
}

export function buildMouseShellTop(part: Part): Group {
  const group = new Group();
  const tray = part.shape as Extract<PartShape, { kind: "tray" }>;
  const length = tray.size[0];
  const width = tray.size[1];
  const shellWall = Math.min(tray.wall ?? 1.8, Math.min(length, width) / 2 - 0.6);
  const fullHeight = Math.max(tray.height, shellWall * 2 + 0.6);

  const shell = loftedShell(
    length,
    width,
    fullHeight,
    shellWall,
    24,
    32,
    {
      topExp: 0.5,
      sideExp: 1.15,
      topInsetT: (t) => 0.04 + 0.03 * t,
      sideInsetT: (t) => 0.06 + 0.06 * Math.max(0, Math.sin((t - 0.2) * Math.PI)),
      dish: {
        tStart: 0.18,
        tEnd: 0.52,
        zCenter: 0,
        zHalf: width * 0.32,
        depth: 2.6,
      },
    },
  );

  const matMap = shellMaterial(part);

  group.add(mouseMesh(shell.outer, part.material, part.tint, matMap));
  group.add(mouseMesh(shell.inner, part.material, part.tint, matMap));
  group.add(mouseMesh(shell.rim, part.material, part.tint, matMap));

  return group;
}

export function buildMouseShellBottom(part: Part): Group {
  const group = new Group();
  const tray = part.shape as Extract<PartShape, { kind: "tray" }>;
  const length = tray.size[0];
  const width = tray.size[1];
  const shellWall = Math.min(tray.wall ?? 1.8, Math.min(length, width) / 2 - 0.6);

  const shell = loftedShell(
    length,
    width,
    tray.height,
    shellWall,
    24,
    32,
    {
      topExp: 0.5,
      sideExp: 1.15,
      topInsetT: (t) => 0.04 + 0.03 * t,
      sideInsetT: (t) => 0.06 + 0.06 * Math.max(0, Math.sin((t - 0.2) * Math.PI)),
    },
  );

  const matMap = shellMaterial(part);

  group.add(mouseMesh(shell.outer, part.material, part.tint, matMap));
  group.add(mouseMesh(shell.inner, part.material, part.tint, matMap));
  group.add(mouseMesh(shell.rim, part.material, part.tint, matMap));

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Button plates with tension arms and gap line                              */
/* -------------------------------------------------------------------------- */

export function buildMouseButtonPlate(part: Part, side: "left" | "right"): Group {
  const group = new Group();
  const plateLength = 30;
  const plateThickness = 1.6;
  const plateWidth = 22;
  const tensionArmLength = 6;
  const tensionArmThickness = 0.4;

  const zPos = side === "left" ? -plateWidth / 2 - 2 : plateWidth / 2 + 2;

  group.add(
    mousePlate(plateLength, plateThickness, plateWidth, [0, 0, zPos], part.material, part.tint),
  );

  group.add(
    mousePlate(
      tensionArmLength,
      tensionArmThickness,
      4,
      [side === "left" ? -tensionArmLength / 2 : tensionArmLength / 2, -plateThickness / 2 - 0.2, 0],
      part.material,
      part.tint,
    ),
  );

  group.add(
    mousePlate(
      plateLength,
      0.2,
      plateWidth,
      [0, plateThickness / 2 + 0.1, zPos],
      "silkscreen",
    ),
  );

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Mouse PCB: procedural, 45-degree routing, vias, silkscreen, pads,       */
/*  switch footprints, sensor footprint, screw holes, board outline cutouts   */
/* -------------------------------------------------------------------------- */

export function buildMousePcb(part: Part, device: Device): Group {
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

  const boardShape = shapeFromPoints(outline);
  const plate = extrudeFlat(boardShape, thickness);
  topFacingUV(plate, plan.scale, PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT, 2);

  const pcbRaw = pcbMaps(plan);
  group.add(
    new Mesh(
      plate,
      new MeshStandardMaterial({
        color: new Color(mask ?? "#1b5c3b"),
        roughness: 0.55,
        metalness: 0.05,
        map: pcbRaw?.map,
        roughnessMap: pcbRaw?.roughnessMap,
        normalMap: pcbRaw?.normalMap,
        normalScale: pcbRaw ? new Vector2(0.85, 0.85) : undefined,
      }),
    ),
  );

  if (pcbRaw) {
    const meshes = group.children.filter((child): child is Mesh => child instanceof Mesh);
    const target = meshes[0];
    if (target && target.material instanceof MeshStandardMaterial) {
      (target.material as any).needsUpdate = true;
    }
  }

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

  const screwHolePositions = [
    [-length / 4, -width / 2 + 4],
    [length / 4, -width / 2 + 4],
    [-length / 4, width / 2 - 4],
    [length / 4, width / 2 - 4],
  ];
  for (const [hx, hz] of screwHolePositions) {
    const holeShape = new Shape();
    holeShape.absarc(0, 0, 1.2, 0, Math.PI * 2, true);
    const hs = holeShape as any;
    hs.moveTo(hx, hz);
    boardShape.holes.push(holeShape);
  }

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

export function buildOpticalSensor(part: Part, device: Device): Group {
  const group = new Group();
  const sensorLength = 9;
  const sensorHeight = 2;
  const sensorWidth = 7.5;

  group.add(
    mouseMesh(
      roundedBoxGeometry([sensorLength, sensorHeight, sensorWidth], 0.12, 3),
      "epoxy",
    ),
  );

  group.add(
    mouseMesh(
      revolvedCylinder(0.4, 0.12),
      "silkscreen",
    ),
  );

  group.add(
    mousePlate(
      sensorLength - 1,
      0.35,
      sensorWidth - 1,
      [0, sensorHeight / 2 + 0.18, 0],
      "ledLens",
    ),
  );

  group.add(
    mouseMesh(
      revolvedCylinder(0.5, 0.4),
      "ledLens",
    ),
  );

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Microswitch: plastic body, metal leaf-spring lever, actuator, legs        */
/* -------------------------------------------------------------------------- */

export function buildMicroswitch(part: Part, device: Device): Group {
  const group = new Group();
  const bodyLength = 5.5;
  const bodyHeight = 4.5;
  const bodyWidth = 5;

  group.add(
    mouseMesh(
      roundedBoxGeometry([bodyLength, bodyHeight, bodyWidth], 0.3, 3),
      "plasticShell",
    ),
  );

  group.add(
    mousePlate(
      bodyLength - 1,
      0.12,
      1.6,
      [0, bodyHeight / 2 + 0.06, bodyWidth / 2 + 0.8],
      "metalShell",
    ),
  );

  group.add(
    mouseMesh(
      revolvedCylinder(0.6, 1.8),
      "metalShell",
    ),
  );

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

export function buildScrollWheelAssembly(part: Part, device: Device): Group {
  const group = new Group();
  const wheelDiameter = 24;
  const wheelWidth = 8;
  const encoderRadius = 6;
  const encoderWidth = 4;
  const slotCount = 12;

  group.add(
    mouseMesh(
      revolvedCylinder(wheelDiameter / 2, wheelWidth, 32),
      "rubber",
    ),
  );

  group.add(
    mouseMesh(
      revolvedCylinder(wheelDiameter / 2 + 0.4, wheelWidth + 0.3, 32),
      "rubber",
    ),
  );

  const slots: Shape[] = [];
  for (let i = 0; i < slotCount; i++) {
    const angle = (i / slotCount) * Math.PI * 2;
    const slotsShape = new Shape();
    const innerRadius = encoderRadius * 0.45;
    const outerRadius = encoderRadius * 0.98;
    slotsShape.moveTo(
      Math.cos(angle) * innerRadius,
      Math.sin(angle) * innerRadius,
    );
    slotsShape.lineTo(
      Math.cos(angle) * outerRadius,
      Math.sin(angle) * outerRadius,
    );
    slotsShape.absarc(
      0,
      0,
      innerRadius,
      angle,
      angle + (Math.PI / slotCount) * 0.8,
      true,
    );
    slots.push(slotsShape);
  }

  const encoderOutline = shapeFromPoints(
    Array.from({ length: slotCount }, (_, i) => {
      const angle = (i / slotCount) * Math.PI * 2;
      return [Math.cos(angle) * encoderRadius, Math.sin(angle) * encoderRadius];
    }),
  );
  slots.forEach((s) => encoderOutline.holes.push(s));
  group.add(
    mouseMesh(
      extrudeFlat(encoderOutline, encoderWidth),
      "plasticShell",
    ),
  );

  group.add(
    mouseMesh(
      new BoxGeometry(2, 1.5, 1.5),
      "ledLens",
    ),
  );
  group.add(
    mouseMesh(
      new BoxGeometry(2, 1.5, 1.5),
      "epoxy",
    ),
  );

  group.add(
    mouseMesh(
      revolvedCylinder(0.3, 4),
      "metalShell",
    ),
  );

  group.add(
    mouseMesh(
      revolvedCylinder(0.5, wheelWidth),
      "metalShell",
    ),
  );

  group.add(
    mouseMesh(
      new BoxGeometry(encoderRadius * 2 + 2, 0.4, encoderWidth + 2),
      "metalShell",
    ),
  );

  group.add(
    mouseMesh(
      roundedBoxGeometry([4, 3, 3.5], 0.3, 3),
      "plasticShell",
    ),
  );

  return group;
}

/* -------------------------------------------------------------------------- */
/*  Cable: strain relief boot, conductor cross-section (X-ray), cable clamp   */
/* -------------------------------------------------------------------------- */

export function buildMouseCable(part: Part, device: Device): Group {
  const group = new Group();
  const cableLength = 40;
  const cableOuterRadius = 2.5;
  const cableInnerRadius = 1.8;
  const conductorCount = 7;

  group.add(
    mouseMesh(
      revolvedCylinder(cableOuterRadius + 1, 6, 32),
      "plasticShell",
    ),
  );

  group.add(
    mouseMesh(
      revolvedCylinder(cableOuterRadius, cableLength, 32),
      part.material,
      part.tint,
    ),
  );

  for (let i = 0; i < conductorCount; i++) {
    const angle = (i / conductorCount) * Math.PI * 2;
    const radius = 0.3;
    const cx = Math.cos(angle) * 1.2;
    const cz = Math.sin(angle) * 1.2;
    group.add(
      mouseMesh(
        revolvedCylinder(radius, cableLength, 16),
        "copper",
      ),
    );
    if (i === 0) {
      group.add(
        mouseMesh(
          revolvedCylinder(radius, 0.3, 16),
          "copper",
        ),
      );
    }
  }

  return group;
}

/* -------------------------------------------------------------------------- */
/*  USB-A plug: hollow shell over plastic tongue                              */
/* -------------------------------------------------------------------------- */

export function buildUsbPlug(part: Part, device: Device): Group {
  const group = new Group();
  const shellLength = 12;
  const shellHeight = 4.5;
  const shellWidth = 12;
  const shellWall = 0.3;
  const tongueLength = 8;
  const tongueWidth = 6;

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

  group.add(
    mouseMesh(
      revolvedCylinder(3.5, 4, 24),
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

  group.add(
    mousePlate(
      footLength - 0.4,
      0.08,
      footWidth - 0.4,
      [position[0], position[1] - footThickness / 2 - 0.04, position[2]],
      "silkscreen",
    ),
  );

  if (part.id.includes("feet")) {
    group.add(
      mouseMesh(
        revolvedCylinder(0.5, 1.2),
        "metalShell",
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
  pcb: (part) => buildMousePcb(part, {} as Device),
  sensor: (part) => buildOpticalSensor(part, {} as Device),
  "left-switch": (part) => buildMicroswitch(part, {} as Device),
  "right-switch": (part) => buildMicroswitch(part, {} as Device),
  "wheel-assembly": (part) => buildScrollWheelAssembly(part, {} as Device),
  cable: (part) => buildMouseCable(part, {} as Device),
  "usb-plug": (part) => buildUsbPlug(part, {} as Device),
  feet: (part) => {
    const group = new Group();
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
