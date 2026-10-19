import { Link } from "react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { Section, SectionHeader, SectionLabel } from "@/components/Section";

import { CONTACT_EMAIL } from "@/lib/contact";


const LAST_UPDATED = "19 October 2026";

export default function PrivacyPage() {
  return (
    <main>
      <div className="mx-auto max-w-[720px] px-4 py-12 md:py-20">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 text-xs uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
            <span className="label-mono">Legal</span>
          </div>

          <h1 className="display-2 headline-fade mt-3">Privacy Policy</h1>

          <p className="mt-4 text-sm" style={{ color: "var(--text-tertiary)" }}>
            Last updated: {LAST_UPDATED}
          </p>

          <Section id="intro">
            <SectionHeader
              label="Privacy"
              title="Plain-language privacy for Entigo."
              body="This is the short, honest version. The site is a small independent project, not a platform."
            />

            <div className="mt-14 space-y-6 text-base leading-7" style={{ color: "#C8C8C8" }}>
              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>01</span>
                <h2 className="mt-2 text-white font-medium">Who we are</h2>
                <p className="mt-3">
                  Entigo is an independent project founded by Luv Moond. Its point is to show the inside of the hardware people already own, one exploded part at a time.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>02</span>
                <h2 className="mt-2 text-white font-medium">What data this site handles</h2>
                <p className="mt-3">
                  The site does not ask for an account and does not ask you to upload anything. It is a visual tool for a device and its parts.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>03</span>
                <h2 className="mt-2 text-white font-medium">Device scanning</h2>
                <p className="mt-3">
                  On the "Scan my device" page, the site may ask your browser to access a USB or HID device. If you allow it, the browser can make available the identifiers your device reports: the vendor ID, product ID, product name, and, for a volume opened through the File System Access API, the volume label.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>04</span>
                <h2 className="mt-2 text-white font-medium">What scanning does not read</h2>
                <p className="mt-3">
                  Device scan data stays in your browser. It is not sent anywhere. We also do not claim to read the contents of the flash chip inside a device.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>05</span>
                <h2 className="mt-2 text-white font-medium">Storage in your browser</h2>
                <p className="mt-3">
                  The site stores a little state in your browser so the viewer remembers where you left it. That can include the camera direction and the explode amount for the 3D viewer. If you use device scanning, the site also keeps the list of devices the browser has made available, so you do not have to re-choose every time. This uses browser storage, not a server account.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>06</span>
                <h2 className="mt-2 text-white font-medium">Third-party services</h2>
                <p className="mt-3">
                  The site is hosted by a third-party platform. That means the hosting provider may see normal request logs. The project itself does not run analytics or advertising services.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>07</span>
                <h2 className="mt-2 text-white font-medium">Your choices</h2>
                <p className="mt-3">
                  You can clear this data using your browser's normal settings. You can also refuse the browser's request to access a device. If you do, the site will not receive any device identifiers.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>08</span>
                <h2 className="mt-2 text-white font-medium">Children</h2>
                <p className="mt-3">
                  This site is not aimed at children, and we do not knowingly collect personal data from children.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>09</span>
                <h2 className="mt-2 text-white font-medium">Changes</h2>
                <p className="mt-3">
                  We may update this policy. The "Last updated" date above will change when we do.
                </p>
              </p>

              <p>
                <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>10</span>
                <h2 className="mt-2 text-white font-medium">Contact</h2>
                <p className="mt-3">
                  If you have a privacy question, contact us at{" "}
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
