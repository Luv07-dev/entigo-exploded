import { EntigoLogo } from "@/components/EntigoLogo";

export default function About() {
  return (
    <div
      className="min-h-screen bg-background px-6 sm:px-10 lg:px-16 py-10"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <header className="flex items-center justify-between pb-8 border-b border-border/40 mb-10">
        <div className="flex items-center gap-3">
          <EntigoLogo size={26} />
          <span className="text-[0.68rem] mono uppercase tracking-[0.18em] text-foreground/60">
            About
          </span>
        </div>
        <div className="text-[0.62rem] mono uppercase tracking-wider text-foreground/50">
          v1 · 2026
        </div>
      </header>

      <div className="max-w-4xl">
        <div className="mb-12">
          <span className="eyebrow">What this is</span>
          <h1 className="display-md text-foreground tracking-tight mt-3">
            A quiet place to see<br />
            how hardware is put together.
          </h1>
        </div>

        <section className="grid grid-cols-1 gap-8 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <h2 className="text-[0.62rem] mono uppercase tracking-[0.18em] text-foreground/50 mb-3">
              Entigo
            </h2>
            <p className="text-[0.95rem] text-foreground/80 leading-relaxed">
              Entigo opens consumer hardware one layer at a time. A USB flash
              drive, for example, is a small stack of passive parts pressed
              together by a molded shell. Open it and the board, the chips, the
              crystal and the status LED tell a simple story: your files live in
              the NAND, a controller talks to the host over USB, and a 12 MHz
              clock keeps time.
            </p>
            <p className="text-[0.95rem] text-foreground/80 leading-relaxed mt-4">
              The point is not novelty. It is to make the inside of everyday
              hardware legible to someone who has never held a soldering iron.
              Every part has a name, a material, a function, and a note on how
              it connects to the pieces around it.
            </p>
          </div>
          <div className="lg:col-span-2 panel rounded-xl p-5 border-l-4 border-[var(--entigo-accent)]">
            <span className="label-mono">Honest by default</span>
            <p className="text-[0.82rem] text-foreground/75 leading-relaxed mt-2">
              The model shown is the manufacturer's typical design for that
              device, not a scan of the one in your pocket. We never claim to
              see inside the chip. Where direct access is blocked — pendrives,
              mostly — we say so plainly.
            </p>
          </div>
        </section>

        <div className="mt-14">
          <h2 className="text-[0.62rem] mono uppercase tracking-[0.18em] text-foreground/50 mb-4">
            How the models are made
          </h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="panel rounded-lg p-5">
              <span className="label-mono">Reference teardown</span>
              <p className="text-[0.85rem] text-foreground/80 leading-relaxed mt-2">
                Each part is modeled from real device teardowns and datasheets.
                Positions, proportions and materials match what you would find
                under a magnifier, not what looks nice on screen.
              </p>
            </div>
            <div className="panel rounded-lg p-5">
              <span className="label-mono">Procedural geometry</span>
              <p className="text-[0.85rem] text-foreground/80 leading-relaxed mt-2">
                Parts are built from boxes, cylinders and extruded shapes, so the
                whole thing is code, not asset files. A later update can swap in
                authored GLBs per part without touching the viewer.
              </p>
            </div>
            <div className="panel rounded-lg p-5">
              <span className="label-mono">Data-driven device schema</span>
              <p className="text-[0.85rem] text-foreground/80 leading-relaxed mt-2">
                Every device is one JSON object: id, category, parts array with
                name, material, description, position, explode vector and
                teardown order, plus USB IDs for matching.
              </p>
            </div>
            <div className="panel rounded-lg p-5">
              <span className="label-mono">Spring motion</span>
              <p className="text-[0.85rem] text-foreground/80 leading-relaxed mt-2">
                Movement is driven by springs, not durations. Dragging the
                explode slider keeps its momentum; releasing it lets the parts
                settle. Camera moves arc rather than slide.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-14 panel rounded-xl p-5">
          <h2 className="text-[0.62rem] mono uppercase tracking-[0.18em] text-foreground/50 mb-3">
            Roadmap
          </h2>
          <ul className="flex flex-col gap-4 text-[0.85rem] text-foreground/80 leading-relaxed">
            <li className="flex flex-col gap-1">
              <span className="text-[0.62rem] mono uppercase tracking-wider text-[var(--entigo-accent)]">
                Now
              </span>
              <span>One pendrive, fully explorable in 3D, with a scroll-linked hero, library, explorer and My Devices.</span>
            </li>
            <li className="flex flex-col gap-1">
              <span className="text-[0.62rem] mono uppercase tracking-wider text-foreground/50">
                Next
              </span>
              <span>
                Keyboards, mice, headsets, webcams and controllers, added through
                the same device schema without redesigning the viewer.
              </span>
            </li>
            <li className="flex flex-col gap-1">
              <span className="text-[0.62rem] mono uppercase tracking-wider text-foreground/50">
                Later
              </span>
              <span>
                Authored GLB parts for popular models, a fuller device database,
                and tighter WebUSB/WebHID support as browsers expand it.
              </span>
            </li>
          </ul>
        </div>

        <div className="mt-14 text-[0.72rem] text-foreground/50 leading-relaxed max-w-2xl panel rounded-lg p-5">
          <span className="label-mono">Browser support</span>
          <p className="mt-2">
            WebUSB, WebHID and the File System Access API are supported in Chrome
            and Edge. Safari and Firefox do not expose these APIs today, so the
            "My devices" page will show an unsupported state there.
          </p>
        </div>
      </div>
    </div>
  );
}
