import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from "react";

/**
 * Lights a card's 1px border where the cursor is.
 *
 * Written as a hook that writes CSS variables straight to the element instead
 * of a wrapper component with state: a mousemove that re-renders a card with a
 * live WebGL canvas inside it is exactly the kind of thing that turns a hover
 * into a stutter. Nothing here re-renders.
 *
 * The element needs `position: relative` and the `spotlight-border` class.
 */
export function useSpotlight<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);

  const onPointerMove = useCallback((event: ReactPointerEvent<T>) => {
    const element = ref.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    element.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    element.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }, []);

  return { ref, onPointerMove };
}
