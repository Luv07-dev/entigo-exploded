import { Link } from "react-router";
import { EntigoLogo } from "./EntigoLogo";
import { DEVICE_LIBRARY } from "@/lib/devices";

/**
 * One place for the contact email constant. While this is empty, the Contact
 * link is hidden so nothing breaks on the rendered page.
 */
const CONTACT_EMAIL: string = "";

export function SiteFooter() {
  // Counted by category, not by model: seven drives exist, but one family does.
  const liveCategories = DEVICE_LIBRARY.categories.filter((category) =>
    DEVICE_LIBRARY.devices.some(
      (device) => device.category === category.id && device.status === "live",
    ),
  ).length;
  const plannedCategories = DEVICE_LIBRARY.categories.length - liveCategories;

  return (
    <footer className="relative">
      <div aria-hidden className="rule-fade" />
      <div className="shell grid gap-10 py-14 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="text-white">
            <EntigoLogo size={19} withWordmark />
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Exploded views of the hardware you actually own. Choose a device,
            pull it apart, and read what every part is for.
          </p>

          <div className="mt-6 grid gap-1 text-center" style={{ color: "var(--text-tertiary)" }}>
            <FounderBlock />
          </div>
        </div>

        <nav className="md:col-span-3">
          <p className="label-mono">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {[
              { to: "/library", label: "Device library" },
              { to: "/my-devices", label: "Scan my device" },
              { to: "/about", label: "How it is made" },
              { to: "/explorer/pendrive", label: "USB flash drive" },
            ].map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="footer-link"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav className="md:col-span-4">
          <p className="label-mono">Legal</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {[
              { to: "/terms", label: "Terms of Service" },
              { to: "/privacy", label: "Privacy Policy" },
              { to: "/disclaimer", label: "Disclaimer" },
              ...(CONTACT_EMAIL ? [{ to: "/cookies", label: "Cookies" }] : []),
              { to: "/contact", label: "Contact" },
            ]
              .filter((link) => !!link)
              .map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="footer-link"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>

        <div className="md:col-span-3">
          <p className="label-mono">Model set</p>
          <div className="mono mt-4 space-y-2.5 text-xs" style={{ color: "var(--text-tertiary)" }}>
            <p>
              {liveCategories} live · {plannedCategories} planned
            </p>
            <p>Revision {DEVICE_LIBRARY.updated}</p>
            <p>Procedural geometry · no model files</p>
          </div>
        </nav>

      </div>

      <p
        className="max-w-3xl text-xs leading-relaxed"
        style={{ color: "var(--text-tertiary)" }}
      >
        Entigo draws the manufacturer&apos;s typical design for a device — the
        kind of board and parts that model usually ships with — not a scan of
        the unit in your pocket. Where a drive is recognised, we only ever read
        the vendor and product identifiers your browser makes available. We
        never claim to see inside the flash chip.
      </p>

      <div
        style={{
          borderTop: "1px solid var(--hairline)",
          paddingTop: 20,
        }}
      >
        <div className="shell flex items-center justify-between gap-6">
          <div>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              © 2026 Entigo. Founded by Luv Moond.
            </p>
          </div>
          <div>
            <p className="text-xs" style={{ color: "var(--text-tertiary)" }}>
              Brand names are trademarks of their respective owners. Not affiliated.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FounderBlock() {
  return (
    <>
      <p
        className="label-mono"
        style={{
          color: "#8A8A8A",
          fontSize: 11,
          lineHeight: 1.2,
        }}
      >
        FOUNDER
      </p>
      <p
        className="mt-1"
        style={{
          color: "white",
          fontSize: 15,
          lineHeight: 1.25,
          fontWeight: 500,
        }}
      >
        Luv Moond
      </p>
      <p
        className="mt-1.5"
        style={{
          color: "var(--text-secondary)",
          fontSize: 13,
          lineHeight: 1.4,
        }}
      >
        Founded Entigo to show what is inside the hardware you own.
      </p>
    </>
  );
}
