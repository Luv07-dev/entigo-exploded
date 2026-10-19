import { LogoLoader } from "@/components/LogoLoader";

export function RouteLoading() {
  return (
    <div
      className="min-h-screen flex items-center justify-center bg-background text-foreground"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 12,
          color: "var(--text-tertiary)",
        }}
      >
        <LogoLoader size={40} color="#ffffff" />
        <span style={{ fontFamily: "var(--font-mono)" }}>Loading Entigo…</span>
      </span>
    </div>
  );
}
