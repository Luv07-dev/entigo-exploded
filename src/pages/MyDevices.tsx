import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router";
import { motion } from "motion/react";
import { Crosshair, SectionLabel } from "@/components/Section";
import {
  DEVICE_LIBRARY,
  USB_NORMALISE,
  formatBytes,
  getDevice,
  matchDevice,
  nominalCapacity,
  type Device,
  type DeviceReadout,
} from "@/lib/devices";
import { SPRING } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  Browser API surface, typed locally so nothing is `any`                    */
/* -------------------------------------------------------------------------- */

interface UsbDeviceLike {
  vendorId?: number;
  productId?: number;
  manufacturerName?: string;
  productName?: string;
}

interface HidDeviceLike {
  vendorId?: number;
  productId?: number;
  productName?: string;
}

type DeviceApi = "usb" | "hid" | "fs";

type NavigatorWithDevices = Navigator & {
  usb?: {
    requestDevice(options?: {
      filters?: Array<{ vendorId?: number; productId?: number }>;
    }): Promise<UsbDeviceLike>;
  };
  hid?: {
    requestDevice(options?: {
      filters?: Array<{ vendorId?: number; productId?: number }>;
    }): Promise<HidDeviceLike[]>;
  };
};

type WindowWithPicker = Window & {
  showDirectoryPicker?: (options?: { mode?: "read" | "readwrite" }) => Promise<{ name: string }>;
};

/* -------------------------------------------------------------------------- */
/*  State                                                                     */
/* -------------------------------------------------------------------------- */

type ScanState =
  | { kind: "idle" }
  | { kind: "scanning"; api: DeviceApi }
  | { kind: "unsupported"; api: DeviceApi }
  | { kind: "denied"; api: DeviceApi }
  | { kind: "recognized"; device: Device; readout: DeviceReadout }
  | { kind: "unknown-device"; readout: DeviceReadout }
  | { kind: "folder"; label: string }
  | { kind: "error"; message: string };

const API_LABEL: Record<DeviceApi, string> = {
  usb: "WebUSB",
  hid: "WebHID",
  fs: "File System Access",
};

function classifyFailure(error: unknown, api: DeviceApi): ScanState {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const lower = message.toLowerCase();

  if (
    lower.includes("securityerror") ||
    lower.includes("access denied") ||
    lower.includes("blocklist") ||
    lower.includes("protected") ||
    lower.includes("not allowed") ||
    lower.includes("disallowed")
  ) {
    return { kind: "denied", api };
  }
  if (lower.includes("notfounderror") || lower.includes("no device selected")) {
    // The chooser closed with nothing picked. Not an error worth shouting about.
    return { kind: "idle" };
  }
  if (lower.includes("aborterror") || lower.includes("the user aborted")) {
    return { kind: "idle" };
  }
  if (lower.includes("not supported") || lower.includes("undefined")) {
    return { kind: "unsupported", api };
  }
  return { kind: "error", message };
}

function filtersForUsb() {
  return DEVICE_LIBRARY.devices
    .filter((device) => device.usbIds.length > 0)
    .flatMap((device) =>
      device.usbIds.map((id) => ({
        vendorId: parseInt(id.vendorId, 16),
        productId: parseInt(id.productId, 16),
      })),
    );
}

function filtersForHid() {
  const seen = new Set<number>();
  return DEVICE_LIBRARY.devices
    .flatMap((device) => device.usbIds.map((id) => parseInt(id.vendorId, 16)))
    .filter((vendorId) => {
      if (seen.has(vendorId)) return false;
      seen.add(vendorId);
      return true;
    })
    .map((vendorId) => ({ vendorId }));
}

/* -------------------------------------------------------------------------- */
/*  Connect button                                                            */
/* -------------------------------------------------------------------------- */

