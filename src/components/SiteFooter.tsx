import { Link } from "react-router";
import { EntigoLogo } from "./EntigoLogo";
import { DEVICE_LIBRARY } from "@/lib/devices";
import { CONTACT_EMAIL } from "@/lib/contact";

const EXPLORE = [
  { to: "/library", label: "Device library" },
  { to: "/my-devices", label: "Scan my device" },
  { to: "/about", label: "How it is made" },
  { to: "/contact", label: "Contact" },
];

const LEGAL = [
  { to: "/terms", label: "Terms of Service" },
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/disclaimer", label: "Disclaimer" },
  // The site stores a little state in the browser, so the notice is real.
  { to: "/cookies", label: "Cookies" },
];

const DEVICES = DEVICE_LIBRARY.devices
  .filter((device) => device.status === "live")
  .slice(0, 5)
  .map((device) => ({
    to: `/explorer/${device.id}`,
    label: device.name,
  }));

export function SiteFooter() {
  const hasEmail = CONTACT_EMAIL.length > 0;

  return (
    <footer className="relative">
      <div aria-hidden className="rule-fade" />
      <div className="shell grid grid-cols-2 gap-x-6 gap-y-10 py-14 md:grid-cols-12 md:gap-8 md:py-16">
        <div className="col-span-2 md:col-span-4">
          <div className="text-white">
            <EntigoLogo size={20} withWordmark />
          </div>
          <p
            className="mt-4 max-w-xs text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Exploded views of the hardware you actually own. Choose a device, pull
            it apart, and read what every part is for.
          </p>
          <Link to="/library" className="footer-link mono mt-6 inline-flex text-[11px] uppercase tracking-widest">
            Open the library →
          </Link>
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
            {!hasEmail && (
              <li>
                <span className="text-sm" style={{ color: "var(--text-tertiary)" }}>
                  Contact
                </span>
              </li>
            )}
          </ul>
        </nav>

        <div className="col-span-2 md:col-span-4">
          <p className="label-mono">Devices</p>
          <ul className="mt-4 space-y-3">
            {DEVICES.map((device) => (
              <li key={device.to}>
                <Link to={device.to} className="group flex items-baseline justify-between gap-4">
                  <span className="text-sm text-white/80 transition-colors group-hover:text-white">
                    {device.label}
                  </span>
                  <span className="mono shrink-0 text-[10px] uppercase" style={{ color: "var(--text-tertiary)" }}>
                    Open
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/library" className="footer-link mono mt-5 inline-flex text-[11px] uppercase tracking-widest">
            All {DEVICE_LIBRARY.devices.filter((device) => device.status === "live").length} devices →
          </Link>
        </div>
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
