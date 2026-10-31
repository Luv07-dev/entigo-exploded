import { Link } from "react-router";
import { Section, SectionHeader } from "@/components/Section";
import { DeviceGlyph } from "@/components/DeviceGlyph";
import { CATEGORIES, DEVICE_LIBRARY } from "@/lib/devices";
import { HERO_ID } from "@/lib/router";

const MODEL_STEPS = [
  {
    index: "01",
    title: "Start from the real part",
    body: "A USB Type-A plug is 12.0 by 4.5 by 12.0 millimetres. A TSOP-48 flash package is 15 by 11 millimetres and 1.2 millimetres thick. Those numbers come from component datasheets, not from a style guide, and they are what the model is built from.",
  },
  {
    index: "02",
    title: "Build it in code",
    body: "Every part is generated at load time from boxes, cylinders, extruded outlines and tori. There is not a single model file in the project. That keeps the whole library a few kilobytes and makes each part independently replaceable by a GLB later.",
  },
  {
    index: "03",
    title: "Give it a rest position and a direction",
    body: "A part is described by where it sits when the device is closed and a vector pointing outwards. The exploded view is one number between 0 and 1 multiplied by that vector, added to the rest position.",
  },
  {
    index: "04",
    title: "Order it twice",
    body: "The explosion cascade and the real disassembly order are different things. The cascade is outermost-first so you can see what is happening. The teardown follows what you would actually undo, in the order you would undo it.",
  },
  {
    index: "05",
    title: "Write it down plainly",
    body: "Each part carries its material, what it physically touches, one sentence of function, and one short paragraph of explanation for someone who has never opened a device.",
  },
];

const ROADMAP = [
  {
    status: "shipped" as const,
    title: "USB flash drive",
    body: "Fourteen parts, procedurally built, fully explorable with explode, isolate, x-ray and a guided teardown.",
  },
  {
    status: "shipped" as const,
    title: "Keyboard",
    body: "Switch, plate, matrix and controller. The interesting part is how a key press becomes a scancode.",
  },
  {
    status: "shipped" as const,
    title: "Mouse",
    body: "An optical sensor, two switches and a scroll encoder on one small board — wired, wireless, upright or perforated.",
  },
  {
    status: "shipped" as const,
    title: "Earbuds and over-ears",
    body: "Two bud-and-case sets, the JBL Tune 720BT scan, and the HDB 630: a 42 mm driver in each silver cup, a 700 mAh cell, four ANC microphones and a guided teardown down to the yoke pivot.",
  },
  {
    status: "shipped" as const,
    title: "Smartwatch",
    body: "The Galaxy Watch 8: a sapphire crystal over a 480 × 480 AMOLED, a 435 mAh pouch cell, the BioActive sensor stack and a band that comes off on two spring bars.",
  },
  {
    status: "later" as const,
    title: "Webcam, controller",
    body: "A lens stack and an image sensor; two analog sticks and rumble motors.",
  },
  {
    status: "later" as const,
    title: "Real part numbers",
    body: "Let a model carry the actual markings on a chip, so you can search for the part you are holding.",
  },
];

const FOUNDER = "Luv Moond";

const FOUNDER_LINE = "Founded Entigo to show what is inside the hardware you own.";

