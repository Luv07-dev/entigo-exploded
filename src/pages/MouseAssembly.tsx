import { useMemo } from "react";
import { Link } from "react-router";
import { DEVICE_LIBRARY, type Device } from "@/lib/devices";
import {
  ASSEMBLY_RULES,
  dimensionViews,
  measureMouse,
  type AssemblyReport,
  type DimensionView,
} from "@/lib/mouse-assembly";

/**
 * The assembly test, run in the page.
 *
 * It is the same measurement the command line harness runs, through the same
 * builders the viewer draws with, so a model that fails here is a model the
 * viewer would assemble wrongly — a plate floating above the crown, a wheel
 * buried in its slot, a cord that stops short of its plug.
 */

const MICE: Device[] = DEVICE_LIBRARY.devices.filter(
  (device) => device.category === "mouse" && device.status === "live",
);

/* Building every shell and every board is not cheap, so a report is cached:
   the page re-renders on nothing but a resize. */
const reports = new Map<string, AssemblyReport>();
function reportFor(device: Device): AssemblyReport {
  const cached = reports.get(device.id);
  if (cached) return cached;
  const measured = measureMouse(device);
  reports.set(device.id, measured);
  return measured;
}

/* -------------------------------------------------------------------------- */
/*  Dimension drawing                                                         */
/* -------------------------------------------------------------------------- */

const MARGIN = { top: 26, right: 16, bottom: 22, left: 30 };

