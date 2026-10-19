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

import "@/index.css";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

export const HERO_ID = (import.meta.env.VITE_HERO_DEVICE_ID as string | undefined) || "sandisk-cruzer-blade";

import Landing from "@/pages/Landing";
import Library from "@/pages/Library";
import Explorer from "@/pages/Explorer";
import MyDevices from "@/pages/MyDevices";
import About from "@/pages/About";
import AuthPage from "@/pages/Auth";
import MouseAssembly from "@/pages/MouseAssembly";
import PendriveDebug from "@/pages/PendriveDebug";
import NotFound from "@/pages/NotFound";
import Terms from "@/pages/Terms";
import Privacy from "@/pages/Privacy";
import Privacy from "@/pages/Privacy";
import Disclaimer from "@/pages/Disclaimer";
import Cookies from "@/pages/Cookies";
import Contact from "@/pages/Contact";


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
            {/*
              The assembly test is a development view rather than a product
              page: it is public on purpose, because the model is the subject.
            */}
            <Route path="/debug/mouse-assembly" element={<MouseAssembly />} />
            <Route path="/debug/pendrive" element={<PendriveDebug />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/disclaimer" element={<Disclaimer />} />
            <Route path="/contact" element={<Contact />} />
          </Route>
          <Route
            path="/auth"
            element={
              <PageTransition>
                <AuthPage redirectAfterAuth="/library" />
              </PageTransition>
            }
          />
          <Route
            path="/terms"
            element={
              <PageTransition>
                <Terms />
              </PageTransition>
            }
          />
          <Route
            path="/privacy"
            element={
              <PageTransition>
                <Privacy />
              </PageTransition>
            }
          />
          <Route
            path="/disclaimer"
            element={
              <PageTransition>
                <Disclaimer />
              </PageTransition>
            }
          />
          <Route
            path="/cookies"
            element={
              <PageTransition>
                <Cookies />
              </PageTransition>
            }
          />
          <Route
            path="/contact"
            element={
              <PageTransition>
                <Contact />
              </PageTransition>
            }
          />
          <Route
            path="*"
            element={
              <PageTransition>
                <NotFound />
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
