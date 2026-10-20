import { useEffect, useRef, useState } from "react";

/* -------------------------------------------------------------------------- */
/*  The Entigo mark, while something is loading                               */
/* -------------------------------------------------------------------------- */

/**
 * The two halves of the logo are made to breathe along the inner diagonal: the
 * top-left triangle slides in and down, the bottom-right one in and up, until a
 * thin gap is left between them, then both return. Alternate, infinite, and
 * driven entirely by CSS — there is no JavaScript timer keeping it moving.
 *
 * `active` is how a caller says the wait is over. The loader delays its own
 * appearance by 150 ms so a fast load never flashes it, and once it has been
 * seen it stays for at least 400 ms so a load that finishes just after the delay
 * cannot make it flicker. When it is not showing it renders nothing at all.
 */
export function LogoLoader({
  size = 40,
  label = "Loading",
  color,
  className,
  active = true,
  caption,
}: {
  size?: number;
  label?: string;
  /** Any CSS colour. Defaults to the inherited text colour. */
  color?: string;
  className?: string;
  /** False once the thing being waited for has arrived. */
  active?: boolean;
  /** A short line under the mark, in mono 11px. */
  caption?: string;
}) {
  const [shown, setShown] = useState(false);
  const shownAt = useRef(0);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (active) {
      if (shown) return;
      const timer = window.setTimeout(() => {
        shownAt.current = performance.now();
        setShown(true);
      }, 150);
      return () => window.clearTimeout(timer);
    }

    if (!shown) return;
    const remaining = 400 - (performance.now() - shownAt.current);
    if (remaining <= 0) {
      setShown(false);
      return;
    }
    const timer = window.setTimeout(() => setShown(false), remaining);
    return () => window.clearTimeout(timer);
  }, [active, shown]);

  // Off screen, the animation is paused rather than skipped: nothing is being
  // composited for a loader nobody can see, and it picks up where it left off.
  useEffect(() => {
    const el = ref.current;
    if (!shown || !el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          el.classList.toggle("is-paused", !entry.isIntersecting);
        }
      },
      { threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shown]);

  if (!shown) return null;

  return (
    <span
      ref={ref}
      className={className ? `logo-loader ${className}` : "logo-loader"}
      role="status"
      aria-label={label}
      style={{
        color: color ?? "currentColor",
        width: caption ? "max-content" : size,
        height: caption ? undefined : size,
        flexShrink: 0,
      }}
    >
      <span className="logo-loader-sr">{label}</span>
      <svg
        viewBox="0 0 32 32"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
        style={{ display: "block", width: size, height: size }}
      >
        <path className="lg-a" d="M4 9a5 5 0 0 1 5-5h8.5L4 17.5z" />
        <path className="lg-b" d="M28 23a5 5 0 0 1-5 5h-8.5L28 14.5z" />
      </svg>
      {caption && (
        <span
          aria-hidden="true"
          style={{
            display: "block",
            marginTop: size * 0.28,
            fontFamily: "var(--font-mono)",
            fontSize: 11,
            lineHeight: 1.4,
            letterSpacing: "0.02em",
            color: "#8a8a8a",
            whiteSpace: "nowrap",
          }}
        >
          {caption}
        </span>
      )}
    </span>
  );
}
