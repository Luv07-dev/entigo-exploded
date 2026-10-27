import { useEffect, useRef, useState } from "react";
import { useAction } from "convex/react";
import { ArrowUp } from "lucide-react";

import { AnimatePresence, motion } from "motion/react";
import { api } from "@/convex/_generated/api";
import { GoogleMark } from "@/components/GoogleMark";
import { SPRING, useReducedMotion } from "@/lib/motion";
import type { Device } from "@/lib/devices";

type SearchResult = { title: string; link: string; snippet: string; source: string };

/**
 * One question and what came back for it. A panel is a short conversation, not
 * a single lookup: the first question is the drive's own, and every follow-up
 * is asked in the light of the answers already on screen.
 */
type Turn = {
  query: string;
  configured: boolean;
  answer?: string;
  total?: string;
  error?: string;
  results: SearchResult[];
};

/**
 * The drive, looked up without leaving the page.
 *
 * A centred card over the model, not a new window: the query is already the
 * drive's own name, the results come from the server action, and Escape, the
 * close button or the dimmed backdrop puts it away. The panel is built to be as
 * quiet as Google's own answer card: the mark, the question, the answer, the
 * sources, and a line to ask another question on. Nothing here is labelled that
 * the shape of it does not already say.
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
    device.category === "mouse" ||
    device.category === "keyboard" ||
    device.category === "headset" ||
    device.category === "earbuds"
      ? `${device.name.replace(/\s*\(.*\)\s*/, " ").trim()} inside teardown`
      : `${device.name} USB flash drive`;
  const [query, setQuery] = useState(initialQuery);
  const [followUp, setFollowUp] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState(true);
  const request = useRef(0);
  const previousFocus = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const run = (nextQuery: string, deeper = false) => {
    const text = nextQuery.trim();
    if (!text) return;
    const id = ++request.current;
    setQuery(text);
    setPending(true);
    // The last few exchanges travel with the question, so the answer is about
    // this drive rather than about the words alone.
    const history = deeper
      ? turns
          .filter((turn) => turn.answer)
          .slice(-4)
          .map((turn) => ({ query: turn.query, answer: turn.answer as string }))
      : [];
    search({ query: text, context: device.name, history })
      .then((result) => {
        if (request.current !== id) return;
        const turn: Turn = {
          query: text,
          configured: result.configured,
          answer: result.answer,
          total: result.total,
          error: result.error,
          results: result.results,
        };
        setTurns((current) => (deeper ? [...current, turn] : [turn]));
        setPending(false);
        requestAnimationFrame(() => {
          const el = scrollRef.current;
          if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
        });
      })
      .catch(() => {
        if (request.current !== id) return;
        const turn: Turn = {
          query: text,
          configured: true,
          results: [],
          error: "The search could not be completed.",
        };
        setTurns((current) => (deeper ? [...current, turn] : [turn]));
        setPending(false);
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
  const latest = turns[turns.length - 1];
  const earlier = turns.slice(0, -1);
  const idle = pending || !latest;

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
        className="relative flex max-h-[min(86vh,720px)] w-full max-w-[600px] flex-col overflow-hidden rounded-[26px] bg-[#0a0a0c]"
        style={{
          border: "1px solid rgba(255,255,255,0.1)",
          boxShadow: "0 40px 120px rgba(0,0,0,0.75), inset 0 1px 0 rgba(255,255,255,0.05)",
        }}
      >
        {/* The mark alone: no plate behind it, no title, nothing to read twice. */}
        <header className="flex shrink-0 items-center justify-between px-5 pt-4 sm:px-6">
          <GoogleMark size={17} title="Google" />
          <h2 id="drive-search-title" className="sr-only">
            Search this drive
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="press flex h-7 w-7 items-center justify-center rounded-full text-lg leading-none text-white/55 transition-colors hover:bg-white/10 hover:text-white"
          >
            ×
          </button>
        </header>

        <form
          className="flex shrink-0 items-center gap-2 px-5 pb-3 pt-3 sm:px-6"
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
            className="min-w-0 flex-1 rounded-full bg-white/[0.04] px-4 py-2.5 text-[13px] text-white outline-none transition-colors placeholder:text-white/30 focus:bg-white/[0.07]"
            style={{ border: "1px solid var(--hairline)" }}
            placeholder="Search this drive"
          />
          <button
            type="submit"
            className="press shrink-0 rounded-full bg-white px-4 py-2.5 text-[11px] font-medium text-black transition-colors hover:bg-white/90 disabled:opacity-60"
            disabled={pending}
          >
            Search
          </button>
        </form>

        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-2 sm:px-6"
          style={{ scrollbarWidth: "thin" }}
        >
          {earlier.map((turn, index) => (
            <div key={`${turn.query}-${index}`} className="border-t pt-3.5" style={{ borderColor: "var(--hairline)" }}>
              <p className="mono text-[10px] leading-relaxed" style={{ color: "var(--text-tertiary)" }}>
                {turn.query}
              </p>
              {turn.answer && (
                <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {turn.answer}
                </p>
              )}
            </div>
          ))}

          {idle && (
            <div className="flex items-center justify-center py-12">
              <GoogleMark size={22} className="animate-pulse" />
            </div>
          )}

          {!idle && latest && !latest.configured && (
            <div className="pt-1">
              <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Live search is not available right now. You can still open the same search in a new
                tab, or read the drive's own write-up in the parts list behind this card.
              </p>
            </div>
          )}

          {!idle && latest && latest.configured && latest.error && (
            <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {latest.error}
            </p>
          )}

          {!idle && latest && latest.configured && !latest.error && latest.answer && (
            <div
              className="mt-1 rounded-2xl bg-white/[0.035] px-4 py-3.5"
              style={{ border: "1px solid var(--hairline)" }}
            >
              <div className="flex items-center gap-2">
                <GoogleMark size={12} />
                <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                  Answer
                </span>
              </div>
              <p className="mt-2 text-[13.5px] leading-[1.65]" style={{ color: "#ececec" }}>
                {latest.answer}
              </p>
            </div>
          )}

          {!idle && latest && latest.configured && latest.results.length > 0 && (
            <>
              <div className="mt-5 flex items-baseline justify-between">
                <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
                  Sources
                </span>
                {latest.total && (
                  <span className="mono tnum text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                    {latest.total} found
                  </span>
                )}
              </div>
              <ol className="mt-1.5">
                {latest.results.map((result, index) => (
                  <li key={`${result.link}-${index}`}>
                    <a
                      href={result.link}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.045]"
                    >
                      <span
                        className="mono mt-0.5 w-4 shrink-0 text-[10px]"
                        style={{ color: "var(--text-tertiary)" }}
                      >
                        {index + 1}
                      </span>
                      <span className="min-w-0">
                        <span
                          className="mono block truncate text-[10px]"
                          style={{ color: "var(--text-tertiary)" }}
                        >
                          {result.source || result.title}
                        </span>
                        <span className="mt-0.5 block text-[13px] font-medium leading-snug text-white group-hover:underline">
                          {result.title}
                        </span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>

        {/* The next question, in the same place Google puts it. */}
        <form
          className="shrink-0 px-5 pb-3 pt-1 sm:px-6"
          onSubmit={(event) => {
            event.preventDefault();
            const text = followUp.trim();
            if (!text) return;
            setFollowUp("");
            run(text, true);
          }}
        >
          <div
            className="flex items-center gap-2 rounded-full bg-white/[0.04] pl-4 pr-1.5 transition-colors focus-within:bg-white/[0.07]"
            style={{ border: "1px solid var(--hairline)" }}
          >
            <input
              value={followUp}
              onChange={(event) => setFollowUp(event.target.value)}
              aria-label="Ask a follow-up"
              placeholder="Ask a follow-up…"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-[13px] text-white outline-none placeholder:text-white/30"
            />
            <button
              type="submit"
              aria-label="Ask"
              disabled={pending || !followUp.trim()}
              className="press flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/90 text-black transition-opacity disabled:opacity-30"
            >
              <ArrowUp size={15} strokeWidth={2.4} />
            </button>
          </div>
        </form>

        <footer
          className="flex shrink-0 items-center justify-between gap-3 px-5 py-2.5 sm:px-6"
          style={{ borderTop: "1px solid var(--hairline)" }}
        >
          <GoogleMark size={12} title="Google" />
          <a
            href={googleUrl}
            target="_blank"
            rel="noreferrer"
            className="mono text-[10px] text-white/60 underline decoration-white/20 underline-offset-4 hover:text-white"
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
