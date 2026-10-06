import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HeroStage } from "@/three/HeroStage";
import { Crosshair, Section, SectionHeader, SectionLabel } from "@/components/Section";
import { DeviceGlyph } from "@/components/DeviceGlyph";
import { useSpotlight } from "@/components/Spotlight";
import {
  CATEGORIES,
  DEVICE_LIBRARY,
  getDevice,
  getPartsInTeardownOrder,
  type Device,
} from "@/lib/devices";
import { clamp01, smoothstep, useMediaQuery, useReducedMotion } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  Hero                                                                      */
/* -------------------------------------------------------------------------- */

interface Stage {
  index: string;
  label: string;
  title: string;
  body: string;
}

const STAGES: Stage[] = [
  {
    index: "01",
    label: "Assembled",
    title: "A drive, closed.",
    body: "Two moulded halves, four snap clips, and a steel shell holding the plug square. Nothing inside is visible yet.",
  },
  {
    index: "02",
    label: "Shell and cap",
    title: "The outside is only walls.",
    body: "The cap keeps dust off. The shell is folded from one sheet of steel — it is also the ground connection.",
  },
  {
    index: "03",
    label: "Board and chips",
    title: "One chip stores, one chip thinks.",
    body: "Flash keeps your files as trapped charge. The controller answers USB, spreads writes and corrects errors.",
  },
  {
    index: "04",
    label: "Everything",
    title: "Fourteen parts, all in your pocket.",
    body: "A crystal pacing the clock, a handful of passives, an LED reporting activity. That is the whole drive.",
  },
];

/**
 * Progress through the pinned hero, shaped into four stages so the drive does
 * not explode evenly. Each stage holds, then travels.
 */
function shapeExplode(progress: number): number {
  if (progress < 0.24) return 0;
  if (progress < 0.5) return smoothstep(0.24, 0.5, progress) * 0.26;
  if (progress < 0.74) return 0.26 + smoothstep(0.5, 0.74, progress) * 0.4;
  return 0.66 + smoothstep(0.74, 0.96, progress) * 0.34;
}

