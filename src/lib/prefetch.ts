import type { Device } from "./devices";
import { loadMouseModelData, warmMouseModels } from "./mouse-models";

/**
 * The page modules, in one place.
 *
 * The router loads everything except the home page through these imports, and
 * the links use the same table to warm a page before it is clicked. Keeping the
 * two together matters: a prefetch is only useful when it fetches the exact
 * chunk the route will ask for, so a link must never maintain a second list of
 * paths that can drift from the router's.
 *
 * These are dynamic imports, not imports of the pages themselves. A prefetch
 * starts the network request and leaves the module in the browser's cache; it
 * does not mount a page or run any of its effects.
 */
export const PAGE_IMPORTS = {
  library: () => import("@/pages/Library"),
  compare: () => import("@/pages/Compare"),
  explorer: () => import("@/pages/Explorer"),
  myDevices: () => import("@/pages/MyDevices"),
  about: () => import("@/pages/About"),
  terms: () => import("@/pages/Terms"),
  privacy: () => import("@/pages/Privacy"),
  disclaimer: () => import("@/pages/Disclaimer"),
  cookies: () => import("@/pages/Cookies"),
  contact: () => import("@/pages/Contact"),
  mouseAssembly: () => import("@/pages/MouseAssembly"),
  pendriveDebug: () => import("@/pages/PendriveDebug"),
  auth: () => import("@/pages/Auth"),
  notFound: () => import("@/pages/NotFound"),
} as const;

export type PageName = keyof typeof PAGE_IMPORTS;

const PATH_PAGES: Record<string, PageName> = {
  "/library": "library",
  "/compare": "compare",
  "/my-devices": "myDevices",
  "/about": "about",
  "/terms": "terms",
  "/privacy": "privacy",
  "/disclaimer": "disclaimer",
  "/cookies": "cookies",
  "/contact": "contact",
  "/auth": "auth",
  "/debug/mouse-assembly": "mouseAssembly",
  "/debug/pendrive": "pendriveDebug",
};

/**
 * Warm a route chunk without navigating.
 *
 * A failed prefetch is deliberately silent: the real navigation will ask for
 * the module again and report any genuine failure then. Surfacing it here would
 * turn a speculative background request into an error on a page the visitor has
 * not opened.
 */
export function prefetchPage(page: PageName): void {
  void PAGE_IMPORTS[page]().catch(() => {
    // The click, not the prefetch, owns the error path.
  });
}

/** Warm the page a link points at, when it is one we have a chunk for. */
export function prefetchPath(path: string): void {
  if (path.startsWith("/explorer/")) {
    prefetchPage("explorer");
    return;
  }
  const page = PATH_PAGES[path.replace(/\/+$/, "") || "/"];
  if (page) prefetchPage(page);
}

let sceneChunksWarmed = false;

/**
 * Warm the two renderers the rest of the home page will eventually need: the
 * procedural hero stage (the hand-built drive in the reel) and the measured
 * panel below the fold. Doing this during idle, after the hero has drawn, means
 * the scan on the opening screen is never made to wait for them.
 */
function warmSceneChunks(): void {
  if (sceneChunksWarmed) return;
  sceneChunksWarmed = true;
  const warm = () => {
    void import("@/three/HeroProceduralStage").catch(() => {
      // A real render will report its own failure if the chunk stays missing.
    });
    void import("@/three/StillStage").catch(() => {
      // The panel has its own loading state and error boundary.
    });
  };
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(warm, { timeout: 4000 });
  } else {
    window.setTimeout(warm, 1200);
  }
}

let primaryRoutesWarmed = false;

/**
 * Warm the two pages the opening screen leads into, once. The hero reports
 * readiness after every swap; without this guard each turn would ask for the
 * same two modules again (the browser deduplicates the request, but the calls
 * and their idle work are still avoidable).
 *
 * Called only after the first model has drawn, so this never takes bandwidth
 * away from the model the visitor is actually waiting for.
 */
export function prefetchPrimaryRoutes(): void {
  if (primaryRoutesWarmed) return;
  primaryRoutesWarmed = true;
  prefetchPage("explorer");
  prefetchPage("library");
  warmSceneChunks();
  // The routes are small. The scans are not, so they wait until the venue's
  // opening screen has settled; on a phone this call is a no-op.
  warmMouseModels();
}

/**
 * Warm an explorer visit in one move: the page chunk, then the scan its model
 * stage will decode. Pointing at a link is enough to start both, so the click
 * spends its time navigating instead of starting a cold download.
 *
 * A scanned device has one large model file; a device built in code has none,
 * so most of this is a no-op beyond the page chunk.
 */
export function prefetchExplorer(device?: Device | null): void {
  prefetchPage("explorer");
  const file = device?.model?.file;
  if (!file) return;
  void loadMouseModelData(file).catch(() => {
    // The explorer has its own loader and failure message.
  });
}
