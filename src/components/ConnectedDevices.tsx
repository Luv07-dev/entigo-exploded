import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useNavigate } from "react-router";
import { SectionLabel } from "@/components/Section";
import {
  matchDeviceWithConfidence,
  USB_NORMALISE,
  type Device,
  type DeviceReadout,
} from "@/lib/devices";
import { SPRING } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  Browser API surface, typed locally so nothing is `any`                    */
/* -------------------------------------------------------------------------- */

export interface UsbDeviceLike {
  vendorId?: number;
  productId?: number;
  manufacturerName?: string;
  productName?: string;
}

export interface HidDeviceLike {
  vendorId?: number;
  productId?: number;
  productName?: string;
  /**
   * The HID report descriptors, which are how a mouse says it is a mouse when
   * its name says nothing: usage page 01, usage 02 is a pointer.
   */
  collections?: Array<{ usagePage?: number; usage?: number }>;
}

/** A HID usage, written the way the descriptor prints it: two hex digits. */
function usageHex(value: number | undefined): string | undefined {
  return value === undefined ? undefined : value.toString(16).padStart(2, "0");
}

type PortEvent<T> = { device: T };
type PortListener<T> = (event: PortEvent<T>) => void;

interface UsbPorts {
  requestDevice(options?: {
    filters?: Array<{ vendorId?: number; productId?: number; classCode?: number }>;
    /**
     * WebUSB rejects an empty `filters` array, so the chooser is opened for
     * every device and the match is made after the pick. This is what makes
     * "Scan my device" work for hardware that is not already in the library.
     */
    acceptAllDevices?: boolean;
  }): Promise<UsbDeviceLike>;
  getDevices(): Promise<UsbDeviceLike[]>;
  addEventListener(type: "connect" | "disconnect", listener: PortListener<UsbDeviceLike>): void;
  removeEventListener(type: "connect" | "disconnect", listener: PortListener<UsbDeviceLike>): void;
}

interface HidPorts {
  requestDevice(options?: {
    filters?: Array<{
      vendorId?: number;
      productId?: number;
      usagePage?: number;
      usage?: number;
    }>;
  }): Promise<HidDeviceLike[]>;
  getDevices(): Promise<HidDeviceLike[]>;
  addEventListener(type: "connect" | "disconnect", listener: PortListener<HidDeviceLike>): void;
  removeEventListener(type: "connect" | "disconnect", listener: PortListener<HidDeviceLike>): void;
}

export type NavigatorWithDevices = Navigator & { usb?: UsbPorts; hid?: HidPorts };

/* -------------------------------------------------------------------------- */
/*  Shape                                                                     */
/* -------------------------------------------------------------------------- */

export type Transport = "USB" | "HID" | "Storage";

export interface ConnectedDevice {
  /** Stable across a reconnect, so a row can animate in and out by identity. */
  key: string;
  transport: Transport;
  name: string;
  manufacturer?: string;
  /** Display form of the identifiers, e.g. 0x0781:0x5583. */
  ids?: string;
  /** The library model this matches, when one exists. */
  match?: Device;
  /** True when the ids were not recognised and the class was used instead. */
  closest?: boolean;
}

function keyFor(transport: Transport, ids: string | undefined, name: string | undefined): string {
  return `${transport}|${ids ?? "no-ids"}|${name ?? "unnamed"}`;
}

/** Turns whatever a chooser or a connect event hands us into a row. */
export function connectedFrom(transport: "USB" | "HID", raw: UsbDeviceLike | HidDeviceLike): ConnectedDevice {
  const primary = "collections" in raw ? raw.collections?.[0] : undefined;
  const readout: DeviceReadout = {
    vendorId: USB_NORMALISE(raw.vendorId),
    productId: USB_NORMALISE(raw.productId),
    manufacturer: "manufacturerName" in raw ? raw.manufacturerName : undefined,
    productName: raw.productName,
    usagePage: usageHex(primary?.usagePage),
    usage: usageHex(primary?.usage),
  };

  const ids =
    readout.vendorId && readout.productId
      ? `0x${readout.vendorId}:0x${readout.productId}`
      : undefined;

  const match = matchDeviceWithConfidence(readout);

  return {
    key: keyFor(transport, ids, readout.productName),
    transport,
    name: readout.productName?.trim() || `${transport} device`,
    manufacturer: readout.manufacturer,
    ids,
    match: match?.device,
    closest: match?.closest,
  };
}

