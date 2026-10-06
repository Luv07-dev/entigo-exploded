export type DeviceCategory =
  | "pendrive"
  | "keyboard"
  | "mouse"
  | "headset"
  | "webcam"
  | "controller";

export interface PartMaterial {
  id: string;
  label: string;
  note: string;
  color: string;
  metalness: number;
  roughness: number;
  texture: number;
}

export interface PartGeometryAnchor {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface Part {
  id: string;
  name: string;
  description: string;
  connectsTo: string;
  material: string;
  position: [number, number, number];
  explodeVector: [number, number, number];
  teardownOrder: number;
  anchor?: PartGeometryAnchor;
  labelAnchor?: [number, number, number];
}

export interface DeviceUsbId {
  vendorId: string;
  productId: string;
  name?: string;
}

export interface Device {
  id: DeviceCategory;
  name: string;
  category: DeviceCategory;
  parts: Part[];
  usbIds: DeviceUsbId[];
  pitch: string;
  note?: string;
  comingSoon?: boolean;
}

export interface DeviceLibrary {
  devices: Device[];
}

export const MATERIALS: Record<string, PartMaterial> = {
  aluminum: {
    id: "aluminum",
    label: "Aluminum",
    note: "Machined 6000-series, anodized",
    color: "#bdbdbd",
    metalness: 0.92,
    roughness: 0.42,
    texture: 0.18,
  },
  pcb: {
    id: "pcb",
    label: "PCB",
    note: "FR-4 green board with copper traces",
    color: "#1b7a3d",
    metalness: 0.12,
    roughness: 0.7,
    texture: 0.9,
  },
  chip: {
    id: "chip",
    label: "Silkscreened package",
    note: "Black epoxy, tin leads",
    color: "#1c1c1c",
    metalness: 0.35,
    roughness: 0.55,
    texture: 0.5,
  },
  contact: {
    id: "contact",
    label: "Gold contact",
    note: "Phosphor-bronze, gold flash",
    color: "#e6c35c",
    metalness: 0.98,
    roughness: 0.18,
    texture: 0.1,
  },
  usbShell: {
    id: "usb-shell",
    label: "Brushed metal shell",
    note: "Nickel-plated steel, stroke vertical",
    color: "#c7c7c7",
    metalness: 0.9,
    roughness: 0.34,
    texture: 0.35,
  },
  led: {
    id: "led",
    label: "Status LED",
    note: "Through-hole green indicator",
    color: "#3adc6b",
    metalness: 0.1,
    roughness: 0.4,
    texture: 0.2,
  },
  ceramic: {
    id: "ceramic",
    label: "Ceramic",
    note: "Multilayer decoupling capacitor",
    color: "#f0ece4",
    metalness: 0.05,
    roughness: 0.6,
    texture: 0.3,
  },
  resistor: {
    id: "resistor",
    label: "Axial resistor",
    note: "Carbon film, 1/4 W",
    color: "#c9b479",
    metalness: 0.2,
    roughness: 0.7,
    texture: 0.7,
  },
  crystal: {
    id: "crystal",
    label: "Crystal oscillator",
    note: "Metal can, sealed quartz",
    color: "#cfd4d8",
    metalness: 0.6,
    roughness: 0.45,
    texture: 0.4,
  },
  plastic: {
    id: "plastic",
    label: "Matte plastic",
    note: "PC-ABS housing, soft-touch",
    color: "#2b2b2b",
    metalness: 0,
    roughness: 0.85,
    texture: 0.6,
  },
  rubber: {
    id: "rubber",
    label: "Rubber",
    note: "Silicone cap and gasket",
    color: "#111111",
    metalness: 0,
    roughness: 0.95,
    texture: 0.3,
  },
  ring: {
    id: "ring",
    label: "Steel keyring",
    note: "Brushed stainless loop",
    color: "#9a9a9a",
    metalness: 0.9,
    roughness: 0.3,
    texture: 0.25,
  },
};

export const PENDRIVE_PARTS: Part[] = [
  {
    id: "casing-upper",
    name: "Upper casing half",
    description:
      "The top half of the shell. It carries the brand imprint and snaps onto the lower half with two side rails.",
    connectsTo:
      "Sits over the lower casing and the PCB; held by a friction clip on each long side.",
    material: "plastic",
    position: [0, 6.5, 0],
    explodeVector: [0, 1, 0],
    teardownOrder: 1,
    labelAnchor: [0, 9.5, 0],
  },
  {
    id: "casing-lower",
    name: "Lower casing half",
    description:
      "The bottom half of the shell. The USB tongue pokes through a slot in its front face.",
    connectsTo:
      "Clips to the upper half and cups the PCB from below; the USB tongue passes through its front opening.",
    material: "plastic",
    position: [0, -6.5, 0],
    explodeVector: [0, -1, 0],
    teardownOrder: 2,
    labelAnchor: [0, -9.5, 0],
  },
  {
    id: "usb-shell",
    name: "USB Type-A shell",
    description:
      "The metal tongue that inserts into the host port. Its four holes line up with the contact plate behind it.",
    connectsTo:
      "Press-fits into the lower casing and shields the contact plate from static and dirt.",
    material: "usbShell",
    position: [0, -12.2, 18.5],
    explodeVector: [0, -1, 0.4],
    teardownOrder: 3,
    labelAnchor: [6, -12.2, 18.5],
  },
  {
    id: "contact-plate",
    name: "Contact plate",
    description:
      "A thin metal strip with four gold pads. It is the only electrical path between the flash drive and the host.",
    connectsTo:
      "Soldered to the underside of the PCB at four points and seated inside the USB shell's cutout.",
    material: "contact",
    position: [0, -11.4, 18.5],
    explodeVector: [0, -0.8, 0.2],
    teardownOrder: 4,
    labelAnchor: [-6.5, -11.4, 18.5],
  },
  {
    id: "pcb",
    name: "PCB",
    description:
      "A 30 millimetre green board. Copper traces route power, data and the chip select lines between every component on top.",
    connectsTo:
      "Sockets or solders the NAND, controller, crystal, passive components and LED; edge finger mates with the contact plate.",
    material: "pcb",
    position: [0, 0, 0],
    explodeVector: [0, 0.5, 0],
    teardownOrder: 6,
    labelAnchor: [9, 0, 0],
  },
  {
    id: "nand",
    name: "NAND flash chip",
    description:
      "The memory. Your files live here as charge trapped in floating-gate transistors, addressed by the controller.",
    connectsTo:
      "BGA-soldered to the PCB; the controller addresses it over a private data bus.",
    material: "chip",
    position: [2.5, 1.2, 1.2],
    explodeVector: [0.6, 0.6, 0.4],
    teardownOrder: 8,
    labelAnchor: [2.5, 3.6, 1.2],
  },
  {
    id: "controller",
    name: "Controller chip",
    description:
      "The brain. It translates USB requests into flash reads and writes, manages error correction and wear leveling.",
    connectsTo:
      "BGA-soldered to the PCB and wired to the NAND, the crystal and the status LED.",
    material: "chip",
    position: [-2.5, 1.2, 1.2],
    explodeVector: [-0.6, 0.6, 0.4],
    teardownOrder: 7,
    labelAnchor: [-2.5, 3.6, 1.2],
  },
  {
    id: "crystal",
    name: "Crystal oscillator",
    description:
      "A 12 MHz clock. The controller counts its oscillations to time USB packets and flash writes.",
    connectsTo:
      "Two pins soldered to the PCB; one leg passes through a load capacitor pad.",
    material: "crystal",
    position: [-2.5, -0.8, 1.2],
    explodeVector: [-0.5, -0.6, 0.3],
    teardownOrder: 9,
    labelAnchor: [-5.2, -0.8, 1.2],
  },
  {
    id: "capacitors",
    name: "Decoupling capacitors",
    description:
      "Tiny ceramic caps placed near the controller and NAND. They smooth out the supply rail every time the chips switch.",
    connectsTo:
      "Solder in pairs across the 3.3 V and ground planes, one per power pin cluster.",
    material: "ceramic",
    position: [0.5, -1.6, 1.4],
    explodeVector: [0.3, -0.7, 0.5],
    teardownOrder: 10,
    labelAnchor: [3, -1.6, 1.4],
  },
  {
    id: "resistors",
    name: "Current-limiting resistors",
    description:
      "Small axial resistors on the power and data lines. They keep the bus from being driven too hard.",
    connectsTo:
      "Soldered in series with the LED and the termination ends of the data pair.",
    material: "resistor",
    position: [0.5, 1.6, 1.4],
    explodeVector: [0.3, 0.7, 0.5],
    teardownOrder: 11,
    labelAnchor: [3, 1.6, 1.4],
  },
  {
    id: "led",
    name: "Status LED",
    description:
      "A green through-hole indicator. It blinks on write activity and glows steady when the drive is idle.",
    connectsTo:
      "One lead soldered to a controller GPIO, the other to a current-limiting resistor.",
    material: "led",
    position: [0, 2.4, 1.2],
    explodeVector: [0, 0.9, 0.4],
    teardownOrder: 12,
    labelAnchor: [0, 4.2, 1.2],
  },
  {
    id: "keyring-loop",
    name: "Keyring loop",
    description:
      "A steel loop molded into the upper shell. You thread a keyring through it so the drive hangs off a bag or keys.",
    connectsTo:
      "Mold-in feature of the upper casing; not attached to the board at all.",
    material: "ring",
    position: [0, 9.6, 0],
    explodeVector: [0, 1.2, 0],
    teardownOrder: 0,
    labelAnchor: [0, 11.8, 0],
  },
  {
    id: "caps",
    name: "End caps",
    description:
      "Two small silicone pads that cover the cut edges of the shell and damp vibration.",
    connectsTo:
      "Pressed into recesses on the casing halves; no adhesive in the reference design.",
    material: "rubber",
    position: [0, 0, 10.4],
    explodeVector: [0, 0, 1],
    teardownOrder: 5,
    labelAnchor: [0, 0, 12.6],
  },
];

export function matchDevice(device: Pick<DeviceUsbId, "vendorId" | "productId">): Device | null {
  const library = window.__ENTIGO_LIBRARY__;
  if (!library) return null;
  for (const d of library.devices) {
    if (!d.usbIds.length) continue;
    for (const u of d.usbIds) {
      if (
        u.vendorId.toLowerCase() === device.vendorId.toLowerCase() &&
        u.productId.toLowerCase() === device.productId.toLowerCase()
      ) {
        return d;
      }
    }
  }
  return null;
}

export function formatCapacity(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const val = bytes / Math.pow(k, i);
  return `${val.toFixed(i === 0 ? 0 : i === 1 ? 1 : 2)} ${units[i]}`;
}

export interface Readout {
  readonly ok: boolean;
  readonly reason?: string;
  readonly matched?: Device;
  readonly raw?: {
    vendorId?: string;
    productId?: string;
    manufacturer?: string;
    productName?: string;
    capacityBytes?: number;
    freeBytes?: number;
    label?: string;
  };
}

export const DEVICE_LIBRARY: DeviceLibrary = {
  devices: [
    {
      id: "pendrive",
      name: "USB flash drive",
      category: "pendrive",
      pitch:
        "A USB flash drive is a stack of passive parts held together by a molded shell. Open it and the board tells the story.",
      note:
        "Modeled on a typical 32 GB metal pendrive. The teardown order below is representative, not universal.",
      usbIds: [
        { vendorId: "0781", productId: "5581" },
        { vendorId: "0781", productId: "5583" },
      ],
      parts: PENDRIVE_PARTS,
    },
    {
      id: "keyboard",
      name: "Mechanical keyboard",
      category: "keyboard",
      pitch:
        "Switches, plates, PCBs and foam, separated one layer at a time.",
      note: "Coming soon.",
      usbIds: [],
      parts: [],
      comingSoon: true,
    },
    {
      id: "mouse",
      name: "Computer mouse",
      category: "mouse",
      pitch:
        "Sensor, PCB, switches and shell, laid out as it ships.",
      note: "Coming soon.",
      usbIds: [],
      parts: [],
      comingSoon: true,
    },
    {
      id: "headset",
      name: "Headset",
      category: "headset",
      pitch:
        "Drivers, mic boom, cable strain relief and headband, exploded.",
      note: "Coming soon.",
      usbIds: [],
      parts: [],
      comingSoon: true,
    },
    {
      id: "webcam",
      name: "Webcam",
      category: "webcam",
      pitch:
        "Lens stack, sensor board, mic and housing, opened up.",
      note: "Coming soon.",
      usbIds: [],
      parts: [],
      comingSoon: true,
    },
    {
      id: "controller",
      name: "Game controller",
      category: "controller",
      pitch:
        "Triggers, sticks, rumble motors and mainboard, taken apart.",
      note: "Coming soon.",
      usbIds: [],
      parts: [],
      comingSoon: true,
    },
  ],
};
