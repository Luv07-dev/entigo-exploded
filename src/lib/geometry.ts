import * as THREE from "three";
import type { Part, PartMaterial } from "@/lib/devices";
import { MATERIALS } from "@/lib/devices";

export interface BuiltPart {
  group: THREE.Group;
  pickable: THREE.Mesh[];
  bounds: {
    min: THREE.Vector3;
    max: THREE.Vector3;
  };
}

export interface PartLoader {
  has(id: string): boolean;
  load(id: string): Promise<THREE.Group | null>;
}

const DEFAULT_LOADER: PartLoader = {
  has: () => false,
  load: async () => null,
};

type MaterialScheme = Map<string, THREE.MeshStandardMaterial>;

export function materialFrom(
  spec: PartMaterial,
  scheme: MaterialScheme,
): THREE.MeshStandardMaterial {
  let mat = scheme.get(spec.id);
  if (mat) return mat;

  mat = new THREE.MeshStandardMaterial({
    color: spec.color,
    metalness: spec.metalness,
    roughness: spec.roughness,
    flatShading: false,
  });
  scheme.set(spec.id, mat);
  return mat;
}

function traceTexture(base: THREE.MeshStandardMaterial, strength: number): void {
  if (strength <= 0.05) return;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#8080ff";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#0000ff";
  ctx.lineWidth = Math.max(1, Math.round(size * 0.02));
  for (let i = 0; i < size; i += size * 0.12) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size * 0.04, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i + size * 0.04);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  base.bumpMap = texture;
  base.bumpScale = Math.min(strength, 0.6) * 0.02;
}

export function buildPendrivePart(
  part: Part,
  materialScheme: MaterialScheme,
  loader?: PartLoader,
): BuiltPart {
  if (loader && loader.has(part.id)) {
    return loadExternalPart(part, loader);
  }
  return buildProceduralPendrivePart(part, materialScheme);
}

function loadExternalPart(
  part: Part,
  loader: PartLoader,
): BuiltPart {
  const group = new THREE.Group();
  group.position.set(...part.position);
  if (part.anchor) {
    group.position.set(
      part.position[0] + part.anchor.position[0],
      part.position[1] + part.anchor.position[1],
      part.position[2] + part.anchor.position[2],
    );
    group.rotation.set(...part.anchor.rotation);
    group.scale.set(...part.anchor.scale);
  }
  return {
    group,
    pickable: [group as unknown as THREE.Mesh],
    bounds: newBounds(part.position),
  };
}

function buildProceduralPendrivePart(
  part: Part,
  scheme: MaterialScheme,
): BuiltPart {
  const group = new THREE.Group();
  const mat = materialFrom(MATERIALS[part.material], scheme);
  const meshes: THREE.Mesh[] = [];

  if (part.id === "casing-upper" || part.id === "casing-lower") {
    meshes.push(buildCasingHalf(part, mat, group));
  } else if (part.id === "usb-shell") {
    meshes.push(buildUsbShell(part, mat, group));
  } else if (part.id === "contact-plate") {
    meshes.push(buildContactPlate(part, mat, group, scheme));
  } else if (part.id === "pcb") {
    meshes.push(buildPcb(part, mat, group));
  } else if (part.id === "nand") {
    meshes.push(buildChip(part, mat, group, 3.2, 2.4, 1.2));
  } else if (part.id === "controller") {
    meshes.push(buildChip(part, mat, group, 4.2, 3.4, 1.0));
  } else if (part.id === "crystal") {
    meshes.push(buildCrystal(part, mat, group));
  } else if (part.id === "capacitors") {
    meshes.push(buildCapacitors(part, mat, group));
  } else if (part.id === "resistors") {
    meshes.push(buildResistors(part, mat, group));
  } else if (part.id === "led") {
    meshes.push(buildLed(part, mat, group));
  } else if (part.id === "keyring-loop") {
    meshes.push(buildKeyringLoop(part, materialFrom(MATERIALS["ring"] as PartMaterial, scheme), group));
  } else if (part.id === "caps") {
    meshes.push(buildEndCaps(part, mat, group));
  }

  if (part.anchor) {
    group.position.set(
      part.position[0] + part.anchor.position[0],
      part.position[1] + part.anchor.position[1],
      part.position[2] + part.anchor.position[2],
    );
    group.rotation.set(...part.anchor.rotation);
    group.scale.set(...part.anchor.scale);
  }

  let min = new THREE.Vector3(Infinity, Infinity, Infinity);
  let max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const m of meshes) {
    const box = new THREE.Box3().setFromObject(m);
    box.expandByScalar(0.02);
    min.min(box.min);
    max.max(box.max);
  }
  return { group, pickable: meshes, bounds: { min, max } };
}

