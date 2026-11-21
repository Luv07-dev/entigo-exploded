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
        /*
         * Seen from above, because that is the only view that shows what makes a
         * mouse a mouse: an egg-shaped shell split down the nose into two click
         * plates, with the scroll wheel standing in the slot between them and
         * the cable leaving the front. The old outline was a single blob with a
         * line across it, which reads as a pebble.
         */
        <g>
          <path
            d="M60 64c-14 0-24-10-24-23 0-14 9-23 24-23s24 9 24 23c0 13-10 23-24 23z"
            {...common}
          />
          {/* The split down the front, and the two plates it divides. */}
          <path d="M60 18v18" {...detail} />
          <path d="M38 40h14" {...detail} />
          <path d="M68 40h14" {...detail} />
          {/* The wheel in its slot. */}
          <rect x="55" y="32" width="10" height="10" rx="4.5" {...common} />
          {/* Cable and its moulded boot. */}
          <path d="M60 18c0-7 5-10 11-9" {...detail} />
        </g>
      ) : category === "headset" ? (
        <g>
          <path d="M28 48V40c0-18 14-28 32-28s32 10 32 28v8" {...common} />
          <rect x="20" y="42" width="14" height="24" rx="6" {...common} />
          <rect x="86" y="42" width="14" height="24" rx="6" {...common} />
          <path d="M34 62c0 8 8 10 16 10" {...detail} />
          <circle cx="52" cy="72" r="3" {...detail} />
        </g>
      ) : category === "phone" ? (
        <g>
          <rect x="40" y="8" width="40" height="64" rx="8" {...common} />
          <rect x="44" y="13" width="32" height="54" rx="5" {...detail} />
          <rect x="54" y="15.5" width="12" height="3.4" rx="1.7" {...common} />
          <path d="M54 72h12" {...detail} />
        </g>
      ) : category === "smartwatch" ? (
        /*
         * A watch seen from above: a rounded square case, the crown on one
         * side, a strap leaving both ends, and the display inset inside the
         * bezel. The strap is what makes it a watch and not a phone.
         */
        <g>
          <path d="M46 22h28l-2 15H48z" {...detail} />
          <path d="M48 61h24l2 15H46z" {...detail} />
          <rect x="36" y="26" width="48" height="48" rx="12" {...common} />
          <rect x="43" y="33" width="34" height="34" rx="8" {...detail} />
          <circle cx="85" cy="42" r="3.4" {...common} />
          <path d="M85 38v-4" {...detail} />
          <path d="M53 58h10" {...detail} />
        </g>
      ) : category === "laptop" ? (
        /* A laptop opened flat: the lid behind, the base in front with a keyboard and a trackpad. */
        <g>
          <path d="M30 14h60l5 36H25z" {...common} />
          <rect x="34" y="18" width="52" height="28" rx="1.5" {...detail} />
          <path d="M18 54h84l5 12a3 3 0 0 1-3 4H16a3 3 0 0 1-3-4z" {...common} />
          <path d="M26 58h68M28 62h64" {...detail} />
          <path d="M52 66h16" {...detail} />
        </g>
      ) : category === "gpu" ? (
        /* A graphics card seen from the front: a long body, two round fans, a bracket at the end. */
        <g>
          <rect x="14" y="30" width="86" height="40" rx="4" {...common} />
          <circle cx="40" cy="50" r="14" {...detail} />
          <circle cx="40" cy="50" r="4" {...detail} />
          <circle cx="76" cy="50" r="14" {...detail} />
          <circle cx="76" cy="50" r="4" {...detail} />
          <path d="M100 26h6v48h-6z" {...common} />
          <path d="M26 70v6h30v-6" {...detail} />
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
        /*
         * A flash drive lying on its side: moulded body, the seam between its
         * two halves, the folded steel plug at the nose and the lanyard eye at
         * the tail. The old drawing was a tall card with a stub on it, which is
         * not a shape any drive in the library has.
         */
        <g>
          <rect x="30" y="29" width="60" height="24" rx="5" {...common} />
          <path d="M30 41h60" {...detail} />
          {/* The plug: a shell, with the tongue inside its mouth. */}
          <rect x="17" y="33" width="13" height="16" rx="1.5" {...common} />
          <path d="M21 37h6M21 45h6" {...detail} />
          {/* The lanyard eye through the tail. */}
          <circle cx="82" cy="41" r="3" {...detail} />
        </g>
      )}
    </svg>
  );
}
