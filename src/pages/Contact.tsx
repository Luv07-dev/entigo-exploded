import { ContactLine, LegalPage } from "@/components/LegalPage";

export default function ContactPage() {
  return (
    <LegalPage
      title="Contact"
      updated={null}
      intro="The one address to use for a question about the site or a model."
      sections={[
        {
          title: "Email",
          body: (
            <p>
              <ContactLine />
            </p>
          ),
        },
        {
          title: "What to send",
          body: (
            <p>
              Keep it short. Tell us what you saw, what you expected, and which
              device and part you were looking at if it is about a model. This is
              not a hardware repair service.
            </p>
          ),
        },
      ]}
    />
  );
}
