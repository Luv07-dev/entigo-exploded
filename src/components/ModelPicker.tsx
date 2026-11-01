import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { useNavigate } from "react-router";
import { DeviceModel } from "@/three/DeviceModel";
import { ViewerCanvas } from "@/three/ViewerCanvas";
import { FRAMING, HOME_DIRECTION, deviceFraming, fitDistance } from "@/three/framing";
import { getLiveDevices, type Device } from "@/lib/devices";
import { SPRING, useReducedMotion } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  Options                                                                   */
/* -------------------------------------------------------------------------- */

interface PickerOption {
  id: string;
  label: string;
  /** Mono line shown under the label, e.g. an identifier pair. */
  meta?: string;
  /** Chip shown after the label, e.g. a capacity. */
  chip?: string;
}

interface PickerGroup {
  label: string;
  options: PickerOption[];
}

function capacityOf(device: Device): string | undefined {
  return device.specs.find((spec) => spec.label === "capacity")?.value;
}

function identifierOf(device: Device): string | undefined {
  const id = device.usbIds[0];
  return id ? `0x${id.vendorId}:0x${id.productId}` : undefined;
}

function makerOf(device: Device): string {
  return device.name.split(" ")[0] ?? device.name;
}

function liveDrives(): Device[] {
  return getLiveDevices().filter((device) => device.category === "pendrive");
}

/** The mice are picked by design, not by capacity: they have no capacity. */
function liveMice(): Device[] {
  return getLiveDevices().filter((device) => device.category === "mouse");
}

/**
 * Three headers, one list of models: the drives by design, the drives by
 * capacity (which is how people go looking for one), and the mice, which are
 * picked by design because a mouse has no capacity to sort by.
 */
function buildGroups(): PickerGroup[] {
  const drives = liveDrives();
  const byDesign: PickerOption[] = drives.map((device) => ({
    id: device.id,
    label: device.name,
    meta: identifierOf(device),
    chip: capacityOf(device),
  }));
  const byCapacity = [...drives]
    .sort(
      (a, b) =>
        parseInt(capacityOf(a) ?? "0", 10) - parseInt(capacityOf(b) ?? "0", 10),
    )
    .map((device) => ({
      id: device.id,
      label: `${capacityOf(device) ?? "?"} flash drive`,
      meta: makerOf(device),
    }));
  const mice: PickerOption[] = liveMice().map((device) => ({
    id: device.id,
    label: device.name,
    meta: device.specs.find((spec) => spec.label === "connection")?.value,
    chip: "mouse",
  }));

  return [
    { label: "Typical designs", options: byDesign },
    { label: "Mice", options: mice },
    { label: "By capacity", options: byCapacity },
  ];
}

/* -------------------------------------------------------------------------- */
/*  The listbox                                                               */
/* -------------------------------------------------------------------------- */

const OPEN_SPRING = { type: "spring" as const, stiffness: 320, damping: 28 };
const PILL_SPRING = { type: "spring" as const, stiffness: 480, damping: 38 };
const CLOSE_TRANSITION = { duration: 0.14, ease: [0.4, 0, 1, 1] as const };
const STAGGER = 0.018;
const TYPEAHEAD_WINDOW = 500;

