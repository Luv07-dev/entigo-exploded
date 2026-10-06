import { MeshStandardMaterial, type MeshStandardMaterialParameters } from "three";


/**
 * A material is referenced by id from a device's part list. Keeping the visual
 * spec separate from the geometry means a new device only needs to reuse ids
 * that already exist here (or add one entry).
 *
 * The palette is deliberately restrained: mostly graphite, metal and glass, so
 * the model reads as a real object on a black ground. The two saturated
 * materials (solder mask green, gold contacts) are what real hardware looks
 * like, not decoration.
 */
export interface MaterialSpec extends MeshStandardMaterialParameters {
  /** Plain-language material name, used in the details panel. */
  label: string;
  /** Where the material came from, shown as a one-line spec. */
  note?: string;
}

export type MaterialId =
  | "metalShell"
  | "gold"
  | "solderMask"
  | "silkscreen"
  | "epoxy"
  | "crystalCan"
  | "ceramic"
  | "polyimide"
  | "ledLens"
  | "plasticBody"
  | "plasticShell"
  | "rubber";

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  metalShell: {
    label: "Nickel-plated steel",
    note: "0.3 mm stamped",
    color: "#b4b9c0",
    metalness: 1,
    roughness: 0.28,
    envMapIntensity: 1.4,
  },
  gold: {
    label: "Gold-flashed copper",
    note: "0.05 µm Au over Ni",
    color: "#c9a558",
    metalness: 1,
    roughness: 0.24,
    envMapIntensity: 1.5,
  },
  solderMask: {
    label: "FR-4 fibreglass",
    note: "green solder mask",
    color: "#1b5c3b",
    metalness: 0.08,
    roughness: 0.62,
  },
  silkscreen: {
    label: "Epoxy silkscreen ink",
    note: "white legend",
    color: "#dfe5ea",
    metalness: 0,
    roughness: 0.75,
  },
  epoxy: {
    label: "Moulded epoxy",
    note: "transfer-moulded",
    color: "#131315",
    metalness: 0.28,
    roughness: 0.52,
  },
  crystalCan: {
    label: "Plated quartz can",
    note: "HC-49/S package",
    color: "#c6ccd2",
    metalness: 0.9,
    roughness: 0.3,
  },
  ceramic: {
    label: "Multilayer ceramic",
    note: "X5R dielectric",
    color: "#b5a48f",
    metalness: 0.05,
    roughness: 0.68,
  },
  polyimide: {
    label: "Polyimide film",
    note: "amber, 25 µm",
    color: "#a8762f",
    metalness: 0.15,
    roughness: 0.5,
  },
  ledLens: {
    label: "Epoxy lens",
    note: "GaN die",
    color: "#dff7e9",
    emissive: "#3ce07d",
    emissiveIntensity: 2.4,
    metalness: 0.05,
    roughness: 0.25,
  },
  plasticBody: {
    label: "ABS/PC blend",
    note: "moulded, matte",
    color: "#2b2f34",
    metalness: 0.18,
    roughness: 0.46,
    envMapIntensity: 0.9,
  },
  plasticShell: {
    label: "Polycarbonate",
    note: "moulded, matte",
    color: "#1d2024",
    metalness: 0.12,
    roughness: 0.55,
  },
  rubber: {
    label: "TPE soft touch",
    note: "overmoulded",
    color: "#0e0f11",
    metalness: 0,
    roughness: 0.95,
  },
};

/**
 * Build a fresh material instance. Each part gets its own copy so hover and
 * selection highlighting never bleeds between parts.
 *
 * `tint` overrides the pigment only. The material family — its roughness,
 * metalness and response to the studio lights — stays whatever the id says, so
 * the details panel can still describe it honestly, and two drives can share a
 * material without sharing a colour.
 */
export function createMaterial(id: MaterialId, tint?: string): MeshStandardMaterial {
  const { label: _label, note: _note, ...params } = MATERIALS[id];
  return new MeshStandardMaterial(tint ? { ...params, color: tint } : { ...params });
}
