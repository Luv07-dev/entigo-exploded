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

/**
 * A picker that opens where it is, not where the operating system feels like.
 *
 * A native `<select>` renders its list in a browser popup that can land on the
 * other side of the viewport, over the wrong control and with none of the
 * site's type or colour. This is a plain listbox, anchored under its own
 * button, so the choice is always made in the place the eye is already
 * looking — and it keeps the dimensions of each candidate visible while the
 * list is open, which is most of the reason to open it at all.
 */
function Picker({
  label,
  device,
  onChange,
}: {
  label: string;
  device: Device;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const optionId = (index: number) => `bench-${label}-option-${index}`;

  const openList = () => {
    setActive(Math.max(0, BENCH.findIndex((item) => item.id === device.id)));
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };

  const commit = (index: number) => {
    const next = BENCH[index];
    if (!next) return;
    onChange(next.id);
    close();
  };

  // A click anywhere else, or a tap on the page behind, puts the list away.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Keep the highlighted row visible inside a list that has to scroll.
  useEffect(() => {
    if (!open) return;
    const rows = listRef.current?.querySelectorAll<HTMLElement>('[role="option"]');
    rows?.[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openList();
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index + 1) % BENCH.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index - 1 + BENCH.length) % BENCH.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(BENCH.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      commit(active);
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `bench-${label}-list` : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        aria-label={`Drive ${label}: ${device.name}`}
        className="card flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors hover:border-white/20"
        style={open ? { borderColor: "var(--hairline-strong)" } : undefined}
      >
        <span className="label-mono shrink-0" style={{ color: "var(--text-tertiary)" }}>
          {label}
        </span>
        <span className="mono min-w-0 flex-1 truncate text-[12px] text-white">
          {device.name}
        </span>
        <span className="mono hidden shrink-0 text-[10px] tnum md:block" style={{ color: "var(--text-tertiary)" }}>
          {device.envelope[0]} × {device.envelope[2]} × {device.envelope[1]} mm
        </span>
        <svg
          aria-hidden
          viewBox="0 0 10 10"
          width="9"
          height="9"
          className="shrink-0 transition-transform duration-200"
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            color: open ? "#fff" : "var(--text-tertiary)",
          }}
        >
          <path d="M1 3.5 5 7.5 9 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </button>

      {open && (
        <ul
          ref={listRef}
          id={`bench-${label}-list`}
          role="listbox"
          aria-label={`Drives for ${label}`}
          tabIndex={-1}
          className="absolute inset-x-0 top-full z-40 mt-2 max-h-[min(21rem,52vh)] overflow-y-auto rounded-lg p-1 shadow-2xl"
          style={{
            border: "1px solid var(--hairline-strong)",
            background: "#080808",
            boxShadow: "0 24px 60px rgba(0,0,0,0.85)",
          }}
        >
          {BENCH.map((item, index) => {
            const selected = item.id === device.id;
            const highlighted = index === active;
            return (
              <li key={item.id} role="none">
                <button
                  type="button"
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  tabIndex={-1}
                  onPointerEnter={() => setActive(index)}
                  onClick={() => commit(index)}
                  className="mono flex w-full cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-left text-[12px] transition-colors"
                  style={{
                    background: highlighted ? "var(--accent-live-soft)" : "transparent",
                    color: selected || highlighted ? "#ffffff" : "#b9b9b9",
                  }}
                >
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors"
                    style={{ background: selected ? "var(--accent-live)" : "transparent" }}
                  />
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  <span className="shrink-0 text-[10px] tnum" style={{ color: "var(--text-tertiary)" }}>
                    {item.envelope[0]} mm
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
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
            same moment. As they open, the two drives part into separate lanes —
            A above, B below — so no part of one ends up in the other's air. It is
            the fastest way to see what 14 mm of body length, a sled instead of a
            cap, or a second connector actually buys.
          </p>
        </div>
      </section>

      <section className="shell pb-16">
        <div className="grid gap-3 md:grid-cols-2">
          <Picker label="A" device={a} onChange={(id) => choose("a", id)} />
          <Picker label="B" device={b} onChange={(id) => choose("b", id)} />
        </div>

        {/*
          * `data-lenis-prevent-wheel` keeps the page's smooth-scroll driver out
          * of this box: without it, a wheel over the bench both zoomed the
          * drives and scrolled the page underneath them, so a zoom ended with
          * the whole section moving out from under the cursor.
          */}
        <div
          data-lenis-prevent-wheel
          className="relative mt-4 h-[48svh] min-h-[300px] overflow-hidden rounded-xl sm:h-[54vh] sm:min-h-[360px]"
          style={{ border: "1px solid var(--hairline)", background: "#050505" }}
        >
          <CompareStage a={a} b={b} explode={explodeRef} />
          {explode > 0.03 && !same && (
            <div
              className="pointer-events-none absolute left-3 top-3 z-20"
              role="status"
            >
              <span
                className="mono rounded-full bg-black/70 px-2.5 py-1 text-[10px] uppercase tracking-widest"
                style={{ color: "var(--text-tertiary)" }}
              >
                <span style={{ color: "#fff" }}>A</span> above ·{" "}
                <span style={{ color: "#fff" }}>B</span> below
              </span>
            </div>
          )}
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