function ConnectCard({
  index,
  title,
  body,
  action,
  busy,
  note,
  onClick,
}: {
  index: string;
  title: string;
  body: string;
  action: string;
  busy: boolean;
  note?: string;
  onClick: () => void;
}) {
  return (
    <div className="card flex flex-col p-5">
      <div className="flex items-baseline gap-3">
        <span className="mono tnum text-xs" style={{ color: "var(--text-tertiary)" }}>
          {index}
        </span>
        <h3 className="text-sm font-medium tracking-tight text-white">{title}</h3>
      </div>
      <p className="body-quiet mt-2.5 flex-1">{body}</p>
      {note && (
        <p className="mono mt-3 text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
          {note}
        </p>
      )}
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className="btn btn-ghost btn-sm mt-4 justify-center disabled:opacity-50"
      >
        {busy ? "Waiting for the browser…" : action}
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Readout                                                                   */
/* -------------------------------------------------------------------------- */

function StatePanel({ state }: { state: ScanState }) {
  const shell = (children: React.ReactNode, accent?: boolean) => (
    <motion.div
      key={state.kind}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", ...SPRING.ui }}
      className="card flex h-full flex-col p-6"
      style={accent ? { borderColor: "rgba(91,157,255,0.42)" } : undefined}
    >
      {children}
    </motion.div>
  );

  const meta = (rows: Array<[string, string | undefined]>) => (
    <dl className="mono mt-4 space-y-2 text-xs">
      {rows
        .filter(([, value]) => Boolean(value))
        .map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4">
            <dt style={{ color: "var(--text-tertiary)" }}>{label}</dt>
            <dd className="truncate text-white">{value}</dd>
          </div>
        ))}
    </dl>
  );

  switch (state.kind) {
    case "idle":
      return shell(
        <>
          <SectionLabel>Nothing connected</SectionLabel>
          <h2 className="display-3 mt-5">No device selected yet.</h2>
          <p className="body-quiet mt-3">
            Pick a route on the left. Entigo will ask the browser for one device
            and only one — it never enumerates everything you have plugged in.
          </p>
          <div className="mt-auto pt-6">
            <p className="mono text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
              Browsers only reveal a device after you choose it from a dialog, and
              only for as long as this tab is open.
            </p>
          </div>
        </>,
      );

    case "scanning":
      return shell(
        <>
          <SectionLabel>{API_LABEL[state.api]} · waiting</SectionLabel>
          <h2 className="display-3 mt-5">Check your browser window.</h2>
          <p className="body-quiet mt-3">
            A chooser should be open. Choose the device you want Entigo to look
            at, or cancel to come back here.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <span className="live-dot skeleton-pulse" />
            <span className="mono text-[11px]" style={{ color: "var(--text-secondary)" }}>
              waiting for a selection
            </span>
          </div>
        </>,
      );

    case "unsupported":
      return shell(
        <>
          <SectionLabel>Browser not supported</SectionLabel>
          <h2 className="display-3 mt-5">{API_LABEL[state.api]} is unavailable here.</h2>
          <p className="body-quiet mt-3">
            WebUSB, WebHID and the File System Access API only ship in
            Chromium browsers. Safari and Firefox do not expose them, and there
            is no workaround — the APIs simply do not exist there.
          </p>
          <p className="body-quiet mt-3">
            Everything else on Entigo works here. You can still open any model
            from the library.
          </p>
          <div className="mt-auto flex flex-wrap gap-3 pt-6">
            <Link to="/library" className="btn btn-primary btn-sm">
              Explore the library instead
            </Link>
          </div>
        </>,
      );

    case "denied":
      return shell(
        <>
          <SectionLabel>Request refused</SectionLabel>
          <h2 className="display-3 mt-5">
            {state.api === "fs" ? "The folder was not opened." : "Access was denied."}
          </h2>
          <p className="body-quiet mt-3">
            {state.api === "usb" || state.api === "hid"
              ? "The browser blocked the request, or the device refused it. This is the normal answer for USB flash drives: they use a protected class that browsers are not allowed to hand to a web page."
              : "You closed the picker, or the browser refused to hand over the folder."}
          </p>
          <p className="body-quiet mt-3">
            Try again and allow access when the prompt appears. If a flash drive
            is what you plugged in, use the folder route or the manual list
            instead — this will not start working.
          </p>
        </>,
      );

    case "recognized":
      return shell(
        <>
          <SectionLabel>Device recognised</SectionLabel>
          <h2 className="display-3 mt-5">{state.device.name}</h2>
          <p className="body-quiet mt-3">{state.device.tagline}</p>
          {meta([
            ["VID", state.readout.vendorId ? `0x${state.readout.vendorId}` : undefined],
            ["PID", state.readout.productId ? `0x${state.readout.productId}` : undefined],
            ["Product", state.readout.productName],
            ["Maker", state.readout.manufacturer],
          ])}
          <p className="mono mt-4 text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
            The model you are about to open is the manufacturer&apos;s typical
            design for this device, not a scan of your unit.
          </p>
          <div className="mt-auto pt-6">
            <Link to={`/explorer/${state.device.id}`} className="btn btn-primary btn-sm">
              Open the exploded model
            </Link>
          </div>
        </>,
        true,
      );

    case "unknown-device":
      return shell(
        <>
          <SectionLabel>Not in the library yet</SectionLabel>
          <h2 className="display-3 mt-5">We saw a device, but we cannot draw it.</h2>
          <p className="body-quiet mt-3">
            The identifiers came back, so the hardware is real and reachable —
            Entigo just has no model for it yet. Nothing about your device was
            read beyond what is listed here.
          </p>
          {meta([
            ["VID", state.readout.vendorId ? `0x${state.readout.vendorId}` : undefined],
            ["PID", state.readout.productId ? `0x${state.readout.productId}` : undefined],
            ["Product", state.readout.productName],
            ["Maker", state.readout.manufacturer],
          ])}
          <div className="mt-auto pt-6">
            <RequestButton
              label={`${state.readout.productName ?? "This device"} (${
                state.readout.vendorId ?? "?"
              }:${state.readout.productId ?? "?"})`}
            />
          </div>
        </>,
      );

    case "folder":
      return shell(
        <>
          <SectionLabel>Drive opened · {state.label}</SectionLabel>
          <h2 className="display-3 mt-5">We have the volume label.</h2>
          <p className="body-quiet mt-3">
            That is the whole of what the browser gives us. The File System
            Access API hands over a folder handle, not a block device: it does
            not expose capacity or free space for removable media, and the
            operating system never passes the flash chip&apos;s identity to a web
            page.
          </p>
          <div className="mono mt-4 space-y-2 text-xs">
            <div className="flex items-baseline justify-between gap-4">
              <span style={{ color: "var(--text-tertiary)" }}>Volume label</span>
              <span className="truncate text-white">{state.label}</span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span style={{ color: "var(--text-tertiary)" }}>Capacity</span>
              <span className="text-white">not exposed</span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span style={{ color: "var(--text-tertiary)" }}>Free space</span>
              <span className="text-white">not exposed</span>
            </div>
          </div>
          <p className="body-quiet mt-4">
            Capacity is on the drive itself or in your file manager. Once you
            know it, pick the closest model below and Entigo opens the matching
            exploded view.
          </p>
          <div className="mt-auto pt-6">
            <ModelPicker />
          </div>
        </>,
        true,
      );

    case "error":
      return shell(
        <>
          <SectionLabel>Something went wrong</SectionLabel>
          <h2 className="display-3 mt-5">The request failed.</h2>
          <p className="body-quiet mt-3">
            This is not a normal refusal — the browser threw an error we do not
            recognise. The message below is the raw text.
          </p>
          <p className="mono mt-4 break-words text-[11px]" style={{ color: "var(--text-secondary)" }}>
            {state.message}
          </p>
          <p className="body-quiet mt-4">
            Nothing was read from your device, and nothing was uploaded.
          </p>
        </>,
      );
  }
}

