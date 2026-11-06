import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StageSwitcher } from "@/three/HeroStage";
import WayglimBackground from "@/components/WayglimBackground";
import { LogoLoader } from "@/components/LogoLoader";
import { Section, SectionHeader } from "@/components/Section";
import { Reveal } from "@/components/Reveal";
import { RoamingDevices } from "@/components/RoamingDevices";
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
import { smoothstep, useReducedMotion } from "@/lib/motion";
import { loadMouseModelData } from "@/lib/mouse-models";
import { prefetchExplorer, prefetchPage, prefetchPrimaryRoutes } from "@/lib/prefetch";
import { HERO_ID } from "@/lib/router";

/*
 * The measured panel is below the fold and is a one-off photograph. Its R3F
 * scene does not need to be in the opening payload; it is fetched once the hero
 * has drawn, and the diagram's own dimensions are already on screen while it
 * arrives.
 */
const PanelStill = lazy(() =>
  import("@/three/StillStage").then((module) => ({ default: module.PanelStill })),
);

/* -------------------------------------------------------------------------- */
/*  Hero                                                                      */
/* -------------------------------------------------------------------------- */

interface Stage {
  label: string;
  title: string;
  body: string;
}

/**
 * The device the hero opens on. It is the first entry of the reel, so the page
 * starts on the same object whether the reel has begun turning or not.
 *
 * The hero needs a model to draw, and the page is the product: if the opening
 * id ever stops naming a live device, open the first one in the library rather
 * than rendering nothing at all.
 */
function heroDevice(): Device {
  const named = getDevice(HERO_ID);
  if (named) return named;
  const fallback = DEVICE_LIBRARY.devices.find((d) => d.status === "live");
  if (!fallback) throw new Error("The device library has no live device to open.");
  return fallback;
}

/**
 * The "Real dimensions" section is a worked example on a flash drive, and its
 * dimension lines are placed by hand over that model's own framing. It keeps
 * that device instead of following the hero, so changing the hero can never
 * leave the lines floating over the wrong object.
 */
function measuredDrive(): Device {
  const named = getDevice("ultrafit-128");
  if (named) return named;
  const fallback = DEVICE_LIBRARY.devices.find(
    (d) => d.category === "pendrive" && d.status === "live",
  );
  if (!fallback) throw new Error("The device library has no live flash drive to measure.");
  return fallback;
}

/**
 * The home page opens on the iPhone and hands over to Samsung's flagship.
 *
 * Both are current phones with modelled teardowns, and the two together make
 * the opening screen feel like a shelf rather than a single product page. The
 * iPhone still comes first, so a visitor who lands and starts scrolling sees
 * the same object the page has always opened on.
 */
const HERO_REEL = [
  "phone-iphone-17-pro-max",
  "phone-samsung-galaxy-s26-ultra",
] as const;

/**
 * How long the hero holds one phone before the other takes its place. Twenty
 * seconds leaves enough time to read the copy and watch a turn before the
 * switch, rather than swapping mid-look.
 */
const HERO_ROTATE_MS = 20_000;

interface HeroStory {
  /** The main button, named for the object on screen. */
  cta: string;
  lede: string;
  /** Four scroll steps, one per stage of the teardown. */
  stages: Stage[];
}

/**
 * What the hero says while each device is on screen.
 *
 * The device changes, so the words have to as well: the hero's story is
 * scroll-driven, and a keyboard opened under a paragraph about a charging case
 * would be nonsense. Each entry is written against that device's own part list.
 */