function buildCasingHalf(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
): THREE.Mesh {
  const isUpper = part.id === "casing-upper";
  const length = 52;
  const width = 18;
  const thickness = 8;
  const heightOffset = isUpper ? 4 : -4;

  const shape = new THREE.Shape();
  const r = 3;
  shape.moveTo(-length / 2 + r, -width / 2);
  shape.lineTo(length / 2 - r, -width / 2);
  shape.quadraticCurveTo(length / 2, -width / 2, length / 2, -width / 2 + r);
  shape.lineTo(length / 2, width / 2 - r);
  shape.quadraticCurveTo(length / 2, width / 2, length / 2 - r, width / 2);
  shape.lineTo(-length / 2 + r, width / 2);
  shape.quadraticCurveTo(-length / 2, width / 2, -length / 2, width / 2 - r);
  shape.lineTo(-length / 2, -width / 2 + r);
  shape.quadraticCurveTo(-length / 2, -width / 2, -length / 2 + r, -width / 2);

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    steps: 1,
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.6,
    bevelSize: 0.4,
    bevelSegments: 3,
  };
  const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, heightOffset, -thickness / 2);
  mesh.castShadow = true;
  group.add(mesh);

  const slotGeo = new THREE.BoxGeometry(12, width - 4, 0.8);
  const slotMat = new THREE.MeshStandardMaterial({
    color: "#0a0a0a",
    metalness: 0.1,
    roughness: 0.9,
  });
  const slot = new THREE.Mesh(slotGeo, slotMat);
  slot.position.set(0, 0, thickness / 2 - 0.4);
  group.add(slot);

  if (isUpper) {
    const recess = new THREE.Mesh(
      new THREE.BoxGeometry(24, 6, 0.3),
      new THREE.MeshStandardMaterial({ color: "#1a1a1a", roughness: 0.9 }),
    );
    recess.position.set(0, 4, thickness / 2 + 0.15);
    group.add(recess);
  }

  return mesh;
}

function buildUsbShell(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
): THREE.Mesh {
  const tongue = new THREE.Mesh(
    new THREE.BoxGeometry(12, 2.66, 18),
    mat,
  );
  tongue.position.set(0, 0, 0);
  tongue.castShadow = true;
  group.add(tongue);

  const notch = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.6, 2.2),
    new THREE.MeshStandardMaterial({ color: "#0a0a0a", roughness: 0.9 }),
  );
  notch.position.set(0, 1.2, -7.5);
  group.add(notch);

  for (let i = -1; i <= 1; i += 2) {
    for (let j = -1; j <= 1; j += 2) {
      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 18, 16),
        new THREE.MeshStandardMaterial({
          color: "#0a0a0a",
          roughness: 0.6,
          metalness: 0.5,
        }),
      );
      hole.rotation.x = Math.PI / 2;
      hole.position.set(i * 4, 0, j * 5);
      group.add(hole);
    }
  }

  return tongue;
}