function DimensionDrawing({ view }: { view: DimensionView }) {
  const { extent, body } = view;
  const width = Math.max(1, extent.width);
  const height = Math.max(1, extent.height);
  const boxX = extent.x - MARGIN.left;
  const boxY = extent.y - MARGIN.top;
  const boxW = width + MARGIN.left + MARGIN.right;
  const boxH = height + MARGIN.top + MARGIN.bottom;
  const label = (value: number) => `${Number(value.toFixed(1)).toFixed(1)}`;
  /** The cord reaches past the nose, so the two extents are drawn apart. */
  const corded =
    Math.abs(view.overall[0] - view.bodySize[0]) > 0.5 ||
    Math.abs(view.overall[1] - view.bodySize[1]) > 0.5;

  return (
    <figure className="min-w-0">
      <svg
        viewBox={`${boxX} ${boxY} ${boxW} ${boxH}`}
        className="w-full"
        style={{ aspectRatio: `${boxW} / ${boxH}` }}
        role="img"
        aria-label={`${view.label} view, ${label(view.overall[0])} by ${label(view.overall[1])} millimetres`}
      >
        {view.rects.map((rect) => (
          <rect
            key={rect.id}
            x={rect.x}
            y={rect.y}
            width={Math.max(0.4, rect.width)}
            height={Math.max(0.4, rect.height)}
            className="fill-white/[0.045] stroke-white/20"
            strokeWidth={0.5}
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {/* The body: what the dimensions are attached to. */}
        <rect
          x={body.x}
          y={body.y}
          width={body.width}
          height={body.height}
          className="fill-transparent stroke-white/70"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        {/* The whole model: everything a cord adds is outside this box. */}
        {corded && (
          <rect
            x={extent.x}
            y={extent.y}
            width={width}
            height={height}
            className="fill-transparent stroke-white/25"
            strokeWidth={0.7}
            strokeDasharray="2 2"
            vectorEffect="non-scaling-stroke"
          />
        )}

        {/* Horizontal dimension: the body's own length. */}
        <g className="stroke-white/35" strokeWidth={0.6} vectorEffect="non-scaling-stroke">
          <line x1={body.x} y1={body.y - MARGIN.top * 0.45} x2={body.x + body.width} y2={body.y - MARGIN.top * 0.45} />
          <line x1={body.x} y1={body.y - MARGIN.top * 0.62} x2={body.x} y2={body.y - MARGIN.top * 0.28} />
          <line
            x1={body.x + body.width}
            y1={body.y - MARGIN.top * 0.62}
            x2={body.x + body.width}
            y2={body.y - MARGIN.top * 0.28}
          />
          <line x1={body.x} y1={body.y} x2={body.x} y2={body.y - MARGIN.top * 0.62} strokeDasharray="1 2" />
          <line
            x1={body.x + body.width}
            y1={body.y}
            x2={body.x + body.width}
            y2={body.y - MARGIN.top * 0.62}
            strokeDasharray="1 2"
          />
        </g>
        <text
          x={body.x + body.width / 2}
          y={body.y - MARGIN.top * 0.6}
          textAnchor="middle"
          className="mono fill-white"
          fontSize={MARGIN.top * 0.42}
        >
          {label(view.bodySize[0])} mm
        </text>

        {/* Vertical dimension. */}
        <g className="stroke-white/35" strokeWidth={0.6} vectorEffect="non-scaling-stroke">
          <line x1={body.x - MARGIN.left * 0.5} y1={body.y} x2={body.x - MARGIN.left * 0.5} y2={body.y + body.height} />
          <line x1={body.x - MARGIN.left * 0.66} y1={body.y} x2={body.x - MARGIN.left * 0.34} y2={body.y} />
          <line
            x1={body.x - MARGIN.left * 0.66}
            y1={body.y + body.height}
            x2={body.x - MARGIN.left * 0.34}
            y2={body.y + body.height}
          />
        </g>
        <text
          x={body.x - MARGIN.left * 0.62}
          y={body.y + body.height / 2}
          textAnchor="middle"
          transform={`rotate(-90 ${body.x - MARGIN.left * 0.62} ${body.y + body.height / 2})`}
          className="mono fill-white"
          fontSize={MARGIN.left * 0.36}
        >
          {label(view.bodySize[1])} mm
        </text>

        <text x={extent.x} y={extent.y + height + MARGIN.bottom * 0.72} className="mono fill-white/45" fontSize={5}>
          {view.horizontal} × {view.vertical}
        </text>
      </svg>
      <figcaption className="label-mono mt-2">
        {view.label} — body {label(view.bodySize[0])} × {label(view.bodySize[1])} mm, declared{" "}
        {label(view.declared[0])} × {label(view.declared[1])} mm
        {corded ? ` · with the cord ${label(view.overall[0])} × ${label(view.overall[1])} mm` : ""}
      </figcaption>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

function Row({ check }: { check: AssemblyReport["checks"][number] }) {
  return (
    <tr className="border-t border-white/8 align-top">
      <td className="py-3 pr-4 whitespace-nowrap">
        <span
          className={
            check.pass
              ? "mono text-[11px] uppercase tracking-[0.06em] text-emerald-300/90"
              : "mono text-[11px] uppercase tracking-[0.06em] text-red-300"
          }
        >
          {check.pass ? "pass" : "fail"}
        </span>
      </td>
      <td className="py-3 pr-6 whitespace-nowrap text-sm text-white">{check.label}</td>
      <td className="py-3 pr-6 text-xs text-white/45">{check.requirement}</td>
      <td className="mono py-3 text-xs text-white/70">{check.detail}</td>
    </tr>
  );
}

function MouseReport({ device }: { device: Device }) {
  const report = useMemo(() => reportFor(device), [device]);
  const views = useMemo(() => dimensionViews(device), [device]);
  const failing = report.checks.filter((check) => !check.pass).length;

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.015] p-6 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="display-3">{report.name}</h3>
          <p className="mono mt-2 text-xs text-white/45">
            {report.deviceId} · {report.parts} parts · declared{" "}
            {report.declared.map((value) => value.toFixed(1)).join(" × ")} mm · measured{" "}
            {report.measured.map((value) => value.toFixed(1)).join(" × ")} mm
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={
              report.pass
                ? "rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 mono text-[11px] uppercase tracking-[0.08em] text-emerald-200"
                : "rounded-full border border-red-400/30 bg-red-400/10 px-3 py-1 mono text-[11px] uppercase tracking-[0.08em] text-red-200"
            }
          >
            {report.pass ? "8 / 8" : `${ASSEMBLY_RULES.length - failing} / ${ASSEMBLY_RULES.length}`}
          </span>
          <Link to={`/explorer/${device.id}`} className="btn btn-quiet btn-sm">
            Open model
          </Link>
        </div>
      </header>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="label-mono">
              <th className="pb-2 pr-4 font-normal">result</th>
              <th className="pb-2 pr-6 font-normal">rule</th>
              <th className="pb-2 pr-6 font-normal">tolerance</th>
              <th className="pb-2 font-normal">measurement</th>
            </tr>
          </thead>
          <tbody>
            {report.checks.map((check) => (
              <Row key={check.id} check={check} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 grid gap-6 border-t border-white/8 pt-6 md:grid-cols-3">
        {views.map((view) => (
          <DimensionDrawing key={view.id} view={view} />
        ))}
      </div>
    </section>
  );
}

export default function MouseAssembly() {
  const reports = useMemo(() => MICE.map((device) => reportFor(device)), []);
  const passing = reports.filter((report) => report.pass).length;

  return (
    <main className="shell py-14 md:py-20">
      <header className="max-w-2xl">
        <span className="label-mono">Assembly test · /debug/mouse-assembly</span>
        <h1 className="display-2 mt-5">Three mice, measured against the drawing.</h1>
        <p className="lead mt-5">
          Every mouse is assembled here at explode 0 and checked row by row: the shell against the size
          its config declares, every internal part against the cavity, the button plates against their
          slots, the wheel against the crown, the feet against the floor, the cord against the parts it
          joins, and the explosion against itself. Each row is a measurement, not a promise — the
          geometry underneath is the geometry the viewer draws.
        </p>
        <p className="mono mt-5 text-xs text-white/50">
          {passing} of {reports.length} mice pass all {ASSEMBLY_RULES.length} rows · same checks run from
          the command line by the assembly harness
        </p>
      </header>

      <div className="mt-12 flex flex-col gap-8">
        {MICE.map((device) => (
          <MouseReport key={device.id} device={device} />
        ))}
      </div>

      <footer className="mt-10 max-w-2xl border-t border-white/8 pt-6">
        <p className="body-quiet">
          A mouse is not finished until every row passes. The three drawings under each table are
          orthographic projections of the assembled model in millimetres: front and side look along the
          width, top looks down the height, and the dimensions are the model's own extents rather than a
          label applied over it.
        </p>
      </footer>
    </main>
  );
}
