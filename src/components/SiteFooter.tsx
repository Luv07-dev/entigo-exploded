import { Link } from "react-router";
import { EntigoLogo } from "./EntigoLogo";
import { CONTACT_EMAIL } from "@/lib/contact";

const EXPLORE = [
  { to: "/library", label: "Device library" },
  { to: "/my-devices", label: "Scan my device" },
  { to: "/about", label: "How it is made" },
  { to: "/explorer/ultrafit-128", label: "USB flash drive" },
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
      <div className="shell flex flex-col items-center py-14 text-center md:py-16">
        <div className="text-white">
          <EntigoLogo size={20} withWordmark />
        </div>
        <p
          className="mt-4 max-w-sm text-sm leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          Exploded views of the hardware you actually own. Choose a device, pull
          it apart, and read what every part is for.
        </p>

        <nav
          aria-label="Footer"
          className="mt-10 flex w-full flex-col items-start gap-10 sm:flex-row sm:justify-center sm:gap-24"
        >
          <div>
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
          </div>

          <div>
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
          </div>
        </nav>
      </div>

      <div style={{ borderTop: "1px solid var(--hairline)" }}>
        <div className="shell flex flex-col items-center gap-2 py-5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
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