function Hero({
  device,
  reduced,
  wide,
}: {
  device: Device;
  reduced: boolean;
  wide: boolean;
}) {
  const navigate = useNavigate();
  const pinRef = useRef<HTMLDivElement | null>(null);
  const explode = useRef(0);
  const copyRefs = useRef<Array<HTMLDivElement | null>>([]);
  const counterRef = useRef<HTMLSpanElement | null>(null);
  const [staticStage, setStaticStage] = useState(0);

  const apply = (progress: number) => {
    const value = shapeExplode(progress);
    explode.current = value;
    if (counterRef.current) {
      counterRef.current.textContent = String(Math.round(value * 100)).padStart(3, "0");
    }
    if (copyRefs.current.length) {
      const per = 1 / STAGES.length;
      copyRefs.current.forEach((el, i) => {
        if (!el) return;
        const local = (progress - i * per) / per;
        // Hold in the middle of each stage, fade in and out at the edges.
        const opacity = clamp01(local / 0.22) * clamp01((1 - local) / 0.22);
        el.style.opacity = String(opacity);
        el.style.transform = `translate3d(0, ${(1 - opacity) * 12}px, 0)`;
        el.style.pointerEvents = opacity > 0.6 ? "auto" : "none";
      });
      const nearest = Math.min(
        STAGES.length - 1,
        Math.max(0, Math.floor(progress * STAGES.length)),
      );
      setStaticStage((prev) => (prev === nearest ? prev : nearest));
    }
  };

  useEffect(() => {
    if (reduced) {
      explode.current = 0.5;
      return;
    }

    const element = pinRef.current;
    if (!element) return;

    const trigger = ScrollTrigger.create({
      trigger: element,
      start: wide ? "top top" : "top 85%",
      end: wide ? "bottom bottom" : "bottom 15%",
      onUpdate: (self) => apply(wide ? self.progress : self.progress * 0.55),
      onRefresh: (self) => apply(wide ? self.progress : self.progress * 0.55),
    });

    apply(0);

    return () => {
      trigger.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, wide]);

  const pinHeight = reduced || !wide ? "auto" : "420vh";

  return (
    <div ref={pinRef} className="relative" style={{ height: pinHeight }}>
      <div
        className={wide && !reduced ? "sticky top-[var(--nav-height)]" : "relative"}
        style={{ height: wide && !reduced ? "calc(100vh - var(--nav-height))" : undefined }}
      >
        <div className="relative flex h-full flex-col overflow-hidden">
          <Crosshair className="left-4 top-4 hidden md:block" />
          <Crosshair className="right-4 top-4 hidden md:block" />
          <Crosshair className="bottom-4 left-4 hidden md:block" />
          <Crosshair className="bottom-4 right-4 hidden md:block" />

          <div className="shell relative z-20 flex flex-1 flex-col justify-center py-10 md:py-0">
            <div className="grid gap-8 md:grid-cols-12 md:gap-6">
              <div className="md:col-span-6 lg:col-span-5">
                <div className="flex items-center gap-2.5">
                  <span className="live-dot" />
                  <span className="label-mono">
                    {device.name} · {device.parts.length} parts
                  </span>
                </div>

                <h1 className="display-1 mt-6">
                  Every part,
                  <br />
                  <span style={{ color: "var(--text-tertiary)" }}>with a reason.</span>
                </h1>

                <p className="lead mt-6 max-w-md">
                  Entigo pulls computer peripherals apart in 3D so you can see what
                  each piece actually does. Start with a USB flash drive.
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-3">
                  <Link to="/library" className="btn btn-primary">
                    Explore the library
                  </Link>
                  <Link to="/my-devices" className="btn btn-ghost">
                    Scan my device
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Stage copy: one line of text per scroll stage. */}
          <div className="shell relative z-20 pb-12 md:pb-14">
            <div className="relative h-[132px] max-w-md md:h-[120px]">
              {STAGES.map((stage, i) => (
                <div
                  key={stage.index}
                  ref={(el) => {
                    copyRefs.current[i] = el;
                  }}
                  className="absolute inset-0"
                  style={{
                    opacity: reduced || !wide ? 0 : i === 0 ? 1 : 0,
                    transform: "translate3d(0,0,0)",
                  }}
                >
                  <div className="flex items-center gap-3">
                    <span className="mono text-xs" style={{ color: "var(--text-tertiary)" }}>
                      {stage.index}
                    </span>
                    <span className="label-mono">{stage.label}</span>
                  </div>
                  <p className="display-3 mt-3">{stage.title}</p>
                  <p className="body-quiet mt-2 max-w-sm">{stage.body}</p>
                </div>
              ))}

              {/* Static fallback for mobile and reduced motion. */}
              {(reduced || !wide) && (
                <div className="absolute inset-0">
                  <div className="flex items-center gap-3">
                    <span className="mono text-xs" style={{ color: "var(--text-tertiary)" }}>
                      {STAGES[reduced ? 3 : staticStage].index}
                    </span>
                    <span className="label-mono">{STAGES[reduced ? 3 : staticStage].label}</span>
                  </div>
                  <p className="display-3 mt-3">{STAGES[reduced ? 3 : staticStage].title}</p>
                  <p className="body-quiet mt-2 max-w-sm">
                    {STAGES[reduced ? 3 : staticStage].body}
                  </p>
                </div>
              )}
            </div>

            {/* Explosion readout, engineering-drawing style. */}
            <div
              className="mono mt-6 flex items-center gap-3 text-[11px]"
              style={{ color: "var(--text-tertiary)" }}
            >
              <span>explode</span>
              <span className="tnum text-white">
                <span ref={counterRef}>000</span>%
              </span>
              <span className="hidden sm:inline">· drag to rotate</span>
            </div>
          </div>

          {/* The model. Full-bleed below the copy on phones, bleeding off the
              right edge from md up so it overlaps nothing. */}
          <div className="relative h-[44vh] w-full md:absolute md:inset-y-0 md:right-0 md:h-full md:w-[58%]">
            {/* Glow 1 of three: the light the drive is standing in. Centred to
                the column, never wider than the column on a phone. */}
            <div
              aria-hidden
              className="glow glow-drift inset-0 m-auto h-[360px] w-[360px] md:h-[700px] md:w-[700px]"
            />
            <HeroStage
              device={device}
              explode={explode}
              reduced={reduced}
              className="canvas-frame canvas-frame-plain h-full w-full"
              onSelectPart={(id) => navigate(`/explorer/${device.id}?part=${id}`)}
            />
            <div
              className="pointer-events-none absolute inset-0 md:hidden"
              style={{
                background: "linear-gradient(to bottom, #000 0%, transparent 22%)",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sections                                                                  */
/* -------------------------------------------------------------------------- */

function PartMarquee({ device }: { device: Device }) {
  const names = getPartsInTeardownOrder(device).map((part) => part.name);
  return (
    <div
      className="relative overflow-hidden py-4"
      style={{ borderTop: "1px solid var(--hairline)", borderBottom: "1px solid var(--hairline)" }}
    >
      <div className="marquee-track flex w-max gap-8">
        {[0, 1].map((pass) => (
          <div key={pass} className="flex shrink-0 gap-8">
            {names.map((name, index) => (
              <span
                key={`${pass}-${name}`}
                className="mono flex items-center gap-3 whitespace-nowrap text-xs"
                style={{ color: "var(--text-tertiary)" }}
              >
                <span className="tnum">{String(index + 1).padStart(2, "0")}</span>
                <span>{name}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-24"
        style={{ background: "linear-gradient(to right, #000, transparent)" }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-24"
        style={{ background: "linear-gradient(to left, #000, transparent)" }}
      />
    </div>
  );
}

function InsideSection({ device }: { device: Device }) {
  const parts = getPartsInTeardownOrder(device);

  return (
    <Section id="inside">
      <SectionHeader
        label="What is inside"
        title={
          <>
            Fourteen parts you have never
            <br />
            <span style={{ color: "var(--text-tertiary)" }}>looked at.</span>
          </>
        }
        body="Listed in the order you would actually take them off. Open any one to have the camera fly to it and read what it is made of."
        aside={
          <div className="card p-5">
            <div className="flex items-baseline justify-between">
              <span className="label-mono">Reference</span>
              <span className="mono text-xs" style={{ color: "var(--text-tertiary)" }}>
                rev {DEVICE_LIBRARY.updated}
              </span>
            </div>
            <dl className="mono mt-4 space-y-2.5 text-xs">
              {device.specs.map((spec) => (
                <div key={spec.label} className="flex items-baseline justify-between gap-4">
                  <dt style={{ color: "var(--text-tertiary)" }}>{spec.label}</dt>
                  <dd className="tnum text-white">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        }
      />

      <div className="mt-14 md:mt-20" style={{ borderTop: "1px solid var(--hairline)" }}>
        {parts.map((part) => (
          <Link
            key={part.id}
            to={`/explorer/${device.id}?part=${part.id}`}
            className="group grid grid-cols-[2.5rem_1fr] gap-x-4 gap-y-2 py-5 md:grid-cols-[3.5rem_16rem_1fr_1.5rem] md:items-baseline"
            style={{ borderBottom: "1px solid var(--hairline)" }}
          >
            <span className="mono tnum text-xs" style={{ color: "var(--text-tertiary)" }}>
              {String(part.teardownOrder).padStart(2, "0")}
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[0.9375rem] font-medium tracking-tight text-white">
                {part.name}
              </span>
              <span className="mono text-[11px]" style={{ color: "var(--text-tertiary)" }}>
                {part.spec}
              </span>
            </span>
            <span
              className="col-span-2 text-sm leading-relaxed md:col-span-1"
              style={{ color: "var(--text-secondary)" }}
            >
              {part.summary}
            </span>
            <span
              className="mono col-span-2 text-xs transition-transform duration-200 group-hover:translate-x-1 md:col-span-1 md:justify-self-end"
              style={{ color: "var(--text-tertiary)" }}
            >
              →
            </span>
          </Link>
        ))}
      </div>
    </Section>
  );
}

const STEPS = [
  {
    index: "01",
    title: "Measured, not invented",
    body: "Every dimension comes from a real part you can buy: a USB Type-A plug is 12.0 × 4.5 × 12.0 mm, a TSOP-48 flash package is 15 × 11 mm. Nothing is scaled to look nice.",
  },
  {
    index: "02",
    title: "Built from code",
    body: "There are no model files. Each part is generated from primitives at load time, which keeps the whole library a few kilobytes and makes every part replaceable by a GLB later.",
  },
  {
    index: "03",
    title: "One number explodes it",
    body: "A part sits at its rest position plus its explode direction, scaled by a single value from 0 to 1. That one number is driven by the scroll, the slider and your finger.",
  },
  {
    index: "04",
    title: "Explained plainly",
    body: "Each part lists its material, what it touches, and what it does in one sentence — written for someone who has never opened a device before.",
  },
];

function HowItWorks() {
  return (
    <Section id="how">
      <SectionHeader
        label="How the models are made"
        title="A drawing, not a render."
        body="Entigo is closer to an engineering drawing than to a product film. The goal is for you to finish a page and know what the part does."
      />

      <div className="mt-14 grid gap-x-10 gap-y-12 md:mt-20 md:grid-cols-2">
        {STEPS.map((step) => (
          <div key={step.index} className="relative pt-6" style={{ borderTop: "1px solid var(--hairline)" }}>
            <Crosshair className="-top-[5px] -left-[5px]" />
            <span className="mono text-xs" style={{ color: "var(--text-tertiary)" }}>
              {step.index}
            </span>
            <h3 className="display-3 mt-4">{step.title}</h3>
            <p className="body-quiet mt-3 max-w-md">{step.body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

function CategoriesSection() {
  return (
    // Glow 2 of three: a light leak over this section's top rule.
    <Section id="categories" leak>
      <SectionHeader
        label="The library"
        title="One device today, six planned."
        body="The viewer, the part list and the teardown guide are all device-agnostic. Adding a category is a data change, not a rewrite."
        aside={
          <div className="flex md:justify-end">
            <Link to="/library" className="btn btn-ghost">
              Open the library
            </Link>
          </div>
        }
      />

      <div className="mt-14 grid gap-px md:mt-20 md:grid-cols-3" style={{ background: "var(--hairline)" }}>
        {CATEGORIES.map((category) => {
          const device = DEVICE_LIBRARY.devices.find((d) => d.category === category.id);
          const live = device?.status === "live";
          const content = (
            <>
              <div className="flex items-center justify-between gap-4">
                <span className="label-mono">{category.partCount}</span>
                {live ? (
                  <span className="flex items-center gap-2">
                    <span className="live-dot" />
                    <span className="label-mono" style={{ color: "var(--text-secondary)" }}>
                      Live
                    </span>
                  </span>
                ) : (
                  <span className="label-mono">Planned</span>
                )}
              </div>

              <div className="mt-8 flex h-24 items-center">
                <DeviceGlyph
                  category={category.id}
                  className={`h-full w-full ${live ? "opacity-100" : "opacity-70"}`}
                />
              </div>

              <h3 className="mt-8 text-base font-medium tracking-tight text-white">
                {category.label}
              </h3>
              <p className="body-quiet mt-2">{category.blurb}</p>
            </>
          );

          return live && device ? (
            <Link
              key={category.id}
              to={`/explorer/${device.id}`}
              className="card-hover group flex flex-col bg-black p-6 md:p-7"
            >
              {content}
            </Link>
          ) : (
            <div key={category.id} className="flex flex-col bg-black p-6 md:p-7">
              {content}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function DeviceSection() {
  const spotlight = useSpotlight<HTMLDivElement>();

  return (
    <Section id="devices">
      <div className="grid gap-10 md:grid-cols-12 md:gap-10">
        <div className="md:col-span-6">
          <SectionLabel>The inside view</SectionLabel>
          <h2 className="display-2 mt-5">
            Point it at a device
            <br />
            <span style={{ color: "var(--text-tertiary)" }}>you already own.</span>
          </h2>
          <p className="lead mt-6 max-w-lg">
            Entigo asks the browser for the device you plug in, matches the vendor
            and product identifiers against the library, and opens the matching
            model. Where the browser refuses, it says so and offers a way round.
          </p>
          <div className="mt-9">
            <Link to="/my-devices" className="btn btn-primary">
              Scan my device
            </Link>
          </div>
        </div>

        <div className="md:col-span-5 md:col-start-8">
          <div
            ref={spotlight.ref}
            onPointerMove={spotlight.onPointerMove}
            className="card spotlight-border relative"
          >
            {[
              {
                title: "WebUSB and WebHID",
                body: "Chrome and Edge only. Reads the vendor ID, product ID and product name. Works for keyboards, mice and many webcams.",
              },
              {
                title: "Pendrives are blocked",
                body: "A flash drive uses a protected USB class, so browsers refuse direct access. This is a browser rule, not a limitation of Entigo.",
              },
              {
                title: "The fallback is honest",
                body: "For a pendrive we offer the File System Access picker to read the volume label, plus a manual model list. We never claim to read the chips.",
              },
            ].map((row, index) => (
              <div
                key={row.title}
                className="p-5 md:p-6"
                style={index > 0 ? { borderTop: "1px solid var(--hairline)" } : undefined}
              >
                <div className="flex items-baseline gap-3">
                  <span className="mono tnum text-xs" style={{ color: "var(--text-tertiary)" }}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-sm font-medium tracking-tight text-white">{row.title}</h3>
                </div>
                <p className="body-quiet mt-2 pl-8">{row.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

function FinalCTA() {
  return (
    <Section id="start" marks={false}>
      {/* Glow 3 of three: behind the closing call to action. Behind its own
          content, so it lights the section without ever touching the text. */}
      <div
        aria-hidden
        className="glow glow-drift inset-0 -z-10 m-auto h-[300px] w-[320px] sm:w-[520px]"
      />
      <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
        <div>
          <h2 className="display-2">
            Pick a device.
            <br />
            Pull it apart.
          </h2>
          <p className="lead mt-5 max-w-md">
            No sign-up, no download. The whole model runs in the browser.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/explorer/pendrive" className="btn btn-primary">
            Open the pendrive
          </Link>
          <Link to="/library" className="btn btn-ghost">
            Explore the library
          </Link>
        </div>
      </div>
    </Section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function Landing() {
  const reduced = useReducedMotion();
  const wide = useMediaQuery("(min-width: 768px)");
  const device = getDevice("pendrive");

  if (!device) return null;

  return (
    <main>
      <Hero device={device} reduced={reduced} wide={wide} />
      <PartMarquee device={device} />
      <InsideSection device={device} />
      <HowItWorks />
      <CategoriesSection />
      <DeviceSection />
      <FinalCTA />
    </main>
  );
}
