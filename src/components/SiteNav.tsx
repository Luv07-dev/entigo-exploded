import { Link, useLocation } from "react-router";
import { EntigoLogo } from "./EntigoLogo";

const LINKS = [
  { to: "/library", label: "Library" },
  { to: "/compare", label: "Compare" },
  { to: "/my-devices", label: "My devices" },
  { to: "/about", label: "About" },
];

/**
 * A slim sticky bar: logo, three links, one white action. Opaque black with a
 * single bottom hairline — the same treatment Vercel gives its own header. No
 * backdrop filter: a frosted bar pinned over a live 3D canvas is re-filtered
 * every frame, and it was resolving to black anyway.
 */
export function SiteNav() {
  const { pathname } = useLocation();

  return (
    <header
      className="sticky top-0 z-50 w-full"
      style={{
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

        <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">
          {LINKS.map((link) => {
            const active = pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                aria-current={active ? "page" : undefined}
                className="rounded-md px-3 py-2 text-sm transition-colors hover:text-white"
                style={{ color: active ? "#fff" : "var(--text-secondary)" }}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <nav className="flex items-center gap-1 sm:hidden" aria-label="Primary">
            {/* Four links plus the action does not fit a 360 px phone; About
                is in the footer, so the small screen keeps the three that
                lead into the product. */}
            {LINKS.filter((link) => link.to !== "/about").map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="rounded-md px-2 py-2 text-sm"
                style={{
                  color: pathname.startsWith(link.to) ? "#fff" : "var(--text-secondary)",
                }}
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
