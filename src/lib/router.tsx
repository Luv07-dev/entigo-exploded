import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { AnimatePresence } from "motion/react";
import { Suspense, useEffect } from "react";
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

import Landing from "@/pages/Landing";
import Library from "@/pages/Library";
import Compare from "@/pages/Compare";
import Explorer from "@/pages/Explorer";
import MyDevices from "@/pages/MyDevices";
import About from "@/pages/About";
import Terms from "@/pages/Terms";
import Privacy from "@/pages/Privacy";
import Disclaimer from "@/pages/Disclaimer";
import Cookies from "@/pages/Cookies";
import Contact from "@/pages/Contact";
import MouseAssembly from "@/pages/MouseAssembly";
import PendriveDebug from "@/pages/PendriveDebug";
import NotFound from "@/pages/NotFound";
import AuthPage from "@/pages/Auth";

import "@/index.css";

/** The drive the home page opens with: SanDisk's 128 GB Ultra Fit. */
export const HERO_ID = "earbuds-live";

/**
 * The Convex deployment this build talks to.
 *
 * It is written down rather than read from `VITE_CONVEX_URL`: the env file that
 * shipped with the project still names the deployment from its first setup, and
 * a browser pointed there never reaches the functions or the search keys. This
 * is the one `convex dev` and the hosted deploy both target, so the app, the
 * search action and its Serper key all live in the same place.
 */
const CONVEX_URL = "https://qualified-orca-26.convex.cloud";

const convex = new ConvexReactClient(CONVEX_URL);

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
            <Route path="/compare" element={<Compare />} />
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

export function EntigoRouter() {
  return (
    <RootErrorBoundary>
      <ToolbarErrorBoundary>
        <VlyToolbar />
      </ToolbarErrorBoundary>
      <ConvexAuthProvider client={convex}>
        <BrowserRouter>
          <RouteSyncer />
          <Suspense fallback={<RouteLoading />}>
            <AppRoutes />
          </Suspense>
        </BrowserRouter>
        <Toaster />
      </ConvexAuthProvider>
    </RootErrorBoundary>
  );
}

export { EntigoRouter as default };
