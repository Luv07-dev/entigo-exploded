import { Link } from "react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { Section, SectionHeader, SectionLabel } from "@/components/Section";

import { CONTACT_EMAIL } from "@/lib/contact";


const LAST_UPDATED = "19 October 2026";

export default function CookiesPage() {
  return (
    <main>
      <div className="mx-auto max-w-[720px] px-4 py-12 md:py-20">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 text-xs uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
            <span className="label-mono">Legal</span>
          </div>

          <h1 className="display-2 headline-fade mt-3">Cookies</h1>

          <p className="mt-4 text-sm" style={{ color: "var(--text-tertiary)" }}>
            Last updated: {LAST_UPDATED}
          </p>

          <Section id="intro">
            <SectionHeader
              label="Cookies"
              title="What is stored in your browser."
              body="The short version is that the site stores a little state in your browser so the viewer remembers where you left it. It does not use advertising or analytics cookies."
            />

            <div className="mt-14 space-y-6 text-base leading-7" style={{ color: "#C8C8C8" }}>
              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>01</span>
                <h2 className="mt-2 text-white font-medium">What we mean by cookies</h2>
                <p className="mt-3">
                  "Cookies" here means any small piece of data the site keeps in your browser. That can include cookies, localStorage, sessionStorage or similar browser storage. Entigo uses browser storage, not advertising or analytics services.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>02</span>
                <h2 className="mt-2 text-white font-medium">What is stored</h2>
                <p className="mt-3">
                  The site stores viewer state in your browser. That can include the camera direction and the explode amount for the 3D viewer, so the view is where you left it when you come back. If you use the "Scan my device" feature, the site also keeps the list of devices the browser has made available to it, so you do not have to re-choose every time.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>03</span>
                <h2 className="mt-2 text-white font-medium">What is not stored</h2>
                <p className="mt-3">
                  The site does not use tracking cookies, advertising cookies or analytics cookies. It does not store the contents of any device you connect. Device scan data stays in your browser and is not sent anywhere.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>04</span>
                <h2 className="mt-2 text-white font-medium">Your choices</h2>
                <p className="mt-3">
                  You can clear this data using your browser's normal settings. You can also refuse the browser's request to access a device. If you do, the site will not receive any device identifiers.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>05</span>
                <h2 className="mt-2 text-white font-medium">Changes</h2>
                <p className="mt-3">
                  We may update this notice. The "Last updated" date above will change when we do.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>06</span>
                <h2 className="mt-2 text-white font-medium">Contact</h2>
                <p className="mt-3">
                  If you have a question about cookies or browser storage, contact us at{" "}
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
