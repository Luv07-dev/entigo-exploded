import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { motion } from "motion/react";
import { Menu, X } from "@/lib/icons";
import { SPRING } from "@/lib/motion";
import { prefetchPath } from "@/lib/prefetch";
import { EntigoLogo } from "./EntigoLogo";

const LINKS = [
  { to: "/library", label: "Library" },
  { to: "/compare", label: "Compare" },
  { to: "/my-devices", label: "My devices" },
  { to: "/about", label: "About" },
];

/**
 * A slim sticky bar: logo, four links, one white action.
 *
 * Phones get the same bar with the links folded into a menu button. The old
 * version tried to keep four links, the wordmark and the call to action on one
 * 360 px line, which wrapped the links and pushed the bar taller than the space
 * the hero had reserved for it. The action shortens to "Scan" below 640 px so
 * the header stays one row even at 320 px.
 */
export function SiteNav() {
  const { pathname } = useLocation();
  // Store which route the menu was opened on. A navigation changes the path,
  // so the menu closes without an effect that sets state after render.
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const headerRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setOpenPath(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenPath(null);
      menuButtonRef.current?.focus();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 w-full"
      style={{
        // Frosted, not opaque: the hero's shader and the page's light leaks
        // keep moving under the bar as you scroll, which reads as depth rather
        // than as a black strip pasted over the page. The tint stays dark
        // enough that white type never loses contrast.
        backgroundColor: "rgba(4,4,5,0.72)",
        borderBottom: "1px solid var(--hairline)",
        backdropFilter: "blur(18px) saturate(140%)",
        WebkitBackdropFilter: "blur(18px) saturate(140%)",
      }}
    >
      <div
        className="shell flex items-center justify-between gap-3"
        style={{ height: "var(--nav-height)" }}
      >
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2 text-white transition-opacity hover:opacity-80"
          aria-label="Entigo home"
        >
          <EntigoLogo size={19} withWordmark />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {LINKS.map((link) => {
            const active = pathname.startsWith(link.to);
            return (
              <Link
                key={link.to}
                to={link.to}
                aria-current={active ? "page" : undefined}
                onPointerEnter={() => prefetchPath(link.to)}
                onPointerDown={() => prefetchPath(link.to)}
                onFocus={() => prefetchPath(link.to)}
                className="relative rounded-md px-3 py-2 text-sm transition-colors hover:text-white"
                style={{ color: active ? "#fff" : "var(--text-secondary)" }}
              >
                {/* One pill, shared between the links: when the route changes
                    it travels to the new item instead of blinking out and in.
                    That single moving piece is most of what makes a static bar
                    feel like an application rather than a set of links. */}
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-md"
                    style={{ background: "rgba(255,255,255,0.055)" }}
                    transition={{ type: "spring", ...SPRING.ui }}
                  />
                )}
                <span className="relative">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            to="/my-devices"
            className="btn btn-primary px-3 text-[13px] md:text-sm"
            onPointerEnter={() => prefetchPath("/my-devices")}
            onPointerDown={() => prefetchPath("/my-devices")}
            onFocus={() => prefetchPath("/my-devices")}
            style={{ height: 36 }}
          >
            <span className="sm:hidden">Scan</span>
            <span className="hidden sm:inline">Scan my device</span>
          </Link>

          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setOpenPath(open ? null : pathname)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className="flex h-9 w-9 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/5 hover:text-white md:hidden"
            style={{ border: "1px solid var(--hairline)" }}
          >
            {open ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-nav"
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-var(--nav-height))] overflow-y-auto overscroll-contain border-b md:hidden"
          style={{
            background: "rgba(0,0,0,0.98)",
            borderColor: "var(--hairline-strong)",
            boxShadow: "0 24px 50px rgba(0,0,0,0.55)",
          }}
        >
          <nav className="shell py-2" aria-label="Mobile primary">
            {LINKS.map((link) => {
              const active = pathname.startsWith(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setOpenPath(null)}
                  onPointerEnter={() => prefetchPath(link.to)}
                  onPointerDown={() => prefetchPath(link.to)}
                  onFocus={() => prefetchPath(link.to)}
                  aria-current={active ? "page" : undefined}
                  className="flex min-h-12 items-center justify-between gap-4 border-b py-2 text-[15px] transition-colors last:border-b-0 hover:text-white"
                  style={{
                    borderColor: "var(--hairline)",
                    color: active ? "#fff" : "var(--text-secondary)",
                  }}
                >
                  {link.label}
                  <span
                    aria-hidden
                    className="mono text-xs"
                    style={{ color: active ? "#fff" : "var(--text-tertiary)" }}
                  >
                    {active ? "●" : "→"}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
