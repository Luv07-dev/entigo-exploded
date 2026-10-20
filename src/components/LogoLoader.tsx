/* -------------------------------------------------------------------------- */
/*  The Entigo mark, while something is loading: two soft-cornered right     */
/*  triangles that slide together along the inner diagonal and part again.   */
/*  The animation lives in CSS (`.logo-loader` in index.css), which also      */
/*  holds the short fade-in delay that stops fast loads from flashing it.     */
/* -------------------------------------------------------------------------- */

const LOGO_PATH_A = "M4 9a5 5 0 0 1 5-5h8.5L4 17.5z";
const LOGO_PATH_B = "M28 23a5 5 0 0 1-5 5h-8.5L28 14.5z";

const VISUALLY_HIDDEN = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
  margin: -1,
  padding: 0,
} as const;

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
  return (
    <span
      className={className ? `logo-loader ${className}` : "logo-loader"}
      role="status"
      aria-label={label}
      style={{ color, height: size, width: size }}
    >
      <span style={VISUALLY_HIDDEN}>{label}</span>
      <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden focusable="false">
        <path className="lg-a" d={LOGO_PATH_A} />
        <path className="lg-b" d={LOGO_PATH_B} />
      </svg>
    </span>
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
  return (
    <span
      style={{ display: "inline-flex", alignItems: "center", gap: 10, color, height: size }}
    >
      <LogoLoader size={size} label={label} color={color} />
      <span
        aria-hidden
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: Math.round(size * 0.3),
          lineHeight: 1,
        }}
      >
        {label}
      </span>
    </span>
  );
}
