import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { motion } from "motion/react";
import { SectionLabel } from "@/components/Section";
import { matchDeviceWithConfidence } from "@/lib/devices";
import { SPRING, useReducedMotion } from "@/lib/motion";
import { LogoLoader } from "./LogoLoader";

/* -------------------------------------------------------------------------- */
/*  The helper's contract                                                     */
/* -------------------------------------------------------------------------- */

interface LocalDevice {
  vendorId: string;
  productId: string;
  manufacturer?: string | null;
  productName?: string | null;
  deviceClass?: string | number | null;
}

const STORAGE_PORT = "entigo:connect:port";
const STORAGE_CODE = "entigo:connect:code";

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be refused; the card then just does not remember the helper.
  }
}

type ScanStatus =
  | { kind: "idle" }
  | { kind: "probing" }
  | { kind: "connected"; devices: LocalDevice[]; platform?: string }
  | { kind: "unreachable"; detail?: string }
  | { kind: "rejected" };

/**
 * Full scan.
 *
 * The browser cannot list a computer's ports, so this card is the way in for
 * the one thing Entigo cannot do on its own: the user runs a tiny helper on
 * their machine, types the pairing code it prints, and the site reads a
 * read-only list of descriptors. Matching against the library happens here in
 * the browser; nothing about the machine is uploaded anywhere.
 */
