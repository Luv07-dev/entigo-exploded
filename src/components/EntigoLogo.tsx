export function EntigoLogo({
  size = 20,
  className,
  withWordmark = false,
}: {
  size?: number;
  className?: string;
  withWordmark?: boolean;
}) {
  return (
    <span className={className} style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 96.81 96.81"
        fill="none"
        aria-hidden
        focusable="false"
        style={{ display: "block", flexShrink: 0 }}
      >
        <rect
          x="3.5"
          y="3.5"
          width="89.81"
          height="89.81"
          rx="18"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="3"
        />
        <g fill="currentColor">
          <rect x="24.67" y="24.67" width="47.47" height="11.87" />
          <rect x="24.67" y="36.54" width="11.87" height="35.61" />
          <rect x="40.06" y="39.98" width="23.74" height="11.87" />
          <rect x="40.06" y="51.85" width="11.87" height="20.3" />
        </g>
      </svg>
      {withWordmark && (
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 15,
            fontWeight: 600,
            letterSpacing: "-0.03em",
          }}
        >
          Entigo
        </span>
      )}
    </span>
  );
}
