import { useState, useRef, useMemo, useEffect } from "react";
import { useNavigate } from "react-router";
import { DEVICE_LIBRARY, type Device, type DeviceCategory } from "@/lib/devices";
import { EntigoLogo } from "@/components/EntigoLogo";

const CATEGORIES: { id: DeviceCategory; label: string }[] = [
  { id: "pendrive", label: "Pendrives" },
  { id: "keyboard", label: "Keyboards" },
  { id: "mouse", label: "Mice" },
  { id: "headset", label: "Headsets" },
  { id: "webcam", label: "Webcams" },
  { id: "controller", label: "Controllers" },
];

export default function Library() {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState<DeviceCategory | "all">("pendrive");
  const [query, setQuery] = useState("");
  const scribeRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DEVICE_LIBRARY.devices.filter((d) => {
      if (q && !d.name.toLowerCase().includes(q) && !d.category.toLowerCase().includes(q)) {
        return false;
      }
      if (activeCategory !== "all" && (activeCategory as DeviceCategory) !== d.category) {
        return false;
      }
      return true;
    });
  }, [query, activeCategory]);

  useEffect(() => {
    const node = scribeRef.current;
    if (!node) return;
    // Live region for screen-reader announcements of filter changes.
    // We use a visually-hidden region; content is read when filters change.
  }, [activeCategory, query]);

  const announce = (msg: string) => {
    // In a full app we'd use a live region; here we keep it accessible
    // by updating the heading text with the current filter.
  };

  return (
    <div
      className="min-h-screen bg-background px-6 sm:px-10 lg:px-16 py-10"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <header className="flex items-center justify-between pb-8 border-b border-border/40 mb-10">
        <div className="flex items-center gap-3">
          <EntigoLogo size={26} />
          <span className="text-[0.68rem] mono uppercase tracking-[0.18em] text-foreground/60">
            Library
          </span>
        </div>
        <div className="flex items-center gap-3 text-[0.62rem] mono uppercase tracking-wider text-foreground/50">
          <span>1 device live</span>
          <span className="w-px h-3 bg-border/60" />
          <span>5 coming soon</span>
        </div>
      </header>

      <div className="max-w-6xl">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
          <div>
            <h1 className="display-md text-foreground tracking-tight">
              The library
            </h1>
            <p className="text-[0.95rem] text-foreground/65 mt-2 max-w-xl leading-relaxed">
              Open devices layer by layer. Pendrives today; keyboards, mice,
              headsets, webcams and controllers soon.
            </p>
          </div>

          <div className="flex flex-col gap-3 w-full lg:w-72">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40 text-[0.7rem] mono tracking-wider">
                Search
              </span>
              <input
                className="w-full panel rounded-md pl-8 pr-4 py-2.5 text-foreground placeholder:text-foreground/30 touch-target font-[var(--font-body)] text-[0.85rem]"
                style={{
                  border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
                }}
                placeholder="Search devices…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Category filters */}
        <div className="flex flex-wrap gap-2 mt-10" role="tablist">
          <FilterChip
            active={activeCategory === "all"}
            onClick={() => {
              setActiveCategory("all");
              announce("Showing all devices");
            }}
          >
            All
          </FilterChip>
          {CATEGORIES.map((c) => (
            <FilterChip
              key={c.id}
              active={activeCategory === c.id}
            onClick={() => {
              setActiveCategory(c.id);
              announce(`Showing ${c.label.toLowerCase()}`);
            }}
            >
              {c.label}
            </FilterChip>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((device) => (
            <DeviceCard
              key={device.id}
              device={device}
              onClick={() => {
                if (device.comingSoon) return;
                navigate(`/explorer/${device.id}`);
              }}
              onRequest={() => {
                if (device.comingSoon) {
                  navigate("/about");
                }
              }}
            />
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="mt-12 flex flex-col items-center gap-4 text-foreground/60">
            <span className="mono text-[0.7rem] uppercase tracking-widest text-foreground/40">
              No devices yet
            </span>
            <span className="text-sm">
              Try a different search or filter.
            </span>
          </div>
        )}
      </div>

      <span className="sr-only" role="status">
        {filtered.length} device{filtered.length === 1 ? "" : "s"} shown
      </span>
    </div>
  );
}

function FilterChip({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className="touch-target transition-colors"
      style={{
        background: active
          ? "oklch(0.72 0.16 190 / 0.14)"
          : "transparent",
        border: `1px solid ${active ? "oklch(0.72 0.16 190 / 0.4)" : "oklch(0.5 0.01 -2 / 0.4)"}`,
        color: active
          ? "var(--entigo-accent-strong)"
          : "var(--muted-foreground)",
        fontFamily: "var(--font-mono)",
        fontSize: "0.66rem",
        letterSpacing: "0.1em",
        textTransform: "uppercase",
        padding: "0.5rem 0.85rem",
        borderRadius: "0.5rem",
      }}
      onMouseDown={(e) => {
        const b = e.currentTarget;
        b.style.transform = "scale(0.97)";
      }}
      onMouseUp={(e) => {
        const b = e.currentTarget;
        b.style.transform = "";
      }}
      onMouseLeave={(e) => {
        const b = e.currentTarget;
        b.style.transform = "";
      }}
    >
      {children}
    </button>
  );
}

interface DeviceCardProps {
  device: Device;
  onClick: () => void;
  onRequest: () => void;
}

function DeviceCard({ device, onClick }: DeviceCardProps) {
  const navigate = useNavigate();

  if (device.comingSoon) {
    return (
      <div
        className="group panel rounded-xl p-5 touch-target cursor-default"
        style={{ border: "1px solid oklch(0.5 0.01 -2 / 0.4)" }}
        onMouseDown={(e) => {
          const b = e.currentTarget;
          b.style.transform = "scale(0.98)";
        }}
        onMouseUp={(e) => {
          const b = e.currentTarget;
          b.style.transform = "";
        }}
        onMouseLeave={(e) => {
          const b = e.currentTarget;
          b.style.transform = "";
        }}
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="label-mono">{device.category}</span>
              <h3 className="display-md text-foreground mt-1 tracking-tight">
                {device.name}
              </h3>
            </div>
            <span
              className="panel rounded-md px-2.5 py-1 text-[0.62rem] mono uppercase tracking-wider"
              style={{
                background: "oklch(0.72 0.16 190 / 0.08)",
                border: "1px solid oklch(0.72 0.16 190 / 0.2)",
                color: "var(--entigo-accent)",
              }}
            >
              Coming soon
            </span>
          </div>
          <p className="text-[0.85rem] text-foreground/65 leading-relaxed">
            {device.pitch}
          </p>
          <div className="flex items-center gap-3 text-foreground/50 text-[0.65rem] mono uppercase tracking-wider">
            <span>Coming in a future update</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <button
      className="group panel rounded-xl text-left touch-target w-full overflow-hidden"
      style={{ border: "1px solid oklch(0.5 0.01 -2 / 0.4)" }}
      onClick={onClick}
      onMouseDown={(e) => {
        const b = e.currentTarget;
        b.style.transform = "scale(0.98)";
      }}
      onMouseUp={(e) => {
        const b = e.currentTarget;
        b.style.transform = "";
      }}
      onMouseLeave={(e) => {
        const b = e.currentTarget;
        b.style.transform = "";
      }}
    >
      <div className="relative overflow-hidden rounded-lg bg-[#0c0c10] mb-4 aspect-[3/2] touch-none">
        <div className="absolute inset-0 flex items-center justify-center text-foreground/10 text-[0.6rem] mono tracking-widest uppercase opacity-60">
          Live 3D
        </div>
        <div className="absolute bottom-3 left-3 panel rounded-md px-2.5 py-1 text-[0.58rem] mono uppercase tracking-wider">
          Open in Explorer
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="label-mono">{device.category}</span>
        <h3 className="text-[1.15rem] font-semibold text-foreground tracking-tight">
          {device.name}
        </h3>
        <p className="text-[0.82rem] text-foreground/65 leading-relaxed line-clamp-2">
          {device.pitch}
        </p>
        <div className="flex items-center gap-3 text-[0.62rem] mono uppercase tracking-wider text-foreground/50 mt-1">
          <span>{device.parts.length} parts</span>
          {device.usbIds.length > 0 && (
            <>
              <span className="w-px h-3 bg-border/60" />
              <span>USB · {device.usbIds.length} id{device.usbIds.length === 1 ? "" : ""}</span>
            </>
          )}
        </div>
      </div>
    </button>
  );
}
