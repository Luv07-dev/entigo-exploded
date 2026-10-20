import { useEffect, useRef, useState } from "react";
import { useAction } from "convex/react";
import { AnimatePresence, motion } from "motion/react";
import { api } from "@/convex/_generated/api";
import { LogoLoader } from "@/components/LogoLoader";
import { SPRING, useReducedMotion } from "@/lib/motion";
import type { Device } from "@/lib/devices";

/**
 * The drive, looked up on Google without leaving the page.
 *
 * The panel is a drawer inside the explorer rather than a popup window: the
 * model stays behind it, the query is already the drive's own name, and Escape
 * or the close button puts it away. Results come from the server action, so the
 * API key never reaches the browser.
 */
export function DriveSearchPanel({
  device,
  onClose,
}: {
  device: Device;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const search = useAction(api.search.driveSearch);
  const initialQuery = `${device.name} USB flash drive`;
  const [query, setQuery] = useState(initialQuery);
  const [state, setState] = useState<
    | { kind: "loading" }
    | { kind: "idle" }
    | {
        kind: "done";
        configured: boolean;
        answer?: string;
        total?: string;
        error?: string;
        results: Array<{ title: string; link: string; snippet: string; source: string }>;
      }
  >({ kind: "loading" });
  const request = useRef(0);

  const run = (nextQuery: string) => {
    const id = ++request.current;
    setState({ kind: "loading" });
    search({ query: nextQuery })
      .then((result) => {
        if (request.current !== id) return;
        setState({
          kind: "done",
          configured: result.configured,
          answer: result.answer,
          total: result.total,
          error: result.error,
          results: result.results,
        });
      })
      .catch(() => {
        if (request.current !== id) return;
        setState({
          kind: "done",
          configured: true,
          results: [],
          error: "The search could not be completed.",
        });
      });
  };

  useEffect(() => {
    run(initialQuery);
    // The query is built from the drive, which cannot change while the panel is
    // open; only a new drive remounts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;

  return (
    <div className="absolute inset-0 z-40" role="dialog" aria-modal="true" aria-label="Search on Google">
      <button
        type="button"
        aria-label="Close search"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/65 backdrop-blur-[2px]"
        tabIndex={-1}
      />

      <motion.aside
        initial={reduced ? { opacity: 0 } : { opacity: 0, x: 36 }}
        animate={{ opacity: 1, x: 0 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, x: 36 }}
        transition={{ type: "spring", ...SPRING.ui }}
        className="absolute inset-y-0 right-0 flex w-full max-w-[460px] flex-col bg-[#070708] shadow-[-24px_0_60px_rgba(0,0,0,0.65)]"
        style={{ borderLeft: "1px solid var(--hairline)" }}
      >
        <header
          className="flex shrink-0 items-start justify-between gap-4 px-5 py-4"
          style={{ borderBottom: "1px solid var(--hairline)" }}
        >
          <div>
            <p className="label-mono" style={{ color: "var(--text-tertiary)" }}>
              Google
            </p>
            <h2 className="mt-2 text-lg leading-tight text-white">What is this drive?</h2>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              {device.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="press mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg leading-none text-white transition-colors hover:bg-white/10"
            style={{ border: "1px solid var(--hairline)" }}
          >
            ×
          </button>
        </header>

        <form
          className="flex shrink-0 items-center gap-2 px-5 py-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(query);
          }}
        >
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search query"
            className="min-w-0 flex-1 rounded-full bg-white/[0.04] px-4 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-white/30 focus:bg-white/[0.07]"
            style={{ border: "1px solid var(--hairline)" }}
            placeholder="Search this drive"
          />
          <button
            type="submit"
            className="press rounded-full bg-white px-4 py-2.5 text-xs font-medium text-black"
            disabled={state.kind === "loading"}
          >
            Search
          </button>
        </form>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
          {state.kind === "loading" && (
            <div className="flex h-40 items-center justify-center">
              <LogoLoader size={32} label="Searching Google" color="#ffffff" />
            </div>
          )}

          {state.kind === "done" && !state.configured && (
            <div className="space-y-4 pt-4">
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Live Google results are not set up yet. You can still open the same
                search on Google, or read the drive's own write-up in the parts list.
              </p>
              <a
                href={googleUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost inline-flex"
              >
                Open Google directly
              </a>
            </div>
          )}

          {state.kind === "done" && state.configured && state.error && (
            <p className="pt-4 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {state.error}
            </p>
          )}

          {state.kind === "done" && state.configured && !state.error && (
            <div>
              {state.answer && (
                <div
                  className="mt-2 rounded-2xl bg-white/[0.035] p-4"
                  style={{ border: "1px solid var(--hairline)" }}
                >
                  <p className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                    Google says
                  </p>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: "#e7e7e7" }}>
                    {state.answer}
                  </p>
                </div>
              )}

              <div className="mt-6 flex items-baseline justify-between">
                <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                  Results
                </span>
                {state.total && (
                  <span className="mono tnum text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                    {state.total} found
                  </span>
                )}
              </div>

              <ol className="mt-3 space-y-1">
                {state.results.map((result, index) => (
                  <li key={`${result.link}-${index}`}>
                    <a
                      href={result.link}
                      target="_blank"
                      rel="noreferrer"
                      className="group block rounded-xl px-2 py-3 transition-colors hover:bg-white/[0.045]"
                    >
                      <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                        {String(index + 1).padStart(2, "0")} · {result.source || "google"}
                      </span>
                      <span className="mt-1 block text-sm font-medium leading-snug text-white group-hover:underline">
                        {result.title}
                      </span>
                      {result.snippet && (
                        <span
                          className="mt-1 block text-xs leading-relaxed"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {result.snippet}
                        </span>
                      )}
                    </a>
                  </li>
                ))}
              </ol>

              {state.results.length === 0 && (
                <p className="mt-4 text-sm" style={{ color: "var(--text-secondary)" }}>
                  Google returned no results for this drive.
                </p>
              )}
            </div>
          )}
        </div>

        <footer
          className="flex shrink-0 items-center justify-between gap-3 px-5 py-3"
          style={{ borderTop: "1px solid var(--hairline)" }}
        >
          <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
            Google Programmable Search
          </span>
          <a
            href={googleUrl}
            target="_blank"
            rel="noreferrer"
            className="mono text-[10px] text-white/70 underline decoration-white/25 underline-offset-4 hover:text-white"
          >
            google.com
          </a>
        </footer>
      </motion.aside>
    </div>
  );
}

/** Kept in one place so the explorer can animate the panel out on close. */
export function DriveSearchPanelSlot({
  open,
  device,
  onClose,
}: {
  open: boolean;
  device: Device;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && <DriveSearchPanel device={device} onClose={onClose} />}
    </AnimatePresence>
  );
}
