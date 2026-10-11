import { Link, useLocation } from "react-router";
import { EntigoLogo } from "./EntigoLogo";

const LINKS = [
  { to: "/library", label: "Library" },
  { to: "/my-devices", label: "My devices" },
  { to: "/about", label: "About" },
];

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
        // A frosted bar over a page with a live 3D canvas behind it is one of
        // the most expensive things on the site: the browser re-filters the
        // strip every frame the model moves. 8px is still glass, and it costs
        // a fraction of what 14px does on a machine without a discrete GPU.
        backdropFilter: "saturate(150%) blur(8px)",
        WebkitBackdropFilter: "saturate(150%) blur(8px)",
        backgroundColor: "rgba(0,0,0,0.8)",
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
        </nav>

        <div className="flex items-center gap-2">
          <nav className="flex items-center gap-1 sm:hidden">
            <Link
              to="/library"
              className="rounded-md px-2 py-2 text-sm"
              style={{ color: "var(--text-secondary)" }}
            >
              Library
            </Link>
          </nav>
          <Link to="/my-devices" className="btn btn-primary btn-sm">
            Scan my device
          </Link>
        </div>
      </div>
    </header>
  );
}