export function LocalScan() {
  const reduced = useReducedMotion();
  const [status, setStatus] = useState<ScanStatus>({ kind: "idle" });
  const [port, setPort] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    setPort(read(STORAGE_PORT));
    setCode(read(STORAGE_CODE));
  }, []);

  const scan = useCallback(
    async (auto = false) => {
      if (!port.trim() || !code.trim()) return;
      setStatus({ kind: "probing" });
      const signal = signalOf(2500);
      try {
        const response = await fetch(
          `http://127.0.0.1:${port.trim()}/devices?code=${encodeURIComponent(code.trim())}`,
          { signal: signal.signal },
        );
        if (response.status === 401) {
          setStatus({ kind: "rejected" });
          return;
        }
        const data = await response.json();
        if (data?.helper !== "entigo-connect" || !Array.isArray(data.devices)) {
          setStatus({ kind: "unreachable", detail: "that address answered, but not with Entigo data" });
          return;
        }
        write(STORAGE_PORT, port.trim());
        write(STORAGE_CODE, code.trim());
        setStatus({ kind: "connected", devices: data.devices, platform: data.platform });
      } catch (error) {
        setStatus({
          kind: "unreachable",
          // A first look should not read as an error worth shouting about.
          detail: auto ? undefined : error instanceof Error ? error.name : undefined,
        });
      } finally {
        signal.cancel();
      }
    },
    [port, code],
  );

  // If the helper was used before, probe quietly on load: connected shows the
  // list, unreachable shows the card. Either way the panel is not empty.
  useEffect(() => {
    const savedPort = read(STORAGE_PORT);
    const savedCode = read(STORAGE_CODE);
    if (!savedPort || !savedCode) {
      setStatus({ kind: "unreachable" });
      return;
    }
    void (async () => {
      setStatus({ kind: "probing" });
      const signal = signalOf(2000);
      try {
        const response = await fetch(
          `http://127.0.0.1:${savedPort}/devices?code=${encodeURIComponent(savedCode)}`,
          { signal: signal.signal },
        );
        const data = await response.json();
        if (data?.helper === "entigo-connect" && Array.isArray(data.devices)) {
          setStatus({ kind: "connected", devices: data.devices, platform: data.platform });
          return;
        }
        setStatus({ kind: "unreachable" });
      } catch {
        setStatus({ kind: "unreachable" });
      } finally {
        signal.cancel();
      }
    })();
  }, []);

  const connected = status.kind === "connected";

  return (
    <div className="card relative flex flex-col p-5">
      <div className="flex items-center justify-between gap-4">
        <SectionLabel>Full scan</SectionLabel>
        <span className="mono tnum text-[10px]" style={{ color: "var(--text-tertiary)" }}>
          {status.kind === "probing" && "probing"}
          {status.kind === "connected" && `connected · ${status.devices.length} devices`}
          {(status.kind === "unreachable" || status.kind === "rejected" || status.kind === "idle") &&
            "helper not running"}
        </span>
      </div>

      {(status.kind === "probing" || connected) && (
        <span aria-hidden className="scan-sweep" />
      )}
      <div
        aria-hidden
        className="absolute top-5 right-5 flex items-center gap-2"
        style={{ color: "#8a8a8a" }}
      >
        <LogoLoader
          size={16}
          label="Scanning"
          color="#8a8a8a"
          active={status.kind === "probing"}
        />
        {status.kind === "probing" && (
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              lineHeight: 1,
            }}
          >
            Scanning…
          </span>
        )}
      </div>

      {!connected && (
        <>
          <p className="body-quiet mt-3">
            A web page can only see devices you have granted it. Everything else
            plugged into this computer is invisible to it, by design.
          </p>
          <p className="body-quiet mt-2">
            If you want the complete list, run the small helper on this machine
            and type the code it prints:
          </p>
          <p className="mono mt-3 break-words text-[11px]" style={{ color: "var(--text-secondary)" }}>
            node helper/connect.mjs
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1">
              <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                Port
              </span>
              <input
                value={port}
                onChange={(event) => setPort(event.target.value)}
                inputMode="numeric"
                placeholder="49152"
                className="mono w-28 rounded-lg bg-black px-2.5 py-2 text-xs text-white"
                style={{ border: "1px solid var(--hairline-strong)" }}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                Pairing code
              </span>
              <input
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder="K7Q2M9"
                className="mono w-32 rounded-lg bg-black px-2.5 py-2 text-xs text-white"
                style={{ border: "1px solid var(--hairline-strong)" }}
              />
            </label>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!port.trim() || !code.trim() || status.kind === "probing"}
              onClick={() => void scan(false)}
            >
              {status.kind === "probing" ? "Probing…" : "Enable full scan"}
            </button>
          </div>

          {status.kind === "rejected" && (
            <p className="mono mt-3 text-[10px]" style={{ color: "var(--text-secondary)" }}>
              That code was refused. It changes every time the helper starts.
            </p>
          )}
          {status.kind === "unreachable" && status.detail && (
            <p className="mono mt-3 text-[10px]" style={{ color: "var(--text-secondary)" }}>
              {status.detail}
            </p>
          )}
        </>
      )}

      {connected && (
        <>
          <p className="body-quiet mt-3">
            Read from this machine by the helper, matched here in the browser.
            Nothing was uploaded.
          </p>
          <div className="mt-4 space-y-px" style={{ background: "var(--hairline)" }}>
            {status.devices.map((device, index) => (
              <LocalRow
                key={`${device.vendorId}-${device.productId}-${index}`}
                device={device}
                reduced={reduced}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function signalOf(ms: number) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, cancel: () => window.clearTimeout(timer) };
}

function LocalRow({ device, reduced }: { device: LocalDevice; reduced: boolean }) {
  // Class 3 is HID, and the usage page is how a pointer says what it is when
  // nothing else about it is recognisable.
  const hid = String(device.deviceClass ?? "") === "3";
  const match = matchDeviceWithConfidence({
    vendorId: device.vendorId,
    productId: device.productId,
    manufacturer: device.manufacturer ?? undefined,
    productName: device.productName ?? undefined,
    usagePage: hid ? "01" : undefined,
  });
  const matched = match?.device ?? null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduced ? { duration: 0.1 } : SPRING.ui}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-black px-3 py-2.5"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-xs font-medium text-white">
              {device.productName ?? "Unknown device"}
            </span>
            {matched ? (
              <span className="live-dot shrink-0" aria-hidden />
            ) : (
              <span
                aria-hidden
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: "var(--text-tertiary)" }}
              />
            )}
          </div>
          <div className="mono mt-0.5 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
            {`0x${device.vendorId}:0x${device.productId}`}
            {device.manufacturer ? ` · ${device.manufacturer}` : ""}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {device.deviceClass != null && <span className="code-chip">{String(device.deviceClass)}</span>}
        {match?.closest && <span className="code-chip">closest match</span>}
        {matched ? (
          <Link to={`/explorer/${matched.id}`} className="btn btn-ghost btn-sm">
            Open model
          </Link>
        ) : (
          <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
            Not in library yet
          </span>
        )}
      </div>
    </motion.div>
  );
}
