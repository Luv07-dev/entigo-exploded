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
    "what goes wrong",
    "check",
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
    part.failure ?? "",
    part.check ?? "",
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

/* -------------------------------------------------------------------------- */
/*  Spec card                                                                 */
/* -------------------------------------------------------------------------- */

const CARD_FONT = "'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif";
const CARD_MONO = "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

/** Greedy wrap at the measured width, so the card's copy never overruns. */
function wrap(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  let truncated = false;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) {
        truncated = true;
        break;
      }
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (truncated) {
    // Say that it is cut rather than ending mid-sentence without a mark.
    const last = lines[maxLines - 1];
    if (context.measureText(`${last} …`).width <= maxWidth) lines[maxLines - 1] = `${last} …`;
  }
  return lines;
}

/**
 * A card made to be posted, not a screenshot.
 *
 * The view PNG is whatever the camera happened to be doing. This is a fixed
 * 1600 × 1000 sheet: the name, the size read off the model's own envelope, the
 * numbers that identify the device, one sentence on what usually fails, and the
 * frame on the right. It is the shape a forum post or a chat attachment wants,
 * so it is drawn here in 2D from the same data the explorer renders — no second
 * description of the device to fall out of step.
 */
export function downloadSpecCard(
  canvas: HTMLCanvasElement | null,
  device: Device,
): boolean {
  const width = 1600;
  const height = 1000;
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const context = out.getContext("2d");
  if (!context) return false;

  context.fillStyle = "#060607";
  context.fillRect(0, 0, width, height);

  // The sheet's hairline frame, then the header rule.
  context.strokeStyle = "rgba(255,255,255,0.10)";
  context.lineWidth = 1;
  context.strokeRect(40.5, 40.5, width - 81, height - 81);
  context.beginPath();
  context.moveTo(40, 120);
  context.lineTo(width - 40, 120);
  context.stroke();

  context.textBaseline = "alphabetic";
  context.fillStyle = "#ffffff";
  context.font = `500 21px ${CARD_FONT}`;
  context.fillText("Entigo", 76, 88);

  context.fillStyle = "rgba(255,255,255,0.45)";
  context.font = `400 14px ${CARD_MONO}`;
  const header = `TEARDOWN CARD / ${device.category.toUpperCase()} / ${device.parts.length} PARTS`;
  context.fillText(header, width - 76 - context.measureText(header).width, 88);

  // Name and tagline, wrapped to the left column.
  context.fillStyle = "#ffffff";
  context.font = `600 ${device.name.length > 26 ? 60 : 76}px ${CARD_FONT}`;
  const nameLines = wrap(context, device.name, 660, 2);
  nameLines.forEach((line, index) => context.fillText(line, 76, 218 + index * 76));

  let y = 218 + nameLines.length * 76 + 22;
  context.fillStyle = "rgba(255,255,255,0.62)";
  context.font = `400 23px ${CARD_FONT}`;
  for (const line of wrap(context, device.tagline, 640, 3)) {
    context.fillText(line, 76, y);
    y += 32;
  }

  // The measurements: the envelope is the model's own, so the card cannot
  // claim a size the geometry does not have.
  const [length, tall, wide] = device.envelope;
  const rows: Array<[string, string]> = [
    ["size", `${round(length)} × ${round(tall)} × ${round(wide)} mm`],
    ...device.specs.slice(0, 3).map((spec) => [spec.label, spec.value] as [string, string]),
  ];
  let rowY = y + 46;
  for (const [label, value] of rows) {
    context.fillStyle = "rgba(255,255,255,0.38)";
    context.font = `400 12px ${CARD_MONO}`;
    context.fillText(label.toUpperCase(), 78, rowY);
    context.fillStyle = "#ffffff";
    context.font = `400 25px ${CARD_FONT}`;
    context.fillText(value, 250, rowY + 1);
    rowY += 50;
  }

  /*
   * One fault, not a list. A card is read at arm's length: the shell is the
   * part that fails on nearly every stick, so it is the sentence worth printing
   * when the drive has nothing more specific to say.
   */
  /*
   * The part worth printing is the one that actually fails on that class of
   * device: the plug shell on a stick, the sensor or the left switch on a
   * mouse. The ids differ between the generated drives and the scanned models,
   * so the choice is made on the part's own name.
   */
  const preferred = [
    /usb type-a shell|usb-a connector shell|usb-a plug/i,
    /sensor lens|sensor/i,
    /left click|left switch/i,
    /capacitor/i,
  ];
  let likely = device.parts.find((part) => part.failure);
  for (const pattern of preferred) {
    const match = device.parts.find((part) => part.failure && pattern.test(part.name));
    if (match) {
      likely = match;
      break;
    }
  }
  if (likely?.failure) {
    const top = Math.min(rowY + 26, 760);
    context.fillStyle = "rgba(255,255,255,0.38)";
    context.font = `400 12px ${CARD_MONO}`;
    context.fillText("WHAT USUALLY FAILS", 78, top);
    context.fillStyle = "#ffffff";
    context.font = `500 20px ${CARD_FONT}`;
    context.fillText(likely.name, 78, top + 34);
    context.fillStyle = "rgba(255,255,255,0.6)";
    context.font = `400 17px ${CARD_FONT}`;
    let faultY = top + 62;
    for (const line of wrap(context, likely.failure, 600, 3)) {
      context.fillText(line, 78, faultY);
      faultY += 25;
    }
  }

  // The frame, cover-cropped into a panel so a portrait stage still fills it.
  const panel = { x: 820, y: 176, width: 700, height: 600, radius: 18 };
  context.save();
  context.beginPath();
  context.moveTo(panel.x + panel.radius, panel.y);
  context.arcTo(panel.x + panel.width, panel.y, panel.x + panel.width, panel.y + panel.height, panel.radius);
  context.arcTo(
    panel.x + panel.width,
    panel.y + panel.height,
    panel.x,
    panel.y + panel.height,
    panel.radius,
  );
  context.arcTo(panel.x, panel.y + panel.height, panel.x, panel.y, panel.radius);
  context.arcTo(panel.x, panel.y, panel.x + panel.width, panel.y, panel.radius);
  context.closePath();
  context.clip();
  context.fillStyle = "#0a0a0c";
  context.fillRect(panel.x, panel.y, panel.width, panel.height);
  if (canvas) {
    const source = canvas.getBoundingClientRect();
    if (source.width > 4 && source.height > 4) {
      const scale = Math.max(panel.width / source.width, panel.height / source.height);
      const drawWidth = source.width * scale;
      const drawHeight = source.height * scale;
      try {
        context.drawImage(
          canvas,
          panel.x + (panel.width - drawWidth) / 2,
          panel.y + (panel.height - drawHeight) / 2,
          drawWidth,
          drawHeight,
        );
      } catch {
        // A tainted or already-cleared frame simply leaves the panel empty.
      }
    }
  }
  context.restore();
  context.strokeStyle = "rgba(255,255,255,0.12)";
  context.beginPath();
  context.moveTo(panel.x, panel.y + panel.height + 26);
  context.lineTo(panel.x + panel.width, panel.y + panel.height + 26);
  context.stroke();

  // Footer: where it came from, and what it is not.
  context.fillStyle = "rgba(255,255,255,0.5)";
  context.font = `400 15px ${CARD_MONO}`;
  context.fillText(`entigo.app/explorer/${device.id}`, 78, 924);
  const note = "typical design — rebuilt from its dimensions, not a scan of your unit";
  context.fillStyle = "rgba(255,255,255,0.32)";
  context.font = `400 13px ${CARD_MONO}`;
  context.fillText(note, width - 78 - context.measureText(note).width, 924);

  const url = out.toDataURL("image/png");
  if (!url || url === "data:,") return false;
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug(device.name)}-card.png`;
  link.click();
  return true;
}

/** Millimetres with one decimal place at most, and no trailing .0. */
function round(value: number): string {
  return String(Math.round(value * 10) / 10);
}
