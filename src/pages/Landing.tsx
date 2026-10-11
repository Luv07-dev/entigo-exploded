import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HeroStage } from "@/three/HeroStage";
import { ViewerPlaceholder } from "@/three/ViewerCanvas";
import { useCanvasSlot } from "@/lib/use-canvas-slot";
import { Section, SectionHeader, SectionLabel } from "@/components/Section";
import { DeviceGlyph } from "@/components/DeviceGlyph";
import { useSpotlight } from "@/components/Spotlight";
import {
  CATEGORIES,
  DEVICE_LIBRARY,
  getDevice,
  getPartsInTeardownOrder,
  type Device,
  type DeviceCategoryInfo,
} from "@/lib/devices";
import { clamp01, smoothstep, useMediaQuery, useReducedMotion } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  Hero                                                                      */
/* -------------------------------------------------------------------------- */

interface Stage {
  label: string;
  title: string;
  body: string;
}

/**
 * The drive the page opens with, and the simplest peripheral in the library: a
 * cap, a clip, two moulded halves, a folded steel plug and one board. The
 * library ids are the config ids, so this is the same model the explorer, the
 * library card and the scan fallback open.
 */
const FIRST_DRIVE = "cruzer-blade-16";

/**
 * The hero needs a model to draw, and the page is the product: if the id above
 * ever stops naming a live drive, open the first one in the library rather than
 * rendering nothing at all.
 */
function heroDevice(): Device {
  const named = getDevice(FIRST_DRIVE);
  if (named) return named;
  const fallback = DEVICE_LIBRARY.devices.find(
    (d) => d.category === "pendrive" && d.status === "live",
  );
  if (!fallback) throw new Error("The device library has no live flash drive to open.");
  return fallback;
}

