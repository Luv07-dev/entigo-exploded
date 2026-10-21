import { useEffect, useRef, useState } from "react";
import { useAction } from "convex/react";

const DEBUG_SEARCH_DIAGNOSTICS = true;
import { AnimatePresence, motion } from "motion/react";
import { api } from "@/convex/_generated/api";
import { GoogleMark } from "@/components/GoogleMark";
import { SPRING, useReducedMotion } from "@/lib/motion";
import type { Device } from "@/lib/devices";

/**
 * The drive, looked up without leaving the page.
 *
 * A centred card over the model, not a new window: the query is already the
 * drive's own name, the results come from the server action, and Escape, the
 * close button or the dimmed backdrop puts it away. The Google mark stands in
 * for the name everywhere the interface would otherwise have to spell it out.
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
  const initialQuery =
    device.category === "mouse"
      ? `${device.name.replace(/\s*\(.*\)\s*/, " ").trim()} inside teardown`
      : `${device.name} USB flash drive`;
  const [query, setQuery] = useState(initialQuery);
  const [state, setState] = useState<
    | { kind: "loading" }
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
  const previousFocus = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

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
    previousFocus.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => previousFocus.current?.focus();
  }, []);

  useEffect(() => {
    run(initialQuery);
    // The query is built from the drive, which cannot change while the panel is
    // open; only a new drive remounts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      // Keep Tab inside the card: the model behind it is still in the document,
      // and a modal that lets focus wander out is not a modal for a keyboard.
      if (event.key === "Tab" && cardRef.current) {
        const items = cardRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
        );
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-search-title"
    >
      <button
        type="button"
        aria-label="Close search"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-[3px]"
      />

      <motion.div
        ref={cardRef}
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 6 }}
        transition={{ type: "spring", ...SPRING.ui }}
        className="relative flex max-h-[min(86vh,720px)] w-full max-w-[620px] flex-col overflow-hidden rounded-[26px] bg-[#0a0a0c]"
        style={{
          border: "1px solid rgba(255,255,255,0.11)",
          boxShadow: "0 40px 120px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.06)",
        }}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 px-5 pb-4 pt-5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white"
              aria-hidden
            >
              <GoogleMark size={18} />
            </span>
            <div className="min-w-0">
              <h2 id="drive-search-title" className="text-[15px] font-medium leading-tight text-white">
                Search this drive
              </h2>
              <p
                className="mono mt-1 truncate text-[10px] uppercase tracking-[0.14em]"
                style={{ color: "var(--text-tertiary)" }}
              >
                {device.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="press mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg leading-none text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            style={{ border: "1px solid var(--hairline)" }}
          >
            ×
          </button>
        </header>

        <form
          className="flex shrink-0 items-center gap-2 px-5 pb-4 sm:px-6"
          onSubmit={(event) => {
            event.preventDefault();
            run(query);
          }}
        >
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search query"
            autoFocus
            className="min-w-0 flex-1 rounded-xl bg-white/[0.045] px-4 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-white/30 focus:bg-white/[0.075]"
            style={{ border: "1px solid var(--hairline)" }}
            placeholder="Search this drive"
          />
          <button
            type="submit"
            className="press rounded-xl bg-white px-4 py-2.5 text-xs font-medium text-black transition-colors hover:bg-white/90 disabled:opacity-60"
            disabled={state.kind === "loading"}
          >
            Search
          </button>
        </form>

        {/* Diagnostics: render the raw action result shape so the deployed preview
         * can be compared against what the server actually returns. Only the
         * panel's real result state is captured here; network/auth failures
         * reaching Convex would surface as the loading state never ending. */}
        {DEBUG_SEARCH_DIAGNOSTICS && state.kind === "done" && (
          <pre
            className="mb-4 max-w-none overflow-auto rounded-xl bg-black/40 p-3 text-[11px] leading-relaxed"
            style={{ color: "#f5a623", border: "1px solid rgba(245,166,35,0.4)" }}
          >
            {JSON.stringify(
              {
                configured: state.configured,
                resultsCount: state.results.length,
                error: state.error || undefined,
                answer: state.answer ? state.answer.slice(0, 120) + (state.answer.length > 120 ? "…" : "") : undefined,
              },
              null,
              2,
            )}
          </pre>
        )}

        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 sm:px-6"
          style={{ scrollbarWidth: "thin" }}
        >
          {state.kind === "loading" && (
            <div className="flex flex-col items-center justify-center gap-3 py-14">
              <GoogleMark size={26} className="animate-pulse" />
              <span
                className="mono text-[10px] uppercase tracking-[0.16em]"
                style={{ color: "var(--text-tertiary)" }}
              >
                Searching
              </span>
            </div>
          )}
          {state.kind === "done" && state.configured && !state.results.length && (
            <div className="flex flex-col items-center justify-center gap-3 py-14">
              <GoogleMark size={26} className="animate-pulse" />
              <span
                className="mono text-[10px] uppercase tracking-[0.16em]"
                style={{ color: "var(--text-tertiary)" }}
              >
                No matches
              </span>
            </div>
          )}

          {state.kind === "done" && (!state.configured || !state.results.length) && (
            <div className="space-y-4 pt-2">
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Live search is not available for this drive right now. You can still open the same
                search in a new tab, or read the drive's own write-up in the parts
                list behind this card.
              </p>
              <a href={googleUrl} target="_blank" rel="noreferrer" className="btn btn-ghost inline-flex">
                Open this search ↗
              </a>
            </div>
          )}

          {state.kind === "done" && state.configured && state.error && (
            <div className="space-y-4 pt-2">
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                {state.error}
              </p>
              <a href={googleUrl} target="_blank" rel="noreferrer" className="btn btn-ghost inline-flex">
                Open this search ↗
              </a>
            </div>
          )}

          {state.kind === "done" && state.configured && !state.error && (
            <div>
              {state.answer && (
                <div
                  className="rounded-2xl bg-white/[0.04] p-4"
                  style={{ border: "1px solid var(--hairline)" }}
                >
                  <div className="flex items-center gap-2">
                    <GoogleMark size={12} />
                    <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                      Answer
                    </span>
                  </div>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed" style={{ color: "#e8e8e8" }}>
                    {state.answer}
                  </p>
                </div>
              )}

              {state.results.length > 0 && (
                <>
                  <div className="mt-6 flex items-baseline justify-between">
                    <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                      Sources
                    </span>
                    {state.total && (
                      <span className="mono tnum text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                        {state.total} found
                      </span>
                    )}
                  </div>

                  <ol className="mt-2 space-y-0.5">
                    {state.results.map((result, index) => (
                      <li key={`${result.link}-${index}`}>
                        <a
                          href={result.link}
                          target="_blank"
                          rel="noreferrer"
                          className="group block rounded-xl px-2 py-2.5 transition-colors hover:bg-white/[0.045]"
                        >
                          <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                            {String(index + 1).padStart(2, "0")}
                            {result.source ? ` · ${result.source}` : ""}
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
                </>
              )}
            </div>
          )}
        </div>

        <footer
          className="flex shrink-0 items-center justify-between gap-3 px-5 py-3 sm:px-6"
          style={{ borderTop: "1px solid var(--hairline)" }}
        >
          <span className="flex items-center gap-2">
            <GoogleMark size={12} />
            <span className="mono text-[10px]" style={{ color: "var(--text-tertiary)" }}>
              Search
            </span>
          </span>
          <a
            href={googleUrl}
            target="_blank"
            rel="noreferrer"
            className="mono text-[10px] text-white/70 underline decoration-white/25 underline-offset-4 hover:text-white"
          >
            Open this search ↗
          </a>
        </footer>
      </motion.div>
    </motion.div>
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
