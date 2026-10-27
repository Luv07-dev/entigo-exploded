import type { ReactNode } from "react";
import { Reveal } from "./Reveal";

// `leak` and the `.light-leak` rule are declared here rather than in the page so
// the section's top padding and the leak's height stay in step.

/**
 * A section wrapper. Its divider is a hairline that fades out at both ends
 * instead of running edge to edge, and a section can carry the one light leak
 * that sits along a top edge.
 */
export function Section({
  children,
  id,
  rule = true,
  leak = false,
  className,
  padded = true,
}: {
  children: ReactNode;
  id?: string;
  rule?: boolean;
  /** Glow 2 of three: a faint light leak along this section's top edge. */
  leak?: boolean;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section id={id} className={`relative ${className ?? ""}`}>
      {rule && <div aria-hidden className="rule-fade" />}
      {/* After the rule, deliberately: the lit 1px line lands on top of the
          divider rather than being masked by it. */}
      {leak && <span aria-hidden className="light-leak" />}
      <div className={`shell ${padded ? "py-20 md:py-28" : ""}`}>{children}</div>
    </section>
  );
}

/**
 * A small mono label with a leading dot. It reports a state (a scan waiting, a
 * filter with no match), never a restatement of the heading underneath it.
 */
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
  title,
  body,
  aside,
}: {
  title: ReactNode;
  body?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="grid gap-8 md:grid-cols-12 md:gap-10">
      <div className="md:col-span-7">
        <Reveal>
          <h2 className="display-2 headline-fade">{title}</h2>
          {body && <p className="lead mt-5 max-w-xl">{body}</p>}
        </Reveal>
      </div>
      {/* A beat behind the title, so the header assembles rather than landing
          as one slab. 60ms is short enough that it still reads as together. */}
      {aside && (
        <div className="md:col-span-5">
          <Reveal delay={0.06}>{aside}</Reveal>
        </div>
      )}
    </div>
  );
}
