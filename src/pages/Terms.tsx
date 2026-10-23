import { ContactLine, LegalPage } from "@/components/LegalPage";

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro="Short terms for a small site. By using Entigo, you agree to the basics below."
      sections={[
        {
          title: "Use of the site",
          body: (
            <p>
              You may look around, open the 3D viewers and scan your own device if
              your browser supports it. You are responsible for using the site
              lawfully and for anything you connect to it.
            </p>
          ),
        },
        {
          title: "No warranty for the models",
          body: (
            <p>
              The models are our drawings of a manufacturer’s typical design. They
              are not guaranteed to match any particular unit, revision or region,
              and a real device that looks different does not make the drawing
              false by default.
            </p>
          ),
        },
        {
          title: "What we own",
          body: (
            <p>
              The models are our own procedural drawings, generated from
              measurements and combined into the scenes on this site. They are not
              copied from a manual or from another teardown. Please do not present
              them as your own work.
            </p>
          ),
        },
        {
          title: "Acceptable use",
          body: (
            <p>
              Do not use the site to harass anyone, to impersonate Entigo or its
              founder, or to interfere with other people’s use of it. Do not use
              the scanning feature on a device you do not own or have permission
              to access.
            </p>
          ),
        },
        {
          title: "Third-party brands",
          body: (
            <p>
              Product and company names such as SanDisk, Kingston and Samsung are
              trademarks of their owners. Entigo is not affiliated with or endorsed
              by them, and nothing on this site suggests otherwise.
            </p>
          ),
        },
        {
          title: "Limitation of liability",
          body: (
            <p>
              The site is provided as it is. We are not responsible for damage to
              a device you open, for data you lose, or for a decision you make
              based on these models. Do not open or disassemble your own devices
              because of this site; doing so may damage them or void a warranty.
            </p>
          ),
        },
        {
          title: "Changes",
          body: (
            <p>
              These terms may change as the site changes, and the change will be
              summarised here rather than made quietly.
            </p>
          ),
        },
        {
          title: "Contact",
          body: (
            <p>
              <ContactLine />
            </p>
          ),
        },
      ]}
    />
  );
}