/**
 * A folder handle is not a device: it carries a volume label and nothing else,
 * so a storage row can never be matched to a model automatically.
 */
export function storageFrom(label: string): ConnectedDevice {
  return {
    key: keyFor("Storage", undefined, label),
    transport: "Storage",
    name: label,
    match: undefined,
  };
}

/* -------------------------------------------------------------------------- */
/*  Collection                                                               */
/* -------------------------------------------------------------------------- */

/**
 * The list only ever contains devices the user granted in this browser.
 *
 * There is no way to enumerate every port from a web page — `getDevices()`
 * returns only previously granted devices, and the connect/disconnect events
 * fire for those too. The panel says so rather than implying it can see
 * everything that is plugged in.
 */
export function useConnectedDevices() {
  const [devices, setDevices] = useState<ConnectedDevice[]>([]);

  const add = useCallback((incoming: ConnectedDevice[]) => {
    if (incoming.length === 0) return;
    setDevices((current) => {
      const next = [...current];
      for (const device of incoming) {
        const at = next.findIndex((entry) => entry.key === device.key);
        if (at >= 0) next[at] = device;
        else next.push(device);
      }
      return next;
    });
  }, []);

  const remove = useCallback((key: string) => {
    setDevices((current) => current.filter((entry) => entry.key !== key));
  }, []);

  useEffect(() => {
    const nav = navigator as NavigatorWithDevices;
    let cancelled = false;

    // Everything this browser was already trusted with, before this page load.
    void (async () => {
      const granted: ConnectedDevice[] = [];
      try {
        const usb = await nav.usb?.getDevices();
        for (const device of usb ?? []) granted.push(connectedFrom("USB", device));
      } catch {
        // Rejects outside a secure context, or when the API is absent.
      }
      try {
        const hid = await nav.hid?.getDevices();
        for (const device of hid ?? []) granted.push(connectedFrom("HID", device));
      } catch {
        // As above.
      }
      if (!cancelled) add(granted);
    })();

    const onUsbConnect = (event: PortEvent<UsbDeviceLike>) =>
      add([connectedFrom("USB", event.device)]);
    const onUsbDisconnect = (event: PortEvent<UsbDeviceLike>) =>
      remove(connectedFrom("USB", event.device).key);
    const onHidConnect = (event: PortEvent<HidDeviceLike>) =>
      add([connectedFrom("HID", event.device)]);
    const onHidDisconnect = (event: PortEvent<HidDeviceLike>) =>
      remove(connectedFrom("HID", event.device).key);

    nav.usb?.addEventListener("connect", onUsbConnect);
    nav.usb?.addEventListener("disconnect", onUsbDisconnect);
    nav.hid?.addEventListener("connect", onHidConnect);
    nav.hid?.addEventListener("disconnect", onHidDisconnect);

    return () => {
      cancelled = true;
      nav.usb?.removeEventListener("connect", onUsbConnect);
      nav.usb?.removeEventListener("disconnect", onUsbDisconnect);
      nav.hid?.removeEventListener("connect", onHidConnect);
      nav.hid?.removeEventListener("disconnect", onHidDisconnect);
    };
  }, [add, remove]);

  return { devices, add, remove };
}

/* -------------------------------------------------------------------------- */
/*  Icons                                                                     */
/* -------------------------------------------------------------------------- */

const STROKE = "#8a8a8a";

