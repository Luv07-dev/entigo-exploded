import { Link } from "react-router";
import { EntigoLogo } from "./EntigoLogo";
import { DEVICE_LIBRARY } from "@/lib/devices";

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
                  className="transition-colors hover:text-white"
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
                    className="transition-colors hover:text-white"
                    style={{ color: "var(--text-secondary)" }}
                    onMouseEnter={(event) => {
                      const target = event.currentTarget as HTMLElement;
                      target.style.color = "white";
                    }}
                    onMouseLeave={(event) => {
                      const target = event.currentTarget as HTMLElement;
                      target.style.color = "";
                    }}
                    onFocus={(event) => {
                      const target = event.currentTarget as HTMLElement;
                      target.style.color = "white";
                    }}
                    onBlur={(event) => {
                      const target = event.currentTarget as HTMLElement;
                      target.style.color = "";
                    }}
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
        </div>
      </div>

      <div className="shell pb-12">
        <p
          className="max-w-3xl text-xs leading-relaxed"
          style={{ color: "var(--text-tertiary)", borderTop: "1px solid var(--hairline)", paddingTop: 20 }}
        >
          Entigo draws the manufacturer&apos;s typical design for a device — the
          kind of board and parts that model usually ships with — not a scan of
          the unit in your pocket. Where a drive is recognised, we only ever read
          the vendor and product identifiers your browser makes available. We
          never claim to see inside the flash chip.
        </p>
      </div>
    </footer>
  );
}
