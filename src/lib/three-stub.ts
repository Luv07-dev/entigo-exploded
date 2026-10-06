// Minimal Three.js shim used only to let the app typecheck when the CDN build
// of three has not yet been analyzed by TS. At runtime the real `THREE` object
// is loaded from the global `window.THREE` after the script tag in index.html.

export {};
