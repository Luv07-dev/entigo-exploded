import { Link, useLocation } from "react-router";
import { EntigoLogo } from "./EntigoLogo";

import { CONTACT_EMAIL } from "@/lib/contact";
const LINKS = [
  { to: "/library", label: "Library" },
  { to: "/about", label: "About" },
];

const QUICK_LINKS = [
  { to: "/library", label: "Library" },
  { to: "/my-devices", label: "My devices" },
  { to: "/about", label: "About" },
]


/**
 * A slim sticky bar: logo, three links, one white action. Backdrop blur and a
 * single bottom hairline — the same treatment Vercel gives its own header.
 */
export function SiteNav() {
  const { pathname } = useLocation();

  return (
    <header
      className="sticky top-0 z-50 w-full"
      style={{
        // No backdrop filter. A frosted bar over a page with a live 3D canvas
        // behind it is one of the most expensive things on the site: the
        // browser re-filters the whole strip every single frame the model
        // moves, and this one is pinned over every page. Opaque black is what
        // the blur was resolving to anyway — there is nothing behind it but
        // the page's own black.
        backgroundColor: "rgba(0,0,0,0.94)",
        borderBottom: "1px solid var(--hairline)",
      }}
    >
      <div
        className="shell flex items-center justify-between gap-4"
        style={{ height: "var(--nav-height)" }}
      >
        <Link
          to="/"
          className="flex items-center gap-2 text-white transition-opacity hover:opacity-80"
          aria-label="Entigo home"
        >
          <EntigoLogo size={19} withWordmark />
        </Link>

        <nav className="hidden items-center gap-1 sm:flex">
          {LINKS.map((link) => {
            const active = pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                className="rounded-md px-3 py-2 text-sm transition-colors"
                style={{ color: active ? "#fff" : "var(--text-secondary)" }}
              >
                {link.label}
              </Link>
            );
          })}
          <div className="-ml-px border-l border-l-[#2A2A2A]" />
          <Link
            to="/terms"
            className="rounded-md px-3 py-2 text-sm transition-colors"
            style={{ color: pathname.startsWith("/terms") ? "#fff" : "var(--text-secondary)" }}
          >
            Terms
          </Link>
          <Link
            to="/privacy"
            className="rounded-md px-3 py-2 text-sm transition-colors"
            style={{ color: pathname.startsWith("/privacy") ? "#fff" : "var(--text-secondary)" }}
          >
            Privacy
          </Link>
          <Link
            to="/disclaimer"
            className="rounded-md px-3 py-2 text-sm transition-colors"
            style={{ color: pathname.startsWith("/disclaimer") ? "#fff" : "var(--text-secondary)" }}
          >
            Disclaimer
          </Link>
          {typeof CONTACT_EMAIL === "string" && CONTACT_EMAIL.length > 0 && (
            <Link
              to="/contact"
              className="rounded-md px-3 py-2 text-sm transition-colors"
              style={{ color: pathname.startsWith("/contact") ? "#fff" : "var(--text-secondary)" }}
            >
              Contact
            </Link>
          )}
          {typeof CONTACT_EMAIL === "string" && CONTACT_EMAIL.length > 0 && (
            <Link
              to="/cookies"
              className="rounded-md px-3 py-2 text-sm transition-colors"
              style={{ color: pathname.startsWith("/cookies") ? "#fff" : "var(--text-secondary)" }}
            >
              Cookies
            </Link>
          )}

        </nav>

        <div className="flex items-center gap-2">
          <nav className="flex items-center gap-1 sm:hidden">
            {QUICK_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="rounded-md px-2 py-2 text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <Link to="/my-devices" className="btn btn-primary btn-sm">
            Scan my device
          </Link>
        </div>
      </div>
    </header>
  );
}
