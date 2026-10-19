import { Link } from "react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { Section, SectionHeader, SectionLabel } from "@/components/Section";

import { CONTACT_EMAIL } from "@/lib/contact";


const LAST_UPDATED = "19 October 2026";

export default function TermsPage() {
  return (
    <main>
      <div className="mx-auto max-w-[720px] px-4 py-12 md:py-20">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 text-xs uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
            <span className="label-mono">Legal</span>
          </div>

          <h1 className="display-2 headline-fade mt-3" id="accessibility">Terms of Service</h1>

          <p className="mt-4 text-sm" style={{ color: "var(--text-tertiary)" }}>
            Last updated: {LAST_UPDATED}
          </p>

          <Section id="intro">
            <SectionHeader
              label="Terms"
              title="Simple terms for a small site."
              body="By using Entigo, you agree to the basics below."
            />

            <div className="mt-14 space-y-6 text-base leading-7" style={{ color: "#C8C8C8" }}>
              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>01</span>
                <h2 className="mt-2 text-white font-medium">Use of the site</h2>
                <p className="mt-3">
                  You may look around, open the 3D viewers, and scan your own device if your browser supports it. You are responsible for using the site lawfully and for any device you connect to it.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>02</span>
                <h2 className="mt-2 text-white font-medium">No warranty for accuracy</h2>
                <p className="mt-3">
                  The models are our drawings. They are not guaranteed to match any particular unit, revision, or region. If a real device looks different, that does not make the model false by default.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>03</span>
                <h2 className="mt-2 text-white font-medium">Intellectual property</h2>
                <p className="mt-3">
                  The models are our own procedural drawings, made for Entigo. That means they are generated from our own specifications, not copied from a manual, a teardown, or another site.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>04</span>
                <h2 className="mt-2 text-white font-medium">Acceptable use</h2>
                <p className="mt-3">
                  Do not use the site to harass anyone, to impersonate Entigo or its founder, or to interfere with other people&apos;s use of it. Do not use the scanning feature to access devices you do not own or have permission to access.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>05</span>
                <h2 className="mt-2 text-white font-medium">Third-party brands</h2>
                <p className="mt-3">
                  Product names and company names such as SanDisk, Kingston, Samsung and others are trademarks of their owners. Entigo is not affiliated with or endorsed by them, and this site does not suggest otherwise.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>06</span>
                <h2 className="mt-2 text-white font-medium">Limitation of liability</h2>
                <p className="mt-3">
                  Entigo is provided as it is. We are not responsible for damage to any device you open, for data you lose, or for any decision you make based on these models. Do not open or disassemble your own devices based on this site; doing so may damage them or void warranties.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>07</span>
                <h2 className="mt-2 text-white font-medium">Changes</h2>
                <p className="mt-3">
                  We may update these terms. The "Last updated" date above will change when we do.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>08</span>
                <h2 className="mt-2 text-white font-medium">Contact</h2>
                <p className="mt-3">
                  If you have a question about these terms, contact us at{" "}
                  <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: "inherit" }}>{CONTACT_EMAIL}</a>.
                </p>
              </p>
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
