import { LegalPage } from "@/components/LegalPage";

export default function DisclaimerPage() {
  return (
    <LegalPage
      title="Disclaimer"
      intro="What the models on this site are, and what they are not."
      sections={[
        {
          title: "A typical design, not your unit",
          body: (
            <p>
              Every model shows the manufacturer’s typical design for that device:
              the kind of board, shell and parts that model usually ships with. It
              is not a scan of any specific unit, and two drives with the same name
              can contain different chips.
            </p>
          ),
        },
        {
          title: "Built for learning",
          body: (
            <p>
              The models and descriptions exist to explain how a peripheral is put
              together. They are not repair instructions, service documentation or
              a substitute for a manufacturer’s own drawings.
            </p>
          ),
        },
        {
          title: "Brand names",
          body: (
            <p>
              Product and company names such as SanDisk, Kingston, Samsung and
              others are trademarks of their owners. Entigo is not affiliated with
              or endorsed by them.
            </p>
          ),
        },
        {
          title: "Model credits",
          body: (
            <p>
              The outer shapes of four models start from 3D scans published on
              Sketchfab under CC BY 4.0: “Samsung Galaxy Buds Live” by DatSketch,
              “JBL Tune 720BT” by polyman, “headphones” by Azzzzzik, and “BOSE QC35 wireless headphone high poly” by ChristyHsu. The AirPods Max shape is “AirPods Max” by Bernardo Ferreira Baptista, published on Sketchfab under CC BY-NC 4.0 (https://sketchfab.com/3d-models/airpods-max-5656bcc0034c4f3bb86e30cae0a0a596). The iPhone exterior is “iPhone 17 Pro” by Ranguel, published on Sketchfab under CC BY 4.0 (https://sketchfab.com/3d-models/iphone-17-pro-4541aa8a28324b33a2baaf81d263aaec), scaled to Pro Max size. The iPhone 16 exterior is “iPhone 16 Pink Free” by EV_car2013, published on Sketchfab under CC BY 4.0 (https://sketchfab.com/3d-models/iphone-16-pink-free-787264723097464686e8daa37aaf0435), split into parts by Entigo with the camera lenses, buttons and ports rebuilt and the interior reconstructed from public teardowns. The Apple Watch Ultra 2 exterior is “Apple Watch Ultra 2” by polyman, published on Sketchfab under CC BY 4.0 (https://sketchfab.com/3d-models/apple-watch-ultra-2-f33263c457664b43909200c5ed5e6fa2). The MacBook Air 15-inch exterior is “Apple MacBook Air 15 Space Gray 2023” by akshatmittal, published on Sketchfab under CC BY 4.0 (https://sketchfab.com/akshatmittal) and modified by Entigo: split into parts, with the interior rebuilt from public teardown research. Entigo is unaffiliated with Apple Inc.; Apple, MacBook Air and MagSafe are trademarks of Apple Inc. The ASUS ROG Strix SCAR 17 exterior is “ASUS ROG Strix SCAR 17 (2023) G733 gaming laptop” by RaflyNaHa, published on Sketchfab under CC BY 4.0. The MacBook Pro 16-inch exterior is “MacBook Pro M3 Space Black 16 Free” by EV_car2013, published on Sketchfab under CC BY 4.0 (https://sketchfab.com/3d-models/macbook-pro-m3-space-black-16-free-6b46aa09dc4d4e90a79ea06f1d0aa719) and modified by Entigo: split into parts, with the key legends, speaker grilles and interior rebuilt from public teardown research. Apple, MacBook Pro, MagSafe and Touch ID are trademarks of Apple Inc. The ASUS ROG Zephyrus Duo 16 (GX650) exterior comes from a 3D scan supplied to Entigo with no author or licence recorded (add the creator here once known); it was split into parts by Entigo, with the interior rebuilt from public teardown research. Entigo is unaffiliated with ASUS; ASUS, ROG, ScreenPad and Zephyrus are trademarks of ASUSTeK Computer Inc. The HP Stream 14 exterior comes from a 3D scan supplied to Entigo with no author or licence recorded (add the creator here once known); it was split into parts by Entigo, with the interior rebuilt from HP service-guide information. Entigo is unaffiliated with HP Inc.; HP and Stream are trademarks of HP Inc. The Samsung Galaxy Tab S8 Ultra exterior is “Samsung Galaxy Tab S8 Ultra” by DatSketch, published on Sketchfab under CC BY-NC 4.0 (non-commercial use only), split into parts by Entigo with the S Pen rescaled and the interior rebuilt as a representative layout from public teardown information. Entigo is unaffiliated with Samsung; Samsung, Galaxy Tab, S Pen and AKG are trademarks of their owners. The Galaxy Z Flip 7 exterior is a 3D model supplied for Entigo (its file names no author or licence), split into parts by Entigo and recoloured as Jet Black, with the interior rebuilt as a representative layout from public teardown information. Entigo is unaffiliated with Samsung; Galaxy, Z Flip and Exynos are trademarks of their owners. The OnePlus 12 exterior is “Oneplus 12” by me_blender, published on Sketchfab under CC BY 4.0 (creativecommons.org/licenses/by/4.0), split into parts by Entigo with its proportions matched to the published size and the interior rebuilt as a representative layout from public teardown information. Entigo is unaffiliated with OnePlus; OnePlus, SuperVOOC, AIRVOOC and Hasselblad are trademarks of their owners. The NVIDIA GeForce RTX 3080 exterior is “GeForce RTX 3080 Graphics Card” by _surovic_, published on Sketchfab under CC BY 4.0 (creativecommons.org/licenses/by/4.0), split into parts by Entigo with its proportions matched to the published size and the interior rebuilt as a representative layout from public teardown information. Entigo is unaffiliated with NVIDIA; NVIDIA, GeForce and RTX are trademarks of their owners. The
              interiors were built for Entigo from published teardowns. Entigo is
              not endorsed by the authors.
            </p>
          ),
        },
        {
          title: "Do not take yours apart because of this",
          body: (
            <p>
              Do not open or disassemble your own devices based on this site.
              Doing so may damage them, destroy your data, or void a warranty.
            </p>
          ),
        },
        {
          title: "We do not read your flash",
          body: (
            <p>
              We do not claim to read the contents of flash chips, and the site
              never asks for the files on a drive. A scan only reads the vendor and
              product identifiers your browser makes available, plus a volume label
              if you choose a folder.
            </p>
          ),
        },
      ]}
    />
  );
}
