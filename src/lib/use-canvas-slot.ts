import { useEffect, useRef, useState } from "react";

/* -------------------------------------------------------------------------- */
/*  A page-wide budget for live WebGL canvases                                */
/* -------------------------------------------------------------------------- */

/**
 * A browser keeps only a handful of WebGL contexts alive, and every one of them
 * costs a scene build, a contact-shadow pass and a full render every frame. A
 * shelf of twenty cards therefore has to draw one or two models, not twenty.
 *
 * The pool below is shared by every canvas on the page. A component asks for a
 * slot when it comes near the viewport and hands it back when it leaves; the
 * components that were turned away are told the moment one frees up, so the
 * model follows the scroll rather than being stuck on whichever card happened
 * to mount first. Nothing here knows what a canvas is, so a single viewer and a
 * shelf of cards can use the same pool.
 *
 * The bookkeeping is plain functions with no React in them, because the
 * interesting part is the arithmetic of who gets a slot, and that is worth
 * being able to test on its own.
 */

/** Two canvases: enough for a card either side of the fold, small enough to render. */
export const CANVAS_SLOT_LIMIT = 2;

const holders = new Set<symbol>();
const waiters = new Set<() => void>();

/** Number of canvases currently allowed to draw. */
export function canvasSlotsInUse(): number {
  return holders.size;
}

/**
 * Claim a slot. Claiming a slot this token already holds is not an error and
 * not a second slot: it reports true. Answers false while the pool is full.
 */
export function claimCanvasSlot(token: symbol, limit = CANVAS_SLOT_LIMIT): boolean {
  if (holders.has(token)) return true;
  if (holders.size >= limit) return false;
  holders.add(token);
  return true;
}

/** Hand a slot back and wake everyone who was waiting for one. */
export function releaseCanvasSlot(token: symbol): void {
  if (!holders.delete(token)) return;
  for (const retry of [...waiters]) retry();
}

/**
 * Subscribe to "a slot just came free". Returns the unsubscribe, which the
 * caller has to run on unmount or the retry list grows a dead entry per card.
 */
export function onCanvasSlotFree(retry: () => void): () => void {
  waiters.add(retry);
  return () => {
    waiters.delete(retry);
  };
}

export interface CanvasSlot {
  /** Attach to the element whose distance to the viewport decides the slot. */
  hostRef: (element: HTMLElement | null) => void;
  /** True while this component may mount its canvas. */
  granted: boolean;
}

export function useCanvasSlot({
  limit = CANVAS_SLOT_LIMIT,
  margin = "300px",
}: { limit?: number; margin?: string } = {}): CanvasSlot {
  const token = useRef<symbol>(Symbol("canvas-slot"));
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [near, setNear] = useState(false);
  const [granted, setGranted] = useState(false);

  // Near is a band wider than the screen, so a card one flick away keeps its
  // model and scrolling back and forth does not rebuild geometry each time.
  useEffect(() => {
    if (!host) {
      setNear(false);
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    // Two values only: rootMargin takes one, two or four, and a three-value
    // string throws inside the observer constructor.
    const observer = new IntersectionObserver(
      (entries) => setNear(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: `${margin} 0px` },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, [host, margin]);

  useEffect(() => {
    const id = token.current;
    if (!near) {
      releaseCanvasSlot(id);
      setGranted(false);
      return;
    }

    const tryClaim = () => setGranted(claimCanvasSlot(id, limit));
    tryClaim();

    const off = onCanvasSlotFree(tryClaim);
    return () => {
      off();
      releaseCanvasSlot(id);
    };
  }, [near, limit]);

  return { hostRef: setHost, granted: near && granted };
}
