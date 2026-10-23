import { ContactLine, LegalPage } from "@/components/LegalPage";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="Entigo is a small site that shows 3D models of hardware. You do not need an account to use it, it does not run analytics, and it does not send your device details anywhere."
      sections={[
        {
          title: "Who we are",
          body: (
            <p>
              Entigo is an independent project founded by Luv Moond. It shows
              exploded views of common peripherals and explains what each part
              does.
            </p>
          ),
        },
        {
          title: "What the site handles",
          body: (
            <>
              <p>
                You can use every page without signing in. The site does not run
                advertising or analytics scripts, and it does not build a profile
                of you.
              </p>
              <p>
                Like any website, it is delivered by a hosting platform, which may
                keep ordinary request logs such as the page address and the time of
                the request. If the site hits a runtime error, the platform may
                receive a short error report that includes the page address.
              </p>
            </>
          ),
        },
        {
          title: "Device scanning",
          body: (
            <>
              <p>
                On the “Scan my device” page, the site asks your browser for one
                device at a time. Only after you pick something in the browser’s
                own chooser can the site read what that chooser reveals:
              </p>
              <ul className="list-disc space-y-1 pl-5">
                <li>
                  through WebUSB or WebHID: the vendor ID, product ID and product
                  name (and the manufacturer name when the device reports one);
                </li>
                <li>
                  through the File System Access API: the folder handle you choose
                  and its volume label.
                </li>
              </ul>
              <p>
                That is all. The site does not list the contents of the folder, does
                not read files, and does not look inside a flash chip. Matching
                against the model library happens in your browser. The device
                details are not uploaded to a server.
              </p>
            </>
          ),
        },
        {
          title: "Storage in your browser",
          body: (
            <>
              <p>The site keeps a little state in your browser, not on a server:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>
                  <span className="mono text-sm">entigo:requested</span> — the
                  names of devices you asked Entigo to add to its list, kept so the
                  request still reads the same when you come back;
                </li>
                <li>
                  <span className="mono text-sm">entigo:connect:port</span> and{" "}
                  <span className="mono text-sm">entigo:connect:code</span> — the
                  address and pairing code of the optional helper you run on your
                  own machine.
                </li>
              </ul>
              <p>
                This is localStorage. The site does not set cookies of its own.
                Clearing site data in your browser removes all of it.
              </p>
            </>
          ),
        },
        {
          title: "Third-party services",
          body: (
            <>
              <p>
                The pages are served by a hosting platform, and the optional
                sign-in route uses Convex as its backend. Neither is used to track
                you or to show advertising.
              </p>
              <p>
                The optional full scan talks to a small helper running on your own
                computer at <span className="mono text-sm">127.0.0.1</span>. That
                request never leaves your machine.
              </p>
              <p>
                If you choose “Search on Google” on a drive page, the drive’s name
                is sent through this site’s server to Google’s Programmable Search
                service, and Google’s results are shown in the panel. Nothing about
                you is added to the query, and the search only happens when you ask
                for it. Google handles that request under its own terms.
              </p>
            </>
          ),
        },
        {
          title: "Your choices",
          body: (
            <p>
              You can refuse or revoke device access in your browser at any time,
              and you can clear the stored state from your browser settings. The
              site keeps working without either.
            </p>
          ),
        },
        {
          title: "Children",
          body: (
            <p>
              The site is not directed at children, and it does not knowingly
              collect personal information from anyone.
            </p>
          ),
        },
        {
          title: "Changes to this policy",
          body: (
            <p>
              If what the site does changes, this page will change with it, and
              the change will be summarised here rather than made quietly.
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
