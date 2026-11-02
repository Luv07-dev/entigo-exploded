import {
  MeshPhysicalMaterial,
  type MeshPhysicalMaterialParameters,
  type Texture,
} from "three";

/**
 * A material is referenced by id from a device's part list. Keeping the visual
 * spec separate from the geometry means a new device only needs to reuse ids
 * that already exist here (or add one entry).
 *
 * Everything here is a MeshPhysicalMaterial, because the parts that matter are
 * the ones physical shading is for: clearcoat on a solder mask, sheen on a
 * moulded shell, anisotropy on brushed steel, transmission on a translucent cap.
 * The palette itself is deliberately restrained — graphite, metal, ceramic and
 * gold, the colours real hardware is — so the model reads as an object on a
 * black ground rather than as a render.
 */
export interface MaterialSpec extends MeshPhysicalMaterialParameters {
  /** Plain-language material name, used in the details panel. */
  label: string;
  /** Where the material came from, shown as a one-line spec. */
  note?: string;
}

export type MaterialId =
  | "metalShell"
  | "steelBrushed"
  | "copper"
  | "gold"
  | "solderMask"
  | "silkscreen"
  | "epoxy"
  | "crystalCan"
  | "ceramic"
  | "polyimide"
  | "contactBlock"
  | "ledLens"
  | "plasticBody"
  | "plasticShell"
  | "plasticClear"
  | "plasticFrost"
  | "glossyShell"
  | "silicone"
  | "pouchCell"
  | "rubber"
  | "nylonBraid"
  | "lunarSilver"
  | "leatherette"
  | "acousticWeave"
  | "mylar"
  | "neodymium"
  | "sapphireGlass"
  | "anodizedAluminium"
  | "titanium"
  | "sensorGlass";

