import "@vly-ai/integrations";

/* Geist for display and body, Geist Mono for labels, part ids and specs.
   These ship as woff2 inside node_modules, so there is no font CDN request. */
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "@fontsource-variable/geist/wght-italic.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { EntigoRouter, HERO_ID } from "./lib/router";
import { getDevice } from "./lib/devices";
import { loadMouseModelData } from "./lib/mouse-models";
import "./index.css";

/*
 * Start the opening scan before React has mounted its hero.
 *
 * The model is the slowest thing on the first screen, and the hero can only ask
 * for it after the stage has rendered and laid out. Kicking the same import off
 * here overlaps that work with the first render; the stage joins the import
 * already in flight. Other entry points skip it, since their first model is a
 * different one (or there is no model at all).
 */
if (window.location.pathname === "/") {
  const opening = getDevice(HERO_ID)?.model?.file;
  if (opening) {
    void loadMouseModelData(opening).catch(() => {
      // The stage owns the visible loading and error states.
    });
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <EntigoRouter />
  </StrictMode>,
);