function buildContactPlate(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
  scheme: MaterialScheme,
): THREE.Mesh {
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.4, 12),
    mat,
  );
  plate.position.set(0, 0, 0);
  plate.castShadow = true;
  group.add(plate);  for (let i = -1; i <= 1; i += 2) {
    for (let j = -1; j <= 1; j += 2) {
      const contactMat = MATERIALS["contact"] as PartMaterial;
      const padMat = materialFrom(contactMat, scheme);
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 0.15, 1.2),
        padMat,
      );
      pad.position.set(i * 3.5, 0.3, j * 3.5);
      group.add(pad);
    }
  }

  const tailMat = new THREE.MeshStandardMaterial({
    color: "#2f2f2f",
    metalness: 0.4,
    roughness: 0.6,
  });
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.3, 6),
    tailMat,
  );
  tail.position.set(-5.5, 0, 0);
  group.add(tail);

  return plate;
}

function buildPcb(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
): THREE.Mesh {
  traceTexture(mat, 0.9);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(30, 16, 0.6),
    mat,
  );
  board.position.set(0, 0, 0);
  board.castShadow = true;
  group.add(board);

  const fingerMat = new THREE.MeshStandardMaterial({
    color: "#c9a44c",
    metalness: 0.9,
    roughness: 0.3,
  });
  for (let i = 0; i < 8; i++) {
    const finger = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 1.0, 0.15),
      fingerMat,
    );
    finger.position.set(15.3, -5.4 + i * 1.5, 0.35);
    group.add(finger);
  }

  const silk = new THREE.Mesh(
    new THREE.BoxGeometry(4, 0.1, 0.1),
    new THREE.MeshStandardMaterial({ color: "#f0f0f0", roughness: 0.5 }),
  );
  silk.position.set(-14, 7, 0.35);
  group.add(silk);

  return board;
}

function buildChip(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
  w: number,
  d: number,
  h: number,
): THREE.Mesh {
  const chip = new THREE.Mesh(
    new THREE.BoxGeometry(w, d, h),
    mat,
  );
  chip.position.set(0, 0, 0);
  chip.castShadow = true;
  group.add(chip);

  const dot = new THREE.Mesh(
    new THREE.CircleGeometry(0.25, 24),
    new THREE.MeshStandardMaterial({ color: "#f0f0f0" }),
  );
  dot.rotation.x = -Math.PI / 2;
  dot.position.set(-w / 2 + 0.4, 0, h / 2 + 0.01);
  group.add(dot);

  for (const sw of [-1, 1]) {
    const notch = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.1, 0.1),
      new THREE.MeshStandardMaterial({ color: "#1a1a1a" }),
    );
    notch.position.set(sw * w / 2, 0, h / 2 + 0.01);
    group.add(notch);
  }

  const bumpMat = new THREE.MeshStandardMaterial({
    color: "#2a2a2a",
    metalness: 0.3,
    roughness: 0.7,
  });
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 6; j++) {
      const bump = new THREE.Mesh(
        new THREE.CircleGeometry(0.1, 12),
        bumpMat,
      );
      bump.rotation.x = -Math.PI / 2;
      bump.position.set(
        -w / 2 + 1 + i * (w - 2) / 7,
        0,
        -h / 2 + 0.02 + j * (d - 1) / 5,
      );
      group.add(bump);
    }
  }

  return chip;
}

function buildCrystal(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
): THREE.Mesh {
  const can = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 4.6, 24),
    mat,
  );
  can.position.set(0, 0, 0);
  can.castShadow = true;
  group.add(can);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.4, 0.15, 8, 24),
    new THREE.MeshStandardMaterial({
      color: "#9a9a9a",
      metalness: 0.7,
      roughness: 0.4,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0, 2.3);
  group.add(ring);

  const leadMat = new THREE.MeshStandardMaterial({
    color: "#b0b0b0",
    metalness: 0.8,
    roughness: 0.3,
  });
  for (const s of [-1, 1]) {
    const lead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 2.5, 12),
      leadMat,
    );
    lead.rotation.z = Math.PI / 2;
    lead.position.set(s * 0.7, -3.6, 0);
    group.add(lead);
  }

  return can;
}

