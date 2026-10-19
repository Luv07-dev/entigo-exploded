import { useRef, useEffect, useState, type ReactNode } from "react";
import { LogoLoader } from "@/components/LogoLoader";
import { useCanvasSlot } from "@/lib/use-canvas-slot";

export function HeroCenter({
  heroSize = 96,
  loadingLabel = "Assembling the drive",
  children,
  slots = 1,
}: {
  heroSize?: number;
  loadingLabel?: string;
  children: ReactNode;
  slots?: number;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [granted, setGranted] = useState(false);

  const slot = useCanvasSlot({
    limit: Math.max(1, slots),
    margin: "120px",
    enabled: !granted,
    loadingComponent: (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
        }}
      >
        <LogoLoader size={heroSize} label={loadingLabel} color="#ffffff" />
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: Math.round(heroSize * 0.14),
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: "#8a8a8a",
          }}
        >
          {loadingLabel}
        </span>
      </div>
    ),
  });

  useEffect(() => {
    if (!hostRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const intersecting = entries.some((entry) => entry.isIntersecting);
        if (intersecting && !granted) {
          setGranted(true);
        }
      },
      { threshold: 0 },
    );
    observer.observe(hostRef.current);
    return () => observer.disconnect();
  }, [granted]);

  useEffect(() => {
    if (slot.granted) setGranted(true);
  }, [slot.granted]);

  if (!granted) {
    return (
      <div
        ref={hostRef}
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {typeof slot.loading === "function" ? slot.loading() : slot.loading}
      </div>
    );
  }

  return (
    <div ref={hostRef} style={{ position: "relative", inset: 0 }}>
      {children}
    </div>
  );
}