const HERO_STORIES: Record<string, HeroStory> = {
  "phone-iphone-17-pro-max": {
    cta: "Open the iPhone",
    lede: "The iPhone 17 Pro Max has 130 parts inside a sealed glass sandwich. Start with the display, then follow the board, the cameras and the battery down to the magnets.",
    stages: [
      {
        label: "Assembled",
        title: "A 6.9-inch slab of glass and aluminium.",
        body: "A Ceramic Shield front, an aluminium unibody frame and a back glass panel over the charging coil. There are no visible screws, and the seam is a fraction of a millimetre wide.",
      },
      {
        label: "The display",
        title: "The display is the first layer off.",
        body: "The cover glass, the OLED panel and its adhesive gasket lift together. The Face ID projector, infrared camera and front camera sit in the same opening at the top.",
      },
      {
        label: "The inside",
        title: "Three cameras and a stacked board.",
        body: "Under a graphene thermal sheet, the logic board stacks around the A19 Pro and its vapor chamber. The three 48 MP cameras and the metal-cased battery fill most of the body.",
      },
      {
        label: "Everything",
        title: "106 parts, down to the magnets.",
        body: "The Taptic Engine, USB-C flex, earpiece and speaker come out before the battery. Behind the back glass is the MagSafe coil and its ring of magnets — the last parts in the teardown.",
      },
    ],
  },
  "phone-samsung-galaxy-s26-ultra": {
    cta: "Open the Galaxy S26 Ultra",
    lede: "Samsung's 6.9-inch flagship puts a 200 MP camera and a folded 5x periscope above a 5,000 mAh battery — with a whole S Pen stored inside the frame.",
    stages: [
      {
        label: "Assembled",
        title: "A 6.9-inch slab with a pen in the frame.",
        body: "Gorilla Armor glass covers a Dynamic AMOLED 2X display that can narrow its viewing angle for privacy. The Armor Aluminum frame wraps the body, and the S Pen sits in its own spring-loaded slot at the bottom.",
      },
      {
        label: "The display",
        title: "The screen lifts off in layers.",
        body: "The front glass comes away first, then the OLED panel, its polarizer and touch film. The S Pen digitizer and the ultrasonic fingerprint sensor sit in the stack beneath, above the mid-frame.",
      },
      {
        label: "The inside",
        title: "Four cameras, one very large sensor.",
        body: "A 200 MP main camera, a 50 MP ultra-wide, a 10 MP 3x telephoto and a folded 50 MP 5x periscope fill the camera end. The Snapdragon 8 Elite Gen 5 sits under shield cans beside a vapor chamber.",
      },
      {
        label: "Everything",
        title: "The pen, the coil and the battery.",
        body: "The 5,000 mAh battery fills the lower half, with the loudspeaker, microphones and haptic motor around it. The wireless-charging coil, the S Pen and the four camera modules all sit inside the same shell.",
      },
    ],
  },
  "earbuds-live": {
    cta: "Open the buds",
    lede: "Entigo pulls peripherals apart in 3D and explains what each piece does. Start with the case that lives in your pocket.",
    stages: [
      {
        label: "Assembled",
        title: "A case that closes flush.",
        body: "A pebble-shaped shell with a lid held down by two magnets and swung on a pin at the back. The buds sit in a moulded cradle, and from the front there is no seam to find at all.",
      },
      {
        label: "Lid and cradle",
        title: "The lid comes off first.",
        body: "The lid magnets let go and the hinge pin lifts out with its knuckles. Underneath is the cradle: a moulded holder with two spring charging pins and the magnets that pull each bud into place.",
      },
      {
        label: "The buds",
        title: "Each bud is six parts.",
        body: "The ear-side housing opens onto a 12 mm driver, a button cell, the chips and microphones, a main board and the outer cover. Left and right are built the same, and neither is meant to be opened.",
      },
      {
        label: "Everything",
        title: "Thirty parts, one of them a coil.",
        body: "The case carries a wireless charging coil on a ferrite sheet, a 472 mAh cell, its own board and a USB-C port. The teardown runs from the lid down to the base.",
      },
    ],
  },
  "keyboard-compact": {
    cta: "Open the keyboard",
    lede: "Sixty-one keys, one aluminium plate, and a single board underneath. Nothing else is in the way.",
    stages: [
      {
        label: "Assembled",
        title: "A tray, a plate, sixty-one caps.",
        body: "The Huntsman Mini is a 60% board: the keys your hands stay on and nothing else. The top face is one aluminium plate, and every switch clips through it.",
      },
      {
        label: "Caps and switches",
        title: "Every key is a stack of five.",
        body: "A keycap clips onto a stem, the stem rides in a housing over a spring, and an LED sits beneath. Sixty-one of each, stacked in the same order under every key.",
      },
      {
        label: "The plate",
        title: "One sheet holds the deck flat.",
        body: "The plate is what stops the keyboard flexing and keeps every switch square to its neighbour. Under it, each switch housing drops through its own square opening.",
      },
      {
        label: "The board",
        title: "One board reads every press.",
        body: "A single board carries the controller, the USB-C socket and the optical sensors under the switches. The scan holds only the outside of the keyboard, so the board here is drawn to fit the case rather than taken from the file.",
      },
    ],
  },
  "bar-plus-64": {
    cta: "Open the drive",
    lede: "One tube of gunmetal, one board, and a keyring bar through the tail. No seam anywhere along it.",
    stages: [
      {
        label: "Assembled",
        title: "A single steel bar with the plug built into it.",
        body: "The BAR Plus is one metal tube, with the Type-A profile formed into the front of the same piece. There is no seam down the side and nothing to come unsnapped.",
      },
      {
        label: "The tail",
        title: "The end plug is the only way in.",
        body: "Board and carrier slide in from the back, and this closes the opening behind them. It is pressed or welded in, so opening one means destroying that plug.",
      },
      {
        label: "The board",
        title: "A narrow board carries everything.",
        body: "The Type-A tongue is at the front, the flash package and controller behind it, and the crystal beside them. A moulded carrier presses the board flat against the inside of the tube.",
      },
      {
        label: "The metal",
        title: "The shell is the structure.",
        body: "There are no ribs in a metal body, so the carrier does the holding and the tube does the protecting. The keyring bar passes through a milled slot in the tail, and it is the part that wears first.",
      },
    ],
  },
  "mouse-touch": {
    cta: "Open the mouse",
    lede: "No buttons at all. The whole top is a touch surface, and it pivots when you press it.",
    stages: [
      {
        label: "Assembled",
        title: "One piece of aluminium, no visible seam.",
        body: "The Magic Mouse has no buttons you can see. The top shell is a continuous Multi-Touch surface, and pressing it pivots the whole shell rather than pushing a separate key.",
      },
      {
        label: "The top shell",
        title: "The surface lifts off the body.",
        body: "The top is a single curved shell held on clips. Under it sits the capacitive film that reads your finger, and the small switch that turns a press into a click.",
      },
      {
        label: "The cell",
        title: "The battery sits low in the base.",
        body: "A rechargeable cell fills the floor of the body, which is where the mouse gets its weight and its balance. The board and the charging port are packed into the same shallow space.",
      },
      {
        label: "The board",
        title: "One board, one sensor, one switch.",
        body: "The sensor looks down through the base, the switch sits under the shell's pivot, and the USB-C port is on the underside — which is why the mouse cannot be used while it charges.",
      },
    ],
  },
};

