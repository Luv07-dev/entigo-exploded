import { useEffect } from "react";
import { useLocation } from "react-router";

export function RouteSyncer() {
  const location = useLocation();

  useEffect(() => {
    try {
      window.parent?.postMessage(
        { type: "iframe-route-change", path: location.pathname },
        "*",
      );
    } catch {
      // noop
    }
  }, [location.pathname]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      try {
        if (event.data?.type === "navigate") {
          if (event.data.direction === "back") {
            window.history.back();
          } else if (event.data.direction === "forward") {
            window.history.forward();
          }
        }
      } catch {
        // noop
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return null;
}