export default function AboutPage() {
  const live = DEVICE_LIBRARY.devices.filter((d) => d.status === "live");

  return (
    <main>
      {/* Header */}
      <section className="relative">
        <div aria-hidden className="rule-fade" style={{ top: "auto", bottom: 0 }} />
        <div className="shell py-14 md:py-24">
          <h1 className="display-2 headline-fade max-w-3xl">
            Exploded hardware,
            <br />
            opened by hand.
          </h1>

          <div className="mt-8 grid gap-8 md:grid-cols-12">
            <div className="md:col-span-6">
              <p className="lead">
                Entigo takes the peripherals everyone owns and takes them apart
                slowly, in three dimensions, with an explanation for every piece.
                The point is not the render. The point is that you finish a page
                knowing what the parts do.
              </p>
            </div>
            <div className="md:col-span-5 md:col-start-8">
              <p className="body-quiet">
                It follows in the spirit of sites that let you configure a computer
                part by part — but instead of choosing components, you pull apart one
                small device that is already in your pocket, and read what each
                piece is for.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How models are made */}
      <Section id="method">
        <SectionHeader
          title="A drawing you can turn."
          body="Five rules. They are the reason a new device takes an afternoon rather than a redesign."
        />

        <div className="mt-14 md:mt-20">
          {MODEL_STEPS.map((step) => (
            <div
              key={step.index}
              className="grid gap-x-8 gap-y-3 py-7 md:grid-cols-12"
              style={{ borderTop: "1px solid var(--hairline)" }}
            >
              <span className="mono tnum text-xs md:col-span-1" style={{ color: "var(--text-tertiary)" }}>
                {step.index}
              </span>
              <h3 className="text-[15px] font-medium tracking-tight text-white md:col-span-4">
                {step.title}
              </h3>
              <p className="body-quiet md:col-span-7">{step.body}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Honesty */}
      <Section id="limits">
        <SectionHeader title="What Entigo is not." />

        <div className="mt-14 grid gap-6 md:mt-20 md:grid-cols-3">
          {[
            {
              title: "It is not your device",
              body: "The model is the manufacturer's typical design — the board and parts that model usually ships with. Two drives with the same name can contain different chips. We never show you your unit.",
            },
            {
              title: "It is not a teardown video",
              body: "There are no photographs and no real hardware. Every part is geometry generated from datasheet dimensions, which means the proportions are right and the surface details are simplified.",
            },
            {
              title: "It cannot see inside a pendrive",
              body: "Browsers block direct access to flash drives, and no web page can read a NAND chip. Where Entigo cannot act, it explains why instead of pretending.",
            },
          ].map((item) => (
            <div key={item.title} className="card p-6">
              <h3 className="text-[15px] font-medium tracking-tight text-white">{item.title}</h3>
              <p className="body-quiet mt-3">{item.body}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Roadmap */}
      <Section id="roadmap">
        <SectionHeader
          title="One device finished properly, then the next."
          aside={
            <div className="card p-5">
              <div className="flex items-baseline justify-between">
                <span className="label-mono">Library</span>
                <span className="mono text-xs" style={{ color: "var(--text-tertiary)" }}>
                  rev {DEVICE_LIBRARY.updated}
                </span>
              </div>
              <ul className="mono mt-4 space-y-2.5 text-xs">
                {CATEGORIES.map((category) => {
                  const device = DEVICE_LIBRARY.devices.find((d) => d.category === category.id);
                  const isLive = device?.status === "live";
                  return (
                    <li key={category.id} className="flex items-baseline justify-between gap-4">
                      <span style={{ color: "var(--text-tertiary)" }}>{category.label}</span>
                      <span className="flex items-center gap-2 text-white">
                        {isLive && <span className="live-dot" />}
                        {isLive ? `${device?.parts.length} parts` : category.partCount}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          }
        />

        <div className="mt-14 grid gap-6 md:mt-20 md:grid-cols-2 lg:grid-cols-3">
          {ROADMAP.map((item) => (
            <div key={item.title} className="card flex flex-col p-5">
              <div className="flex items-center justify-between gap-4">
                <span className="label-mono">{item.title}</span>
                <span
                  className="mono text-[10px] uppercase tracking-wider"
                  style={{
                    color:
                      item.status === "shipped"
                        ? "var(--accent-live)"
                        : "var(--text-tertiary)",
                  }}
                >
                  {item.status}
                </span>
              </div>
              <h3 className="mt-5 text-[15px] font-medium tracking-tight text-white">
                {item.title}
              </h3>
              <p className="body-quiet mt-2.5">{item.body}</p>
            </div>
          ))}

          <div className="card flex flex-col p-5">
            <span className="label-mono">Not planned</span>
            <h3 className="mt-5 text-[15px] font-medium tracking-tight text-white">
              Accounts and uploads
            </h3>
            <p className="body-quiet mt-2.5">
              No account is needed to use Entigo, and there are no uploads.
              Nothing you connect is sent anywhere, and the requested-device list
              stays in your browser.
            </p>
          </div>
        </div>
      </Section>

      {/* Unbuilt categories, shown as the outlines they are */}
      <Section id="waiting">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <h2 className="display-2 headline-fade">
              Outlines today,
              <br />
              models later.
            </h2>
            <p className="lead mt-6">
              These categories are drawn as wireframes because that is what they
              are: planned and specified, not built.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to={`/explorer/${live[0]?.id ?? HERO_ID}`} className="btn btn-primary">
                Open the finished model
              </Link>
              <Link to="/library" className="btn btn-ghost">
                Back to the library
              </Link>
            </div>
          </div>

          <div className="grid gap-px md:col-span-6 md:col-start-7 md:grid-cols-2" style={{ background: "var(--hairline)" }}>
            {CATEGORIES.filter(
              (category) =>
                !DEVICE_LIBRARY.devices.some(
                  (device) => device.category === category.id && device.status === "live",
                ),
            ).map((category) => (
              <div key={category.id} className="flex flex-col bg-black p-5">
                <div className="flex h-20 items-center">
                  <DeviceGlyph category={category.id} className="h-full w-full opacity-70" />
                </div>
                <span className="label-mono mt-4">{category.label}</span>
                <span className="mono mt-1 text-[10px]" style={{ color: "var(--text-tertiary)" }}>
                  {category.partCount}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* Founder */}
      <Section id="founder">
        <div
          className="grid gap-6 pt-10 md:grid-cols-12 md:gap-8"
          style={{ borderTop: "1px solid var(--hairline)" }}
        >
          <div className="md:col-span-3">
            <p className="label-mono" style={{ color: "#8A8A8A" }}>
              Founder
            </p>
          </div>
          <div className="md:col-span-9">
            <p style={{ color: "white", fontSize: 15, fontWeight: 500 }}>
              {FOUNDER}
            </p>
            <p className="body-quiet mt-2 max-w-xl">{FOUNDER_LINE}</p>
          </div>
        </div>
      </Section>
    </main>
  );
}