/** The story for a device that has no written one yet, built from its own data. */
function heroStory(device: Device): HeroStory {
  const written = HERO_STORIES[device.id];
  if (written) return written;

  const parts = getPartsInTeardownOrder(device);
  const nouns: Partial<Record<Device["category"], string>> = {
    pendrive: "drive",
    keyboard: "keyboard",
    mouse: "mouse",
    headset: "headset",
    smartwatch: "watch",
    phone: "phone",
  };

  return {
    cta: `Open the ${nouns[device.category] ?? "device"}`,
    lede: device.tagline,
    stages: [
      { label: "Assembled", title: device.tagline, body: device.description },
      {
        label: "First off",
        title: parts[0]?.name ?? "The outside",
        body: parts[0]?.detail ?? device.description,
      },
      {
        label: "Inside",
        title: `${parts.length} parts, one at a time.`,
        body: "Every part is built to the same measurements as the whole, so the pieces close back together exactly as they came apart.",
      },
      {
        label: "Everything",
        title: "The whole device, open.",
        body: "The explorer lets you isolate any part, read what it is made of, and follow the teardown in the order a technician would.",
      },
    ],
  };
}

/**
 * The device on the hero, changed every twenty seconds while the page is at
 * the top — but not once you have begun scrolling.
 *
 * The hero is a scroll-driven teardown with words beside it. Swapping the
 * object out mid-story would leave the keyboard under a paragraph about the
 * buds, so the reel is tied to the one place where nothing has opened yet.
 * Scroll away and the device you were looking at is the one that comes apart.
 *
 * The next model file is fetched quietly a beat after each swap, so the change
 * itself is not a cold load. Devices built in code have no file to fetch.
 */
