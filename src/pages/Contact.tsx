import { Link } from "react-router";
import { SiteFooter } from "@/components/SiteFooter";
import { Section, SectionHeader, SectionLabel } from "@/components/Section";

const LAST_UPDATED = "19 October 2026";

function mailtoLink(address: string | null | undefined) {
  if (!address) return null;
  return <a href={`mailto:${address}`} style={{ color: "inherit" }}>{address}</a>;
}

export default function ContactPage() {
  return (
    <main>
      <div className="mx-auto max-w-[720px] px-4 py-12 md:py-20">
        <div className="flex items-center gap-2.5 text-xs uppercase tracking-widest" style={{ color: "var(--text-tertiary)" }}>
          <span className="label-mono">Contact</span>
        </div>

        <h1 className="display-2 headline-fade mt-5">Contact Entigo</h1>

        <p className="mt-4 text-sm" style={{ color: "var(--text-tertiary)" }}>
          Last updated: {LAST_UPDATED}
        </p>

        <Section id="contact">
          <SectionHeader
            label="Get in touch"
            title="One address, one person."
            body="Entigo is a small independent project. If you need to reach us, use the address below."
          />

          <div className="mt-14 space-y-6 text-base leading-7" style={{ color: "#C8C8C8" }}>
            <p>
              <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>01</span>
              <h2 className="mt-2 text-white font-medium">Email</h2>
              <p className="mt-3">
                The fastest way to reach us is email: {mailtoLink(CONTACT_EMAIL)}
              </p>
              <p className="mt-3">
                If the address above is empty, the contact link in the footer is hidden and there is no active contact channel yet.
              </p>
            </p>

            <p>
              <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>02</span>
              <h2 className="mt-2 text-white font-medium">What to send</h2>
              <p className="mt-3">
                Please keep messages short. Tell us what you saw, what you expected and what you would like to change. If you are reporting something wrong on a model page, include the device and the part if you can.
              </p>
            </p>

            <p>
              <span className="label-mono text-xs" style={{ color: "var(--text-tertiary)" }}>03</span>
              <h2 className="mt-2 text-white font-medium">What we do with messages</h2>
              <p className="mt-3">
                We use email to reply to you. We do not publish your message, and we do not add it to any mailing list. This is not a support service for hardware repairs.
              </p>
            </p>
          </div>
        </Section>
      </div>

      <SiteFooter />
    </main>
  );
}
