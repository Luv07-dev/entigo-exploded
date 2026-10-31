import {
  CanvasTexture,
  SRGBColorSpace,
  type Texture,
} from "three";

/**
 * The dial of the Galaxy Watch 8, drawn once and shared.
 *
 * The reference is Samsung's own "Simple" analog face: a near-black dial with
 * four white batons at the quarters, a white minute and hour hand, an orange
 * seconds hand with a diamond near its tip, and three complications — heart
 * rate on the left, day and date on the right, steps at the bottom. The hands
 * are meshes on top of this texture, not part of it, so they catch the light
 * and cast a shadow onto the dial as the model turns.
 *
 * Canvas 2D is a browser API; in Node (the offline previewer) there is no map
 * and the display falls back to its flat black panel.
 */
const SIZE = 1024;
const C = SIZE / 2;

let cached: Texture | null = null;

function canDraw(): boolean {
  return typeof document !== "undefined" && typeof document.createElement === "function";
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** A baton drawn radially, centred on the dial's twelve o'clock axis. */
function baton(
  ctx: CanvasRenderingContext2D,
  angle: number,
  radius: number,
  length: number,
  width: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(C + Math.sin(angle) * radius, C - Math.cos(angle) * radius);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  roundRect(ctx, -width / 2, -length / 2, width, length, width / 2);
  ctx.fill();
  ctx.restore();
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.bezierCurveTo(-10, 18, -44, -4, -44, -26);
  ctx.bezierCurveTo(-44, -48, -16, -54, 0, -28);
  ctx.bezierCurveTo(16, -54, 44, -48, 44, -26);
  ctx.bezierCurveTo(44, -4, 10, 18, 0, 30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function footsteps(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.fillStyle = "#ff7a45";
  // Two small soles with a heel each: read as a steps icon at this size.
  for (const [sx, sy] of [
    [-16, -10],
    [16, 10],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, 13, 20, sx < 0 ? -0.25 : 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(sx, sy + 30, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function draw(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Dial: a very dark grey that lightens towards the middle, so the face reads
  // as a lit panel rather than a black hole in the case.
  const glow = ctx.createRadialGradient(C, C * 0.92, SIZE * 0.06, C, C, C);
  glow.addColorStop(0, "#1b1d21");
  glow.addColorStop(0.55, "#121317");
  glow.addColorStop(1, "#08090b");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // A fine outer ring, the edge of the display's active area.
  ctx.strokeStyle = "#26282c";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(C, C, C - 12, 0, Math.PI * 2);
  ctx.stroke();

  // The recessed centre of the dial, a shade darker than the rim.
  ctx.strokeStyle = "#1e2024";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(C, C, C * 0.56, 0, Math.PI * 2);
  ctx.stroke();

  // The four quarter batons.
  for (const angle of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    baton(ctx, angle, C * 0.86, 78, 14, "#f2f3f5");
  }

  // The small notification pill at ten o'clock, from the reference face.
  ctx.save();
  ctx.translate(C + Math.sin(-Math.PI / 3) * C * 0.64, C - Math.cos(-Math.PI / 3) * C * 0.64);
  ctx.rotate(-Math.PI / 3);
  ctx.fillStyle = "#f2f3f5";
  roundRect(ctx, -44, -12, 88, 24, 12);
  ctx.fill();
  ctx.restore();

  // Heart rate, left.
  ctx.fillStyle = "#ff6a4d";
  heart(ctx, C - C * 0.36, C - C * 0.11, 42);
  ctx.fillStyle = "#f4f5f7";
  ctx.font = "600 86px Inter, 'Helvetica Neue', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("92", C - C * 0.36, C - C * 0.11 + 76);

  // Day and date, right.
  ctx.fillStyle = "#ff7a45";
  ctx.font = "600 40px Inter, 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("SAT", C + C * 0.36, C - C * 0.16);
  ctx.fillStyle = "#f4f5f7";
  ctx.font = "600 86px Inter, 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("28", C + C * 0.36, C - C * 0.16 + 76);

  // Steps, bottom.
  footsteps(ctx, C, C + C * 0.37, 34);
  ctx.fillStyle = "#f4f5f7";
  ctx.font = "500 46px Inter, 'Helvetica Neue', Arial, sans-serif";
  ctx.fillText("3,457", C, C + C * 0.37 + 62);

  return canvas;
}

/** The dial texture, or null where Canvas 2D does not exist. */
export function watchFaceMap(): Texture | null {
  if (!canDraw()) return null;
  if (cached) return cached;
  const texture = new CanvasTexture(draw());
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  cached = texture;
  return texture;
}
