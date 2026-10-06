export function EntigoLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96.81 96.81"
      fill="none"
      aria-hidden
      focusable="false"
      style={{ display: "block" }}
    >
      <rect
        x="6.5"
        y="6.5"
        width="83.81"
        height="83.81"
        rx="16"
        fill="oklch(0.72 0.16 190 / 0.12)"
        stroke="oklch(0.72 0.16 190 / 0.4)"
        strokeWidth="1"
      />
      <path
        d="M24.67 24.67h47.47v11.87H24.67z
           M24.67 36.54h11.87v35.61H24.67z
           M40.06 39.98h23.74v11.87H40.06z
           M40.06 51.85h11.87v20.3H40.06z"
        fill="oklch(0.78 0.18 190)"
      />
    </svg>
  );
}