function TransportGlyph({ transport }: { transport: Transport }) {
  const shared = {
    width: 20,
    height: 20,
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: STROKE,
    strokeWidth: 1.25,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (transport === "Storage") {
    return (
      <svg {...shared} aria-hidden>
        <rect x="2.5" y="6" width="15" height="8" rx="1.75" />
        <path d="M6 10h3.5" />
        <path d="M14.5 8.5v3" />
      </svg>
    );
  }

  if (transport === "HID") {
    return (
      <svg {...shared} aria-hidden>
        <rect x="2.5" y="5.5" width="15" height="9" rx="1.75" />
        <path d="M5.5 8.5h.01M8 8.5h.01M10.5 8.5h.01M13 8.5h.01M14.5 8.5h.01" />
        <path d="M6 11.5h8" />
      </svg>
    );
  }

  return (
    <svg {...shared} aria-hidden>
      <circle cx="10" cy="3.6" r="1.6" />
      <path d="M10 5.2v11.2" />
      <path d="M10 9.4l3.1 2.1v1.6" />
      <path d="M13.1 13.1h2.2v2.2h-2.2z" />
      <path d="M10 12.6l-2.6 1.7" />
      <path d="M7.4 14.3H5.2v2.2h2.2z" />
    </svg>
  );
}

function StatusDot({ live }: { live: boolean }) {
  if (live) return <span className="live-dot shrink-0" aria-hidden />;
  return (
    <span
      aria-hidden
      className="h-1.5 w-1.5 shrink-0 rounded-full"
      style={{ background: "var(--text-tertiary)" }}
    />
  );
}

/* -------------------------------------------------------------------------- */
/*  Request action                                                            */
/* -------------------------------------------------------------------------- */

/**
 * A request is recorded on this device only. It is not a submission: nothing
 * about the hardware leaves the browser, which is the whole point.
 */
export function RequestButton({ label, compact = false }: { label: string; compact?: boolean }) {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div className="flex items-center gap-2">
        <span className="live-dot" />
        <span className="mono text-[11px]" style={{ color: "var(--text-secondary)" }}>
          Noted on this device
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`btn btn-ghost ${compact ? "btn-sm" : ""}`}
      onClick={() => {
        const existing = window.localStorage.getItem("entigo:requested") ?? "";
        if (!existing.includes(label)) {
          window.localStorage.setItem(
            "entigo:requested",
            existing ? `${existing}\n${label}` : label,
          );
        }
        setSent(true);
      }}
    >
      Request this device
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Row                                                                       */
/* -------------------------------------------------------------------------- */

function DeviceRow({ device }: { device: ConnectedDevice }) {
  const navigate = useNavigate();

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ type: "spring", ...SPRING.ui }}
      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4"
      style={{ borderTop: "1px solid var(--hairline)" }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <TransportGlyph transport={device.transport} />

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium tracking-tight text-white">
              {device.name}
            </span>
            <StatusDot live={Boolean(device.match)} />
          </div>
          <div
            className="mono mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]"
            style={{ color: "var(--text-tertiary)" }}
          >
            <span>{device.ids ?? "no identifiers"}</span>
            {device.manufacturer && <span>· {device.manufacturer}</span>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <span className="code-chip">{device.transport}</span>
        {device.closest && <span className="code-chip">closest match</span>}

        {device.match ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => navigate(`/explorer/${device.match?.id}`)}
          >
            View exploded model
          </button>
        ) : (
          <>
            <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
              Not in library yet
            </span>
            <RequestButton
              compact
              label={`${device.name} (${device.ids ?? "no ids"})`}
            />
          </>
        )}
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Panel                                                                     */
/* -------------------------------------------------------------------------- */

export function ConnectedDevicesPanel({
  devices,
  scanning,
}: {
  devices: ConnectedDevice[];
  /** True while a browser chooser is open. */
  scanning: boolean;
}) {
  return (
    <div className="card flex h-full flex-col overflow-hidden">
      <div
        className="relative flex items-center justify-between gap-4 p-5"
        style={{ borderBottom: "1px solid var(--hairline)" }}
      >
        <span className="label-mono">Connected devices</span>
        <span className="mono tnum text-[11px]" style={{ color: "var(--text-tertiary)" }}>
          {devices.length === 0 ? "none granted" : `${devices.length} granted`}
        </span>

        {/* The line sweeps while the browser dialog is open. */}
        {scanning && <span aria-hidden className="scan-sweep" />}
      </div>

      <div className="flex-1">
        <AnimatePresence initial={false}>
          {devices.map((device) => (
            <DeviceRow key={device.key} device={device} />
          ))}
        </AnimatePresence>

        {devices.length === 0 && (
          <div className="p-6">
            <SectionLabel>{scanning ? "Waiting on the browser" : "Nothing granted yet"}</SectionLabel>
            <p className="body-quiet mt-3">
              {scanning
                ? "Pick a device in the browser dialog. Whatever you choose appears here and stays for the rest of the session."
                : "Grant a device through one of the three routes and it will be listed here. Devices you already allowed in this browser show up on their own."}
            </p>
          </div>
        )}
      </div>

      <div className="p-5" style={{ borderTop: "1px solid var(--hairline)" }}>
        <p className="mono text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
          A web page cannot list what is plugged into your computer. It can only
          see devices you have granted it, one at a time, plus anything you
          allowed previously in this browser. Nothing here is uploaded.
        </p>
      </div>
    </div>
  );
}