/** Maps generated for a part, attached at build time. */
export interface MaterialMaps {
  map?: Texture | null;
  normalMap?: Texture | null;
  roughnessMap?: Texture | null;
  anisotropyMap?: Texture | null;
  /** Multiplier for a shallow mould-texture normal map. */
  normalScale?: number;
  /**
   * The colour map already contains the surface's own colour — a solder mask
   * is drawn in the variant's mask colour, a chip marking is drawn on its
   * epoxy — so the material must not multiply it by a pigment as well, or a
   * black mask on a dark plastic base crushes every trace and via to nothing.
   */
  mapCarriesColor?: boolean;
}

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  metalShell: {
    label: "Nickel-plated steel",
    note: "0.3 mm stamped, brushed",
    color: "#b4b9c0",
    metalness: 1,
    roughness: 0.35,
    envMapIntensity: 1.4,
    anisotropy: 0.55,
    anisotropyRotation: Math.PI / 2,
  },
  steelBrushed: {
    label: "Brushed stainless",
    note: "0.6 mm sheet",
    color: "#a9aeb4",
    metalness: 1,
    roughness: 0.32,
    envMapIntensity: 1.5,
    anisotropy: 0.75,
    anisotropyRotation: Math.PI / 2,
  },
  copper: {
    label: "Rolled copper",
    note: "35 µm finished, ENIG",
    color: "#8c6239",
    metalness: 1,
    roughness: 0.42,
    envMapIntensity: 1.1,
  },
  gold: {
    label: "Gold-flashed copper",
    note: "0.05 µm Au over Ni",
    color: "#c9a558",
    metalness: 1,
    roughness: 0.25,
    envMapIntensity: 1.5,
  },
  solderMask: {
    label: "FR-4 fibreglass",
    note: "liquid photo-imageable mask",
    color: "#1b5c3b",
    metalness: 0.05,
    roughness: 0.62,
    // A solder mask is a smooth, slightly glossy coating over raw fibreglass.
    clearcoat: 0.45,
    clearcoatRoughness: 0.32,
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
    metalness: 0.22,
    roughness: 0.48,
    clearcoat: 0.2,
    clearcoatRoughness: 0.5,
  },
  crystalCan: {
    label: "Plated quartz can",
    note: "HC-49/S package",
    color: "#c6ccd2",
    metalness: 0.95,
    roughness: 0.28,
    envMapIntensity: 1.4,
    anisotropy: 0.3,
  },
  ceramic: {
    label: "Multilayer ceramic",
    note: "X5R dielectric",
    color: "#b5a48f",
    metalness: 0.05,
    roughness: 0.62,
    sheen: 0.25,
    sheenRoughness: 0.6,
  },
  polyimide: {
    label: "Polyimide film",
    note: "amber, 25 µm",
    color: "#a8762f",
    metalness: 0.15,
    roughness: 0.45,
    clearcoat: 0.3,
  },
  contactBlock: {
    label: "PBT contact block",
    note: "moulded, gold-flashed contacts",
    color: "#e7e3da",
    metalness: 0,
    roughness: 0.46,
    sheen: 0.3,
    sheenRoughness: 0.7,
  },
  ledLens: {
    label: "Epoxy lens",
    note: "GaN die",
    color: "#dff7e9",
    emissive: "#3ce07d",
    emissiveIntensity: 2.4,
    metalness: 0.05,
    roughness: 0.18,
    transmission: 0.55,
    thickness: 0.4,
    ior: 1.5,
  },
  plasticBody: {
    label: "ABS/PC blend",
    note: "moulded, matte",
    color: "#2b2f34",
    metalness: 0.1,
    roughness: 0.52,
    envMapIntensity: 0.9,
    // Injection-moulded plastic is not a CAD surface: a little sheen and a fine
    // mould texture is what stops it reading as a solid colour fill.
    sheen: 0.45,
    sheenRoughness: 0.75,
  },
  plasticShell: {
    label: "Polycarbonate",
    note: "moulded, matte",
    color: "#1d2024",
    metalness: 0.08,
    roughness: 0.58,
    sheen: 0.4,
    sheenRoughness: 0.8,
  },
  plasticClear: {
    label: "Translucent polycarbonate",
    note: "moulded, 1.2 mm wall",
    color: "#cfd6dd",
    metalness: 0,
    roughness: 0.22,
    /*
     * Plain alpha, never `transmission`. A transmissive material is left out
     * of the renderer's own transmission buffer, so a clear wall cannot see
     * what is behind it if that thing is clear too — one casing half could
     * not see the other, or its own ribs, and every one of them came back as a
     * hard black patch with the background showing through. Alpha sorts
     * against the opaque interior instead, which keeps the point of a clear
     * shell (you can see the board) without the artefact.
     *
     * 0.8 and not a hair: the shell has to read as smoke-grey plastic, not as
     * glass. It is translucent in the way the moulding actually is — you can
     * just make out the board and the flash package through the wall — rather
     * than clear enough to read the part numbers off them.
     */
    transparent: true,
    opacity: 0.8,
    clearcoat: 0.5,
    clearcoatRoughness: 0.25,
  },
  /*
   * The same moulding as `plasticClear`, with the polish taken off it. A cheap
   * smoke-grey shell is bead-blasted rather than polished, so it scatters what
   * is behind it: the board is a soft dark shape instead of a readable board.
   * That frosted look is what stops the budget drive reading as glass, and it
   * is deliberately a separate id so keycap legends and lenses, which really
   * are clear, keep their polish.
   */
  plasticFrost: {
    label: "Frosted polycarbonate",
    note: "moulded, 1.2 mm wall, bead-blasted",
    color: "#c5c9ce",
    metalness: 0,
    roughness: 0.6,
    transparent: true,
    opacity: 0.64,
    clearcoat: 0.12,
    clearcoatRoughness: 0.55,
  },
  glossyShell: {
    label: "High-gloss polycarbonate",
    note: "moulded white, polished",
    color: "#f0f1f3",
    metalness: 0,
    roughness: 0.15,
    // The one surface on the model that is meant to look like polished plastic:
    // a full clearcoat over a very smooth base is what gives it the wet, even
    // highlight an earphone shell has, and what tells it apart from the matte
    // shells of every other device in the library.
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.3,
  },
  silicone: {
    label: "Silicone rubber",
    note: "liquid silicone, 40 Shore A",
    color: "#e4e5e7",
    metalness: 0,
    roughness: 0.74,
    // Soft and slightly greasy to the light: the sheen is what stops a white
    // tip reading as the same material as the white shell it sits on.
    sheen: 0.45,
    sheenRoughness: 0.5,
  },
  pouchCell: {
    label: "Aluminium-laminate pouch",
    note: "deep-drawn foil cell",
    color: "#8d949e",
    metalness: 0.5,
    roughness: 0.45,
    clearcoat: 0.3,
    clearcoatRoughness: 0.35,
  },
  rubber: {
    label: "TPE soft touch",
    note: "overmoulded",
    color: "#0e0f11",
    metalness: 0,
    roughness: 0.95,
    sheen: 0.2,
    sheenRoughness: 0.9,
  },
  nylonBraid: {
    label: "Woven nylon braid",
    note: "braided over the jacket",
    color: "#262a2e",
    metalness: 0.06,
    roughness: 0.78,
    // A braid is a woven sleeve, so it scatters light across the weave rather
    // than along it: sheen is what separates it from plain black PVC.
    sheen: 0.6,
    sheenRoughness: 0.55,
  },
  lunarSilver: {
    label: "Lunar Silver composite",
    note: "matte silver, soft-touch",
    color: "#c3c4c0",
    metalness: 0.42,
    roughness: 0.44,
    // A coated shell, not bare metal: the fine roughness and the low clearcoat
    // give the soft, even highlight of the silver-finished HDB 630 cups without
    // turning them into chrome.
    clearcoat: 0.24,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.05,
    sheen: 0.18,
    sheenRoughness: 0.7,
  },
  leatherette: {
    label: "Protein leatherette",
    note: "grained, stitched",
    color: "#232326",
    metalness: 0,
    roughness: 0.6,
    // Protein leatherette is a coated fabric with a fine grain: a little sheen
    // across the roll is what stops it reading as flat black rubber.
    sheen: 0.5,
    sheenRoughness: 0.45,
    clearcoat: 0.12,
    clearcoatRoughness: 0.6,
  },
  acousticWeave: {
    label: "Acoustic weave",
    note: "tightly woven, black",
    color: "#141518",
    metalness: 0.04,
    roughness: 0.92,
    // The weave scatters light instead of reflecting it, so the driver grille
    // reads as cloth rather than as a dark hole.
    sheen: 0.35,
    sheenRoughness: 0.85,
  },
  mylar: {
    label: "Mylar diaphragm",
    note: "12 µm metallised film",
    color: "#c8b58b",
    metalness: 0.32,
    roughness: 0.34,
    // A diaphragm is a very thin, slightly translucent film. The clearcoat is
    // what catches the studio light the way the real cone does — transmission
    // would drop it out of the opaque pass for no gain at this size.
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
    sheen: 0.4,
    sheenRoughness: 0.5,
  },
  /*
   * A watch crystal is the one transparent part in the library that is seen
   * straight through: the dial is a few tenths of a millimetre behind it, so a
   * milky transmission would hide the thing the glass exists to protect. It is
   * kept in the transparent pass with a low opacity and a hard clearcoat, which
   * is what a polished sapphire actually reflects — the surface, not the body.
   */
  sapphireGlass: {
    label: "Sapphire crystal",
    note: "2.5D, anti-reflective coated",
    color: "#151922",
    metalness: 0,
    roughness: 0.05,
    transparent: true,
    opacity: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.7,
  },
  /*
   * Bead-blasted then anodized: aluminium is a metal, but the oxide layer takes
   * the shine off it. High metalness with a mid roughness and a thin clearcoat
   * gives the soft, even sheen of a watch case rather than a chrome bumper.
   */
  /*
   * The window over a watch's optical sensor: dark, almost black, but glass.
   * It has to pass the sensor's light both ways and still read as a sealed
   * surface from the outside, which is why it is much darker and rougher than
   * the crystal — a mirror there would show your fingerprint instead of the
   * pod.
   */
  sensorGlass: {
    label: "Sensor window glass",
    note: "chemically strengthened, AR coated",
    color: "#07100c",
    metalness: 0,
    roughness: 0.14,
    transparent: true,
    opacity: 0.92,
    clearcoat: 0.8,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.2,
  },
  titanium: {
    label: "Grade 5 titanium",
    note: "blasted and brushed, natural finish",
    color: "#a39a8f",
    metalness: 1,
    roughness: 0.42,
    clearcoat: 0.12,
    clearcoatRoughness: 0.4,
    envMapIntensity: 1.2,
  },
  anodizedAluminium: {
    label: "Anodized aluminium",
    note: "6000-series, bead-blasted",
    color: "#3c3f44",
    metalness: 0.86,
    roughness: 0.4,
    clearcoat: 0.28,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.15,
  },
  neodymium: {
    label: "Neodymium magnet",
    note: "sintered NdFeB, nickel-plated",
    color: "#3d4045",
    metalness: 0.88,
    roughness: 0.38,
    envMapIntensity: 1.15,
    // A magnet is a dark, dense metal: it should read as weight at the back of
    // the driver, not as another bright steel plate.
    clearcoat: 0.2,
    clearcoatRoughness: 0.4,
  },
};

