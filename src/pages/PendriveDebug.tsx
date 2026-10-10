import { useMemo } from "react";
import { Link } from "react-router";
import { DEVICE_LIBRARY, type Device, type Part } from "@/lib/devices";
import { shapeHalfExtent } from "@/lib/part-shape";
import { fingerZ, pcbPlan, type PcbPlan } from "@/lib/variant";

/**
 * The contact sheet for every flash drive in the library.
 *
 * It draws the four views that show whether a drive was built or only
 * described: what you see looking into the plug, the front and back of its
 * board, and a side elevation of the whole assembly with each part's explosion
 * vector drawn as a ghost. Everything comes from the same part list and the
 * same board plan the viewer draws from — there is no second set of numbers
 * here — so a board that looks wrong in this page is a board that is wrong.
 *
 * The mouse assembly page next door measures a model; this one shows a model.
 */

const DRIVES: Device[] = DEVICE_LIBRARY.devices.filter(
  (device) => device.category === "pendrive" && device.status === "live",
);

const MASK_TONE = "rgba(255,255,255,0.05)";

/** The board's plan, or null for a device whose board is not a board. */
function planOf(device: Device): PcbPlan | null {
  const board = device.parts.find((part) => part.id === "pcb");
  if (board?.shape.kind !== "board") return null;
  const shape = board.shape;
  return pcbPlan({
    variant: shape.variant,
    length: shape.length,
    width: shape.width,
    mask: shape.mask ?? "#1b5c3b",
    fingers: shape.fingers ?? 4,
    tongueWidth: shape.tongueWidth,
    layers: shape.layers ?? 2,
    placements: shape.placements ?? [],
  });
}

/** The board's own outline: a wide tail and a narrower contact tongue. */
function boardOutline(length: number, width: number, tongue: number, tongueWidth: number) {
  const half = length / 2;
  const step = -half + tongue;
  const corner = 0.7;
  return [
    [-half, -tongueWidth / 2],
    [step - 1.1, -tongueWidth / 2],
    [step, -width / 2],
    [half - corner, -width / 2],
    [half, -width / 2 + corner],
    [half, width / 2 - corner],
    [half - corner, width / 2],
    [step, width / 2],
    [step - 1.1, tongueWidth / 2],
    [-half, tongueWidth / 2],
  ] as Array<[number, number]>;
}

