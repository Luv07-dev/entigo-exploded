import type { Device } from "./devices";

/**
 * Fault-finding, written as a tree instead of a manual.
 *
 * Every question is one a support desk actually asks, and every answer narrows
 * to a part that exists on the drive in front of the user — the same ids the
 * explorer uses, so the last step can fly the camera to the suspect instead of
 * describing where it is. The tree is data, not UI: a new question is an entry,
 * and the panel renders whatever is a question or a result.
 *
 * `partIds` is a preference list, not a single answer. A capped drive has no
 * carriage and a push-slide has no cap, so the result names the parts it could
 * be and the panel takes the first one this device actually has.
 */
export interface DiagnosisQuestion {
  kind: "question";
  question: string;
  hint?: string;
  options: { label: string; next: string }[];
}

export interface DiagnosisResult {
  kind: "result";
  title: string;
  body: string;
  partIds: string[];
  checks: string[];
}

export type DiagnosisNode = DiagnosisQuestion | DiagnosisResult;

export const DIAGNOSIS_START = "start";

export const DIAGNOSIS: Record<string, DiagnosisNode> = {
  start: {
    kind: "question",
    question: "What is the drive doing?",
    hint: "Pick the closest symptom. Every answer ends on a part you can look at.",
    options: [
      { label: "Nothing happens when I plug it in", next: "dead" },
      { label: "The computer does not see the drive", next: "unseen" },
      { label: "It copies, but slowly", next: "slow" },
      { label: "It drops out halfway through a copy", next: "dropout" },
      { label: "It does not sit firmly in the port", next: "loose" },
    ],
  },

  /* ---------------- no sign of life ---------------- */
  dead: {
    kind: "question",
    question: "Does any other USB device work in that port?",
    hint: "A mouse, a keyboard, a phone cable. This separates the drive from the computer.",
    options: [
      { label: "Yes, the port is fine", next: "dead-drive" },
      { label: "No, nothing works in it", next: "dead-port" },
    ],
  },
  "dead-port": {
    kind: "result",
    title: "The port, not the drive",
    body:
      "If the port cannot run a mouse, it is not a drive fault. Try the drive on another machine before opening anything — a dead hub, a charge-only cable or a port that has been switched off in software all look exactly like a failed drive from here.",
    partIds: ["usb-shell", "pcb"],
    checks: [
      "Try a rear port on a desktop; front-panel ports are often a separate, weaker hub.",
      "Check the port's own controller in Device Manager or System Information.",
      "Then retry the drive on a second computer.",
    ],
  },
  "dead-drive": {
    kind: "result",
    title: "The plug shell or the pads",
    body:
      "A drive that draws no current at all has lost its supply before it reached the controller. On a Type-A stick that is the shell's side springs and the four power and ground pads on the tongue, both of which wear against a port hundreds of times a year.",
    partIds: ["contact-plate", "usb-shell"],
    checks: [
      "Look into the shell: are the two side springs still standing proud?",
      "Check the four outer pads on the tongue for a worn-through gold layer.",
      "Try the drive in a port that grips it firmly; a loose port wears the shell.",
    ],
  },

  /* ---------------- seen as unknown ---------------- */
  unseen: {
    kind: "question",
    question: "Does it appear as an unknown device, with a vendor and product ID?",
    hint: "Windows: Device Manager. macOS: System Information › USB. Linux: lsusb.",
    options: [
      { label: "Yes, it has an ID but no drive letter", next: "unseen-id" },
      { label: "No, nothing appears at all", next: "dead-drive" },
    ],
  },
  "unseen-id": {
    kind: "result",
    title: "The controller, most likely",
    body:
      "A drive that enumerates with a real vendor ID has working power, a working shell and working contacts: the computer has already talked to the controller. What is missing is the translation between the flash and the USB interface, and that lives in the controller's own firmware.",
    partIds: ["controller", "pcb"],
    checks: [
      "Read the ID: a known vendor, or the generic one a failed controller falls back to?",
      "Try it on a second machine once. A controller that answers on neither is gone.",
      "If the data matters, this is a chip-off recovery, not a repair.",
    ],
  },

  /* ---------------- slow ---------------- */
  slow: {
    kind: "question",
    question: "Is the port a USB 3 port?",
    hint: "A blue tongue or an SS mark. A black or white port caps the drive at USB 2.0 speeds.",
    options: [
      { label: "Yes, it is a USB 3 port", next: "slow-flash" },
      { label: "No, or I am not sure", next: "slow-port" },
    ],
  },
  "slow-port": {
    kind: "result",
    title: "The port is the ceiling",
    body:
      "A USB 3 drive in a USB 2.0 port runs at 2.0 speed — about 40 MB/s on a good day, and a fraction of that on small files. Nothing in the drive is broken; the four extra contacts in the plug are simply not connected to anything.",
    partIds: ["contact-plate", "usb-shell"],
    checks: [
      "Use a port with a blue tongue or an SS label, and a cable rated for 3.0 if there is one.",
      "Check the port's negotiated speed in the OS, not the drive's label.",
      "Large sequential files are the honest test; thousands of small ones are not.",
    ],
  },
  "slow-flash": {
    kind: "result",
    title: "The flash has aged, or the controller is throttling",
    body:
      "On a USB 3 port the bottleneck moves inside the drive: the flash writes in blocks, and once its spare area is used up every write becomes a read-modify-write. A controller that is hot enough will also drop to a slower mode rather than cook the package.",
    partIds: ["nand", "controller"],
    checks: [
      "Time a large file copy, then a second one straight after: a big fall is the cache, not the bus.",
      "Check the drive's temperature after a long copy — warm is normal, hot is throttling.",
      "A full drive writes slower than an empty one. Leave a tenth free.",
    ],
  },

  /* ---------------- dropout ---------------- */
  dropout: {
    kind: "question",
    question: "Does it drop out when the drive or the cable is touched?",
    hint: "Wiggle the drive gently in the port while a copy is running.",
    options: [
      { label: "Yes, movement kills it", next: "dropout-contact" },
      { label: "No, it drops on its own", next: "dropout-power" },
    ],
  },
  "dropout-contact": {
    kind: "result",
    title: "A cold joint at the plug, or worn contacts",
    body:
      "A fault that appears with movement is mechanical: the shell's tabs are soldered to the board at four points, and the pads in the tongue are only a flash of gold. Both are loaded every time the drive goes in, and both fail at the joint rather than in the middle.",
    partIds: ["contact-plate", "usb-shell", "pcb"],
    checks: [
      "Look for a hairline crack where the shell's tabs meet the board.",
      "Clean the tongue's pads with a pencil eraser, then retry before opening anything.",
      "If it only fails in one port, the port's springs are the worn side.",
    ],
  },
  "dropout-power": {
    kind: "result",
    title: "The bulk capacitors",
    body:
      "A drive that drops on its own, especially during a write, is usually browning out. The small ceramic capacitors beside the controller hold the rail up through the current spikes a flash write draws; when they age or crack, the rail dips and the controller resets.",
    partIds: ["caps", "controller"],
    checks: [
      "Does it fail sooner on a USB hub or an unpowered port? That points at the supply.",
      "Feel the casing after a failure: a warm controller is normal, a hot one is not.",
      "Try a powered port directly on the machine before suspecting the drive.",
    ],
  },

  /* ---------------- loose ---------------- */
  loose: {
    kind: "question",
    question: "Is the looseness in the plug, or in the casing?",
    options: [
      { label: "The plug rocks in the port", next: "loose-plug" },
      { label: "The casing or the cap feels loose", next: "loose-body" },
    ],
  },
  "loose-plug": {
    kind: "result",
    title: "The plug shell",
    body:
      "The shell is 0.3 mm of folded steel and it is the part that takes the load. Once its side springs flatten, the drive no longer grips the port's own springs, and every movement is transferred to the solder joints behind it.",
    partIds: ["usb-shell", "contact-plate"],
    checks: [
      "Compare the shell's two side springs against a known-good drive.",
      "Never bend them back with a knife: a cracked spring is worse than a flat one.",
      "A port adapter is a cheaper fix than a new drive if the data is already off it.",
    ],
  },
  "loose-body": {
    kind: "result",
    title: "The cap, or the slide mechanism",
    body:
      "On a capped drive the cap's spring clip is what holds it on, and it is the first thing to relax. On a push-slide it is the detent: the pawl drops into one of two notches in the rail, and a worn tooth lets the plug drift instead of clicking into place.",
    partIds: [
      "cap-clip",
      "cap",
      "detent-spring",
      "slider-button",
      "latch-pawl",
      "sliding-cover",
      "outer-shell",
      "pcb",
    ],
    checks: [
      "Capped: does the cap still click, or does it slide off with a shake?",
      "Push-slide: does the button click at both ends of its travel?",
      "Check the casing's seam for a split clip before blaming the mechanism.",
    ],
  },
};

/** The first part of a result this device actually has, or null. */
export function diagnosisPartId(result: DiagnosisResult, device: Device): string | null {
  for (const id of result.partIds) {
    if (device.parts.some((part) => part.id === id)) return id;
  }
  return null;
}
