import { useRef, useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router";
import { DEVICE_LIBRARY, type Part } from "@/lib/devices";
import { SceneViewer, type ViewMode } from "@/lib/scene-viewer";
import { EntigoLogo } from "@/components/EntigoLogo";

export default function Explorer() {
  const { deviceId } = useParams<{ deviceId: string }>();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<SceneViewer | null>(null);

  const [mode, setMode] = useState<ViewMode>("normal");
  const [explode, setExplode] = useState(0);
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [teardownActive, setTeardownActive] = useState(false);
  const [teardownIndex, setTeardownIndex] = useState(0);
  const [pathProgress, setPathProgress] = useState(0);

  const device = useCallback(
    () => DEVICE_LIBRARY.devices.find((d) => d.id === deviceId) ?? null,
    [deviceId],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const viewer = new SceneViewer({
      onResize: () => {},
      onContextLost: () => {},
    });
    viewer.mount(el);
    viewerRef.current = viewer;

    const dev = device();
    if (dev && !dev.comingSoon) {
      viewer.loadDevice(dev);
    }

    return () => {
      viewer.unmount();
      viewerRef.current = null;
    };
  }, [device]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const dev = device();
    if (!viewer || !dev || dev.comingSoon) return;
    viewer.loadDevice(dev);
    setExplode(0);
    setMode("normal");
    setSelectedPart(null);
    setTeardownActive(false);
    setTeardownIndex(0);
  }, [deviceId]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const dev = device();
    if (!viewer || !dev || dev.comingSoon) return;
    viewer.setExplodeFromValue(explode);
  }, [explode]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || !device()) return;
    viewer.setModeView(mode);
  }, [mode]);

  const orderedParts = (() => {
    const parts = device()?.parts ?? [];
    return parts.slice().sort((a, b) => a.teardownOrder - b.teardownOrder);
  })();

  const partsInExplodeOrder = [...orderedParts].sort(
    (a, b) =>
      Math.abs(a.position[1]) - Math.abs(b.position[1]) ||
      a.teardownOrder - b.teardownOrder,
  );

  const toggleMode = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const next = viewer.toggleModeView();
    if (next) setMode(next);
  };

  const handleTeardownForward = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.startTeardownForward();
    setTeardownActive(true);
    setTeardownIndex((i) => i + 1);
    setExplode(1);
  };

  const handleTeardownBackward = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.startTeardownBackward();
    setTeardownIndex((i) => Math.max(0, i - 1));
    if (teardownIndex <= 1) {
      setTeardownActive(false);
      setExplode(0);
    }
  };

  const handleStopTeardown = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.stopTeardown();
    setTeardownActive(false);
    setTeardownIndex(0);
    setExplode(0);
  };

  const handleSelectPart = (part: Part) => {
    setSelectedPart((prev) => (prev?.id === part.id ? null : part));
    const viewer = viewerRef.current;
    if (viewer) {
      viewer.setSelectedPartId(part.id);
      viewer.focusOnPart(part.id);
    }
  };

  const handleHoverPart = (part: Part | null) => {
    const viewer = viewerRef.current;
    if (viewer) {
      viewer.setHoverPartId(part?.id ?? null);
    }
  };

  const handleIsolate = (part: Part) => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.setSelectedPartId(part.id);
    viewer.setHoverPartId(null);
    viewer.focusOnPart(part.id);
    setSelectedPart(part);
    setMode("normal");
  };

  const isPartVisible = (part: Part) => {
    if (!teardownActive) return true;
    return device()?.parts.findIndex((p) => p.id === part.id) ?? 0 >= teardownIndex;
  };

  return (
    <div
      className="min-h-screen bg-background overflow-hidden"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <div ref={containerRef} className="fixed inset-0 z-0" aria-hidden />

      <header className="relative z-20 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-border/40">
        <div className="flex items-center gap-3">
          <EntigoLogo size={22} />
          <div className="flex flex-col">
            <span className="text-[0.62rem] mono uppercase tracking-[0.18em] text-foreground/60">
              Explorer
            </span>
            <span className="text-[0.7rem] text-foreground/40 mono tracking-wide truncate max-w-[160px] sm:max-w-none">
              {device()?.name ?? deviceId ?? "device"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ShareButton deviceId={deviceId ?? ""} />
        </div>
      </header>

      <div className="relative z-10 h-full">
        {/* Toolbar */}
        <div className="flex items-center gap-2 px-4 sm:px-6 py-3 border-b border-border/40 overflow-x-auto">
          <ModeGroup
            mode={mode}
            onToggle={toggleMode}
            onSetMode={(m) => {
              setMode(m);
              const v = viewerRef.current;
              if (v) v.setModeView(m);
            }}
          />
          <span className="w-px h-5 bg-border/60 mx-1" />
          <button
            className="panel rounded-md px-3 py-1.5 text-[0.62rem] mono uppercase tracking-wider touch-target"
            style={{
              background: "oklch(0.72 0.16 190 / 0.08)",
              border: "1px solid oklch(0.72 0.16 190 / 0.2)",
              color: "var(--entigo-accent)",
            }}
            onClick={() => {
              const v = viewerRef.current;
              if (!v) return;
              v.explodeTo(0);
              setExplode(0);
            }}
          >
            Reset
          </button>
          <TeardownControls
            active={teardownActive}
            index={teardownIndex}
            max={orderedParts.length}
            onForward={handleTeardownForward}
            onBackward={handleTeardownBackward}
            onStop={handleStopTeardown}
          />
        </div>

        {/* Main space */}
        <div className="flex flex-1 min-h-0">
          {/* 3D viewer column */}
          <div className="relative flex-1 min-w-0">
            <div
              className="absolute top-3 left-4 text-[0.58rem] mono uppercase tracking-widest text-foreground/40 z-10 pointer-events-none"
              style={{ letterSpacing: "0.16em" }}
            >
              Drag to orbit · Scroll to zoom
            </div>
          </div>

          {/* Side panel */}
          <aside className="w-[300px] shrink-0 border-l border-border/40 flex flex-col bg-background/50 overflow-hidden">
            <div className="flex flex-col gap-3 flex-1 min-h-0 overflow-hidden">
              <div className="panel rounded-lg px-4 py-3 shrink-0">
                <h2 className="text-[0.62rem] mono uppercase tracking-[0.18em] text-foreground/50">
                  Parts
                </h2>
                <span className="text-[0.6rem] mono tracking-wider text-foreground/40 mt-0.5">
                  {orderedParts.length} pieces · in teardown order
                </span>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain scroll-smooth">
                {orderedParts.map((part) => (
                  <PartRow
                    key={part.id}
                    part={part}
                    selected={selectedPart?.id === part.id}
                    hovered={false}
                    visible={isPartVisible(part)}
                    mode={mode}
                    onHover={(hovered) => {
                      if (hovered) {
                        handleHoverPart(part);
                      } else {
                        handleHoverPart(null);
                      }
                    }}
                    onClick={() => handleSelectPart(part)}
                    onIsolate={() => handleIsolate(part)}
                  />
                ))}
              </div>
            </div>
          </aside>
        </div>

        {/* Details panel */}
        {selectedPart && (
          <PartDetailsPanel
            part={selectedPart}
            deviceName={device()?.name ?? ""}
            onClose={() => {
              setSelectedPart(null);
              const v = viewerRef.current;
              if (v) {
                v.setSelectedPartId(null);
                v.setHoverPartId(null);
              }
            }}
            onIsolate={() => {
              handleIsolate(selectedPart);
            }}
          />
        )}

        {/* Explode slider */}
        {!teardownActive && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 w-[min(90vw,480px)]">
            <ExplodeSlider
              value={explode}
              onChange={(v) => {
                setExplode(v);
                const viewer = viewerRef.current;
                if (viewer) viewer.setExplodeFromValue(v);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ModeGroup({
  mode,
  onToggle,
  onSetMode,
}: {
  mode: ViewMode;
  onToggle: () => void;
  onSetMode: (m: ViewMode) => void;
}) {
  const items: { id: ViewMode; label: string }[] = [
    { id: "normal", label: "Normal" },
    { id: "xray", label: "X-ray" },
    { id: "hidden", label: "Hidden" },
  ];
  return (
    <div className="flex items-center gap-1">
      {items.map((item) => (
        <button
          key={item.id}
          className="panel rounded-md px-2.5 py-1.5 text-[0.62rem] mono uppercase tracking-wider touch-target"
          style={{
            background: mode === item.id
              ? "oklch(0.72 0.16 190 / 0.14)"
              : "oklch(0.2 0.004 -2 / 0.5)",
            border: `1px solid ${mode === item.id ? "oklch(0.72 0.16 190 / 0.4)" : "oklch(0.5 0.01 -2 / 0.4)"}`,
            color: mode === item.id
              ? "var(--entigo-accent-strong)"
              : "var(--muted-foreground)",
          }}
          onClick={() => onSetMode(item.id)}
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
          {item.label}
        </button>
      ))}
      <span className="w-px h-5 bg-border/60 mx-1" />
      <button
        className="panel rounded-md px-3 py-1.5 text-[0.62rem] mono uppercase tracking-wider touch-target"
        style={{
          background: "transparent",
          border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
          color: "var(--foreground)",
        }}
        onClick={onToggle}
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
        {mode === "normal" ? "X-ray" : mode === "xray" ? "Hidden" : "Normal"}
      </button>
    </div>
  );
}

function TeardownControls({
  active,
  index,
  max,
  onForward,
  onBackward,
  onStop,
}: {
  active: boolean;
  index: number;
  max: number;
  onForward: () => void;
  onBackward: () => void;
  onStop: () => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <button
        className="panel rounded-md px-2.5 py-1.5 text-[0.62rem] mono uppercase tracking-wider touch-target"
        style={{
          background: "transparent",
          border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
          color: active ? "var(--entigo-accent)" : "var(--foreground)",
        }}
        disabled={active && index >= max}
        onClick={onForward}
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
        Teardown
      </button>
      <span className="text-[0.6rem] mono tracking-wider text-foreground/50 mr-1">
        {active ? `${index} / ${max}` : "off"}
      </span>
      {active && (
        <button
          className="panel rounded-md px-2.5 py-1.5 text-[0.62rem] mono uppercase tracking-wider touch-target"
          style={{
            background: "oklch(0.72 0.16 190 / 0.08)",
            border: "1px solid oklch(0.72 0.16 190 / 0.2)",
            color: "var(--entigo-accent)",
          }}
          onClick={index > 0 ? onBackward : onStop}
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
          {index > 0 ? "Undo" : "Assemble"}
        </button>
      )}
      {active && (
        <button
          className="panel rounded-md px-2.5 py-1.5 text-[0.62rem] mono uppercase tracking-wider touch-target"
          style={{
            background: "transparent",
            border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
            color: "var(--foreground)",
          }}
          onClick={onStop}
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
          Stop
        </button>
      )}
    </div>
  );
}

function ShareButton({ deviceId }: { deviceId: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined"
    ? `${window.location.origin}${window.location.pathname}`
    : "";
  return (
    <button
      className="panel rounded-md px-2.5 py-1.5 text-[0.62rem] mono uppercase tracking-wider touch-target"
      style={{
        background: "transparent",
        border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
        color: "var(--foreground)",
      }}
      onClick={() => {
        if (!url) return;
        navigator.clipboard?.writeText(url).then(() => setCopied(true));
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
      {copied ? "Copied" : "Share"}
    </button>
  );
}

function PartRow({
  part,
  selected,
  hovered,
  visible,
  mode,
  onHover,
  onClick,
  onIsolate,
}: {
  part: Part;
  selected: boolean;
  hovered: boolean;
  visible: boolean;
  mode: ViewMode;
  onHover: (hovered: boolean) => void;
  onClick: () => void;
  onIsolate: () => void;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    // Focus management: clicking a row should move focus for keyboard users.
  }, [selected]);

  return (    <button
      ref={ref}
      className="panel rounded-md px-4 py-3 touch-target flex flex-col gap-1.5 transition-colors"
      style={{
        background: selected
          ? "oklch(0.72 0.16 190 / 0.1)"
          : hovered
          ? "oklch(0.24 0.005 -2 / 0.6)"
          : "oklch(0.18 0.004 -2 / 0.4)",
        border: `1px solid ${selected ? "oklch(0.72 0.16 190 / 0.4)" : "oklch(0.5 0.01 -2 / 0.4)"}`,
        opacity: visible ? 1 : 0.4,
      }}
      onClick={onClick}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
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
      aria-pressed={selected}
      aria-disabled={!visible}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[0.72rem] text-foreground/85 font-medium">
          {part.name}
        </span>
        <span className="mono text-[0.55rem] tracking-wider text-foreground/40">
          #{part.teardownOrder}
        </span>
      </div>
      <span className="text-[0.66rem] text-foreground/55 leading-relaxed line-clamp-2">
        {part.description}
      </span>
      {mode !== "normal" && (
        <span className="text-[0.55rem] mono uppercase tracking-wider text-foreground/40">
          {mode === "xray" ? "X-ray" : "Hidden"}
        </span>
      )}
    </button>
  );
}

function PartDetailsPanel({
  part,
  deviceName,
  onClose,
  onIsolate,
}: {
  part: Part;
  deviceName: string;
  onClose: () => void;
  onIsolate: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus();
  }, []);

  return (
    <div
      ref={ref}
      className="absolute right-0 top-0 bottom-0 w-[340px] shrink-0 border-l border-border/40 panel-strong overflow-y-auto overscroll-contain"
      style={{ zIndex: 20 }}
      tabIndex={-1}
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="label-mono">{deviceName} · part</span>
            <h3 className="text-[1.1rem] font-semibold text-foreground tracking-tight">
              {part.name}
            </h3>
            <span className="mono text-[0.6rem] tracking-wider text-foreground/40">
              id · {part.id}
            </span>
          </div>
          <button
            className="panel rounded-md px-2 py-1 text-[0.58rem] mono uppercase tracking-wider touch-target"
            style={{
              background: "transparent",
              border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
              color: "var(--foreground)",
            }}
            onClick={onClose}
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
            Close
          </button>
        </div>

        <p className="text-[0.85rem] text-foreground/80 leading-relaxed">
          {part.description}
        </p>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="label-mono mb-1 block">Material</span>
            <span className="text-[0.8rem] text-foreground/80">
              {part.material}
            </span>
          </div>
          <div>
            <span className="label-mono mb-1 block">Teardown #{part.teardownOrder}</span>
            <span className="text-[0.8rem] text-foreground/80">
              {part.teardownOrder === 0
                ? "Removed first"
                : part.teardownOrder === 12
                ? "Removed last"
                : `Step ${part.teardownOrder}`}
            </span>
          </div>
        </div>

        <div>
          <span className="label-mono mb-1 block">Connects to</span>
          <p className="text-[0.8rem] text-foreground/75 leading-relaxed">
            {part.connectsTo}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            className="panel rounded-md px-3 py-1.5 text-[0.62rem] mono uppercase tracking-wider touch-target flex-1"
            style={{
              background: "oklch(0.72 0.16 190 / 0.08)",
              border: "1px solid oklch(0.72 0.16 190 / 0.2)",
              color: "var(--entigo-accent)",
            }}
            onClick={onIsolate}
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
            Isolate
          </button>
          <button
            className="panel rounded-md px-3 py-1.5 text-[0.62rem] mono uppercase tracking-wider touch-target"
            style={{
              background: "transparent",
              border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
              color: "var(--foreground)",
            }}
            onClick={onClose}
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
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}

function ExplodeSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [pointerActive, setPointerActive] = useState(false);
  const [lastVelocity, setLastVelocity] = useState(0);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const updateFromPointer = useCallback(
    (clientX: number) => {
      const trackEl = trackRef.current;
      if (!trackEl) return;
      const rect = trackEl.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const v = x / rect.width;
      onChange(v);
    },
    [onChange],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      setPointerActive(true);
      setLastVelocity(0);
      updateFromPointer(e.clientX);
    },
    [updateFromPointer],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!pointerActive) return;
      updateFromPointer(e.clientX);
      setLastVelocity(e.movementX);
    },
    [pointerActive, updateFromPointer],
  );

  const onPointerUp = useCallback(() => {
    if (!pointerActive) return;
    setPointerActive(false);
    if (!reduced && Math.abs(lastVelocity) > 2) {
      // Rubber-band past the edge a little, then let the spring settle.
      const next = value + Math.sign(lastVelocity) * 0.06;
      onChange(Math.max(0, Math.min(1, next)));
    }
  }, [pointerActive, lastVelocity, value, onChange, reduced]);

  // Safe pointer events — only attach listeners when the browser supports
  // pointer capture on the track element (avoids a TS truthiness rule).
  const hasTrack = Boolean(trackRef.current);

  return (
    <div
      ref={trackRef}
      className="panel rounded-full px-2 py-1 flex items-center gap-3"
      style={{
        background: "oklch(0.2 0.004 -2 / 0.6)",
        border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
        padding: "0.4rem 0.6rem",
      }}
      {...(emitPointerEvents
        ? { onPointerDown, onPointerMove, onPointerUp }
        : {})}
    >
      <span className="text-[0.55rem] mono uppercase tracking-wider text-foreground/40 shrink-0 w-8 text-right">
        Assembled
      </span>
      <div
        className="relative flex-1 h-1 rounded-full bg-foreground/10 overflow-hidden"
        style={{ touchAction: "none" }}
      >
        <div
          className="absolute top-0 left-0 h-full rounded-full bg-[var(--entigo-accent)]"
          style={{ width: `${value * 100}%` }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[var(--entigo-accent-strong)] shadow-[0_0_0_1px_oklch(0.85_0.18_190_/_0.3)]"
          style={{
            left: `calc(${value * 100}% - 6px)`,
            touchAction: "none",
            cursor: "grab",
            transition: reduced ? "none" : "transform 0.05s linear",
          }}
        />
      </div>
      <span className="text-[0.55rem] mono uppercase tracking-wider text-foreground/40 shrink-0 w-8">
        Exploded
      </span>
    </div>
  );
}
