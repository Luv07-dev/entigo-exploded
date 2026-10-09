import {
  CanvasTexture,
  LinearSRGBColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";
import {
  PCB_FACE_HEIGHT,
  PCB_TEXTURE_HEIGHT,
  PCB_TEXTURE_WIDTH,
  fingerZ,
  type ChipMark,
  type PcbPlan,
} from "@/lib/variant";

/**
 * Generated textures.
 *
 * Everything a drive's surface shows is drawn here from the plan in
 * `src/lib/variant.ts`: the board's solder mask, copper, vias, pads, silkscreen
 * and gold fingers, the laser marking on a chip, the stamp on a crystal can,
 * the streaks on brushed steel and the fine mould texture on plastic.
 *
 * Nothing is fetched, and each texture is generated once and then reused for
 * every part and every re-render that asks for the same key — that is what
 * keeps a page with seven drives in it from regenerating seven megapixels of
 * board on every mount.
 */

const cache = new Map<string, Texture>();

/** Canvas 2D is a browser API; in Node (SSR, tooling) there is simply no map. */
function canDraw(): boolean {
  return typeof document !== "undefined" && typeof document.createElement === "function";
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function texture(
  canvas: HTMLCanvasElement,
  key: string,
  options: { srgb?: boolean; repeat?: [number, number] } = {},
): Texture {
  const existing = cache.get(key);
  if (existing) return existing;
  const map = new CanvasTexture(canvas);
  map.colorSpace = options.srgb ? SRGBColorSpace : LinearSRGBColorSpace;
  map.anisotropy = 4;
  if (options.repeat) {
    map.wrapS = RepeatWrapping;
    map.wrapT = RepeatWrapping;
    map.repeat.set(options.repeat[0], options.repeat[1]);
  }
  map.needsUpdate = true;
  cache.set(key, map);
  return map;
}

function shade(hex: string, amount: number): string {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const mix = (channel: number) =>
    Math.max(0, Math.min(255, Math.round(channel + (amount > 0 ? 255 - channel : channel) * amount)));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/* -------------------------------------------------------------------------- */
/*  Board                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * One drawing routine for all three maps. `channel` swaps the palette rather
 * than the geometry, so the colour, the roughness and the height of a via can
 * never drift out of register with each other.
 */
type Channel = "color" | "height" | "rough";

function palette(channel: Channel, mask: string) {
  return {
    mask: channel === "color" ? mask : channel === "height" ? "#6e6e6e" : "#8e8e8e",
    copper:
      channel === "color" ? shade(mask, 0.42) : channel === "height" ? "#909090" : "#545454",
    pad: channel === "color" ? "#c9ced3" : channel === "height" ? "#c6c6c6" : "#3a3a3a",
    gold: channel === "color" ? "#d9ab52" : channel === "height" ? "#cacaca" : "#2e2e2e",
    silk: channel === "color" ? "#e8ecf0" : channel === "height" ? "#7c7c7c" : "#c9c9c9",
    via: channel === "color" ? "#b9a35e" : channel === "height" ? "#c8c8c8" : "#3c3c3c",
    hole: channel === "color" ? "#0d0f11" : channel === "height" ? "#2a2a2a" : "#6a6a6a",
    shadow: channel === "color" ? "rgba(0, 0, 0, 0.5)" : "#3a3a3a",
    edge: channel === "color" ? "#8c6b32" : channel === "height" ? "#b4b4b4" : "#414141",
  };
}

function paintBoard(ctx: CanvasRenderingContext2D, plan: PcbPlan, channel: Channel): void {
  const ink = palette(channel, plan.mask);
  const cx = PCB_TEXTURE_WIDTH / 2;
  const px = (x: number) => cx + x * plan.scale;
  const py = (z: number, side: "front" | "back") =>
    (side === "front" ? PCB_FACE_HEIGHT / 2 : PCB_FACE_HEIGHT * 1.5) + z * plan.scale;
  const box = (length: number, width: number, side: "front" | "back") => {
    ctx.beginPath();
    ctx.rect(px(-length / 2), py(-width / 2, side), length * plan.scale, width * plan.scale);
  };

  for (const side of ["front", "back"] as const) {
    // The fibreglass itself, the copper layer line at the edge, and a bevel.
    ctx.fillStyle = ink.mask;
    box(plan.length, plan.width, side);
    ctx.fill();
    ctx.strokeStyle = ink.edge;
    ctx.lineWidth = 0.18 * plan.scale;
    ctx.stroke();
    ctx.strokeStyle = channel === "color" ? shade(ink.edge, -0.25) : ink.edge;
    ctx.lineWidth = 0.06 * plan.scale;
    ctx.stroke();

    // Ambient occlusion: every component casts a soft shadow on the mask.
    for (const blob of plan.ao) {
      if (blob.side !== side) continue;
      const gradient = ctx.createRadialGradient(
        px(blob.x),
        py(blob.z, side),
        0,
        px(blob.x),
        py(blob.z, side),
        blob.radius * plan.scale,
      );
      gradient.addColorStop(0, channel === "color" ? "rgba(0, 0, 0, 0.55)" : ink.shadow);
      gradient.addColorStop(0.55, channel === "color" ? "rgba(0, 0, 0, 0.22)" : "#5a5a5a");
      gradient.addColorStop(1, channel === "color" ? "rgba(0, 0, 0, 0)" : ink.mask);
      ctx.fillStyle = gradient;
      ctx.globalAlpha = channel === "color" ? 1 : 0.5;
      ctx.beginPath();
      ctx.arc(px(blob.x), py(blob.z, side), blob.radius * plan.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Gold fingers on the tongue: a mask-free band, then the flashed pads.
    // When the board itself forms the tongue, the mask opens through the front edge
    // and a thin chamfered gold lead-in runs into it.
    if (side === "front") {
      const band = Math.max(5.2, plan.width * 0.55);
      const fingerX = -plan.length / 2 + 3.2;
      const bandFill = plan.tongueFormedByBoard ? ink.mask : shade(ink.mask, 0.08);
      ctx.fillStyle = bandFill;
      ctx.save();
      ctx.translate(px(fingerX), py(0, side));
      ctx.fillRect(-3.6 * plan.scale, -band * plan.scale * 0.5, 7.2 * plan.scale, band * plan.scale);
      ctx.restore();
      if (plan.tongueFormedByBoard) {
        // Mask that wraps the gold around the front edge.
        ctx.fillStyle = ink.mask;
        ctx.beginPath();
        ctx.moveTo(px(-plan.length / 2), py(-band * 0.5, side));
        ctx.lineTo(px(-plan.length / 2 + 1.8), py(-band * 0.5, side));
        ctx.lineTo(px(-plan.length / 2), py(band * 0.5, side));
        ctx.closePath();
        ctx.fill();
      }
      if (plan.tongueFormedByBoard) {
        // Chamfered gold lead-in visible at the front edge.
        ctx.fillStyle = ink.gold;
        ctx.beginPath();
        ctx.moveTo(px(-plan.length / 2), py(-band * 0.5, side));          ctx.lineTo(px(-plan.length / 2 + 1.4), py(-band * 0.5, side));
          ctx.lineTo(px(-plan.length / 2 + 0.7), py(band * 0.5, side));
          ctx.lineTo(px(-plan.length / 2), py(band * 0.5, side));
          ctx.closePath();
          ctx.fill();
      }
      if (plan.tongueFormedByBoard) {
        ctx.fillStyle = ink.mask;
        ctx.beginPath();
        ctx.moveTo(px(-plan.length / 2), py(-band * 0.5, side));
        ctx.lineTo(px(-plan.length / 2 + 1.8), py(-band * 0.5, side));
        ctx.lineTo(px(-plan.length / 2), py(band * 0.5, side));
        ctx.closePath();
        ctx.fill();
      }
        ctx.closePath();
        ctx.fill();
      }
    }

    for (let i = 0; i < plan.fingers; i += 1) {
      const row = i < 4 ? 0 : 1;
      const length = 5.4;
      const centre = -plan.length / 2 + 0.7 + row * 1.3 + length / 2;
      ctx.fillStyle = ink.gold;
      ctx.save();
      ctx.translate(px(centre), py(fingerZ(i, plan.fingers), side));
      ctx.fillRect(
        (-length / 2) * plan.scale,
        -0.85 * plan.scale,
        length * plan.scale,
        1.7 * plan.scale,
      );
      ctx.restore();
    }

    // Copper: the routed traces of this face.
    for (const trace of plan.traces) {
      if (trace.side !== side) continue;
      if (trace.points.length < 2) continue;
      ctx.strokeStyle = ink.copper;
      ctx.lineWidth = trace.width * plan.scale;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(px(trace.points[0][0]), py(trace.points[0][1], side));
      for (const [x, z] of trace.points.slice(1)) ctx.lineTo(px(x), py(z, side));
      ctx.stroke();
    }

    // Component pads: bare tinned rectangles.
    for (const pad of plan.pads) {
      if (pad.side !== side || pad.kind !== "component") continue;
      ctx.fillStyle = ink.pad;
      box(pad.length, pad.width, side);
      ctx.fill();
    }

    // Vias go through the board, so both faces show them.
    for (const via of plan.vias) {
      ctx.fillStyle = ink.via;
      ctx.beginPath();
      ctx.arc(px(via.x), py(via.z, side), via.radius * plan.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ink.hole;
      ctx.beginPath();
      ctx.arc(px(via.x), py(via.z, side), via.radius * 0.45 * plan.scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Silkscreen: designators, pin-one dots, outlines and the part number.
    ctx.fillStyle = ink.silk;
    ctx.strokeStyle = ink.silk;
    for (const item of plan.silk) {
      if (item.kind === "box") {
        ctx.lineWidth = 0.16 * plan.scale;
        box(item.length, item.width, side);
        ctx.stroke();
      } else if (item.kind === "dot") {
        ctx.beginPath();
        ctx.arc(px(item.x), py(item.z, side), item.radius * plan.scale, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === "line") {
        ctx.lineWidth = item.width * plan.scale;
        ctx.beginPath();
        ctx.moveTo(px(item.x1), py(item.z1, side));
        ctx.lineTo(px(item.x2), py(item.z2, side));
        ctx.stroke();
      } else if (side === "back" ? item.text.includes("BACK") : !item.text.includes("BACK")) {
        const size = item.text.includes("BACK") ? 0.7 : item.size;
        ctx.font = `${Math.max(6, size * plan.scale)}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(item.text, px(item.x), py(item.z, side));
      }
    }

    if (side === "back") {
      ctx.fillStyle = ink.silk;
      ctx.font = `${Math.max(8, 0.8 * plan.scale)}px ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.fillText(plan.boardCode, px(0), py(plan.width / 2 - 3, side));
    }
  }
}

export interface PcbMaps {
  map: Texture;
  roughnessMap: Texture;
  normalMap: Texture;
}

/**
 * The three maps a board needs, generated from its plan. Keyed on everything
 * that changes the drawing, so a variant's board is built once per session.
 */
export function pcbMaps(plan: PcbPlan): PcbMaps | null {
  if (!canDraw()) return null;
  const key = `pcb:${plan.variant}:${plan.fingers}:${plan.traces.length}:${plan.vias.length}:${plan.pads.length}:${plan.mask}:${plan.silk.length}:${plan.ao.length}`;
  const cached = cache.get(`${key}:map`);
  if (cached) {
    return {
      map: cached,
      roughnessMap: cache.get(`${key}:rough`) as Texture,
      normalMap: cache.get(`${key}:normal`) as Texture,
    };
  }

  const colorCanvas = makeCanvas(PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT);
  const colorCtx = colorCanvas.getContext("2d");
  const roughCanvas = makeCanvas(PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT);
  const roughCtx = roughCanvas.getContext("2d");
  const heightCanvas = makeCanvas(PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT);
  const heightCtx = heightCanvas.getContext("2d");
  if (!colorCtx || !roughCtx || !heightCtx) return null;

  for (const [ctx, channel] of [
    [colorCtx, "color"],
    [roughCtx, "rough"],
    [heightCtx, "height"],
  ] as const) {
    ctx.fillStyle = channel === "color" ? "#000000" : "#808080";
    ctx.fillRect(0, 0, PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT);
    paintBoard(ctx, plan, channel);
  }
  // Height → normal, by finite difference over the height canvas.
  const normalCanvas = makeCanvas(PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT);
  const normalCtx = normalCanvas.getContext("2d")!;


  if (!normalCtx) return null;
  const height = heightCtx.getImageData(0, 0, PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT);
  const normal = normalCtx.createImageData(PCB_TEXTURE_WIDTH, PCB_TEXTURE_HEIGHT);
  const strength = 2.2;
  const at = (x: number, y: number) => {
    const cx0 = Math.max(0, Math.min(PCB_TEXTURE_WIDTH - 1, x));
    const cy0 = Math.max(0, Math.min(PCB_TEXTURE_HEIGHT - 1, y));
    return height.data[(cy0 * PCB_TEXTURE_WIDTH + cx0) * 4] / 255;
  };
  for (let y = 0; y < PCB_TEXTURE_HEIGHT; y += 1) {
    for (let x = 0; x < PCB_TEXTURE_WIDTH; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const index = (y * PCB_TEXTURE_WIDTH + x) * 4;
      normal.data[index] = Math.round(((-dx / length) * 0.5 + 0.5) * 255);
      normal.data[index + 1] = Math.round(((-dy / length) * 0.5 + 0.5) * 255);
      normal.data[index + 2] = Math.round((1 / length / 1) * 127 + 128);
      normal.data[index + 3] = 255;
    }
    normalCtx.putImageData(normal, 0, 0);
  }
  return {
    map: texture(colorCanvas, `${key}:map`, { srgb: true }),
    roughnessMap: texture(roughCanvas, `${key}:rough`),
    normalMap: texture(normalCanvas, `${key}:normal`),
  };
}

/* -------------------------------------------------------------------------- */
/*  Packages                                                                   */
/* -------------------------------------------------------------------------- */

export type { ChipMark } from "@/lib/variant";

/**
 * The laser marking on a package: maker, part number, date code, and the tiny
 * silkscreen dots that point at pin 1. The main texture is flat silkscreen on
 * solder mask with that black fill under it, so the package stays readably
 * dark unless the renderer wants it shiny.
 */
function chipMarkCanvas(mark: ChipMark, width: number, height: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d")!;
  // Mark background: dark enough that the maker code reads as the feature.
  ctx.fillStyle = "#1a1d26";
  ctx.fillRect(0, 0, width, height);

  const makerSize = Math.max(12, Math.round((width / 100) * 60));
  const partSize = Math.max(11, Math.round((width / 100) * 92));
  const dateSize = Math.max(10, Math.round((width / 100) * 66));

  const padX = 12;
  const padY = height / 2;

  ctx.fillStyle = "#cdced6";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  ctx.font = `${makerSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(mark.maker, padX, padY - makerSize * 0.6);

  ctx.font = `${partSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(mark.part, padX, padY);

  if (mark.extra) {
    ctx.font = `${makerSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    ctx.fillText(mark.extra, padX, padY + makerSize * 0.6);
  }

  const dateX = width - 12;
  ctx.textAlign = "right";
  ctx.font = `${dateSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(mark.date, dateX, padY);

  // Pin-one dot, top-left.
  ctx.fillStyle = mark.light ? "#1a1d26" : "#cdced6";
  ctx.beginPath();
  ctx.arc(10, 10, 3.2, 0, 2 * Math.PI);
  ctx.fill();

  return canvas;
}


  return {
    map: texture(colorCanvas, `${key}:map`, { srgb: true }),
    roughnessMap: texture(roughCanvas, `${key}:rough`),
    normalMap: texture(normalCanvas, `${key}:normal`),
  };
}

/* -------------------------------------------------------------------------- */
/*  Packages                                                                   */
/* -------------------------------------------------------------------------- */

export type { ChipMark } from "@/lib/variant";

/**
 * The laser marking on a package: maker, part number, date code, and the tiny
 * silkscreen dots that point at pin 1. The main texture is flat silkscreen on
 * solder mask with that black fill under it, so the package stays readably
 * dark unless the renderer wants it shiny.
 */
function chipMarkCanvas(mark: ChipMark, width: number, height: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d")!;
  // Mark background: dark enough that the maker code reads as the feature.
  ctx.fillStyle = "#1a1d26";
  ctx.fillRect(0, 0, width, height);

  const makerSize = Math.max(12, Math.round((width / 100) * 60));
  const partSize = Math.max(11, Math.round((width / 100) * 92));
  const dateSize = Math.max(10, Math.round((width / 100) * 66));

  const padX = 12;
  const padY = height / 2;

  ctx.fillStyle = "#cdced6";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  ctx.font = `${makerSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(mark.maker, padX, padY - makerSize * 0.6);

  ctx.font = `${partSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(mark.part, padX, padY);

  if (mark.extra) {
    ctx.font = `${makerSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
    ctx.fillText(mark.extra, padX, padY + makerSize * 0.6);
  }

  const dateX = width - 12;
  ctx.textAlign = "right";
  ctx.font = `${dateSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.fillText(mark.date, dateX, padY);

  // Pin-one dot, top-left.
  ctx.fillStyle = mark.light ? "#1a1d26" : "#cdced6";
  ctx.beginPath();
  ctx.arc(10, 10, 3.2, 0, 2 * Math.PI);
  ctx.fill();

  return canvas;
}


  return {
    map: texture(colorCanvas, `${key}:map`, { srgb: true }),
    roughnessMap: texture(roughCanvas, `${key}:rough`),
    normalMap: texture(normalCanvas, `${key}:normal`),
  };
}

/* -------------------------------------------------------------------------- */
/*  Packages                                                                   */
/* -------------------------------------------------------------------------- */

export type { ChipMark } from "@/lib/variant";

/**
 * The laser marking on a package: maker, part number, date code, and the tiny
 * logo block every real part carries.
 */
export function chipMarkMap(mark: ChipMark): Texture | null {
  return chipMarkMapImpl(mark, 512, 256, 34, 46, 30);
}

/**
 * A lid marking for parts that already carry their own body marking and just need
 * a small stamped identifier on the top face.
 */
export function lidMarkMap(): Texture | null {
  if (!canDraw()) return null;
  const key = `lid`;
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = makeCanvas(256, 64);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#1b1b1d";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#8b9198";
  ctx.font = "600 26px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PG-2A", 128, 34);
  const map = texture(canvas, key, { srgb: true });
  return map;
}

/**
 * The laser marking on a package: maker, part number, date code, and the tiny
 * logo block every real part carries.
 */
export function chipMarkMapImpl(mark: ChipMark, width: number, height: number, makerSize: number, partSize: number, dateSize: number): Texture | null {
  if (!canDraw()) return null;
  const key = `chip:${mark.maker}:${mark.part}:${mark.date}:${mark.light ? "light" : "dark"}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const width = 512;
  const height = 256;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const light = Boolean(mark.light);

  // A moulded epoxy package is near-black but never flat, and a drawn metal lid
  // is bright but never clean: either way the base carries a little mottling.
  ctx.fillStyle = light ? "#cdd3d9" : "#141416";
  ctx.fillRect(0, 0, width, height);
  const fleck = light ? "rgba(0, 0, 0, 0.05)" : "rgba(255, 255, 255, 0.03)";
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = fleck;
    ctx.fillRect(Math.random() * width, Math.random() * height, 2, 1);
  }

  // Etched text sits a shade off the body whichever way round it is, with soft
  // edges, because neither process cuts a hard line at this size.
  const ink = light ? "#3d434a" : "#9aa0a6";
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 34px ui-monospace, monospace";
  ctx.fillText(mark.maker, width * 0.5, height * 0.2);
  ctx.font = "700 46px ui-monospace, monospace";
  ctx.fillText(mark.part, width * 0.5, height * 0.48);
  ctx.font = "500 30px ui-monospace, monospace";
  if (mark.date) ctx.fillText(mark.date, width * 0.5, height * 0.74);
  if (mark.extra) {
    ctx.font = "500 22px ui-monospace, monospace";
    ctx.fillText(mark.extra, width * 0.5, height * 0.9);
  }

  // Logo block in the corner, and the index corner chamfer.
  ctx.strokeStyle = light ? "#5a6169" : "#8b9198";
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 40, 40);
  ctx.fillStyle = light ? "#5a6169" : "#8b9198";
  ctx.fillRect(24, 44, 24, 5);
  ctx.fillRect(24, 32, 6, 9);

  const map = texture(canvas, key, { srgb: true });
  return map;
}

/** The body marking on a passive: "103" on a capacitor, "000" on a resistor. */
export function passiveMarkMap(mark: string, base: string): Texture | null {
  return passiveMarkMapImpl(mark, base, 128, 64, 26);
}

/**
 * A smaller passive marking for parts whose body is already tiny.
 */
export function passiveMarkSmall(mark: string, base: string): Texture | null {
  return passiveMarkMapImpl(mark, base, 128, 64, 22);
}

/** The body marking on a passive: "103" on a capacitor, "000" on a resistor. */
export function passiveMarkMapImpl(mark: string, base: string, width: number, height: number, fontSize: number): Texture | null {
  if (!canDraw()) return null;
  const key = `passive:${base}:${mark}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const canvas = makeCanvas(128, 64);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = base === "#12100e" ? "#b9bec4" : "#2b2b2b";
  ctx.font = `700 ${fontSize}px ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mark, width / 2, height / 2);
  return texture(canvas, key, { srgb: true });
}

/* -------------------------------------------------------------------------- */
/*  Surfaces                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Brushed steel: fine streaks running along the draw direction, used as a
 * roughness map so the highlights break up the way they do on a real shell.
 */
export function brushedSteelRoughness(seed: number): Texture | null {
  if (!canDraw()) return null;
  const key = `steel:${seed}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#7a7a7a";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i += 1) {
    const y = Math.random() * size;
    const lightness = 0.35 + Math.random() * 0.3;
    const grey = Math.round(255 * lightness);
    ctx.strokeStyle = `rgba(${grey}, ${grey}, ${grey}, 0.5)`;
    ctx.lineWidth = Math.random() < 0.85 ? 1 : 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (Math.random() - 0.5) * 2);
    ctx.stroke();
  }
  return texture(canvas, key, { repeat: [3, 3] });
}

/**
 * Fine mould texture for opaque plastics: a shallow noise normal map, so an
 * injection-moulded seam catches the light instead of reading as a CAD surface.
 */
export function matteNoiseNormal(seed: number): Texture | null {
  if (!canDraw()) return null;
  const key = `matte:${seed}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const dx = (Math.random() - 0.5) * 0.6;
      const dy = (Math.random() - 0.5) * 0.6;
      const length = Math.hypot(dx, dy, 1);
      image.data[index] = Math.round((-dx / length) * 0.5 * 255 + 127);
      image.data[index + 1] = Math.round((-dy / length) * 0.5 * 255 + 127);
      image.data[index + 2] = 255;
      image.data[index + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return texture(canvas, key, { repeat: [6, 6] });
}

/** Test seam: how many textures this session has generated. */
export function textureCacheSize(): number {
  return cache.size;
}

export function clearTextureCache(): void {
  for (const map of cache.values()) map.dispose();
  cache.clear();
}
