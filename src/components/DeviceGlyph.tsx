import type { DeviceCategory } from "@/lib/devices";

// Outline-only drawings for categories that have no model yet. Heavier and
// brighter than a hairline, because on the library shelf each one is the
// largest thing in its tile and has to read at a glance.
const STROKE = "#3f3f3f";
const DETAIL = "#2b2b2b";

interface GlyphProps {
  category: DeviceCategory;
  className?: string;
}

/** Line-art silhouettes for categories that have no model yet. Drawn rather than rendered: they sit behind "coming soon" cards and must read as an outline, not as a thing that failed to load. */
export function DeviceGlyph({ category, className }: GlyphProps) {
  const common = {
    fill: "none",
    stroke: STROKE,
    strokeWidth: 1.6,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
  };
  const detail = {
    fill: "none",
    stroke: DETAIL,
    strokeWidth: 1.25,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
  };

  return (
    <svg
      viewBox="0 0 120 80"
      className={className}
      role="img"
      aria-label={`${category} wireframe`}
    >
      {category === "keyboard" ? (
        <g>
          <rect x="8" y="24" width="104" height="34" rx="4" {...common} />
          <rect x="14" y="30" width="92" height="9" rx="1.5" {...detail} />
          <rect x="14" y="42" width="20" height="10" rx="1.5" {...detail} />
          <rect x="37" y="42" width="46" height="10" rx="1.5" {...detail} />
          <rect x="86" y="42" width="20" height="10" rx="1.5" {...detail} />
          <path d="M8 20v-4M112 20v-4" {...detail} />
        </g>
      ) : category === "mouse" ? (
        <g>
          <path
            d="M60 10c12 2 20 9 21 22 1 13-7 22-21 24-19 2-30-9-30-24 0-13 8-20 20-22z"
            {...common}
          />
          <path d="M60 12v22" {...detail} />
          <path d="M48 30h24" {...detail} />
          <path d="M34 52h52" {...detail} />
          <path d="M60 44v24" {...detail} />
          <path d="M60 12c7 4 11 11 11 18" {...detail} />
        </g>
      ) : category === "headset" ? (
        <g>
          <path d="M28 48V40c0-18 14-28 32-28s32 10 32 28v8" {...common} />
          <rect x="20" y="42" width="14" height="24" rx="6" {...common} />
          <rect x="86" y="42" width="14" height="24" rx="6" {...common} />
          <path d="M34 62c0 8 8 10 16 10" {...detail} />
          <circle cx="52" cy="72" r="3" {...detail} />
        </g>
      ) : category === "webcam" ? (
        <g>
          <rect x="16" y="26" width="88" height="30" rx="15" {...common} />
          <circle cx="60" cy="41" r="11" {...common} />
          <circle cx="60" cy="41" r="5" {...detail} />
          <circle cx="88" cy="34" r="2.5" {...detail} />
          <path d="M40 26v-4h40v4" {...detail} />
        </g>
      ) : category === "controller" ? (
        <g>
          <path
            d="M36 32h48c12 0 18 9 18 20s-5 16-13 16-12-6-15-11H46c-3 5-7 11-15 11s-13-5-13-16 6-20 18-20z"
            {...common}
          />
          <circle cx="40" cy="48" r="7" {...detail} />
          <circle cx="80" cy="48" r="7" {...detail} />
          <path d="M22 46h12M28 40v12" {...detail} />
          <circle cx="92" cy="42" r="2.5" {...detail} />
          <circle cx="98" cy="48" r="2.5" {...detail} />
          <circle cx="92" cy="54" r="2.5" {...detail} />
          <circle cx="86" cy="48" r="2.5" {...detail} />
        </g>
      ) : (
        <g>
          <rect x="42" y="20" width="36" height="40" rx="4" {...common} />
          <rect x="48" y="27" width="24" height="12" rx="1.5" {...detail} />
          <path d="M78 20v-6" {...detail} />
        </g>
      )}
    </svg>
  );
}
