import type { ReactNode } from "react";

// `leak` and the `.light-leak` rule are declared here rather than in the page so
// the section's top padding and the leak's height stay in step.

/**
 * A section wrapper with a hairline top rule and optional crosshair marks at
 * the corners, so the page reads like a drawing rather than a stack of cards.
 */
export function Section({
  children,
  id,
  rule = true,
  marks = true,
  leak = false,
  className,
  padded = true,
}: {
  children: ReactNode;
  id?: string;
  rule?: boolean;
  marks?: boolean;
  /** Glow 2 of three: a faint light leak over this section's top rule. */
  leak?: boolean;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section
      id={id}
      className={`relative ${className ?? ""}`}
      style={rule ? { borderTop: "1px solid var(--hairline)" } : undefined}
    >
      {leak && <span aria-hidden className="light-leak -z-10" />}
      {marks && (
        <>
          <Crosshair className="-left-[5px] -top-[5px]" />
          <Crosshair className="-right-[5px] -top-[5px]" />
        </>
      )}
      <div className={`shell ${padded ? "py-20 md:py-28" : ""}`}>{children}</div>
    </section>
  );
}

export function Crosshair({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute ${className ?? ""}`}
      style={{ width: 11, height: 11 }}
    >
      <span
        style={{
          position: "absolute",
          left: 5,
          top: 0,
          width: 1,
          height: 11,
          background: "#2e2e2e",
        }}
      />
      <span
        style={{
          position: "absolute",
          top: 5,
          left: 0,
          width: 1,
          height: 11,
          background: "#2e2e2e",
        }}
      />
    </span>
  );
}

/** A small mono heading with a leading slash, used above section titles. */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="live-dot" />
      <span className="label-mono">{children}</span>
    </div>
  );
}

/** Two-column editorial header: title left, description right. */
export function SectionHeader({
  label,
  title,
  body,
  aside,
}: {
  label: string;
  title: ReactNode;
  body?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="grid gap-8 md:grid-cols-12 md:gap-10">
      <div className="md:col-span-7">
        <SectionLabel>{label}</SectionLabel>
        <h2 className="display-2 mt-5">{title}</h2>
        {body && <p className="lead mt-5 max-w-xl">{body}</p>}
      </div>
      {aside && <div className="md:col-span-5 md:pt-9">{aside}</div>}
    </div>
  );
}
