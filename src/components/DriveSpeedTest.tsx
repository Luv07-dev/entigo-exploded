import { useCallback, useRef, useState } from "react";
import { motion } from "motion/react";
import { SectionLabel } from "@/components/Section";
import { formatBytes } from "@/lib/devices";
import { SPRING } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  The browser surface, typed locally                                        */
/* -------------------------------------------------------------------------- */

/**
 * The File System Access API hands a page a folder handle — not a block device.
 * That is the whole reason this test is written the way it is: the browser can
 * open, create, read and delete files in a folder the user chose, and it can do
 * nothing at all to the flash chip behind it.
 */
interface WritableLike {
  write(data: BufferSource): Promise<void>;
  close(): Promise<void>;
  abort?(reason?: unknown): Promise<void>;
}

interface FileHandleLike {
  getFile(): Promise<File>;
  createWritable(options?: { keepExistingData?: boolean }): Promise<WritableLike>;
}

interface DirectoryHandleLike {
  name: string;
  getFileHandle(name: string, options: { create: boolean }): Promise<FileHandleLike>;
  removeEntry(name: string): Promise<void>;
}

type PickerWindow = Window & {
  showDirectoryPicker?: (options?: {
    mode?: "read" | "readwrite";
  }) => Promise<DirectoryHandleLike>;
};

/* -------------------------------------------------------------------------- */
/*  Test shape                                                                */
/* -------------------------------------------------------------------------- */

/** 4 MB at a time: enough to leave the small-write overhead behind. */
const CHUNK = 4_000_000;
const CHUNKS = 6;
const TOTAL = CHUNK * CHUNKS;

interface Result {
  folder: string;
  bytes: number;
  writeMs: number;
  readMs: number;
}

type Phase = "idle" | "ready" | "running" | "done" | "error";

function mbPerSecond(bytes: number, ms: number): number {
  if (ms <= 0) return 0;
  return bytes / 1_000_000 / (ms / 1000);
}

function explain(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error);
  if (name === "AbortError") return "The test was stopped before it finished.";
  if (name === "NotAllowedError")
    return "The browser did not grant write access to that folder. Choose it again and allow the prompt — a folder opened as read-only cannot be tested.";
  if (name === "QuotaExceededError" || /quota|space/i.test(message))
    return `There was not enough free space for the ${formatBytes(TOTAL)} test file. Free some space on the drive and try again.`;
  if (name === "SecurityError") return "This page is not allowed to use the folder picker here.";
  if (name === "NotFoundError") return "The folder is no longer available. It may have been unplugged.";
  return `${name ? `${name}: ` : ""}${message}`;
}

/* -------------------------------------------------------------------------- */
/*  Panel                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * A throughput test that tells the truth about what it measured.
 *
 * A web page cannot reach a USB flash drive's controller, its NAND or its
 * capacity: the drive sits behind a mass-storage class the browser deliberately
 * does not expose. What the File System Access API does grant is a folder. So
 * this writes one uniquely named temporary file into that folder, closes it,
 * reads it back and deletes it. The number is the whole path — this tab, the
 * browser's file layer, the OS, the port and the drive — and it is presented as
 * exactly that, never as a chip specification.
 */
