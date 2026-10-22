import { getPartsInTeardownOrder, type Device } from "./devices";

/**
 * Handing a file to the browser.
 *
 * One helper for both exports, because the awkward part is the same in both
 * cases: an object URL has to outlive the click that starts the download, and
 * then be released or it pins the blob in memory for the life of the page.
 */
function download(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking in the same tick cancels the download in Safari, so it waits.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A filename that survives every OS: no spaces, no slashes, no punctuation. */
function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function cell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * The part list, in the order a technician would take the drive apart. This is
 * the same data the explorer shows, which is the point: what you export is what
 * you were looking at, not a second description of it.
 */
export function partsCsv(device: Device): string {
  const header = [
    "step",
    "part",
    "id",
    "material",
    "spec",
    "used as",
    "what it does",
    "connects to",
  ];
  const rows = getPartsInTeardownOrder(device).map((part, index) => [
    String(index + 1),
    part.name,
    part.id,
    part.material,
    part.spec,
    part.materialUse,
    part.summary,
    part.connectsTo,
  ]);
  return [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}

export function downloadPartsCsv(device: Device): void {
  download(
    `${slug(device.name)}-parts.csv`,
    new Blob(["\uFEFF", partsCsv(device)], { type: "text/csv;charset=utf-8" }),
  );
}

/**
 * The frame that is on screen, as a PNG.
 *
 * The WebGL canvas is transparent — the stage supplies its own background in
 * CSS — so it is drawn onto a canvas filled with the page's black before it is
 * saved. Otherwise the PNG opens as a model floating on nothing, which is not
 * what the user was looking at. The drawing buffer has to have been preserved;
 * the explorer's stage is built with that on.
 */
export function downloadCanvasPng(canvas: HTMLCanvasElement | null, device: Device): boolean {
  if (!canvas) return false;
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return false;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const out = document.createElement("canvas");
  out.width = Math.round(rect.width * dpr);
  out.height = Math.round(rect.height * dpr);
  const context = out.getContext("2d");
  if (!context) return false;
  context.fillStyle = "#050505";
  context.fillRect(0, 0, out.width, out.height);
  try {
    context.drawImage(canvas, 0, 0, out.width, out.height);
  } catch {
    return false;
  }

  const url = out.toDataURL("image/png");
  if (!url || url === "data:,") return false;
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug(device.name)}-view.png`;
  link.click();
  return true;
}