const pointsAttr = (points: Array<[number, number]>) =>
  points.map(([x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`).join(" ");

/* -------------------------------------------------------------------------- */
/*  Cells                                                                     */
/* -------------------------------------------------------------------------- */

function Cell({
  title,
  note,
  viewBox,
  children,
}: {
  title: string;
  note?: string;
  viewBox: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex items-baseline justify-between gap-3">
        <span className="label-mono">{title}</span>
        {note ? (
          <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
            {note}
          </span>
        ) : null}
      </figcaption>
      <svg
        viewBox={viewBox}
        className="w-full"
        role="img"
        aria-label={title}
        style={{ background: "#070708", border: "1px solid var(--hairline)" }}
      >
        {children}
      </svg>
    </figure>
  );
}

function roundedRect(x: number, y: number, w: number, h: number, r: number) {
  return { x, y, width: Math.max(0.2, w), height: Math.max(0.2, h), rx: Math.max(0, Math.min(r, Math.min(w, h) / 2)) };
}

/** What you see looking straight into the plug. */
function PlugCell({ device }: { device: Device }) {
  const shell = device.parts.find((part) => part.id === "usb-shell");
  const cShell = device.parts.find((part) => part.id === "usb-c-shell");
  const cTongue = device.parts.find((part) => part.id === "usb-c-tongue");
  const contacts = device.parts.find((part) => part.id === "contact-plate");

  // Looking along the plug's own axis: across the shell is SVG x, its height is
  // SVG y — the same axes the shapes carry, so a contact at z = -3.9 is drawn
  // 3.9 mm to the left of the centre line and nowhere else.
  if (cShell?.shape.kind === "cShell") {
    const { height, width, wall, length } = cShell.shape;
    const tongue = cTongue?.shape.kind === "cTongue" ? cTongue.shape : null;
    const view = `${-width / 2 - 2} ${-height / 2 - 2} ${width + 4} ${height + 4.4}`;
    return (
      <Cell title="Plug · front" note="USB Type-C" viewBox={view}>
        <rect
          {...roundedRect(-width / 2, -height / 2, width, height, height / 2)}
          fill="rgba(255,255,255,0.05)"
          stroke="white"
          strokeOpacity={0.7}
          strokeWidth={0.08}
        />
        <rect
          {...roundedRect(-width / 2 + wall, -height / 2 + wall, width - wall * 2, height - wall * 2, height / 2 - wall)}
          fill="#0b0b0c"
          stroke="white"
          strokeOpacity={0.25}
          strokeWidth={0.05}
        />
        {tongue ? (
          <>
            <rect
              {...roundedRect(-tongue.width / 2, -tongue.thickness / 2, tongue.width, tongue.thickness, 0.1)}
              fill="rgba(255,255,255,0.14)"
              stroke="white"
              strokeOpacity={0.4}
              strokeWidth={0.05}
            />
            {Array.from({ length: tongue.contacts }, (_, i) => {
              const pitch = tongue.width / tongue.contacts;
              const x = -tongue.width / 2 + pitch * (i + 0.5);
              return (
                <rect
                  key={i}
                  x={x - pitch * 0.28}
                  y={-tongue.thickness / 2 - 0.04}
                  width={pitch * 0.56}
                  height={tongue.thickness + 0.08}
                  fill="#c9a558"
                  fillOpacity={0.9}
                />
              );
            })}
            <text x={0} y={0} dy={tongue.thickness + 1.5} textAnchor="middle" className="mono" fontSize={0.6} fill="white" fillOpacity={0.55}>
              {`tongue ${tongue.width} × ${tongue.thickness} mm, ${tongue.contacts} contacts per face`}
            </text>
          </>
        ) : null}
        <text x={0} y={height / 2 + 1.5} textAnchor="middle" className="mono" fontSize={0.6} fill="white" fillOpacity={0.5}>
          {`shell ${width.toFixed(2)} × ${height.toFixed(2)} mm, ${wall} mm wall, ${length.toFixed(1)} mm deep`}
        </text>
      </Cell>
    );
  }

  if (shell?.shape.kind === "plugShell" && contacts?.shape.kind === "fingers") {
    const { width, height, wall, length } = shell.shape;
    const fingers = contacts.shape;
    // The moulded insert carries the contacts and sits against the lower wall of
    // the shell, which is why a USB-A plug only goes in one way up.
    const insertHeight = Math.min(2.1, height - wall * 2);
    const insertBottom = -height / 2 + wall + 0.35;
    const view = `${-width / 2 - 2} ${-height / 2 - 2} ${width + 4} ${height + 4.4}`;
    return (
      <Cell title="Plug · front" note={`USB Type-A · ${fingers.count} contacts`} viewBox={view}>
        <rect
          {...roundedRect(-width / 2, -height / 2, width, height, 0.7)}
          fill="rgba(255,255,255,0.06)"
          stroke="white"
          strokeOpacity={0.7}
          strokeWidth={0.08}
        />
        <rect
          {...roundedRect(-width / 2 + wall, -height / 2 + wall, width - wall * 2, height - wall * 2, 0.4)}
          fill="#0b0b0c"
          stroke="white"
          strokeOpacity={0.3}
          strokeWidth={0.06}
        />
        <rect
          {...roundedRect(-width / 2 + wall + 0.3, insertBottom, width - wall * 2 - 0.6, insertHeight, 0.15)}
          fill="rgba(255,255,255,0.12)"
          stroke="white"
          strokeOpacity={0.3}
          strokeWidth={0.05}
        />
        {Array.from({ length: Math.min(4, fingers.count) }, (_, i) => {
          const z = fingerZ(i, fingers.count);
          return (
            <rect
              key={i}
              x={z - 0.85}
              y={insertBottom + 0.25}
              width={1.7}
              height={insertHeight - 0.5}
              fill="#c9a558"
              fillOpacity={0.9}
            />
          );
        })}
        <text x={0} y={height / 2 + 1.5} textAnchor="middle" className="mono" fontSize={0.6} fill="white" fillOpacity={0.5}>
          {`shell ${width.toFixed(1)} × ${height.toFixed(1)} mm, ${wall} mm wall, ${length.toFixed(1)} mm long`}
        </text>
      </Cell>
    );
  }

  return (
    <Cell title="Plug · front" note="no shell" viewBox="-10 -6 20 12">
      <text x={0} y={0} textAnchor="middle" className="mono" fontSize={1} fill="white" fillOpacity={0.5}>
        the board's own tab is the plug
      </text>
    </Cell>
  );
}

/** The board, drawn from its own plan. */
function BoardCell({ device, side }: { device: Device; side: "front" | "back" }) {
  const plan = useMemo(() => planOf(device), [device]);
  const board = device.parts.find((part) => part.id === "pcb");

  if (!plan || board?.shape.kind !== "board") {
    return (
      <Cell title={`Board · ${side}`} viewBox="-10 -6 20 12">
        <text x={0} y={0} textAnchor="middle" className="mono" fontSize={1} fill="white" fillOpacity={0.5}>
          no board
        </text>
      </Cell>
    );
  }

  const shape = board.shape;
  const outline = boardOutline(shape.length, shape.width, shape.tongue, shape.tongueWidth);
  const pad = 3;
  const view = `${-shape.length / 2 - pad} ${-shape.width / 2 - pad} ${shape.length + pad * 2} ${shape.width + pad * 2}`;
  const flip = side === "back" ? -1 : 1;

  return (
    <Cell
      title={`Board · ${side}`}
      note={`${plan.layers}-layer · rev ${plan.rev} · ${plan.boardCode}`}
      viewBox={view}
    >
      <g transform={flip === -1 ? "scale(-1,1)" : undefined}>
        <polygon points={pointsAttr(outline)} fill={side === "front" ? plan.mask : "#0c0f0d"} stroke="rgba(255,255,255,0.25)" strokeWidth={0.06} />
        {plan.traces
          .filter((trace) => trace.side === side)
          .map((trace, i) => (
            <polyline
              key={`t${i}`}
              points={pointsAttr(trace.points)}
              fill="none"
              stroke={trace.power ? "#c98f4a" : "#a8734a"}
              strokeOpacity={side === "front" ? 0.75 : 0.5}
              strokeWidth={trace.width}
              strokeLinejoin="round"
            />
          ))}
        {plan.pads
          .filter((p) => p.side === side)
          .map((p, i) => (
            <rect
              key={`p${i}`}
              {...roundedRect(p.x - p.length / 2, p.z - p.width / 2, p.length, p.width, 0.2)}
              fill="#c9a558"
              fillOpacity={0.55}
            />
          ))}
        {plan.vias.map((via, i) => (
          <circle key={`v${i}`} cx={via.x} cy={via.z} r={via.radius} fill="#8c6239" stroke="white" strokeOpacity={0.2} strokeWidth={0.03} />
        ))}
        {plan.silk.map((silk, i) => {
          if (silk.kind === "box") {
            return (
              <rect
                key={`s${i}`}
                {...roundedRect(silk.x - silk.length / 2, silk.z - silk.width / 2, silk.length, silk.width, 0.2)}
                fill="none"
                stroke="white"
                strokeOpacity={0.45}
                strokeWidth={0.06}
              />
            );
          }
          if (silk.kind === "dot") {
            return <circle key={`s${i}`} cx={silk.x} cy={silk.z} r={silk.radius} fill="white" fillOpacity={0.5} />;
          }
          if (silk.kind === "line") {
            return (
              <line key={`s${i}`} x1={silk.x1} y1={silk.z1} x2={silk.x2} y2={silk.z2} stroke="white" strokeOpacity={0.4} strokeWidth={silk.width} />
            );
          }
          return (
            <text
              key={`s${i}`}
              x={silk.x}
              y={silk.z}
              className="mono"
              fontSize={silk.size}
              fill="white"
              fillOpacity={0.75}
              transform={silk.rotation ? `rotate(${(silk.rotation * 180) / Math.PI} ${silk.x} ${silk.z})` : undefined}
            >
              {silk.text}
            </text>
          );
        })}
      </g>
    </Cell>
  );
}

/** The whole assembly from the side, with each part's explosion ghosted. */
function ElevationCell({ device }: { device: Device }) {
  const parts = device.parts;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const part of parts) {
    const half = shapeHalfExtent(part.shape);
    for (const [dx, dy, dz] of [
      [0, 0, 0],
      part.explode,
    ] as Array<[number, number, number]>) {
      minX = Math.min(minX, part.position[0] + dx - half[0]);
      maxX = Math.max(maxX, part.position[0] + dx + half[0]);
      minY = Math.min(minY, part.position[1] + dy - half[1]);
      maxY = Math.max(maxY, part.position[1] + dy + half[1]);
    }
  }
  const pad = 3;
  const view = `${minX - pad} ${-maxY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`;

  return (
    <Cell
      title="Elevation"
      note={`${parts.length} parts · exploded ghosted`}
      viewBox={view}
    >
      {parts.map((part) => {
        const half = shapeHalfExtent(part.shape);
        const rest = roundedRect(part.position[0] - half[0], -part.position[1] - half[1], half[0] * 2, half[1] * 2, 0.3);
        const ghost = roundedRect(
          part.position[0] + part.explode[0] - half[0],
          -(part.position[1] + part.explode[1]) - half[1],
          half[0] * 2,
          half[1] * 2,
          0.3,
        );
        return (
          <g key={part.id}>
            <rect {...ghost} fill="none" stroke="white" strokeOpacity={0.16} strokeWidth={0.08} strokeDasharray="1 1" />
            <rect {...rest} fill="rgba(255,255,255,0.05)" stroke="white" strokeOpacity={0.45} strokeWidth={0.08} />
            <text
              x={rest.x + rest.width / 2}
              y={rest.y - 0.6}
              textAnchor="middle"
              className="mono"
              fontSize={1.5}
              fill="white"
              fillOpacity={0.6}
            >
              {part.id}
            </text>
          </g>
        );
      })}
    </Cell>
  );
}

/* -------------------------------------------------------------------------- */

export default function PendriveDebug() {
  return (
    <main className="mx-auto max-w-[1500px] px-4 py-10 md:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="label-mono">Development view</span>
          <h1 className="display-2 mt-2">Flash drive contact sheet</h1>
          <p className="body-quiet mt-3 max-w-2xl">
            Every live drive, drawn from its own part list: the view into the plug, both faces of
            its board, and a side elevation with each part's explosion vector ghosted. A typical
            design for each model, not a scan of any one unit.
          </p>
        </div>
        <Link to="/library" className="code-chip">
          ← library
        </Link>
      </div>

      <div className="flex flex-col gap-10">
        {DRIVES.map((device) => (
          <section key={device.id} className="card p-5 md:p-6">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="text-base font-medium tracking-tight text-white">{device.name}</h2>
                <p className="mono mt-1 text-[11px]" style={{ color: "var(--text-tertiary)" }}>
                  {device.id} · {device.envelope.join(" × ")} mm · {device.parts.length} parts
                </p>
              </div>
              <Link to={`/explorer/${device.id}`} className="code-chip">
                open in explorer →
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-4">
              <PlugCell device={device} />
              <BoardCell device={device} side="front" />
              <BoardCell device={device} side="back" />
              <ElevationCell device={device} />
            </div>

            <div className="mono mt-5 flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={{ color: "var(--text-tertiary)" }}>
              {device.parts.map((part: Part, index) => (
                <span key={part.id}>
                  {index + 1}. {part.name}
                  <span style={{ color: MASK_TONE }}> · </span>
                  {part.shape.kind}
                </span>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
