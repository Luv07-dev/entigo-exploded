import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CompareStage } from "@/three/CompareStage";
import { DEVICE_LIBRARY, type Device } from "@/lib/devices";
import { clamp01 } from "@/lib/motion";

/** The drives that can stand on the bench: finished pendrives only. */
const BENCH = DEVICE_LIBRARY.devices.filter(
  (device) => device.status === "live" && device.category === "pendrive",
);

/** A first comparison worth looking at: a push-slide against a capped drive. */
const DEFAULT_A = BENCH.find((device) => device.id === "slide-retract-64") ?? BENCH[0];
const DEFAULT_B =
  BENCH.find((device) => device.id === "exodia-32") ?? BENCH[1] ?? BENCH[0];

function pick(id: string | null, fallback: Device): Device {
  return BENCH.find((device) => device.id === id) ?? fallback;
}

function Picker({
  label,
  device,
  onChange,
}: {
  label: string;
  device: Device;
  onChange: (id: string) => void;
}) {
  return (
    <label className="card flex items-center gap-3 px-3 py-2.5">
      <span className="label-mono shrink-0" style={{ color: "var(--text-tertiary)" }}>
        {label}
      </span>
      <select
        value={device.id}
        onChange={(event) => onChange(event.target.value)}
        aria-label={`Drive ${label}`}
        className="mono min-w-0 flex-1 cursor-pointer appearance-none bg-transparent text-[12px] text-white outline-none"
      >
        {BENCH.map((item) => (
          <option key={item.id} value={item.id} className="bg-black">
            {item.name}
          </option>
        ))}
      </select>
      <span aria-hidden className="mono shrink-0 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
        ▾
      </span>
      <span className="mono hidden shrink-0 text-[10px] tnum sm:block" style={{ color: "var(--text-tertiary)" }}>
        {device.envelope[0]} × {device.envelope[2]} × {device.envelope[1]} mm
      </span>
    </label>
  );
}

function SpecLine({ device }: { device: Device }) {
  const value = (label: string) =>
    device.specs.find((spec) => spec.label === label)?.value ?? "—";
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
      {[
        ["capacity", value("capacity")],
        ["parts", value("parts")],
        ["board", value("board")],
        ["flash", value("flash")],
      ].map(([label, text]) => (
        <div key={label}>
          <dt className="label-mono" style={{ color: "var(--text-tertiary)" }}>
            {label}
          </dt>
          <dd className="mono mt-0.5 text-[11px] text-white">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Two drives, one bench.
 *
 * The comparison is honest because both sides are the same model at the same
 * scale: the dimensions on screen are the modelled dimensions, and the one
 * explosion value is shared, so the same part comes off both drives at the same
 * moment. Everything else on the page is a link into each drive's own explorer,
 * where the detail actually lives.
 */
export default function Compare() {
  const [searchParams, setSearchParams] = useSearchParams();
  const a = pick(searchParams.get("a"), DEFAULT_A);
  const b = pick(searchParams.get("b"), DEFAULT_B);

  const [explode, setExplode] = useState(0);
  const explodeRef = useRef(0);

  const setExplodeValue = (value: number) => {
    const next = clamp01(value);
    explodeRef.current = next;
    setExplode(next);
  };

  // Deep links win, so a comparison can be sent to someone else.
  const choose = (side: "a" | "b", id: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(side, id);
    setSearchParams(next, { replace: true });
  };

  const same = a.id === b.id;
  const lengthGap = Math.abs(a.envelope[0] - b.envelope[0]);
  const longest = useMemo(
    () => (a.envelope[0] >= b.envelope[0] ? a : b),
    [a, b],
  );

  useEffect(() => {
    setExplodeValue(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.id, b.id]);

  return (
    <main className="relative">
      <section className="relative">
        <div aria-hidden className="rule-fade" style={{ top: "auto", bottom: 0 }} />
        <div className="shell py-12 md:py-16">
          <span className="label-mono">Compare bench</span>
          <h1 className="display-2 headline-fade mt-4">
            Two drives.
            <br />
            One bench.
          </h1>
          <p className="lead mt-5 max-w-2xl">
            Both models are drawn at the same scale, from the same part data, and
            share one explosion: whatever comes off one comes off the other at the
            same moment. It is the fastest way to see what 14 mm of body length, a
            sled instead of a cap, or a second connector actually buys.
          </p>
        </div>
      </section>

      <section className="shell pb-16">
        <div className="grid gap-3 md:grid-cols-2">
          <Picker label="A" device={a} onChange={(id) => choose("a", id)} />
          <Picker label="B" device={b} onChange={(id) => choose("b", id)} />
        </div>

        <div
          className="relative mt-4 h-[54vh] min-h-[360px] overflow-hidden rounded-xl"
          style={{ border: "1px solid var(--hairline)", background: "#050505" }}
        >
          <CompareStage a={a} b={b} explode={explodeRef} />
          {same && (
            <div
              className="pointer-events-none absolute inset-x-0 top-3 z-20 text-center"
              role="status"
            >
              <span className="mono rounded-full bg-black/70 px-3 py-1 text-[10px] uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
                Same drive on both sides — pick another
              </span>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <label className="flex flex-1 items-center gap-3">
            <span className="label-mono shrink-0" style={{ color: "var(--text-secondary)" }}>
              Explode
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(explode * 100)}
              onChange={(event) => setExplodeValue(Number(event.target.value) / 100)}
              className="h-1 w-full max-w-md cursor-pointer accent-white"
              aria-label="Explode both drives"
            />
            <span className="mono tnum w-9 shrink-0 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
              {String(Math.round(explode * 100)).padStart(2, "0")}%
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setExplodeValue(explode > 0.5 ? 0 : 1)}
              className="btn btn-ghost btn-sm"
            >
              {explode > 0.5 ? "Assemble both" : "Explode both"}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                next.set("a", b.id);
                next.set("b", a.id);
                setSearchParams(next, { replace: true });
              }}
              className="btn btn-ghost btn-sm"
            >
              Swap
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {[a, b].map((device, index) => (
            <article key={`${device.id}-${index}`} className="card p-5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                  {index === 0 ? "A" : "B"} · {device.category}
                </span>
                {lengthGap >= 0.5 && longest.id === device.id && (
                  <span className="mono text-[10px] uppercase tracking-wider" style={{ color: "var(--accent-live)" }}>
                    Longer by {lengthGap} mm
                  </span>
                )}
              </div>
              <h2 className="mt-2 text-lg text-white">{device.name}</h2>
              <p className="body-quiet mt-2 text-sm">{device.tagline}</p>
              <div className="mt-4">
                <SpecLine device={device} />
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to={`/explorer/${device.id}`} className="btn btn-primary btn-sm">
                  Open it
                </Link>
                <Link to={`/compare?a=${device.id}&b=${(index === 0 ? b : a).id}`} className="btn btn-ghost btn-sm">
                  Compare it with {(index === 0 ? b : a).name}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
