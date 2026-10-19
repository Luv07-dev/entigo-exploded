import { Link } from "react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { Section, SectionHeader } from "@/components/Section";

import { CONTACT_EMAIL } from "@/lib/contact";


const LAST_UPDATED = "19 October 2026";
const email = typeof CONTACT_EMAIL === "string" ? CONTACT_EMAIL : "";
const emailSet = email.length > 0;


export default function ContactPage() {
  return (
    <main>
      <div className="mx-auto max-w-[720px] px-4 py-12 md:py-20">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 text-xs uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
            <span className="label-mono">Legal</span>
          </div>

          <h1 className="display-2 headline-fade mt-3">Contact</h1>

          <p className="mt-4 text-sm" style={{ color: "var(--text-tertiary)" }}>
            Last updated: {LAST_UPDATED}
          </p>

          <Section id="intro">
            <SectionHeader
              label="Contact"
              title={emailSet ? "Get in touch." : "Not ready yet."}
              body={emailSet ? "This is the one address we have set up for Entigo." : "No contact address is set yet, so there is nothing to show here."}
            />

            <div className="mt-14 space-y-6 text-base leading-7" style={{ color: "#C8C8C8" }}>
              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>01</span>
                <h2 className="mt-2 text-white font-medium">Where to write</h2>
                <p className="mt-3">
                  {emailSet
                    ? (
                      <>
                        If a contact address is set, you can email Entigo at{" "}
                        <a href={`mailto:${email}`} style={{ color: "inherit" }}>{email}</a>.
                        Please keep messages short and plain; this is a small independent project.
                      </>
                    )
                    : "No contact address is set yet, so there is nothing to show here."}
                </p>
              </p>

              {emailSet && (
                <p>
                  <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>02</span>
                  <h2 className="mt-2 text-white font-medium">What to expect</h2>
                  <p className="mt-3">
                    We read what you send, but this is a one-person project, so a fast reply is not guaranteed. We use this address for site questions and the kinds of feedback that affect the models.
                  </p>
                </p>
              )}
            </div>
          </Section>
        </div>

        <p className="footer-discreet text-xs leading-relaxed">
          This page is a plain-language summary for a small independent project and is not legal advice.
        </p>

        <SiteFooter />
      </div>
    </main>
  );
}