function useHeroReel(reduced: boolean): Device {
  const opening = heroDevice();
  const reel = useMemo(() => {
    const list: Device[] = [];
    for (const id of HERO_REEL) {
      const found = getDevice(id);
      if (found && found.status === "live") list.push(found);
    }
    return list.length > 0 ? list : [opening];
    // The library is a constant, so the opening fallback is the only input.
  }, [opening]);

  const [index, setIndex] = useState(0);
  const [atTop, setAtTop] = useState(true);

  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY <= 32);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (reduced || !atTop || reel.length < 2) return;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % reel.length),
      HERO_ROTATE_MS,
    );
    return () => window.clearInterval(timer);
  }, [reduced, atTop, reel.length]);

  useEffect(() => {
    if (reel.length < 2) return;
    // The next device that actually has a model file. The drive is built in
    // code, so looking only at the immediate next entry would leave the Magic
    // Mouse after it to load cold on its turn.
    const ahead = [...reel.slice(index + 1), ...reel.slice(0, index)];
    const file = ahead.find((entry) => entry.model?.file)?.model?.file;
    if (!file) return;
    const timer = window.setTimeout(() => {
      void loadMouseModelData(file).catch(() => {
        // A swap that has to fetch for itself still works; it just shows the
        // loader for a moment. No error worth surfacing here.
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [index, reel]);

  return reel[index] ?? reel[0] ?? opening;
}

function shapeExplode(progress: number): number {
  if (progress < 0.24) return 0;
  if (progress < 0.5) return smoothstep(0.24, 0.5, progress) * 0.26;
  if (progress < 0.74) return 0.26 + smoothstep(0.5, 0.74, progress) * 0.4;
  return 0.66 + smoothstep(0.74, 0.96, progress) * 0.34;
}

/**
 * The set the hero model turns in.
 *
 * Painted rather than rendered: these layers sit behind the WebGL canvas, so
 * they survive the loader, the model swap and a browser that never draws the
 * shader. The reticle gives the idle turn a fixed axis; the plinth gives the
 * object a floor. The labels are deliberately small — the model is the
 * subject, and this is the specimen card beside it.
 */
function HeroStageRig({ device }: { device: Device }) {
  const reelIndex = HERO_REEL.findIndex((id) => id === device.id);
  const position = (reelIndex >= 0 ? reelIndex : 0) + 1;
  const label = `${String(position).padStart(2, "0")} / ${String(HERO_REEL.length).padStart(2, "0")}`;

  return (
    <>
      <div aria-hidden className="hero-rig">
        <div className="hero-rig__backdrop" />
        <div className="hero-rig__beam" />
        <svg
          aria-hidden
          focusable="false"
          className="hero-rig__reticle"
          viewBox="0 0 600 600"
        >
          <circle cx="300" cy="300" r="282" className="hero-rig__ring" />
          <circle
            cx="300"
            cy="300"
            r="252"
            className="hero-rig__ring hero-rig__ring--dashed"
          />
          {Array.from({ length: 24 }, (_, tick) => {
            const angle = (tick / 24) * Math.PI * 2;
            const major = tick % 6 === 0;
            const inner = major ? 262 : 272;
            return (
              <line
                key={tick}
                x1={300 + Math.cos(angle) * inner}
                y1={300 + Math.sin(angle) * inner}
                x2={300 + Math.cos(angle) * 282}
                y2={300 + Math.sin(angle) * 282}
                className={major ? "hero-rig__tick hero-rig__tick--major" : "hero-rig__tick"}
              />
            );
          })}
          <path d="M 300 18 A 282 282 0 0 1 582 300" className="hero-rig__arc" />
          <circle cx="582" cy="300" r="2.2" className="hero-rig__arc-dot" />
        </svg>
        <div className="hero-rig__floor" />
      </div>

      <div key={device.id} aria-hidden className="hero-rig__chrome hidden min-[900px]:block">
        <div className="hero-rig__top">
          <span className="hero-rig__status">
            <span className="live-dot" />
            <span className="label-mono">Live 3D</span>
          </span>
          <span className="hero-rig__index tnum">{label}</span>
        </div>

        <div className="hero-rig__bottom">
          <div className="hero-rig__identity">
            <span className="label-mono">
              {device.category} · {device.parts.length} parts
            </span>
            <span className="hero-rig__name">{device.name}</span>
          </div>
          <span className="hero-rig__hint">
            <svg
              aria-hidden
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 8h10M6 5 3 8l3 3M10 5l3 3-3 3" />
            </svg>
            Drag to orbit
          </span>
        </div>
      </div>
    </>
  );
}

function Hero({
  device,
  reduced,
}: {
  device: Device;
  reduced: boolean;
}) {
  const navigate = useNavigate();
  const storyRef = useRef<HTMLDivElement | null>(null);
  const explode = useRef(0);

  const apply = (progress: number) => {
    explode.current = shapeExplode(progress);
  };

  const story = heroStory(device);

  useEffect(() => {
    if (reduced) {
      // Reduced motion reads the story as four static steps: the drive is left
      // part-way open, where every part is still legible, and nothing moves.
      explode.current = 0.5;
      return;
    }

    const element = storyRef.current;
    if (!element) return;

    // One trigger over the whole column: the intro holds the drive assembled
    // and each 70vh step takes it a stage further out.
    const trigger = ScrollTrigger.create({
      trigger: element,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => apply(self.progress),
      onRefresh: (self) => apply(self.progress),
    });

    apply(0);

    return () => {
      trigger.kill();
    };
    // The trigger closes over `apply`, which reads this device's explode value,
    // so a reel swap has to rebuild it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, device.id]);

  return (
    <section
      ref={storyRef}
      className="relative z-10 mx-auto flex w-full max-w-[1680px] flex-col px-[clamp(24px,2.4vw,56px)] min-[900px]:grid min-[900px]:grid-cols-12 min-[900px]:gap-x-12"
    >
      {/*
       * The model column: 6 of 12, sticky on desktop for as long as the story
       * beside it runs. It is first in the source so a phone gets the model above
       * the text, and put back on the right by the grid's own order. On a phone
       * it stays in flow: a pinned black stage as tall as this one would sit on
       * top of the story and slice the headlines as they scrolled under it.
       */}
      <div className="relative -mx-[clamp(24px,2.4vw,56px)] h-[clamp(200px,32svh,340px)] overflow-hidden bg-black min-[900px]:order-2 min-[900px]:col-span-6 min-[900px]:mx-0 min-[900px]:h-auto min-[900px]:overflow-visible min-[900px]:bg-transparent">
        <div className="relative h-full min-[900px]:sticky min-[900px]:top-[var(--nav-height)] min-[900px]:h-[calc(100vh-64px)]">
          <HeroStageRig device={device} />
          <StageSwitcher
            device={device}
            explode={explode}
            reduced={reduced}
            // A phone is a tall object in a portrait column; its baked framing
            // leaves it small with a lot of unused glass on either side. Draw
            // it closer, and let the fit measure the opened stack so the
            // display and back glass do not leave the canvas corners.
            zoom={device.category === "phone" ? 1.45 : 1}
            fitExplosion={device.category === "phone"}
            // Nudged a little off the column's centre so the drive sits to the
            // right of the story text rather than directly above the gutter.
            className="hero-stage canvas-frame canvas-frame-plain relative z-10 h-full w-full bg-none bg-transparent min-[900px]:translate-x-[2.5%]"
            onSelectPart={(id) => navigate(`/explorer/${device.id}?part=${id}`)}
            // The first model is on screen; now the two primary routes can be
            // fetched in the background, so the first click is not a cold load.
            onReady={prefetchPrimaryRoutes}
          />
        </div>
      </div>

      {/*
       * The text column: the hero itself, then the story steps underneath it.
       * Everything is in flow and measured by its own container, so a step is
       * 720px wide at the most and never one word per line.
       */}
      <div className="relative z-20 min-[900px]:order-1 min-[900px]:col-span-6">
        <div className="flex items-center py-8 min-[900px]:min-h-[calc(100vh-64px)] min-[900px]:py-16">
          <div className="story-column">
            <h1 className="hero-headline">
              Open any peripheral.
              <br />
              See every part.
            </h1>

            <p className="hero-lede mt-6">{story.lede}</p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={`/explorer/${device.id}`}
                className="btn btn-primary"
                onPointerEnter={() => prefetchExplorer(device)}
                onPointerDown={() => prefetchExplorer(device)}
                onFocus={() => prefetchExplorer(device)}
              >
                {story.cta}
              </Link>
              <Link
                to="/library"
                className="btn btn-ghost"
                onPointerEnter={() => prefetchPage("library")}
                onFocus={() => prefetchPage("library")}
              >
                Browse the library
              </Link>
            </div>
          </div>
        </div>

        {/* One step per stage of the teardown. On a phone the model is pinned
            above the text, so each step only needs enough room to be read
            before the next one; desktop keeps the taller 70vh pace. */}
        {story.stages.map((stage) => (
          <div
            key={stage.label}
            className="flex min-h-[38svh] items-center py-10 min-[900px]:min-h-[70vh] min-[900px]:py-12"
          >
            <div className="story-column">
              <span className="mono-label">{stage.label}</span>
              <p className="step-headline mt-3">{stage.title}</p>
              <p className="step-body mt-4">{stage.body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sections                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * The parts strip under the hero.
 *
 * Two identical copies of the list in one track, and one CSS transform: the
 * browser moves it on its own compositor, so it never waits for React, the
 * scroll position or the 3D scene. There is no JavaScript here beyond building
 * the list, and nothing moves it.
 */
function PartMarquee({ device }: { device: Device }) {
  const names = getPartsInTeardownOrder(device).map((part) => part.name);
  return (
    <div className="marquee relative mt-10 overflow-hidden py-7 md:mt-14 md:py-8">
      <div aria-hidden className="rule-fade" />
      <div aria-hidden className="rule-fade" style={{ top: "auto", bottom: 0 }} />
      <div className="marquee-track">
        {[0, 1].map((pass) => (
          <div key={pass} className="marquee-copy" aria-hidden={pass === 1}>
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
    </div>
  );
}

const PREVIEW_PARTS = 6;

function InsideSection({ device }: { device: Device }) {
  const parts = getPartsInTeardownOrder(device);
  // Six rows are enough to show what the list is; the rest are there if you
  // want them. Thirty rows in the flow made the home page feel like it was
  // asking to be scrolled past rather than read.
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? parts : parts.slice(0, PREVIEW_PARTS);

  return (
    <Section id="inside">
      <SectionHeader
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

      <div className="mt-14 md:mt-20">
        {/* The control sits above the list, not under it: a collapsed list has
            six rows to escape, an expanded one has thirty, and getting back
            out should not start with a scroll. */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 py-4"
          style={{
            borderTop: "1px solid var(--hairline)",
            borderBottom: "1px solid var(--hairline)",
          }}
        >
          <span className="label-mono" style={{ color: "var(--text-tertiary)" }}>
            {expanded ? `All ${parts.length} parts` : `First ${shown.length} of ${parts.length}`}
          </span>
          {parts.length > PREVIEW_PARTS && (
            <button
              type="button"
              onClick={() => setExpanded((open) => !open)}
              aria-expanded={expanded}
              aria-controls="teardown-parts"
              className="mono flex items-center gap-2 text-[11px] uppercase tracking-widest text-white transition-colors duration-200 hover:text-white/70"
            >
              {expanded ? "Show fewer" : `Show all ${parts.length} parts`}
              <span className="text-base leading-none">{expanded ? "−" : "+"}</span>
            </button>
          )}
        </div>

        <div id="teardown-parts">
        {/* Row by row, each arriving on its own as it enters. Deliberately no
            index-based delay: a list this long is read one entry at a time, so
            a stagger derived from position would leave the last row sitting
            and waiting for a queue that is already off screen. */}
        {shown.map((part) => (
          <Reveal key={part.id} distance={8}>
            <Link
              to={`/explorer/${device.id}?part=${part.id}`}
              onPointerEnter={() => prefetchExplorer(device)}
              onFocus={() => prefetchExplorer(device)}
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
          </Reveal>
        ))}
        </div>
      </div>
    </Section>
  );
}

/**
 * Dimension lines over the photographed exploded view.
 *
 * The plate is the model's own proportions: at the diagram's framing the drive
 * spans roughly 16–88% of the width and 33–74% of the height, so the three
 * groups sit over the plug, the flash package and the board they describe —
 * the three dimensions of the drive the hero opens.
 * The viewBox matches the panel's 560 × 520 proportions; `meet` keeps the
 * labels from being stretched when the column is narrower than that.
 */
function DimensionOverlay() {
  const rule = "rgba(255,255,255,0.4)";
  const tick = 7;
  const dimensions = [
    {
      from: 140,
      to: 242,
      y: 168,
      labelY: 150,
      label: "USB-A plug 11.2 × 4.5 mm",
    },
    {
      from: 258,
      to: 370,
      y: 300,
      labelY: 322,
      label: "flash package 14 × 11 mm",
    },
    {
      from: 180,
      to: 396,
      y: 372,
      labelY: 394,
      label: "board 43 × 0.8 mm",
    },
  ];

  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 560 520"
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {dimensions.map((dimension) => (
        <g key={dimension.label}>
          <line
            x1={dimension.from}
            y1={dimension.y}
            x2={dimension.to}
            y2={dimension.y}
            stroke={rule}
            strokeWidth={1}
          />
          {[dimension.from, dimension.to].map((x) => (
            <line
              key={x}
              x1={x}
              y1={dimension.y - tick}
              x2={x}
              y2={dimension.y + tick}
              stroke={rule}
              strokeWidth={1}
            />
          ))}
          <text
            x={(dimension.from + dimension.to) / 2}
            y={dimension.labelY}
            className="mono"
            fontSize={12}
            letterSpacing="0.02em"
            textAnchor="middle"
            fill="var(--text-secondary)"
            stroke="#000"
            strokeWidth={3}
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {dimension.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/**
 * The measured panel is far below the fold. Mounting its lazy module during the
 * initial render would start the three.js scene download at the same time as
 * the opening scan — exactly the competition this split is meant to avoid. The
 * wrapper measures the space first; the scene is requested only when the panel
 * is about to be seen, or when the idle prefetch has already fetched it.
 */
function MeasuredPanel({ device }: { device: Device }) {
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === "undefined",
  );
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (visible) return;
    const host = hostRef.current;
    if (!host) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setVisible(true);
        observer.disconnect();
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={hostRef} className="h-full w-full">
      {visible && (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center">
              <LogoLoader size={32} label="Loading exploded view" />
            </div>
          }
        >
          <PanelStill device={device} label="Exploded view" variant="diagram" />
        </Suspense>
      )}
    </div>
  );
}

function HowItWorks({ device }: { device: Device }) {

  return (
    <Section id="how">
      <div className="grid gap-10 md:grid-cols-12 md:gap-12">
        <Reveal className="md:col-span-6">
          <h2 className="display-2 headline-fade">Real dimensions.</h2>
          <p className="lead mt-6 max-w-lg">
            A USB-A plug is 12.0 × 4.5 × 12.0 mm by specification; the one on this
            drive is drawn 11.2 mm wide so the connector reads narrower than the
            casing it leaves. This drive's board is 43 × 0.8 mm.
            Its flash package is 14 × 11 mm. Every part uses the size of the real
            component.
          </p>
          <p className="body-quiet mt-6 max-w-lg">
            The flash drives have no model files: each part is generated at load
            time from those measurements. The mice, earbuds and headphones are
            detailed models with full interiors, loaded only when you open one.
          </p>
          <div
            className="mono mt-10 flex flex-wrap gap-x-6 gap-y-2 text-[11px] uppercase tracking-widest"
            style={{ color: "var(--text-tertiary)" }}
          >
            <span>plate 0.8 mm FR-4</span>
            <span>TSOP-48 15 × 11 mm</span>
            <span>tolerance ±0.2 mm</span>
          </div>
        </Reveal>

        <Reveal className="md:col-span-6 md:col-start-7" delay={0.06}>
          <figure className="md:sticky md:top-[calc(var(--nav-height)+40px)]">
            {/* One live scene on the whole page, at the top of it. This panel
                is the same model in the same studio, photographed once — it
                used to be a second canvas that ran from the moment the section
                came near the viewport. The diagram variant is framed tighter,
                so the drive fills about 70% of the plate instead of sitting
                in it as a thumbnail. */}
            <div className="relative h-[520px] w-full">
              <div className="absolute inset-0 overflow-hidden">
                <MeasuredPanel device={device} />
              </div>
              <DimensionOverlay />
            </div>
            <figcaption className="label-mono mt-4 text-center">Exploded</figcaption>
          </figure>
        </Reveal>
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
        onPointerDown={() => prefetchExplorer(device)}
        onFocus={() => prefetchExplorer(device)}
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
        title="Pick a device. Pull it apart."
        aside={
          <div className="flex md:justify-end">
            <Link
              to="/library"
              className="btn btn-ghost"
              onPointerEnter={() => prefetchPage("library")}
              onFocus={() => prefetchPage("library")}
            >
              Open the library
            </Link>
          </div>
        }
      />

      {/* One full-detail device at a time, drawn live, for as long as you are
          looking at it. It sits here because this is the section that asks you
          to choose a device — so the choosing gets something to look at. */}
      <Reveal>
        <RoamingDevices />
      </Reveal>

      {/* One wide strip you scroll along, rather than equal cards in a grid:
          the shelf reads as a library and the outlines get the room. */}
      <Reveal>
        <div className="-mx-5 mt-12 flex snap-x gap-4 overflow-x-auto px-5 pb-3 md:mx-0 md:mt-16 md:gap-5 md:px-0">
          {CATEGORIES.map((category) => (
            <CategoryTile key={category.id} category={category} />
          ))}
        </div>
      </Reveal>
    </Section>
  );
}

function DeviceSection() {
  const spotlight = useSpotlight<HTMLDivElement>();

  return (
    // Glow 2 of three: a light leak along this section's top edge.
    <Section id="devices" leak>
      <div className="grid gap-10 md:grid-cols-12 md:gap-10">
        <Reveal className="md:col-span-6">
          <h2 className="display-2 headline-fade">Scan your device.</h2>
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
        </Reveal>

        <Reveal className="md:col-span-5 md:col-start-8" delay={0.06}>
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
        </Reveal>
      </div>
    </Section>
  );
}

// The closing block: one centred line and one button, and the last of the
// three glows — 5% white, behind its own content so it never touches the type.
function FinalCTA() {
  const opening = getDevice(HERO_ID);
  return (
    <Section id="start">
      <div
        aria-hidden
        className="glow glow-soft inset-0 -z-10 m-auto h-[280px] w-[320px] sm:w-[620px]"
      />
      <Reveal className="relative flex flex-col items-center text-center">
        <h2 className="display-2 headline-fade">Pick a peripheral. Pull it apart.</h2>
        <div className="mt-10">
          <Link
            to={`/explorer/${HERO_ID}`}
            className="btn btn-primary"
            onPointerEnter={() => prefetchExplorer(opening)}
            onFocus={() => prefetchExplorer(opening)}
          >
            Open the iPhone
          </Link>
        </div>
      </Reveal>
    </Section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function Landing() {
  const reduced = useReducedMotion();
  const device = useHeroReel(reduced);

  return (
    <main>
      {/*
       * The opening ribbon. It is absolutely positioned behind the first
       * viewport only, so the story steps below scroll onto plain black rather
       * than dragging a cropped WebGL canvas through three more sections.
       */}
      <div className="relative isolate">
        <div aria-hidden className="wayglim-hero-wrap">
          <WayglimBackground className="wayglim-hero-canvas" />
          <div aria-hidden className="wayglim-hero-scrim" />
        </div>
        <Hero device={device} reduced={reduced} />
      </div>
      <PartMarquee device={device} />
      <InsideSection key={device.id} device={device} />
      <HowItWorks device={measuredDrive()} />
      <CategoriesSection />
      <DeviceSection />
      <FinalCTA />
    </main>
  );
}
