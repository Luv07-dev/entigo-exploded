import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { AnimatePresence } from "motion/react";
import { lazy, Suspense, useEffect } from "react";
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
import { PAGE_IMPORTS } from "@/lib/prefetch";
import { VlyToolbar } from "../../vly-toolbar-readonly";

/*
 * Only the home page ships with the entry. Everything else is fetched when it
 * is opened, and warmed from the home page once its hero has drawn. Before
 * this split, a visitor on the opening screen downloaded the explorer, the
 * library, the compare bench, the scanner and every legal page before they
 * could see the first model.
 */
import Landing from "@/pages/Landing";

const Library = lazy(PAGE_IMPORTS.library);
const Compare = lazy(PAGE_IMPORTS.compare);
const Explorer = lazy(PAGE_IMPORTS.explorer);
const MyDevices = lazy(PAGE_IMPORTS.myDevices);
const About = lazy(PAGE_IMPORTS.about);
const Terms = lazy(PAGE_IMPORTS.terms);
const Privacy = lazy(PAGE_IMPORTS.privacy);
const Disclaimer = lazy(PAGE_IMPORTS.disclaimer);
const Cookies = lazy(PAGE_IMPORTS.cookies);
const Contact = lazy(PAGE_IMPORTS.contact);
const MouseAssembly = lazy(PAGE_IMPORTS.mouseAssembly);
const PendriveDebug = lazy(PAGE_IMPORTS.pendriveDebug);
const NotFound = lazy(PAGE_IMPORTS.notFound);
const AuthPage = lazy(PAGE_IMPORTS.auth);

import "@/index.css";

/** The iPhone the home page opens with; it is also the final CTA's target. */
export const HERO_ID = "phone-iphone-17-pro-max";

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