export function ModelPicker() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  const groups = useMemo(buildGroups, []);
  const flat = useMemo(
    () => groups.flatMap((group) => group.options),
    [groups],
  );

  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);
  /**
   * Set when a row is chosen and cleared when the preview's layout animation
   * has finished. While it holds the chosen id, the row keeps lending its name
   * to the shared layout id, so motion can carry the name across rather than
   * cross-fade two separate texts.
   */
  const [transferRow, setTransferRow] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [typeahead, setTypeahead] = useState("");

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const typeaheadTimer = useRef<number | undefined>(undefined);
  const transferTimer = useRef<number | undefined>(undefined);

  const selectedDevice = useMemo(
    () =>
      selection
        ? getLiveDevices().find((device) => device.id === selection) ?? null
        : null,
    [selection],
  );

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setActiveIndex(-1);
    setTypeahead("");
    if (refocus) triggerRef.current?.focus();
  }, []);

  // Close on any press outside the picker.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, close]);

  // If the shared-layout handoff never completes (reduced motion, unmount),
  // fall back to clearing it so the row stops holding the layout id.
  useEffect(() => {
    if (!transferRow) return;
    window.clearTimeout(transferTimer.current);
    transferTimer.current = window.setTimeout(() => setTransferRow(null), 700);
    return () => window.clearTimeout(transferTimer.current);
  }, [transferRow]);

  const openPanel = useCallback(() => {
    setOpen(true);
    const at = selection ? flat.findIndex((option) => option.id === selection) : -1;
    setActiveIndex(at >= 0 ? at : 0);
  }, [flat, selection]);

  const choose = useCallback((id: string) => {
    setTransferRow(id);
    setSelection(id);
    setOpen(false);
    setActiveIndex(-1);
    triggerRef.current?.focus();
  }, []);

  const stepTo = useCallback(
    (next: number) => {
      if (flat.length === 0) return;
      setActiveIndex((next + flat.length) % flat.length);
    },
    [flat.length],
  );

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    listRef.current
      ?.querySelector(`#picker-option-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (!open) {
        if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
          event.preventDefault();
          openPanel();
        }
        return;
      }
      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          stepTo(activeIndex + 1);
          return;
        case "ArrowUp":
          event.preventDefault();
          stepTo(activeIndex - 1);
          return;
        case "Home":
          event.preventDefault();
          stepTo(0);
          return;
        case "End":
          event.preventDefault();
          stepTo(flat.length - 1);
          return;
        case "Enter":
          event.preventDefault();
          if (activeIndex >= 0) choose(flat[activeIndex].id);
          return;
        case "Escape":
          event.preventDefault();
          close();
          return;
        case "Tab":
          close(false);
          return;
        default: {
          // Typeahead: printable characters accumulate for half a second and
          // jump to the first label that starts with them.
          if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return;
          const next = (typeahead + event.key).toLowerCase();
          window.clearTimeout(typeaheadTimer.current);
          typeaheadTimer.current = window.setTimeout(() => setTypeahead(""), TYPEAHEAD_WINDOW);
          setTypeahead(next);
          const at = flat.findIndex((option) => option.label.toLowerCase().startsWith(next));
          if (at >= 0) setActiveIndex(at);
        }
      }
    },
    [open, activeIndex, flat, typeahead, stepTo, choose, close, openPanel],
  );

  let staggerIndex = 0;

  return (
    <div className="flex flex-col gap-3" ref={rootRef} onKeyDown={onKeyDown}>
      <span className="label-mono" id="picker-label">
        Pick your model
      </span>

      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby="picker-label"
          onClick={() => (open ? close() : openPanel())}
          className="flex w-full items-center justify-between gap-3 rounded-lg bg-black px-3 py-2.5 text-left text-xs text-white"
          style={{ border: "1px solid var(--hairline-strong)" }}
        >
          <span style={{ color: selectedDevice ? "#fff" : "var(--text-tertiary)" }}>
            {selectedDevice ? selectedDevice.name : "Choose a model…"}
          </span>
          <motion.span
            animate={{ rotate: open ? 180 : 0 }}
            transition={reduced ? { duration: 0 } : SPRING.ui}
            className="mono text-[10px]"
            style={{ color: "var(--text-tertiary)" }}
            aria-hidden
          >
            ▼
          </motion.span>
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              role="listbox"
              aria-labelledby="picker-label"
              aria-activedescendant={activeIndex >= 0 ? `picker-option-${activeIndex}` : undefined}
              ref={listRef}
              initial={{ opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 4, transition: CLOSE_TRANSITION }}
              transition={reduced ? { duration: 0.12 } : OPEN_SPRING}
              style={{ transformOrigin: "top center" }}
              className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-[320px] overflow-y-auto rounded-lg bg-black/95"
              tabIndex={-1}
            >
              {groups.map((group) => (
                <div key={group.label} className="relative">
                  <div className="sticky top-0 z-10 bg-black/95 px-3 pb-1.5 pt-3">
                    <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                      {group.label}
                    </span>
                  </div>

                  {group.options.map((option) => {
                    const index = staggerIndex++;
                    const highlighted = index === activeIndex;
                    const isSelected = option.id === selection;
                    return (
                      <div
                        key={`${group.label}-${option.id}`}
                        id={`picker-option-${index}`}
                        role="option"
                        aria-selected={isSelected}
                        className="relative px-1.5 py-0.5"
                        onPointerEnter={(event: ReactPointerEvent<HTMLDivElement>) => {
                          // Only a real pointer should move the highlight; the
                          // events a scroll synthesis fires must not.
                          if (event.nativeEvent.pointerType === "mouse") setActiveIndex(index);
                        }}
                        onClick={() => choose(option.id)}
                      >
                        {highlighted && (
                          <motion.span
                            layoutId={reduced ? undefined : "picker-highlight"}
                            className="pointer-events-none absolute inset-0 rounded-md"
                            style={{ background: "rgba(255,255,255,0.08)" }}
                            transition={PILL_SPRING}
                          />
                        )}

                        <motion.div
                          initial={reduced ? undefined : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            delay: reduced ? 0 : Math.min(index, 12) * STAGGER,
                            ...SPRING.ui,
                          }}
                          className="relative flex items-center justify-between gap-3 rounded-md px-2 py-2"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            {isSelected && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" aria-hidden />
                            )}
                            {transferRow === option.id ? (
                              <motion.span
                                layoutId="chosen-model-name"
                                className="truncate text-sm font-medium tracking-tight text-white"
                                transition={OPEN_SPRING}
                              >
                                {option.label}
                              </motion.span>
                            ) : (
                              <span className="truncate text-sm font-medium tracking-tight text-white">
                                {option.label}
                              </span>
                            )}
                          </span>

                          <span className="flex shrink-0 items-center gap-2">
                            {option.meta && (
                              <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                                {option.meta}
                              </span>
                            )}
                            {option.chip && <span className="code-chip">{option.chip}</span>}
                          </span>
                        </motion.div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Preview: the chosen name lands here, and the device assembles. */}
      <AnimatePresence initial={false}>
        {selectedDevice && selection && (
          <motion.div
            key={selection}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: CLOSE_TRANSITION }}
            transition={reduced ? { duration: 0.12 } : SPRING.ui}
            className="card overflow-hidden"
          >
            <div className="grid grid-cols-1 items-stretch sm:grid-cols-[1fr_150px] md:grid-cols-[1fr_190px]">
              <div className="flex flex-col justify-center p-4">
                <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                  Preview
                </span>
                <div className="mt-2 min-h-[28px]">
                  {transferRow === selection && !reduced ? (
                    <motion.h3
                      layoutId="chosen-model-name"
                      className="display-3"
                      transition={OPEN_SPRING}
                      onLayoutAnimationComplete={() => setTransferRow(null)}
                    >
                      {selectedDevice.name}
                    </motion.h3>
                  ) : (
                    <motion.h3
                      initial={reduced ? undefined : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={SPRING.ui}
                      className="display-3"
                    >
                      {selectedDevice.name}
                    </motion.h3>
                  )}
                </div>
                <p className="body-quiet mt-2 line-clamp-2 text-xs">{selectedDevice.description}</p>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: reduced ? 0 : 0.18, duration: 0.25 }}
                  className="mt-4"
                >
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate(`/explorer/${selection}`)}
                  >
                    Open the exploded model
                  </button>
                </motion.div>
              </div>

              <div className="relative border-t border-[var(--hairline)] sm:border-l sm:border-t-0">
                <ModelPreviewStage key={selection} device={selectedDevice} reduced={reduced} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Assembling preview                                                        */
/* -------------------------------------------------------------------------- */

/**
 * A small stage where the chosen device puts itself together. The explosion
 * starts fully open and the model's own spring walks it home, so the parts
 * cascade in outermost-last — the teardown, run backwards.
 */
function ModelPreviewStage({ device, reduced }: { device: Device; reduced: boolean }) {
  const explode = useRef({ current: reduced ? 0 : 1 });

  useEffect(() => {
    if (reduced) {
      explode.current.current = 0;
      return;
    }
    explode.current.current = 1;
    const frame = requestAnimationFrame(() => {
      explode.current.current = 0;
    });
    return () => cancelAnimationFrame(frame);
  }, [device.id, reduced]);

  const framing = deviceFraming(device);
  const distance = fitDistance(framing.assembled, FRAMING.card.fov, 1.1, 1.15);
  const start = HOME_DIRECTION.clone().multiplyScalar(distance);

  return (
    <ViewerCanvas
      className="canvas-passive canvas-frame canvas-frame-plain h-[190px] w-full"
      ground={false}
      cameraPosition={[start.x, start.y, start.z]}
      fov={FRAMING.card.fov}
      loadingLabel="Assembling"
      // A 190px preview: full-resolution rendering would be invisible here and
      // the scan page can show two of these at once.
      maxDpr={1}
      envResolution={128}
      shadowResolution={160}
    >
      <DeviceModel device={device} target={explode.current} interactive={false} />
    </ViewerCanvas>
  );
}
