import { ContactLine, LegalPage } from "@/components/LegalPage";

export default function CookiesPage() {
  return (
    <LegalPage
      title="Cookie Notice"
      intro="Entigo does not set advertising or analytics cookies. It does keep a little state in your browser, so a device request and an optional helper pairing survive a reload."
      sections={[
        {
          title: "What is stored",
          body: (
            <>
              <p>
                “Cookies” here means any small piece of data a site keeps in your
                browser. Entigo uses localStorage, not cookies, and only these
                keys:
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>
                  <span className="mono text-sm">entigo:requested</span> — the
                  names of devices you asked Entigo to add to its list;
                </li>
                <li>
                  <span className="mono text-sm">entigo:connect:port</span> and{" "}
                  <span className="mono text-sm">entigo:connect:code</span> — the
                  address and pairing code of the optional helper you run on this
                  computer.
                </li>
              </ul>
            </>
          ),
        },
        {
          title: "Why it is stored",
          body: (
            <p>
              So the request list and the helper pairing do not have to be typed
              again after a reload. Nothing here is used to follow you across other
              sites.
            </p>
          ),
        },
        {
          title: "What is not stored",
          body: (
            <p>
              No tracking cookies, no advertising cookies and no third-party
              analytics. The contents of a drive are never read or stored, and the
              device details a scan reads stay in your browser.
            </p>
          ),
        },
        {
          title: "Removing it",
          body: (
            <p>
              Clear site data for Entigo in your browser settings, or remove the
              keys above. The site still works, it just asks again.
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
