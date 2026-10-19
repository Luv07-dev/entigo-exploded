import { useEffect, useRef, useState, type ReactNode, createElement } from "react";
import { LogoLoader } from "@/components/LogoLoader";

/* -------------------------------------------------------------------------- */
/*  Canvas slots: how many live R3F canvases this page may keep mounted.     */
/* -------------------------------------------------------------------------- */

/**
 * On a page with a lot of cards, each one fitting inside a small R3F canvas,
 * the limit is not the GPU — it is how much a browser will tolerate being asked
 * to create contexts, scenes and textures faster than today's Tab C will do it
 * on demand. Keep the number small and the page stays responsive while cards
 * cross the viewport; let it get too high and the first rapid scroll pins a
 * core and the rest of the page stops drawing for a second.
 */
export const CANVAS_SLOT_LIMIT = 2;

/**
 * A few surfaces are not previews: they are the full scene the user is working
 * in, and the whole product around them is built to keep that scene running
 * while, say, a settings drawer slides out. One of those surfaces owns the
 * currently focused device, which means it already owns the canvas the other
 * slot would have wanted for its live card. Give the focused device its own
 * high-priority slot so the cursor can leave it, the live card can have its
 * canvas back, and the sidebar can still fly the camera without tearing.
 */
export const EXCLUSIVE_SLOT_LIMIT = 1;

/**
 * The pool is global to the page so a card that leaves the viewport releases
 * its slot back to every other card on the page, not a per-component tally that
 * leaves a slot held in limbo.
 */
const waiters = new Set<() => void>();
let cur1: symbol | null = null;
let cur2: symbol | null = null;

function current(): symbol | null {
  return cur1 ?? cur2;
}

/**
 * Take a slot if one is free. The caller is responsible for passing the token
 * back into `releaseCanvasSlot`; this function does not keep a reference to it
 * on purpose, because a slot is not a subscription — it is a turn.
 */
export function claimCanvasSlot(token: symbol, limit = CANVAS_SLOT_LIMIT): boolean {
  if (limit <= EXCLUSIVE_SLOT_LIMIT && cur1 !== null) return false;

  if (cur1 === null) {
    cur1 = token;
    return true;
  }
  if (limit > EXCLUSIVE_SLOT_LIMIT && cur2 === null) {
    cur2 = token;
    return true;
  }
  return false;
}

export function releaseCanvasSlot(token: symbol): void {
  if (cur1 === token) {
    cur1 = null;
  } else if (limitOf(cur2) && cur2 === token) {
    cur2 = null;
  }
}

function limitOf(token: symbol | null): boolean {
  if (token === null) return false;
  if (cur1 === token) return true;
  if (cur2 === token) return true;
  return false;
}

/**
 * Ask to be called when a slot becomes free. Only one waiter is called, because
 * multiple waiters would each race to rebuild a canvas; the last one wins and
 * the rest spend a frame building something that is unmounted on arrival.
 *
 * Because the waiter is called synchronously from the release path, the
 *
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
  /** Branded loader shown while a canvas slot is not yet granted. */
  loading?: (() => ReactNode) | ReactNode;
}

function defaultLogoLoader(): ReactNode {
  return createElement(LogoLoader, {
    size: 28,
    label: "Loading",
    color: "#8a8a8a",
  });
}

function isLoaderFn(value: unknown): value is () => ReactNode {
  return typeof value === "function" && value.length === 0;
}

export function useCanvasSlot({
  limit = CANVAS_SLOT_LIMIT,
  margin = "300px",
  /**
   * Whether this component wants a slot at all. A library card only wants one
   * while the cursor is over it, so the canvas is created on hover and the slot
   * — and with it the whole context — is handed back the moment it leaves.
   */
  enabled = true,
  /** Branded loader shown while a canvas slot is not yet granted. */
  loadingComponent,
}: {
  limit?: number;
  margin?: string;
  enabled?: boolean;
  loadingComponent?: ReactNode;
} = {}): CanvasSlot {
  const token = useRef<symbol>(Symbol("canvas-slot"));
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [near, setNear] = useState(false);
  const [granted, setGranted] = useState(false);
  const shown = useRef(false);

  // Near is a band wider than the screen, so a card one flick away keeps its
  // model and scrolling back and forth does not rebuild geometry each time.
  useEffect(() => {
    if (!enabled || !host) {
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
    return () => {
      observer.disconnect();
      setNear(false);
    };
  }, [enabled, host, margin]);

  useEffect(() => {
    const id = token.current;
    if (!near) {
      releaseCanvasSlot(id);
      setGranted(false);
      shown.current = false;
      return;
    }

    const tryClaim = () => {
      const got = claimCanvasSlot(id, limit);
      if (got) {
        setGranted(true);
        shown.current = true;
      }
    };
    tryClaim();

    const off = onCanvasSlotFree(tryClaim);
    return () => {
      off();
      releaseCanvasSlot(id);
      setGranted(false);
      shown.current = false;
    };
  }, [near, limit]);

  const derivedLoading = enabled && near && !granted && !shown.current;
  const loading: ReactNode =
    derivedLoading
      ? isLoaderFn(loadingComponent)
        ? loadingComponent()
        : loadingComponent != null
          ? loadingComponent
          : defaultLogoLoader()
      : null;

  return {
    hostRef: setHost,
    granted: enabled && near && granted,
    loading,
  };
}