/**
 * Build a fresh material instance. Each part gets its own copy so hover and
 * selection highlighting never bleeds between parts.
 *
 * `tint` overrides the pigment only: the material family — its roughness,
 * metalness, clearcoat and response to the studio lights — stays whatever the
 * id says, so the details panel can still describe it honestly and two drives
 * can share a material without sharing a colour.
 *
 * `maps` carries the generated textures for this specific part. They are shared
 * between materials (one board texture serves every board of that variant) and
 * owned by the texture cache, so a material must never dispose them.
 */
export function createMaterial(id: MaterialId, tint?: string, maps?: MaterialMaps): MeshPhysicalMaterial {
  const { label: _label, note: _note, ...params } = MATERIALS[id];
  const material = new MeshPhysicalMaterial({ ...params, ...(tint ? { color: tint } : {}) });
  if (maps) {
    if (maps.map) material.map = maps.map;
    if (maps.roughnessMap) material.roughnessMap = maps.roughnessMap;
    if (maps.normalMap) {
      material.normalMap = maps.normalMap;
      const scale = maps.normalScale ?? 0.55;
      material.normalScale.set(scale, scale);
    }
    if (maps.anisotropyMap) material.anisotropyMap = maps.anisotropyMap;
    if (maps.map && maps.mapCarriesColor) {
      // The drawing is the colour: stop the base pigment eating it.
      material.color.setRGB(1, 1, 1);
    }
    if (maps.map || maps.normalMap || maps.roughnessMap) material.needsUpdate = true;
  }
  return material;
}
