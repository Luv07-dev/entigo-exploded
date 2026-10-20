import { LogoLoader } from "@/components/LogoLoader";

/** The page-level fallback: the mark, centred, and nothing else. */
export function RouteLoading() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-black"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <LogoLoader size={48} label="Loading Entigo" color="#ffffff" />
    </div>
  );
}
