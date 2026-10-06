import { useState, useCallback } from "react";
import { DEVICE_LIBRARY, matchDevice, formatCapacity, type Readout } from "@/lib/devices";
import { EntigoLogo } from "@/components/EntigoLogo";

type State =
  | { kind: "idle" }
  | { kind: "unsupported-browser" }
  | { kind: "permission-denied"; action: "usb" | "hid" | "fs" }
  | { kind: "recognized"; device: (typeof DEVICE_LIBRARY.devices)[0]; raw: Readout["raw"] }
  | { kind: "not-in-library"; raw: Readout["raw"] }
  | { kind: "fs-readout"; raw: Readout["raw"] }
  | { kind: "error"; message: string };

const PLACEHOLDER_PENDRIVE = DEVICE_LIBRARY.devices.find((d) => d.id === "pendrive")!;

export default function MyDevices() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [pending, setPending] = useState(false);

  const scanUsb = useCallback(async () => {
    setPending(true);
    setState({ kind: "idle" });
    try {
      const navWithUsb = navigator as Navigator & { usb?: {
        requestDevice: (opts: { filters: { vendorId: number; productId: number }[] }) => Promise<{ vendorId?: number; productId?: number; manufacturer?: string; productName?: string }> };
      };
      if (!navWithUsb.usb) {
        setState({ kind: "unsupported-browser" });
        setPending(false);
        return;
      }
      const device = await navWithUsb.usb.requestDevice({
        filters: DEVICE_LIBRARY.devices
          .filter((d) => d.usbIds.length)
          .flatMap((d) =>
            d.usbIds.map((id) => ({
              vendorId: parseInt(id.vendorId, 16),
              productId: parseInt(id.productId, 16),
            })),
          ),
      });
      const vidHex = device.vendorId?.toString(16).padStart(4, "0") ?? "";
      const pidHex = device.productId?.toString(16).padStart(4, "0") ?? "";
      const raw: Readout["raw"] = {
        vendorId: vidHex || undefined,
        productId: pidHex || undefined,
        manufacturer: device.manufacturer ?? undefined,
        productName: device.productName ?? undefined,
      };
      const matched = matchDevice(raw);
      if (matched) {
        setState({ kind: "recognized", device: matched, raw });
      } else {
        setState({ kind: "not-in-library", raw });
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : String(err);
      if (
        message.includes("disallowed") ||
        message.includes("Permission") ||
        message.includes("denied")
      ) {
        setState({ kind: "permission-denied", action: "usb" });
      } else if (message.includes("not supported")) {
        setState({ kind: "unsupported-browser" });
      } else {
        setState({ kind: "error", message });
      }
    } finally {
      setPending(false);
    }
  }, []);

  const scanHid = useCallback(async () => {
    setPending(true);
    setState({ kind: "idle" });
    try {
      const navWithHid = navigator as Navigator & { hid?: {
        requestDevice: (opts: { filters: { vendorId: number }[] }) => Promise<{ vendorId?: number; productId?: number; manufacturer?: string; productName?: string }[]> };
      };
      if (!navWithHid.hid) {
        setState({ kind: "unsupported-browser" });
        setPending(false);
        return;
      }
      const devices = await navWithHid.hid.requestDevice({
        filters: DEVICE_LIBRARY.devices
          .filter((d) => d.usbIds.length)
          .flatMap((d) =>
            d.usbIds.map((id) => ({
              vendorId: parseInt(id.vendorId, 16),
            })),
          ),
      });
      if (devices.length === 0) {
        setState({ kind: "idle" });
        setPending(false);
        return;
      }
      const d = devices[0];
      const vidHex = d.vendorId?.toString(16).padStart(4, "0") ?? "";
      const pidHex = d.productId?.toString(16).padStart(4, "0") ?? "";
      const raw: Readout["raw"] = {
        vendorId: vidHex || undefined,
        productId: pidHex || undefined,
        manufacturer: d.manufacturer ?? undefined,
        productName: d.productName ?? undefined,
      };
      const matched = matchDevice(raw);
      if (matched) {
        setState({ kind: "recognized", device: matched, raw });
      } else {
        setState({ kind: "not-in-library", raw });
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : String(err);
      if (
        message.includes("disallowed") ||
        message.includes("Permission") ||
        message.includes("denied")
      ) {
        setState({ kind: "permission-denied", action: "hid" });
      } else if (message.includes("not supported")) {
        setState({ kind: "unsupported-browser" });
      } else {
        setState({ kind: "error", message });
      }
    } finally {
      setPending(false);
    }
  }, []);

  const scanFs = useCallback(async () => {
    setPending(true);
    setState({ kind: "idle" });
    try {
      const winWithPicker = window as Window & { showDirectoryPicker?: () => Promise<{ name: string }> };
      if (!winWithPicker.showDirectoryPicker) {
        setState({ kind: "unsupported-browser" });
        setPending(false);
        return;
      }
      const dir = await winWithPicker.showDirectoryPicker();
      const name = dir.name;
      let capacityBytes = 0;
      let freeBytes = 0;
      let label = name;

      // Try to read capacity/free from a volume if the platform exposes it.
      // Most browsers do not expose block device capacity through the File
      // System Access API, so we fall back to a manual model list.
      if ("storage" in navigator && "getQuotas" in navigator.storage) {
        // Not reliable for removable media; treat as unknown.
      }

      const raw: Readout["raw"] = { label, capacityBytes, freeBytes };
      setState({ kind: "fs-readout", raw });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : String(err);
      if (
        message.includes("disallowed") ||
        message.includes("Permission") ||
        message.includes("denied") ||
        message.includes("Abort")
      ) {
        setState({ kind: "permission-denied", action: "fs" });
      } else if (message.includes("not supported")) {
        setState({ kind: "unsupported-browser" });
      } else {
        setState({ kind: "error", message });
      }
    } finally {
      setPending(false);
    }
  }, []);

  return (
    <div
      className="min-h-screen bg-background px-6 sm:px-10 lg:px-16 py-10"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <header className="flex items-center justify-between pb-8 border-b border-border/40 mb-10">
        <div className="flex items-center gap-3">
          <EntigoLogo size={26} />
          <span className="text-[0.68rem] mono uppercase tracking-[0.18em] text-foreground/60">
            My devices
          </span>
        </div>
        <div className="text-[0.62rem] mono uppercase tracking-wider text-foreground/50">
          The inside view
        </div>
      </header>

      <div className="max-w-4xl">
        <div className="mb-10">
          <h1 className="display-md text-foreground tracking-tight">
            See your device,<br />
            <span className="text-[var(--entigo-accent)]">honestly.</span>
          </h1>
          <p className="text-[0.95rem] text-foreground/65 mt-3 max-w-2xl leading-relaxed">
            Entigo can try to recognize a device you own and open its exploded
            model. For USB flash drives, browsers usually block direct access, so
            we offer a folder picker and a manual model list instead. The model
            shown is the manufacturer's typical design for that device — not a
            scan of your actual unit.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Action column */}
          <div className="lg:col-span-2">
            <div className="panel rounded-xl p-5 h-full">
              <h2 className="text-[0.62rem] mono uppercase tracking-[0.18em] text-foreground/50 mb-4">
                How to connect
              </h2>
              <ul className="flex flex-col gap-4">
                <li className="flex flex-col gap-2">
                  <button
                    className="panel rounded-md px-4 py-2.5 text-left touch-target w-full group"
                    style={{
                      background: "oklch(0.72 0.16 190 / 0.06)",
                      border: "1px solid oklch(0.72 0.16 190 / 0.2)",
                      color: "var(--foreground)",
                    }}
                    disabled={pending}
                    onClick={scanUsb}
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
                    <span className="text-[0.62rem] mono uppercase tracking-wider text-[var(--entigo-accent)]">
                      1
                    </span>
                    <span className="text-[0.82rem] text-foreground/90 font-medium">
                      Request a USB device
                    </span>
                    <span className="text-[0.72rem] text-foreground/55 leading-relaxed">
                      Chrome and Edge only. Works for keyboards, mice and some
                      webcams. Pendrives are usually blocked.
                    </span>
                  </button>
                </li>
                <li className="flex flex-col gap-2">
                  <button
                    className="panel rounded-md px-4 py-2.5 text-left touch-target w-full group"
                    style={{
                      background: "oklch(0.72 0.16 190 / 0.06)",
                      border: "1px solid oklch(0.72 0.16 190 / 0.2)",
                      color: "var(--foreground)",
                    }}
                    disabled={pending}
                    onClick={scanHid}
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
                    <span className="text-[0.62rem] mono uppercase tracking-wider text-[var(--entigo-accent)]">
                      2
                    </span>
                    <span className="text-[0.82rem] text-foreground/90 font-medium">
                      Request a HID device
                    </span>
                    <span className="text-[0.72rem] text-foreground/55 leading-relaxed">
                      For mice, keyboards and controllers that expose a HID
                      report descriptor.
                    </span>
                  </button>
                </li>
                <li className="flex flex-col gap-2">
                  <button
                    className="panel rounded-md px-4 py-2.5 text-left touch-target w-full group"
                    style={{
                      background: "oklch(0.72 0.16 190 / 0.06)",
                      border: "1px solid oklch(0.72 0.16 190 / 0.2)",
                      color: "var(--foreground)",
                    }}
                    disabled={pending}
                    onClick={scanFs}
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
                    <span className="text-[0.62rem] mono uppercase tracking-wider text-[var(--entigo-accent)]">
                      3
                    </span>
                    <span className="text-[0.82rem] text-foreground/90 font-medium">
                      Open the drive in File Explorer
                    </span>
                    <span className="text-[0.72rem] text-foreground/55 leading-relaxed">
                      Chrome and Edge only. Reads the drive name and, where
                      available, capacity and free space. No files are read.
                    </span>
                  </button>
                </li>
                <li className="flex flex-col gap-2">
                  <button
                    className="panel rounded-md px-4 py-2.5 text-left touch-target w-full group"
                    style={{
                      background: "oklch(0.2 0.004 -2 / 0.4)",
                      border: "1px solid oklch(0.5 0.01 -2 / 0.4)",
                      color: "var(--foreground)",
                    }}
                    onClick={() => {
                      // Manual model picker for pendrives.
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
                    <span className="text-[0.62rem] mono uppercase tracking-wider text-foreground/50">
                      Pick a pendrive model
                    </span>
                    <span className="text-[0.72rem] text-foreground/55 leading-relaxed">
                      Used when WebUSB is blocked and the folder picker did not
                      match a known model.
                    </span>
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Result column */}
          <div className="lg:col-span-3">
            <Readout state={state} pending={pending} onRequestDevice={() => {}} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Readout({
  state,
  pending,
  onRequestDevice,
}: {
  state: State;
  pending: boolean;
  onRequestDevice: () => void;
}) {
  if (pending) {
    return (
      <div className="panel rounded-xl p-6 min-h-[280px] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-foreground/60">
          <span className="mono text-[0.62rem] uppercase tracking-widest text-foreground/40">
            Connecting
          </span>
          <div className="h-5 w-5 rounded-full border-2 border-[var(--entigo-accent)] border-t-transparent animate-spin" />
        </div>
      </div>
    );
  }

  switch (state.kind) {
    case "idle":
      return (
        <div className="panel rounded-xl p-6 min-h-[280px] flex flex-col gap-4">
          <span className="label-mono">No device selected</span>
          <h3 className="text-[1.05rem] text-foreground/80">
            Connect a device above to see its exploded model here.
          </h3>
          <p className="text-[0.82rem] text-foreground/55 leading-relaxed">
            Pendrives are usually blocked from direct USB access, so for those
            we fall back to a folder picker or a manual model list.
          </p>
        </div>
      );

    case "unsupported-browser":
      return (
        <UnsupportedBrowser />
      );

    case "permission-denied":
      return (
        <PermissionDenied action={state.action} />
      );

    case "recognized":
      return (
        <Recognized
          device={state.device}
          raw={state.raw}
          onOpen={() => {}}
        />
      );

    case "not-in-library":
      return (
        <NotInLibrary raw={state.raw} onRequest={() => {}} />
      );

    case "fs-readout":
      return (
        <FsReadout raw={state.raw} onOpenPendrive={() => {}} />
      );

    case "fs-readout":
      return (
        <FsReadout raw={state.raw} onOpenPendrive={() => {}} />
      );

    case "fs-readout":
      return (
        <FsReadout raw={state.raw} onOpenPendrive={() => {}} />
      );

    case "error":
      return (
        <div className="panel rounded-xl p-6 min-h-[280px]">
          <span className="label-mono">Something went wrong</span>
          <p className="text-[0.82rem] text-foreground/70 mt-1 break-words">
            {state.message}
          </p>
        </div>
      );
  }
}

function UnsupportedBrowser() {
  return (
    <div className="panel rounded-xl p-6 min-h-[280px] flex flex-col gap-3 border-l-4 border-[var(--entigo-accent)]">
      <span className="label-mono text-[var(--entigo-accent)]">Browser not supported</span>
      <p className="text-[0.82rem] text-foreground/80 leading-relaxed">
        WebUSB, WebHID and the File System Access API are only available in
        Chrome and Edge for now. Open this page in one of those browsers to
        connect a device.
      </p>
      <p className="text-[0.72rem] text-foreground/50 leading-relaxed">
        Safari and Firefox do not expose these APIs today.
      </p>
    </div>
  );
}

function PermissionDenied({ action }: { action: "usb" | "hid" | "fs" }) {
  const label =
    action === "usb"
      ? "USB access"
      : action === "hid"
      ? "HID access"
      : "File System Access";
  return (
    <div className="panel rounded-xl p-6 min-h-[280px] flex flex-col gap-3 border-l-4 border-foreground/30">
      <span className="label-mono text-foreground/50">Permission denied</span>
      <p className="text-[0.82rem] text-foreground/80 leading-relaxed">
        We could not access {label}. Your browser may have blocked the request,
        or the device refused access.
      </p>
      <p className="text-[0.72rem] text-foreground/50 leading-relaxed">
        Try again and allow access when the browser prompts you. Pendrives are
        usually blocked even on Chrome and Edge.
      </p>
    </div>
  );
}

function Recognized({
  device,
  raw,
  onOpen,
}: {
  device: (typeof DEVICE_LIBRARY.devices)[0];
  raw: Readout["raw"];
  onOpen: () => void;
}) {
  return (
    <div className="panel rounded-xl p-6 min-h-[280px] flex flex-col gap-4 border-l-4 border-[var(--entigo-accent)]">
      <span className="label-mono text-[var(--entigo-accent)]">Device recognized</span>
      <div className="flex flex-col gap-1">
        <h3 className="text-[1.05rem] text-foreground/90">{device.name}</h3>
        <p className="text-[0.82rem] text-foreground/65 leading-relaxed">
          {device.pitch}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 text-[0.72rem] mono">
        {raw.vendorId && (
          <div className="panel rounded-md px-3 py-1.5">
            <span className="text-foreground/50">VID</span>
            <span className="text-foreground/90 ml-2">0x{raw.vendorId}</span>
          </div>
        )}
        {raw.productId && (
          <div className="panel rounded-md px-3 py-1.5">
            <span className="text-foreground/50">PID</span>
            <span className="text-foreground/90 ml-2">0x{raw.productId}</span>
          </div>
        )}
        {raw.manufacturer && (
          <div className="panel rounded-md px-3 py-1.5 col-span-2">
            <span className="text-foreground/50">Mfr</span>
            <span className="text-foreground/90 ml-2 truncate">{raw.manufacturer}</span>
          </div>
        )}
        {raw.productName && (
          <div className="panel rounded-md px-3 py-1.5 col-span-2">
            <span className="text-foreground/50">Product</span>
            <span className="text-foreground/90 ml-2 truncate">{raw.productName}</span>
          </div>
        )}
      </div>
      <p className="text-[0.72rem] text-foreground/50 leading-relaxed">
        The model below is the manufacturer's typical design for this device,
        not a scan of your actual unit.
      </p>
      <button
        className="panel strong rounded-md px-4 py-2 text-[0.62rem] mono uppercase tracking-wider touch-target"
        style={{
          background: "var(--entigo-accent-strong)",
          color: "#0a0a0e",
          border: "none",
        }}
        onClick={onOpen}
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
        Open exploded model
      </button>
    </div>
  );
}

function NotInLibrary({
  raw,
  onRequest,
}: {
  raw: Readout["raw"];
  onRequest: () => void;
}) {
  return (
    <div className="panel rounded-xl p-6 min-h-[280px] flex flex-col gap-4 border-l-4 border-foreground/30">
      <span className="label-mono">Device not in the library</span>
      <p className="text-[0.82rem] text-foreground/80 leading-relaxed">
        We found a device, but it is not in the Entigo library yet.
      </p>
      {raw.vendorId && (
        <div className="panel rounded-md px-3 py-1.5 text-[0.72rem] mono">
          <span className="text-foreground/50">VID</span>
          <span className="text-foreground/90 ml-2">0x{raw.vendorId}</span>
        </div>
      )}
      {raw.productId && (
        <div className="panel rounded-md px-3 py-1.5 text-[0.72rem] mono">
          <span className="text-foreground/50">PID</span>
          <span className="text-foreground/90 ml-2">0x{raw.productId}</span>
        </div>
      )}
      {raw.manufacturer && (
        <div className="panel rounded-md px-3 py-1.5 text-[0.72rem] mono">
          <span className="text-foreground/50">Mfr</span>
          <span className="text-foreground/90 ml-2 truncate">{raw.manufacturer}</span>
        </div>
      )}
      {raw.productName && (
        <div className="panel rounded-md px-3 py-1.5 text-[0.72rem] mono">
          <span className="text-foreground/50">Product</span>
          <span className="text-foreground/90 ml-2 truncate">{raw.productName}</span>
        </div>
      )}
      <button
        className="panel strong rounded-md px-4 py-2 text-[0.62rem] mono uppercase tracking-wider touch-target"
        style={{
          background: "oklch(0.72 0.16 190 / 0.12)",
          border: "1px solid oklch(0.72 0.16 190 / 0.3)",
          color: "var(--entigo-accent)",
        }}
        onClick={onRequest}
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
        Request this device
      </button>
      <p className="text-[0.7rem] text-foreground/40 leading-relaxed">
        We will add a model for this device in a future update.
      </p>
    </div>
  );
}

function FsReadout({
  raw,
  onOpenPendrive,
}: {
  raw: Readout["raw"];
  onOpenPendrive: () => void;
}): React.ReactElement {
  const capacity = raw.capacityBytes ? formatCapacity(raw.capacityBytes) : "—";
  const free = raw.freeBytes ? formatCapacity(raw.freeBytes) : "—";
  // raw is always present in this state shape.
  return (
    <div className="panel rounded-xl p-6 min-h-[280px] flex flex-col gap-4 border-l-4 border-foreground/30">
      <span className="label-mono">Drive opened</span>
      <p className="text-[0.82rem] text-foreground/80 leading-relaxed">
        We read the drive name through the File System Access API. Pendrives use
        a protected USB class, so we cannot talk to them directly from the
        browser — only your operating system can see the filesystem on them.
      </p>
      {raw.label && (
        <div className="panel rounded-md px-3 py-1.5 text-[0.72rem] mono">
          <span className="text-foreground/50">Label</span>
          <span className="text-foreground/90 ml-2 truncate">{raw.label}</span>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 text-[0.72rem] mono">
        <div className="panel rounded-md px-3 py-1.5">
          <span className="text-foreground/50">Capacity</span>
          <span className="text-foreground/90 ml-2">{capacity}</span>
        </div>
        <div className="panel rounded-md px-3 py-1.5">
          <span className="text-foreground/50">Free</span>
          <span className="text-foreground/90 ml-2">{free}</span>
        </div>
      </div>
      <p className="text-[0.72rem] text-foreground/50 leading-relaxed">
        This is not a scan of the flash chip inside. To explore the parts, pick
        a pendrive model below.
      </p>
      <div className="flex flex-col gap-2 mt-1">
        <button
          className="panel rounded-md px-4 py-2 text-[0.62rem] mono uppercase tracking-wider touch-target"
          style={{
            background: "oklch(0.72 0.16 190 / 0.08)",
            border: "1px solid oklch(0.72 0.16 190 / 0.2)",
            color: "var(--entigo-accent)",
          }}
          onClick={onOpenPendrive}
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
          Pick your pendrive model
        </button>
      </div>
    </div>
  );
}