function buildCapacitors(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
): THREE.Mesh {
  const positions = [
    [-0.8, 0, 0],
    [0.8, 0, 0],
    [-0.8, 0.5, 0],
    [0.8, 0.5, 0],
  ];
  const caps: THREE.Mesh[] = [];
  for (const p of positions) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.0, 1.6, 16),
      mat,
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.set(p[0], p[1], p[2]);
    cap.castShadow = true;
    group.add(cap);

    const end = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.15, 8, 16),
      new THREE.MeshStandardMaterial({
        color: "#d8d4c8",
        metalness: 0.2,
        roughness: 0.5,
      }),
    );
    end.rotation.x = Math.PI / 2;
    end.position.set(p[0], p[1], p[2] + 0.8);
    group.add(end);

    caps.push(cap);
  }
  return caps[0];
}

function buildResistors(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
): THREE.Mesh {
  const positions = [
    [-0.8, 0, 0],
    [0.8, 0, 0],
  ];
  for (const p of positions) {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.6, 4.2, 12),
      mat,
    );
    body.rotation.z = Math.PI / 2;
    body.position.set(p[0], p[1], p[2]);
    body.castShadow = true;
    group.add(body);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: "#1c1c1c" }),
    );
    band.rotation.z = Math.PI / 2;
    band.position.set(p[0], p[1], p[2] + 1.6);
    group.add(band);

    const leadMat = new THREE.MeshStandardMaterial({
      color: "#c9c9c9",
      metalness: 0.7,
      roughness: 0.3,
    });
    for (const s of [-1, 1]) {
      const lead = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 2.0, 8),
        leadMat,
      );
      lead.rotation.x = Math.PI / 2;
      lead.position.set(p[0] + s * 2.2, p[1], p[2]);
      group.add(lead);
    }
  }
  return group.children[0] as THREE.Mesh;
}

function buildLed(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
): THREE.Mesh {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mat,
  );
  dome.position.set(0, 0, 0.9);
  dome.castShadow = true;
  group.add(dome);

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 1.2, 12),
    new THREE.MeshStandardMaterial({ color: "#1a1a1a", roughness: 0.8 }),
  );
  body.position.set(0, 0, 0);
  group.add(body);

  const leadMat = new THREE.MeshStandardMaterial({
    color: "#c0c0c0",
    metalness: 0.7,
    roughness: 0.3,
  });
  for (const s of [-1, 1]) {
    const lead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8),
      leadMat,
    );
    lead.rotation.x = Math.PI / 2;
    lead.position.set(0, s * 1.6, 0);
    group.add(lead);
  }

  return dome;
}

function buildKeyringLoop(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
): THREE.Mesh {
  const loop = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.6, 12, 24),
    mat,
  );
  loop.position.set(0, 0, 0);
  loop.castShadow = true;
  group.add(loop);

  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.6, 1.2),
    mat,
  );
  bridge.position.set(0, 0, 0);
  group.add(bridge);

  return loop;
}

function buildEndCaps(
  part: Part,
  mat: THREE.MeshStandardMaterial,
  group: THREE.Group,
): THREE.Mesh {
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(44, 3, 1.2),
    mat,
  );
  cap.position.set(0, 0, 0);
  cap.castShadow = true;
  group.add(cap);

  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(44, 0.6, 0.4),
    new THREE.MeshStandardMaterial({ color: "#0a0a0a", roughness: 0.9 }),
  );
  edge.position.set(0, 1.8, 0);
  group.add(edge);

  return cap;
}

function newBounds(position: [number, number, number]): {
  min: THREE.Vector3;
  max: THREE.Vector3;
} {
  const p = new THREE.Vector3(...position);
  return {
    min: p.clone().addScalar(-1),
    max: p.clone().addScalar(1),
  };
}
