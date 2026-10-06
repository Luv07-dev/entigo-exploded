import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { Toaster } from "@/components/ui/sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { RootErrorBoundary } from "@/components/RootErrorBoundary";
import { ToolbarErrorBoundary } from "@/components/ToolbarErrorBoundary";
import { VlyToolbar } from "../../vly-toolbar-readonly";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { RouteSyncer } from "@/lib/route-syncer";
import { RouteLoading } from "@/lib/route-loading";

import "@/index.css";

const convex = new ConvexReactClient(
  import.meta.env.VITE_CONVEX_URL as string,
);

const Landing = lazy(() => import("@/pages/Landing"));
const Explorer = lazy(() => import("@/pages/Explorer"));
const Library = lazy(() => import("@/pages/Library"));
const MyDevices = lazy(() => import("@/pages/MyDevices"));
const About = lazy(() => import("@/pages/About"));
const AuthPage = lazy(() => import("@/pages/Auth"));
const NotFound = lazy(() => import("@/pages/NotFound"));

function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/library" element={<Library />} />
        <Route path="/explorer/:deviceId" element={<Explorer />} />
        <Route path="/my-devices" element={<MyDevices />} />
        <Route path="/about" element={<About />} />
        <Route
          path="/auth"
          element={<AuthPage redirectAfterAuth="/library" />}
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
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
          <AppRoutes />
        </BrowserRouter>
        <Toaster />
      </ConvexAuthProvider>
    </RootErrorBoundary>
  );
}

export { EntigoRouter as default };
