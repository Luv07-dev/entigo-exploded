import { useCallback, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { SectionLabel } from "@/components/Section";
import { ModelPicker } from "@/components/ModelPicker";
import { LocalScan } from "@/components/LocalScan";
import { LogoLoader } from "@/components/LogoLoader";
import { DriveSpeedTest } from "@/components/DriveSpeedTest";
import {
  ConnectedDevicesPanel,
  RequestButton,
  connectedFrom,
  storageFrom,
  useConnectedDevices,
  type NavigatorWithDevices,
} from "@/components/ConnectedDevices";
import {
  DEVICE_LIBRARY,
  USB_NORMALISE,
  formatBytes,
  matchDeviceWithConfidence,
  nominalCapacity,
  type Device,
  type DeviceReadout,
} from "@/lib/devices";
import { SPRING } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  Browser API surface                                                       */
/* -------------------------------------------------------------------------- */

// The WebUSB / WebHID shapes live with the connected-devices panel so the two
// files cannot describe the same browser API differently.

type DeviceApi = "usb" | "hid" | "fs";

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
  | { kind: "recognized"; device: Device; readout: DeviceReadout; closest?: boolean }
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

/**
 * Why the device APIs are missing, in the terms that actually apply here.
 *
 * "Only Chromium has them" is true but not always the reason: a Chromium page
 * served over plain http, or embedded in a cross-origin frame, has no
 * `navigator.usb` either. Saying which one it is saves the user from switching
 * browsers to fix something a browser switch cannot fix.
 */
function restrictedContext(): string | null {
  if (!window.isSecureContext) {
    return "This page is not a secure context. Browsers only expose the device choosers to an https page or to localhost, so over plain http the request cannot work whatever browser you use.";
  }
  let framed = false;
  try {
    framed = window.top !== window.self;
  } catch {
    framed = true;
  }
  if (framed) {
    return "This page is running inside an embedded frame. Chrome blocks the device choosers in a cross-origin frame, so the request cannot work here even though the browser supports it.";
  }
  return null;
}

function unavailableReason(api: DeviceApi): string {
  return (
    restrictedContext() ??
    `${API_LABEL[api]} only ships in Chromium browsers — Chrome and Edge. Safari and Firefox do not expose it, and there is no workaround.`
  );
}

function filtersForHid() {
  /*
   * WebHID will not open the chooser with an empty filter list either, and a
   * vendor-only filter would hide every device whose maker is not already in
   * the library. The generic-desktop usage page is what a mouse and a keyboard
   * declare, so that pair covers exactly the hardware this page can match.
   */
  return [{ usagePage: 0x01 }];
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
        <span className="inline-flex items-center gap-2">
          <LogoLoader size={16} label="Scanning" color="#ffffff" active={busy} />
          {busy ? "Scanning…" : action}
        </span>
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
      style={accent ? { borderColor: "rgba(247,201,217,0.45)" } : undefined}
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
            Pick one of the routes above. Entigo will ask the browser for one
            device and only one — it never enumerates everything you have
            plugged in.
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
            <LogoLoader size={16} label="Waiting for a selection" color="#ffffff" />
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
          <p className="body-quiet mt-3">{unavailableReason(state.api)}</p>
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
          {(state.api === "usb" || state.api === "hid") && restrictedContext() && (
            <p className="body-quiet mt-3">{restrictedContext()}</p>
          )}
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
          <SectionLabel>
            {state.closest ? "Closest match" : "Device recognised"}
          </SectionLabel>
          <h2 className="display-3 mt-5">{state.device.name}</h2>
          <p className="body-quiet mt-3">{state.device.tagline}</p>
          {state.closest && (
            <p className="mono mt-3 text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
              No identifiers came back that we know, so this is the closest model
              in the library for a device of this class — a typical design, not
              your exact mouse.
            </p>
          )}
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
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function MyDevices() {
  const [state, setState] = useState<ScanState>({ kind: "idle" });
  const { devices: connectedDevices, add } = useConnectedDevices();

  const scanUsb = useCallback(async () => {
    const nav = navigator as NavigatorWithDevices;
    if (!nav.usb) {
      setState({ kind: "unsupported", api: "usb" });
      return;
    }
    setState({ kind: "scanning", api: "usb" });
    try {
      /*
       * Accept everything rather than filtering to the library's own ids: the
       * chooser is how the user proves which device to inspect, and a filter
       * built from ids the library happens to know would hide their actual
       * hardware. The match is made from what comes back.
       */
      const device = await nav.usb.requestDevice({ acceptAllDevices: true });
      const readout: DeviceReadout = {
        vendorId: USB_NORMALISE(device.vendorId),
        productId: USB_NORMALISE(device.productId),
        manufacturer: device.manufacturerName ?? undefined,
        productName: device.productName ?? undefined,
      };
      const matched = matchDeviceWithConfidence(readout);
      setState(
        matched
          ? { kind: "recognized", device: matched.device, readout, closest: matched.closest }
          : { kind: "unknown-device", readout },
      );
      // Whatever the user picked joins the list, matched or not.
      add([connectedFrom("USB", device)]);
    } catch (error) {
      setState(classifyFailure(error, "usb"));
    }
  }, [add]);

  const scanHid = useCallback(async () => {
    const nav = navigator as NavigatorWithDevices;
    if (!nav.hid) {
      setState({ kind: "unsupported", api: "hid" });
      return;
    }
    setState({ kind: "scanning", api: "hid" });
    try {
      const granted = await nav.hid.requestDevice({ filters: filtersForHid() });
      const device = granted[0];
      if (!device) {
        setState({ kind: "idle" });
        return;
      }
      const primary = device.collections?.[0];
      const readout: DeviceReadout = {
        vendorId: USB_NORMALISE(device.vendorId),
        productId: USB_NORMALISE(device.productId),
        productName: device.productName ?? undefined,
        // A mouse with no name of its own still reports usage 01:02, and that is
        // what lets it open the closest mouse in the library.
        usagePage: primary?.usagePage === undefined ? undefined : primary.usagePage.toString(16).padStart(2, "0"),
        usage: primary?.usage === undefined ? undefined : primary.usage.toString(16).padStart(2, "0"),
      };
      const matched = matchDeviceWithConfidence(readout);
      setState(
        matched
          ? { kind: "recognized", device: matched.device, readout, closest: matched.closest }
          : { kind: "unknown-device", readout },
      );
      // A HID chooser can grant several devices at once; they all belong in
      // the list, even though only the first one drives the readout panel.
      add(granted.map((entry) => connectedFrom("HID", entry)));
    } catch (error) {
      setState(classifyFailure(error, "hid"));
    }
  }, [add]);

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
      add([storageFrom(handle.name)]);
    } catch (error) {
      setState(classifyFailure(error, "fs"));
    }
  }, [add]);

  const busy = state.kind === "scanning";

  return (
    <main>
      <section className="relative">
        <div aria-hidden className="rule-fade" style={{ top: "auto", bottom: 0 }} />
        <div className="shell py-14 md:py-20">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <h1 className="display-2 headline-fade">
                See your own device,
                <br />
                as far as it can go.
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
              body="Works for keyboards, mice and most USB peripherals. Not for flash drives — the browser hides them from this dialog because they use a protected class."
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

            <LocalScan />
          </div>

          <div className="flex flex-col gap-4 lg:col-span-7">
            <ConnectedDevicesPanel devices={connectedDevices} scanning={busy} />

            {/* The readout only appears once there is something to read out,
                so the panel above is never an empty box on load. */}
            {state.kind !== "idle" && <StatePanel state={state} />}
          </div>
        </div>

        {/*
          * The one measurement a browser can honestly take of a flash drive.
          * It sits below the scan routes because it starts with the same
          * folder permission, and it never claims to see the chip.
          */}
        <div className="mt-14">
          <DriveSpeedTest />
        </div>

        {/* Honesty block */}
        <div className="mt-10 grid gap-6 md:grid-cols-3">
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
              body: "Flash drives sit behind a USB class browsers deliberately block, so the device itself cannot be opened. The folder route can reach files on the drive, and the throughput test above measures that path — but the controller and the flash stay invisible.",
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
