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
        viewBox="0 0 32 32"
        fill="currentColor"
        aria-hidden
        focusable="false"
        style={{ display: "block", flexShrink: 0 }}
      >
        <path d="M4 9a5 5 0 0 1 5-5h8.5L4 17.5z" />
        <path d="M28 23a5 5 0 0 1-5 5h-8.5L28 14.5z" />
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
