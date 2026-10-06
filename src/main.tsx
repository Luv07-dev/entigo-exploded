import "@vly-ai/integrations";

/* Geist for display and body, Geist Mono for labels, part ids and specs.
   These ship as woff2 inside node_modules, so there is no font CDN request. */
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "@fontsource-variable/geist/wght-italic.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { EntigoRouter } from "./lib/router";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <EntigoRouter />
  </StrictMode>,
);
