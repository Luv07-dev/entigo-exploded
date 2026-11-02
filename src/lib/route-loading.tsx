import { LogoLoader } from "@/components/LogoLoader";

/**
 * The route fallback: the mark, centred, and nothing else.
 *
 * `compact` is used inside the shared layout, where the nav and footer are
 * already on screen. A full-viewport block there would push the footer below the
 * fold on every lazy page change; the shorter block keeps the page feeling like
 * one continuous surface while the next route arrives.
 */
export function RouteLoading({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex ${compact ? "min-h-[60vh]" : "min-h-screen"} items-center justify-center bg-black`}
      style={{ fontFamily: "var(--font-body)" }}
    >
      <LogoLoader size={compact ? 40 : 48} label="Loading Entigo" color="#ffffff" />
    </div>
  );
}
