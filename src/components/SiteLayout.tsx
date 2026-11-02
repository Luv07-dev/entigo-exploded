import { Suspense } from "react";
import { Outlet, useLocation } from "react-router";
import { RouteLoading } from "@/lib/route-loading";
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
        {/* The nav and footer stay put while a lazy page arrives; only the
            outlet falls back, so a route change never flashes a blank screen
            or throws the visitor out of the site chrome. */}
        <Suspense fallback={<RouteLoading compact />}>
          <Outlet />
        </Suspense>
      </div>
      {!isToolView && <SiteFooter />}
    </div>
  );
}
