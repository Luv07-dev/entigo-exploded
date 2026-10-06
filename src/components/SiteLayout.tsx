import { Outlet, useLocation } from "react-router";
import { SiteNav } from "./SiteNav";
import { SiteFooter } from "./SiteFooter";

/**
 * Shared chrome. The explorer is a working view rather than a page, so it keeps
 * the bar but drops the footer and runs edge to edge.
 */
export function SiteLayout() {
  const { pathname } = useLocation();
  const isToolView = pathname.startsWith("/explorer");

  return (
    <div className="flex min-h-screen flex-col bg-black">
      <SiteNav />
      <div className={isToolView ? "flex-1" : "flex-1"}>
        <Outlet />
      </div>
      {!isToolView && <SiteFooter />}
    </div>
  );
}
