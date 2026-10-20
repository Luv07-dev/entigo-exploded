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

import Landing from "@/pages/Landing";
import Library from "@/pages/Library";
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
export const HERO_ID = "ultrafit-128";

const KNOWN_GOOD_ADDRESS = "https://clear-aardvark-153.convex.cloud";

function configuredAddress(): string {
  const configured = import.meta.env.VITE_CONVEX_URL;
  if (!configured || !configured.includes("://")) return KNOWN_GOOD_ADDRESS;
  return configured;
}

/**
 * Best-effort, one-shot reachability probe for a Convex deployment.
 *
 * A real deployment answers its root path with a non-empty page; a deployment that
 * does not exist or has not started answers every path with an empty 404 (including
 * the WebSocket upgrade), so the client can never connect.
 */
async function deploymentIsReachable(address: string): Promise<boolean> {
  try {
    const response = await fetch(address, {
      method: "GET",
      mode: "cors",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return false;
    const body = await response.text();
    return body.trim().length > 0;
  } catch {
    return false;
  }
}

// Resolve a reachable Convex deployment address once, at module load.
// Start with the configured deployment address; if it is bad or not reachable,
// fall back to the known-good one before ConvexAuthProvider mounts.
let address = configuredAddress();
if (address !== KNOWN_GOOD_ADDRESS) {
  deploymentIsReachable(address).then((ok) => {
    if (!ok) {
      address = KNOWN_GOOD_ADDRESS;
      // Replace the live client the provider closes over so the swap propagates to
      // the rest of the app without a page reload.
      try {
        const attach = window as unknown as {
          __reconnectConvex?: (client: ConvexReactClient) => void;
        };
        if (typeof attach.__reconnectConvex !== "function") {
          throw new Error("attach point absent");
        }
        attach.__reconnectConvex(new ConvexReactClient(address));
      } catch {
        // Fall back to mutating the stored client reference the provider closes over.
        convexModule.convex = new ConvexReactClient(address);
      }
    }
  });
}

const convexModule = { convex: new ConvexReactClient(address) };
const convex = convexModule.convex;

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
    </RootErrorBoundary>
  );
}

export { EntigoRouter as default };
