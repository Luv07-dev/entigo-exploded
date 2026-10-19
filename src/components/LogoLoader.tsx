import { useEffect, useRef, useState } from "react";

/* -------------------------------------------------------------------------- */
/*  The Entigo mark, while something is loading: two soft-cornered right     */
/*  triangles that breathe toward and away from each other along the inner   */
/*  diagonal. Right-angled at the rounded outside corner, the diagonal edge  */
/*  closes on the other half and opens back out, so the two halves nearly    */
/*  touch and then pull apart again.                                          */
/* -------------------------------------------------------------------------- */

const LOGO_PATH_A =
  "M4 9a5 5 0 0 1 5-5h8.5L4 17.5z";
const LOGO_PATH_B =
  "M28 23a5 5 0 0 1-5 5h-8.5L28 14.5z";

export function LogoLoader({
  size = 40,
  label = "Loading",
  color,
  className,
}: {
  size?: number;
  label?: string;
  color?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const shown = useRef(false);

  useEffect(() => {
    shown.current = false;
    setVisible(false);

    const startedAt = performance.now();
    let raf: number;

    const show = () => {
      const elapsed = performance.now() - startedAt;
      if (elapsed < 150 && !shown.current) {
        raf = window.requestAnimationFrame(show);
        return;
      }
      if (shown.current) return;
      shown.current = true;
      setVisible(true);
      const minClear = window.setTimeout(() => {
        // Owners decide when to remove us; this only prevents flicker.
      }, 400);
      return () => window.clearTimeout(minClear);
    };

    raf = window.requestAnimationFrame(show);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          el.style.animationPlayState = entry.isIntersecting
            ? "running"
            : "paused";
        }
      },
      { threshold: 0 },
    );
    observer.observe(el);
    el.style.animationPlayState = "running";
    return () => observer.disconnect();
  }, []);

  if (!visible) return null;

  return (
    <div
      ref={ref}
      className={className}
      role="status"
      aria-label={label}
      style={{
        display: "inline-flex",
        color,
        height: size,
        width: size,
        flexShrink: 0,
        lineHeight: 0,
      }}
    >
      <span
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          clip: "rect(0 0 0 0)",
          whiteSpace: "nowrap",
          border: 0,
          margin: -1,
          padding: 0,
        }}
      >
        {label}
      </span>
      <svg
        viewBox="0 0 32 32"
        fill="currentColor"
        aria-hidden
        focusable="false"
        style={{ display: "block", height: "100%", width: "100%" }}
      >
        <path className="lg-a" d={LOGO_PATH_A} />
        <path className="lg-b" d={LOGO_PATH_B} />
      </svg>
    </div>
  );
}

export function LogoLoaderAccessible({
  size = 40,
  label = "Loading",
  color,
}: {
  size?: number;
  label?: string;
  color?: string;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(false);
    const startedAt = performance.now();
    let raf: number;
    const show = () => {
      const elapsed = performance.now() - startedAt;
      if (elapsed < 150) {
        raf = window.requestAnimationFrame(show);
        return;
      }
      setVisible(true);
      const minClear = window.setTimeout(() => setVisible(false), 400);
      return () => window.clearTimeout(minClear);
    };
    raf = window.requestAnimationFrame(show);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  if (!visible) return null;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        color,
        height: size,
      }}
    >
      <LogoLoader size={size} label={label} color={color} />
      <span
        style={{
          display: "inline-block",
          fontFamily: "var(--font-mono)",
          fontSize: Math.round(size * 0.3),
          lineHeight: 1,
          verticalAlign: "middle",
          color,
          marginLeft: 2,
        }}
      >
        {label}
      </span>
    </span>
  );
}