const STAGES: Stage[] = [
  {
    label: "Assembled",
    title: "A flash drive, closed.",
    body: "Two glossy halves clipped together, a red cap on the plug, and the board held inside on its ribs. Nothing inside is visible yet.",
  },
  {
    label: "Cap and clip",
    title: "The cap is the only part that moves.",
    body: "A moulded polycarbonate cap, and a strip of spring steel pressed into it. The clip pinches the plug shell, and that pinch is the only thing holding the cap on.",
  },
  {
    label: "Shell, plug and board",
    title: "Two halves around a folded tube.",
    body: "The casings meet on a seam along both long edges. The plug is a folded steel shell soldered to the front of the board, which sits on the ribs inside the lower half.",
  },
  {
    label: "Everything",
    title: "Thirteen parts, one of them a chip.",
    body: "A lanyard eye, a contact plate, six passives, a crystal, an activity LED, one TSOP-48 flash package and a QFN-32 controller. That is the whole drive.",
  },
];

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
          <div className="shell relative z-20 flex flex-1 flex-col justify-center py-10 md:py-0">
            <div className="grid gap-8 md:grid-cols-12 md:gap-6">
              <div className="md:col-span-6 lg:col-span-5">
                <div className="flex items-center gap-2.5">
                  <span className="live-dot" />
                  <span className="label-mono">
                    {device.name} · {device.parts.length} parts
                  </span>
                </div>

                <h1 className="display-1 headline-fade mt-6">
                  Open any peripheral.
                  <br />
                  See every part.
                </h1>

                <p className="lead mt-6 max-w-md">
                  Entigo pulls peripherals apart in 3D and explains what each piece
                  does. Start with the flash drive in your pocket.
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-3">
                  <Link to={`/explorer/${device.id}`} className="btn btn-primary">
                    Open the drive
                  </Link>
                  <Link to="/library" className="btn btn-ghost">
                    Browse the library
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
                  key={stage.label}
                  ref={(el) => {
                    copyRefs.current[i] = el;
                  }}
                  className="absolute inset-0"
                  style={{
                    opacity: reduced || !wide ? 0 : i === 0 ? 1 : 0,
                    transform: "translate3d(0,0,0)",
                  }}
                >
                  <span className="label-mono">{stage.label}</span>
                  <p className="display-3 mt-3">{stage.title}</p>
                  <p className="body-quiet mt-2 max-w-sm">{stage.body}</p>
                </div>
              ))}

              {/* Static fallback for mobile and reduced motion. */}
              {(reduced || !wide) && (
                <div className="absolute inset-0">
                  <span className="label-mono">{STAGES[reduced ? 3 : staticStage].label}</span>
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
            {/* Glow 1 of three: the light the drive is standing in. 720px
                across on a desktop, never wider than the column on a phone. */}
            <div
              aria-hidden
              className="glow glow-drift inset-0 m-auto h-[420px] w-[420px] md:h-[720px] md:w-[720px]"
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
    <div className="relative overflow-hidden py-4">
      <div aria-hidden className="rule-fade" />
      <div aria-hidden className="rule-fade" style={{ top: "auto", bottom: 0 }} />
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
        title={`${parts.length} parts, in teardown order.`}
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

function HowItWorks({ device, reduced }: { device: Device; reduced: boolean }) {
  // One number explodes the whole device; here it is simply held open.
  const explode = useRef(0.34);
  // The page already has a live canvas at the top of it, so this second one is
  // held back until the section is nearly on screen. Opening the page therefore
  // builds one model and one WebGL context, not two.
  const stage = useCanvasSlot({ margin: "240px" });

  return (
    <Section id="how">
      <div className="grid gap-10 md:grid-cols-12 md:gap-12">
        <div className="md:col-span-6">
          <SectionLabel>How the models are made</SectionLabel>
          <h2 className="display-2 headline-fade mt-5">Real dimensions.</h2>
          <p className="lead mt-6 max-w-lg">
            A USB-A plug is 12.0 × 4.5 × 12.0 mm. A flash drive board is about 30 × 0.8 mm.
            A TSOP-48 flash package is 15 × 11 mm. Every part uses the size of the real
            component.
          </p>
          <p className="body-quiet mt-6 max-w-lg">
            There are no model files. Each part is generated at load time from
            those measurements, so the whole library is a few kilobytes and any
            part can be swapped for a scanned one later.
          </p>
          <div
            className="mono mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[11px] uppercase tracking-widest"
            style={{ color: "var(--text-tertiary)" }}
          >
            <span>plate 0.8 mm FR-4</span>
            <span>TSOP-48 15 × 11 mm</span>
            <span>tolerance ±0.2 mm</span>
          </div>
        </div>

        <div className="md:col-span-5 md:col-start-8">
          <div className="md:sticky md:top-[calc(var(--nav-height)+40px)]">
            <div
              ref={stage.hostRef}
              className="canvas-frame canvas-frame-plain relative h-[300px] w-full md:h-[440px]"
            >
              {stage.granted ? (
                <HeroStage
                  device={device}
                  explode={explode}
                  reduced={reduced}
                  className="canvas-frame canvas-frame-plain h-full w-full"
                />
              ) : (
                <ViewerPlaceholder label="Exploded view" />
              )}
            </div>
            <p className="label-mono mt-5">Exploded · drag to rotate</p>
          </div>
        </div>
      </div>
    </Section>
  );
}

/** One entry on the library shelf: the category, whether it is built, and the outline. Only the finished one is a link, so only it gets the cursor-lit border. */
function CategoryTile({ category }: { category: DeviceCategoryInfo }) {
  const spotlight = useSpotlight<HTMLAnchorElement>();
  const device = DEVICE_LIBRARY.devices.find((d) => d.category === category.id);
  const live = device?.status === "live";

  const content = (
    <>
      <div className="flex items-center justify-between gap-3">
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

      <div className="mt-7 flex h-24 items-center md:h-28 lg:h-32">
        <DeviceGlyph
          category={category.id}
          className={`h-full w-full ${live ? "opacity-100" : "opacity-80"}`}
        />
      </div>

      <h3 className="mt-7 text-base font-medium tracking-tight text-white">
        {category.label}
      </h3>
      <p className="body-quiet mt-2">{category.blurb}</p>
    </>
  );

  if (live && device) {
    return (
      <Link
        to={`/explorer/${device.id}`}
        ref={spotlight.ref}
        onPointerMove={spotlight.onPointerMove}
        className="card card-hover spotlight-border relative flex w-[236px] shrink-0 snap-start flex-col p-6 md:w-auto md:min-w-[150px] md:flex-1 md:p-7"
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="card relative flex w-[236px] shrink-0 snap-start flex-col p-6 md:w-auto md:min-w-[150px] md:flex-1 md:p-7">
      {content}
    </div>
  );
}

function CategoriesSection() {
  return (
    <Section id="categories">
      <SectionHeader
        label="The library"
        title="Two live. Four next."
        body="The viewer, the part list and the teardown guide are all device-agnostic. Adding a category is a data change."
        aside={
          <div className="flex md:justify-end">
            <Link to="/library" className="btn btn-ghost">
              Open the library
            </Link>
          </div>
        }
      />

      {/* One wide strip you scroll along, rather than three equal cards in a
          grid: the shelf reads as a library and the outlines get the room. */}
      <div className="-mx-5 mt-12 flex snap-x gap-4 overflow-x-auto px-5 pb-3 md:mx-0 md:mt-16 md:gap-5 md:px-0">
        {CATEGORIES.map((category) => (
          <CategoryTile key={category.id} category={category} />
        ))}
      </div>
    </Section>
  );
}

function DeviceSection() {
  const spotlight = useSpotlight<HTMLDivElement>();

  return (
    // Glow 2 of three: a light leak along this section's top edge.
    <Section id="devices" leak>
      <div className="grid gap-10 md:grid-cols-12 md:gap-10">
        <div className="md:col-span-6">
          <SectionLabel>The inside view</SectionLabel>
          <h2 className="display-2 headline-fade mt-5">Scan your device.</h2>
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
                body: "A flash drive uses a protected USB class, so browsers refuse direct access. The rule comes from the browser, so no web app can bypass it.",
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
                <h3 className="text-sm font-medium tracking-tight text-white">{row.title}</h3>
                <p className="body-quiet mt-2">{row.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

// The closing block: one centred line and one button, and the last of the
// three glows — 5% white, behind its own content so it never touches the type.
function FinalCTA() {
  return (
    <Section id="start">
      <div
        aria-hidden
        className="glow glow-soft glow-drift inset-0 -z-10 m-auto h-[280px] w-[320px] sm:w-[620px]"
      />
      <div className="relative flex flex-col items-center text-center">
        <h2 className="display-2 headline-fade">Pick a peripheral. Pull it apart.</h2>
        <div className="mt-10">
          <Link to={`/explorer/${FIRST_DRIVE}`} className="btn btn-primary">
            Open the drive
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
  const device = heroDevice();

  return (
    <main>
      <Hero device={device} reduced={reduced} wide={wide} />
      <PartMarquee device={device} />
      <InsideSection device={device} />
      <HowItWorks device={device} reduced={reduced} />
      <CategoriesSection />
      <DeviceSection />
      <FinalCTA />
    </main>
  );
}