export function DriveSpeedTest() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [folder, setFolder] = useState<DirectoryHandleLike | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [step, setStep] = useState<"writing" | "reading" | null>(null);
  const cancelled = useRef(false);
  const running = useRef(false);

  const supported =
    typeof window !== "undefined" && Boolean((window as PickerWindow).showDirectoryPicker);

  const chooseFolder = useCallback(async () => {
    const picker = (window as PickerWindow).showDirectoryPicker;
    if (!picker) return;
    setMessage(null);
    setResult(null);
    try {
      const handle = await picker({ mode: "readwrite" });
      setFolder(handle);
      setPhase("ready");
    } catch (error) {
      // Closing the picker is not an error worth a red panel.
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage(explain(error));
      setPhase("error");
    }
  }, []);

  const run = useCallback(async () => {
    if (!folder || running.current) return;
    running.current = true;
    cancelled.current = false;
    setPhase("running");
    setMessage(null);
    setResult(null);

    const name = `entigo-speedtest-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 8)}.bin`;
    let handle: FileHandleLike | null = null;
    let writeMs = 0;

    try {
      setStep("writing");
      handle = await folder.getFileHandle(name, { create: true });

      // Incompressible data, generated once outside the timed section so the
      // random-number cost is not counted as drive time.
      const chunk = new Uint8Array(CHUNK);
      if (typeof crypto !== "undefined" && crypto.getRandomValues) {
        for (let offset = 0; offset < CHUNK; offset += 65536) {
          crypto.getRandomValues(chunk.subarray(offset, Math.min(offset + 65536, CHUNK)));
        }
      } else {
        for (let i = 0; i < CHUNK; i += 1) chunk[i] = (i * 2654435761) & 0xff;
      }

      const startedWrite = performance.now();
      const writable = await handle.createWritable();
      for (let i = 0; i < CHUNKS; i += 1) {
        if (cancelled.current) {
          await writable.abort?.();
          throw new DOMException("The test was stopped", "AbortError");
        }
        await writable.write(chunk);
      }
      // `close` is where the browser flushes; leaving it out would report the
      // speed of the page's own buffer rather than the drive's.
      await writable.close();
      writeMs = performance.now() - startedWrite;

      setStep("reading");
      const file = await handle.getFile();
      const readStart = performance.now();
      await file.arrayBuffer();
      const readMs = performance.now() - readStart;
      if (cancelled.current) throw new DOMException("The test was stopped", "AbortError");

      setResult({ folder: folder.name, bytes: file.size, writeMs, readMs });
      setPhase("done");
    } catch (error) {
      setMessage(explain(error));
      setPhase("error");
    } finally {
      setStep(null);
      // Always remove the temporary file, on success, failure and cancellation.
      // If the page is closed mid-test the browser discards the writable, but
      // the name is unique so a leftover can never collide with a real file.
      if (handle) {
        try {
          await folder.removeEntry(name);
        } catch {
          // The drive may have been unplugged; there is nothing to clean up
          // from here, and hiding the result behind a cleanup error would be
          // worse than saying the test finished.
        }
      }
      running.current = false;
    }
  }, [folder]);

  const cancel = () => {
    cancelled.current = true;
  };

  const writeSpeed = result ? mbPerSecond(result.bytes, result.writeMs) : 0;
  const readSpeed = result ? mbPerSecond(result.bytes, result.readMs) : 0;

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-1 px-6 pb-4 pt-5" style={{ borderBottom: "1px solid var(--hairline)" }}>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <SectionLabel>Drive throughput · measured, not guessed</SectionLabel>
          <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
            File System Access API
          </span>
        </div>
        <h2 className="display-3 mt-2">How fast is this drive, end to end?</h2>
        <p className="body-quiet mt-2 max-w-2xl">
          No browser can read a flash drive&apos;s capacity, controller or chip
          speed — the drive sits behind a protected USB class. What a browser
          can do is write a file into a folder you grant and read it back. This
          test does exactly that, once, with a {formatBytes(TOTAL)} temporary
          file that is deleted immediately afterwards.
        </p>
      </div>

      <div className="grid gap-6 p-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {!supported ? (
            <p className="body-quiet">
              This browser has no folder picker, so the test cannot run here.
              Chrome and Edge on desktop expose it; Safari and Firefox do not.
            </p>
          ) : phase === "idle" || phase === "error" ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={chooseFolder} className="btn btn-primary btn-sm">
                  Choose a drive folder
                </button>
                <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                  read and write access · nothing else in the folder is touched
                </span>
              </div>
              {message && (
                <p className="body-quiet mt-4 max-w-xl" style={{ color: "var(--text-secondary)" }}>
                  {message}
                </p>
              )}
              {phase === "error" && (
                <button
                  type="button"
                  onClick={() => {
                    setMessage(null);
                    setPhase("idle");
                  }}
                  className="btn btn-ghost btn-sm mt-4"
                >
                  Start again
                </button>
              )}
            </>
          ) : phase === "ready" && folder ? (
            <>
              <p className="mono text-[11px] text-white">Folder: {folder.name}</p>
              <p className="body-quiet mt-2 max-w-xl">
                A {formatBytes(TOTAL)} file named{" "}
                <span className="mono text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  entigo-speedtest-….bin
                </span>{" "}
                will be written, read once, then deleted. It is the only file
                touched. This does write to the drive — if that is not
                acceptable, do not start the test. Allow the permission prompt
                if the browser asks again.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={run} className="btn btn-primary btn-sm">
                  Write and read {formatBytes(TOTAL)}
                </button>
                <button type="button" onClick={chooseFolder} className="btn btn-ghost btn-sm">
                  Choose a different folder
                </button>
              </div>
            </>
          ) : phase === "running" ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="mono text-[11px] text-white">
                  {step === "writing" ? "Writing the test file…" : "Reading it back…"}
                </span>
                <button type="button" onClick={cancel} className="btn btn-ghost btn-sm">
                  Stop
                </button>
              </div>
              <div className="mt-3 h-1 w-full overflow-hidden rounded-full" style={{ background: "#242424" }}>
                <motion.div
                  className="h-full"
                  style={{ background: "var(--accent-live)" }}
                  initial={{ width: "4%" }}
                  animate={{ width: step === "writing" ? "52%" : "92%" }}
                  transition={{ type: "spring", ...SPRING.ui }}
                />
              </div>
              <p className="mono mt-3 text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
                Do not unplug the drive. Stopping removes the half-written file.
                Closing the tab mid-test can leave it behind — any file whose
                name starts with entigo-speedtest- can be deleted safely.
              </p>
            </>
          ) : phase === "done" && result ? (
            <>
              <div className="flex flex-wrap items-baseline gap-x-10 gap-y-4">
                <div>
                  <span className="label-mono">Write</span>
                  <p className="mono tnum mt-1 text-[34px] leading-none text-white">
                    {writeSpeed.toFixed(1)}
                    <span className="ml-1 text-[12px]" style={{ color: "var(--text-tertiary)" }}>
                      MB/s
                    </span>
                  </p>
                  <p className="mono mt-1 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                    {formatBytes(result.bytes)} in {(result.writeMs / 1000).toFixed(2)} s
                  </p>
                </div>
                <div>
                  <span className="label-mono">Read back</span>
                  <p className="mono tnum mt-1 text-[34px] leading-none text-white">
                    {readSpeed.toFixed(1)}
                    <span className="ml-1 text-[12px]" style={{ color: "var(--text-tertiary)" }}>
                      MB/s
                    </span>
                  </p>
                  <p className="mono mt-1 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                    {formatBytes(result.bytes)} in {(result.readMs / 1000).toFixed(2)} s
                  </p>
                </div>
              </div>
              <p className="mono mt-5 text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
                Folder: {result.folder}. The temporary file was deleted. Read
                numbers can be flattered by the operating system&apos;s cache;
                write numbers include the browser&apos;s own flush.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={run} className="btn btn-ghost btn-sm">
                  Run it again
                </button>
                <button type="button" onClick={chooseFolder} className="btn btn-ghost btn-sm">
                  Test another drive
                </button>
              </div>
            </>
          ) : null}
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-lg p-4" style={{ border: "1px solid var(--hairline)" }}>
            <span className="label-mono">What the number includes</span>
            <p className="body-quiet mt-2 text-xs">
              This tab, the browser&apos;s file layer, your operating system, the
              USB port and the drive. It is an end-to-end figure — the one that
              decides how long a copy actually takes.
            </p>
            <span className="label-mono mt-4 block">What it cannot include</span>
            <p className="body-quiet mt-2 text-xs">
              The controller, the NAND package, the drive&apos;s real capacity, or
              whether it is genuine. A web page has no access to any of those,
              and any site that claims otherwise is describing something it
              cannot see.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
