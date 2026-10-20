import { Link } from "react-router";
import { EntigoLogo } from "./EntigoLogo";
import { CONTACT_EMAIL } from "@/lib/contact";

const EXPLORE_LINKS = [
  { to: "/library", label: "Device library" },
  { to: "/my-devices", label: "Scan my device" },
  { to: "/about", label: "How it is made" },
];

const LEGAL_LINKS = [
  { to: "/terms", label: "Terms" },
  { to: "/privacy", label: "Privacy" },
  { to: "/disclaimer", label: "Disclaimer" },
  { to: "/cookies", label: "Cookies" },
];

const hasContact = typeof CONTACT_EMAIL === "string" && CONTACT_EMAIL.length > 0;

function LinkColumn({
  title,
  links,
  className,
}: {
  title: string;
  links: Array<{ to: string; label: string }>;
  className?: string;
}) {
  return (
    <nav aria-label={title} className={className}>
      <p className="label-mono">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map((link) => (
          <li key={link.to}>
            <Link to={link.to} className="footer-link">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SiteFooter() {
  const legal = hasContact ? [...LEGAL_LINKS, { to: "/contact", label: "Contact" }] : LEGAL_LINKS;

  return (
    <footer className="relative">
      <div aria-hidden className="rule-fade" />

      <div className="shell grid gap-10 py-14 md:grid-cols-12">
        <div className="md:col-span-6">
          <div className="text-white">
            <EntigoLogo size={19} withWordmark />
          </div>
          <p
            className="mt-4 max-w-xs text-sm leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Exploded views of the hardware you actually own. Choose a device, pull it
            apart, and read what every part is for.
          </p>

          <div className="mt-8">
            <p className="label-mono">Founder</p>
            <p className="mt-2 text-[15px] font-medium leading-tight text-white">Luv Moond</p>
            <p
              className="mt-1.5 max-w-xs text-[13px] leading-snug"
              style={{ color: "var(--text-secondary)" }}
            >
              Founded Entigo to show what is inside the hardware you own.
            </p>
          </div>
        </div>

        <LinkColumn title="Explore" links={EXPLORE_LINKS} className="md:col-span-3" />
        <LinkColumn title="Legal" links={legal} className="md:col-span-3" />
      </div>

      <div className="shell">
        <p
          className="max-w-3xl pb-8 text-xs leading-relaxed"
          style={{ color: "var(--text-tertiary)" }}
        >
          Entigo shows how a kind of device is typically built, not a scan of the unit on
          your desk. Where a device is recognised, we only read the vendor and product
          identifiers your browser makes available. We never claim to see inside the
          flash chip.
        </p>
      </div>

      <div style={{ borderTop: "1px solid var(--hairline)" }}>
        <div className="shell footer-bottom py-5">
          <p className="copyright text-xs">© 2026 Entigo. Founded by Luv Moond.</p>
          <p className="disclaimer text-xs">
            Brand names are trademarks of their respective owners. Not affiliated.
          </p>
        </div>
      </div>
    </footer>
  );
}
