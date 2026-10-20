import { Link } from "react-router";
import { EntigoLogo } from "./EntigoLogo";
import { DEVICE_LIBRARY } from "@/lib/devices";
import { CONTACT_EMAIL } from "@/lib/contact";

const liveDevices = DEVICE_LIBRARY.devices.filter((device) => device.status === "live").length;
const plannedDevices = DEVICE_LIBRARY.devices.length - liveDevices;

const EXPLORE = [
  { to: "/library", label: "Device library" },
  { to: "/my-devices", label: "Scan my device" },
  { to: "/about", label: "How it is made" },
  { to: "/explorer/ultrafit-128", label: "USB flash drive" },
  { to: "/about", label: "About" },
];

const LEGAL = [
  { to: "/terms", label: "Terms of Service" },
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/disclaimer", label: "Disclaimer" },
  // The site stores a little state in the browser, so the notice is real.
  { to: "/cookies", label: "Cookies" },
];

export function SiteFooter() {
  const hasEmail = CONTACT_EMAIL.length > 0;

  return (
    <footer className="relative">
      <div aria-hidden className="rule-fade" />
      <div className="shell grid gap-12 py-14 md:grid-cols-12 md:gap-8 md:py-16">
        <div className="md:col-span-4">
          <div className="text-white">
            <EntigoLogo size={19} withWordmark />
          </div>
          <p
            className="mt-4 max-w-xs text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Exploded views of the hardware you actually own. Choose a device,
            pull it apart, and read what every part is for.
          </p>
          <FounderBlock />
        </div>

        <nav className="md:col-span-2" aria-label="Explore">
          <p className="label-mono">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {EXPLORE.map((link) => (
              <li key={`${link.to}-${link.label}`}>
                <Link to={link.to} className="footer-link">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav className="md:col-span-2" aria-label="Legal">
          <p className="label-mono">Legal</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {LEGAL.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="footer-link">
                  {link.label}
                </Link>
              </li>
            ))}
            {hasEmail && (
              <li>
                <Link to="/contact" className="footer-link">
                  Contact
                </Link>
              </li>
            )}
          </ul>
        </nav>

        <div className="md:col-span-4">
          <p className="label-mono">Model set</p>
          <div className="mono mt-4 space-y-2.5 text-xs" style={{ color: "var(--text-tertiary)" }}>
            <p className="tnum">
              {liveDevices} live · {plannedDevices} planned
            </p>
            <p>Revision {DEVICE_LIBRARY.updated}</p>
            <p>Procedural geometry · no model files</p>
          </div>
        </div>
      </div>

      <div className="shell">
        <p
          className="max-w-3xl pb-6 text-xs leading-relaxed"
          style={{ color: "var(--text-tertiary)" }}
        >
          Entigo draws the manufacturer&apos;s typical design for a device — the
          kind of board and parts that model usually ships with — not a scan of
          the unit in your pocket. Where a drive is recognised, we only ever read
          the vendor and product identifiers your browser makes available. We
          never claim to see inside the flash chip.
        </p>
      </div>

      <div style={{ borderTop: "1px solid var(--hairline)" }}>
        <div className="shell flex flex-col gap-2 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs" style={{ color: "var(--text-tertiary)" }}>
            © 2026 Entigo. Founded by Luv Moond.
          </p>
          <p className="text-xs" style={{ color: "var(--text-tertiary)" }}>
            Brand names are trademarks of their respective owners. Not affiliated.
          </p>
        </div>
      </div>
    </footer>
  );
}

function FounderBlock() {
  return (
    <div className="mt-7">
      <p
        className="label-mono"
        style={{ color: "#8A8A8A", fontSize: 11, lineHeight: 1.2 }}
      >
        Founder
      </p>
      <p
        className="mt-1"
        style={{ color: "white", fontSize: 15, lineHeight: 1.25, fontWeight: 500 }}
      >
        Luv Moond
      </p>
      <p
        className="mt-1.5 max-w-[240px] text-[13px] leading-snug"
        style={{ color: "var(--text-secondary)" }}
      >
        Founded Entigo to show what is inside the hardware you own.
      </p>
    </div>
  );
}
