import type { ReactNode } from "react";
import { CONTACT_EMAIL } from "@/lib/contact";

export const LAST_UPDATED = "19 October 2026";

export interface LegalSection {
  title: string;
  body: ReactNode;
}

/**
 * One readable column for every legal page: 720px, a headline in the same
 * gradient as the rest of the site, numbered sections, and a plain note at the
 * bottom. The navbar and footer come from the shared layout.
 */
export function LegalPage({
  title,
  intro,
  sections,
  updated = LAST_UPDATED,
}: {
  title: string;
  intro?: ReactNode;
  sections: LegalSection[];
  /** Pass null for a page that is not a dated policy, such as contact. */
  updated?: string | null;
}) {
  return (
    <main>
      <div className="mx-auto w-full max-w-[720px] px-5 py-14 md:px-8 md:py-20">
        <p className="label-mono">Entigo</p>
        <h1 className="display-2 headline-fade mt-4">{title}</h1>
        {updated && (
          <p className="mt-4 text-sm" style={{ color: "var(--text-tertiary)" }}>
            Last updated: {updated}
          </p>
        )}

        {intro && (
          <p className="mt-8 text-base leading-[1.7]" style={{ color: "#C8C8C8" }}>
            {intro}
          </p>
        )}

        <div className="mt-10 space-y-9">
          {sections.map((section, index) => (
            <section key={section.title}>
              <h2 className="flex items-baseline gap-3 text-[17px] font-medium text-white">
                <span
                  className="mono tnum text-xs"
                  style={{ color: "var(--text-tertiary)" }}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                {section.title}
              </h2>
              <div
                className="mt-3 space-y-3 text-base leading-[1.7]"
                style={{ color: "#C8C8C8" }}
              >
                {section.body}
              </div>
            </section>
          ))}
        </div>

        <p
          className="mt-14 text-xs leading-relaxed"
          style={{ color: "var(--text-tertiary)" }}
        >
          This page is a plain-language summary for a small independent project
          and is not legal advice.
        </p>
      </div>
    </main>
  );
}

/** The one contact address, kept in `src/lib/contact.ts`. */
export function ContactLine() {
  if (CONTACT_EMAIL.length === 0) {
    return <>A contact address has not been set up yet.</>;
  }
  return (
    <>
      Write to{" "}
      <a
        href={`mailto:${CONTACT_EMAIL}`}
        className="underline decoration-[#3a3a3a] underline-offset-4 transition-colors hover:text-white"
      >
        {CONTACT_EMAIL}
      </a>
      .
    </>
  );
}