/* -------------------------------------------------------------------------- */
/*  Request + manual picker                                                   */
/* -------------------------------------------------------------------------- */

function RequestButton({ label }: { label: string }) {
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
      className="btn btn-ghost btn-sm"
      onClick={() => {
        // Kept local: this is a request, not a submission, and nothing about
        // the device is sent anywhere.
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

function ModelPicker() {
  const navigate = useNavigate();
  const pendrive = getDevice("pendrive");
  const [choice, setChoice] = useState("");

  if (!pendrive) return null;

  return (
    <div className="flex flex-col gap-3">
      <label className="label-mono" htmlFor="model-picker">
        Pick your pendrive model
      </label>
      <select
        id="model-picker"
        value={choice}
        onChange={(event) => setChoice(event.target.value)}
        className="mono w-full rounded-lg bg-black px-3 py-2.5 text-xs text-white"
        style={{ border: "1px solid var(--hairline-strong)" }}
      >
        <option value="">Choose a drive…</option>
        <optgroup label="Typical designs">
          {pendrive.usbIds.map((id) => (
            <option key={`${id.vendorId}:${id.productId}`} value={id.label}>
              {id.label} · 0x{id.vendorId}:0x{id.productId}
            </option>
          ))}
        </optgroup>
        <optgroup label="By capacity">
          {["8 GB", "16 GB", "32 GB", "64 GB", "128 GB", "256 GB"].map((label) => (
            <option key={label} value={label}>
              {label} flash drive
            </option>
          ))}
        </optgroup>
      </select>

      <button
        type="button"
        disabled={!choice}
        className="btn btn-primary btn-sm disabled:opacity-40"
        onClick={() => navigate(`/explorer/${pendrive.id}`)}
      >
        Open the exploded model
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function MyDevices() {
  const [state, setState] = useState<ScanState>({ kind: "idle" });

  const scanUsb = useCallback(async () => {
    const nav = navigator as NavigatorWithDevices;
    if (!nav.usb) {
      setState({ kind: "unsupported", api: "usb" });
      return;
    }
    setState({ kind: "scanning", api: "usb" });
    try {
      const device = await nav.usb.requestDevice({ filters: filtersForUsb() });
      const readout: DeviceReadout = {
        vendorId: USB_NORMALISE(device.vendorId),
        productId: USB_NORMALISE(device.productId),
        manufacturer: device.manufacturerName ?? undefined,
        productName: device.productName ?? undefined,
      };
      const matched = matchDevice(readout);
      setState(
        matched
          ? { kind: "recognized", device: matched, readout }
          : { kind: "unknown-device", readout },
      );
    } catch (error) {
      setState(classifyFailure(error, "usb"));
    }
  }, []);

  const scanHid = useCallback(async () => {
    const nav = navigator as NavigatorWithDevices;
    if (!nav.hid) {
      setState({ kind: "unsupported", api: "hid" });
      return;
    }
    setState({ kind: "scanning", api: "hid" });
    try {
      const devices = await nav.hid.requestDevice({ filters: filtersForHid() });
      const device = devices[0];
      if (!device) {
        setState({ kind: "idle" });
        return;
      }
      const readout: DeviceReadout = {
        vendorId: USB_NORMALISE(device.vendorId),
        productId: USB_NORMALISE(device.productId),
        productName: device.productName ?? undefined,
      };
      const matched = matchDevice(readout);
      setState(
        matched
          ? { kind: "recognized", device: matched, readout }
          : { kind: "unknown-device", readout },
      );
    } catch (error) {
      setState(classifyFailure(error, "hid"));
    }
  }, []);

  const scanFolder = useCallback(async () => {
    const win = window as WindowWithPicker;
    if (!win.showDirectoryPicker) {
      setState({ kind: "unsupported", api: "fs" });
      return;
    }
    setState({ kind: "scanning", api: "fs" });
    try {
      const handle = await win.showDirectoryPicker({ mode: "read" });
      setState({ kind: "folder", label: handle.name });
    } catch (error) {
      setState(classifyFailure(error, "fs"));
    }
  }, []);

  const busy = state.kind === "scanning";

  return (
    <main>
      <section className="relative" style={{ borderBottom: "1px solid var(--hairline)" }}>
        <Crosshair className="left-4 top-4 hidden md:block" />
        <Crosshair className="right-4 top-4 hidden md:block" />
        <div className="shell py-14 md:py-20">
          <div className="flex items-center gap-2.5">
            <span className="live-dot" />
            <span className="label-mono">Chrome and Edge · permission based</span>
          </div>

          <div className="mt-6 grid gap-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <h1 className="display-2">
                See your own device,
                <br />
                <span style={{ color: "var(--text-tertiary)" }}>as far as it can go.</span>
              </h1>
            </div>
            <div className="md:col-span-5 md:pt-2">
              <p className="lead">
                Entigo asks the browser for one device at a time and matches the
                identifiers it returns against the library. No account, no
                background scanning, nothing stored on a server.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-12 md:py-16">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="flex items-center gap-2">
              <span className="label-mono">How to connect</span>
            </div>

            <ConnectCard
              index="01"
              title="Ask for a USB device"
              body="Works for keyboards, mice, some webcams and controllers. Not for flash drives — the browser hides them from this dialog because they use a protected class."
              action="Open the USB chooser"
              busy={busy && state.kind === "scanning" && state.api === "usb"}
              note="Chrome and Edge only."
              onClick={scanUsb}
            />

            <ConnectCard
              index="02"
              title="Ask for a HID device"
              body="For input devices that expose a HID report descriptor. Same protected-class rules apply, so a mouse usually works and a drive never will."
              action="Open the HID chooser"
              busy={busy && state.kind === "scanning" && state.api === "hid"}
              note="Chrome and Edge only."
              onClick={scanHid}
            />

            <ConnectCard
              index="03"
              title="Open the drive folder"
              body="The honest fallback for a pendrive. The browser hands over a folder handle and the volume label. Nothing inside the folder is read, listed or uploaded."
              action="Choose a drive folder"
              busy={busy && state.kind === "scanning" && state.api === "fs"}
              note="This is the route that works for flash drives."
              onClick={scanFolder}
            />

            <div className="card p-5">
              <span className="label-mono">Or skip the scan</span>
              <div className="mt-4">
                <ModelPicker />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <StatePanel state={state} />
          </div>
        </div>

        {/* Honesty block */}
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {[
            {
              title: "What we can read",
              body: "For USB and HID: the vendor ID, product ID, and the name strings the device reports. For a folder: its label. That is the complete list.",
            },
            {
              title: "What we cannot read",
              body: "Serial numbers, file contents, usage history, or anything inside the flash chip. A web page has no access to the controller or the NAND.",
            },
            {
              title: "Why the fallback exists",
              body: "Flash drives sit behind a USB class browsers deliberately block, so no amount of code will open one. Rather than fail silently, Entigo tells you why and offers the model list.",
            },
          ].map((item) => (
            <div key={item.title} className="card p-5">
              <h3 className="text-sm font-medium tracking-tight text-white">{item.title}</h3>
              <p className="body-quiet mt-2.5">{item.body}</p>
            </div>
          ))}
        </div>

        <div
          className="mt-12 flex flex-col items-start justify-between gap-6 pt-8 md:flex-row md:items-center"
          style={{ borderTop: "1px solid var(--hairline)" }}
        >
          <p className="body-quiet max-w-xl">
            Recognised something? The model you open is the manufacturer&apos;s
            typical design for that device — the board and parts it usually ships
            with — not a scan of your unit.
          </p>
          <Link to="/library" className="btn btn-ghost">
            Explore the library
          </Link>
        </div>

        <p className="mono mt-8 text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
          A drive sold as {nominalCapacity(32_000_000_000)} reports about{" "}
          {formatBytes(32_000_000_000)} to the operating system. Drive makers count
          in decimal, software counts in binary — the missing gigabytes were never
          there.
        </p>
      </section>
    </main>
  );
}
