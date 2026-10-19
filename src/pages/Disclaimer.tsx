import { Link } from "react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { Section, SectionHeader, SectionLabel } from "@/components/Section";

import { CONTACT_EMAIL } from "@/lib/contact";


const LAST_UPDATED = "19 October 2026";

export default function DisclaimerPage() {
  return (
    <main>
      <div className="mx-auto max-w-[720px] px-4 py-12 md:py-20">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 text-xs uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
            <span className="label-mono">Legal</span>
          </div>

          <h1 className="display-2 headline-fade mt-3">Disclaimer</h1>

          <p className="mt-4 text-sm" style={{ color: "var(--text-tertiary)" }}>
            Last updated: {LAST_UPDATED}
          </p>

          <Section id="intro">
            <SectionHeader
              label="Disclaimer"
              title="What these models are, and what they are not."
              body="A short note because the boundary matters."
            />

            <div className="mt-14 space-y-6 text-base leading-7" style={{ color: "#C8C8C8" }}>
              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>01</span>
                <h2 className="mt-2 text-white font-medium">What the 3D models show</h2>
                <p className="mt-3">
                  The 3D models on Entigo show the manufacturer&apos;s typical design for a device: the kind of board, shell, connector and parts that device usually ships with. They are not a scan of any specific unit.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>02</span>
                <h2 className="mt-2 text-white font-medium">What they are for</h2>
                <p className="mt-3">
                  The models are for education. They help you see how a device is put together and what the parts are for.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>03</span>
                <h2 className="mt-2 text-white font-medium">Trademarks</h2>
                <p className="mt-3">
                  Product names and company names such as SanDisk, Kingston, Samsung and others are trademarks of their owners. Entigo is not affiliated with or endorsed by them.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>04</span>
                <h2 className="mt-2 text-white font-medium">Do not open based on this site</h2>
                <p className="mt-3">
                  Do not open or disassemble your own devices based on this site. Doing so may damage them or void their warranties.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>05</span>
                <h2 className="mt-2 text-white font-medium">No claim to read flash</h2>
                <p className="mt-3">
                  We do not claim to read the contents of flash chips.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>06</span>
                <h2 className="mt-2 text-white font-medium">Contact</h2>
                <p className="mt-3">
                  If the site seems wrong on a real part, tell us at{" "}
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
