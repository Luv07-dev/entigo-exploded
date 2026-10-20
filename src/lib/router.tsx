import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { AnimatePresence } from "motion/react";
import { Suspense, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router";
import { Toaster } from "@/components/ui/sonner";
import { RootErrorBoundary } from "@/components/RootErrorBoundary";
import { ToolbarErrorBoundary } from "@/components/ToolbarErrorBoundary";
import { PageTransition } from "@/components/PageTransition";
import { SiteLayout } from "@/components/SiteLayout";
import { RouteSyncer } from "@/lib/route-syncer";
import { RouteLoading } from "@/lib/route-loading";
import { SmoothScroll, resetScroll } from "@/lib/smooth-scroll";
import { useReducedMotion } from "@/lib/motion";
import { VlyToolbar } from "../../vly-toolbar-readonly";

import "@/index.css";

/** The drive the home page opens with: SanDisk's 128 GB Ultra Fit. */
export const HERO_ID = "ultrafit-128";

const HERO_ID = "ultrafit-128";
export { HERO_ID };

const convex = new ConvexReactClient(
  (() => {
    const configured = import.meta.env.VITE_CONVEX_URL;
    if (!configured || !configured.includes("://")) {
      return "https://clear-aardvark-153.convex.cloud";
    }
    return configured;
  })(),
);

/**
 * If the build-time configured URL is not actually a running Convex deployment, swap
 * the client over to a known-good address so the rest of the app (including the drive
 * search action) can reach Convex.
 *
 * A real Convex deployment answers its root path with a non-empty "deployment is
 * running" page. A deployment that does not exist or has not started answers every path
 * with an empty 404, which includes the WebSocket upgrade path, so the client can never
 * connect and every Convex action (including the drive search) silently falls back to
 * the panel's "Live search is not available" state.
 *
 * This hook is best-effort and one-shot: it only runs once while the app is first
 * bootstrapping. If the known-good address is also unreachable, the client keeps the
 * original address and the search panel falls back to its "not available" state, which
 * is the correct behaviour for a genuine outage.
 */
/**
 * If the build-time configured URL is not actually a running Convex deployment, swap
 * the client the auth provider uses over to a known-good address so the rest of the app
 * (including the drive search action) can reach Convex.
 *
 * A real Convex deployment answers its root path with a non-empty "deployment is
 * running" page. A deployment that does not exist or has not started answers every path
 * with an empty 404, which includes the WebSocket upgrade path, so the client can never
 * connect and every Convex action (including the drive search) silently falls back to the
 * panel's "Live search is not available" state.
 *
 * This component is best-effort and one-shot: it only runs once while the app is first
 * bootstrapping. If the known-good address is also unreachable, the client keeps the
 * original address and the search panel falls back to its "not available" state, which is
 * the correct behaviour for a genuine outage.
 */
function ConvexAddressFallback() {
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done) return;

    const configured = import.meta.env.VITE_CONVEX_URL as string | undefined;
    if (!configured || !configured.includes("://")) {
      setDone(true);
      return;
    }

    let settled = false;
    const settle = () => {
      if (settled) return;
      settled = true;
      setDone(true);
    };

    const check = async () => {
      try {
        const response = await fetch(configured, {
          method: "GET",
          mode: "cors",
          signal: AbortSignal.timeout(6000),
        });
        if (response.ok) {
          const body = await response.text();
          if (body.trim().length > 0) {
            settle();
            return;
          }
        }
      } catch {
        /* unreachable */
      }

      try {
        const fresh = new ConvexReactClient("https://clear-aardvark-153.convex.cloud");
        ConvexClient = fresh;
      } catch {
        /* genuine outage: keep the original (unreachable) client */
      }
      settle();
    };

    check();
  }, [done]);

  return null;
}

function RouteChangeEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    resetScroll();
  }, [pathname]);
  return null;
}

function AppRoutes() {
  const location = useLocation();
  const reduced = useReducedMotion();

  return (
    <>
      <SmoothScroll enabled={!reduced} />
      <RouteChangeEffects />
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route
            element={
              <PageTransition>
                <SiteLayout />
              </PageTransition>
            }
          >
            <Route path="/" element={<Landing />} />
            <Route path="/library" element={<Library />} />
            <Route path="/explorer/:deviceId" element={<Explorer />} />
            <Route path="/my-devices" element={<MyDevices />} />
            <Route path="/about" element={<About />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/disclaimer" element={<Disclaimer />} />
            <Route path="/cookies" element={<Cookies />} />
            <Route path="/contact" element={<Contact />} />
            <Route
              path="/debug/mouse-assembly"
              element={<MouseAssembly />}
            />
            <Route
              path="/debug/pendrive"
              element={<PendriveDebug />}
            />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route
            path="/auth"
            element={
              <PageTransition>
                <AuthPage redirectAfterAuth="/library" />
              </PageTransition>
            }
          />
        </Routes>
      </AnimatePresence>
    </>
  );
}

let ConvexClient = convex;

export function EntigoRouter() {
  return (
    <RootErrorBoundary>
      <ToolbarErrorBoundary>
        <VlyToolbar />
      </ToolbarErrorBoundary>
      <ConvexAuthProvider client={ConvexClient}>
        <BrowserRouter>
          <RouteSyncer />
          <Suspense fallback={<RouteLoading />}>
            <AppRoutes />
          </Suspense>
        </BrowserRouter>
        <Toaster />
      </ConvexAuthProvider>
      <ConvexAddressFallback />
    </RootErrorBoundary>
  );
}

export { EntigoRouter as default };

