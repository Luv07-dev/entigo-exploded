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
      { label: "It gets hot", next: "hot" },
      { label: "Files come back corrupted", next: "corrupt" },
      { label: "It shows the wrong capacity", next: "capacity" },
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
  /* ---------------- heat ---------------- */
  hot: {
    kind: "question",
    question: "Is it hot when it is plugged in and doing nothing?",
    hint: "Leave it idle for ten minutes on a cool desk, then feel the casing.",
    options: [
      { label: "Yes, warm to hot with no data moving", next: "hot-idle" },
      { label: "Only during a long copy", next: "hot-load" },
    ],
  },
  "hot-idle": {
    kind: "result",
    title: "A shorted capacitor, or a controller that never idles",
    body:
      "An idle drive should be barely above room temperature: the controller sleeps and the flash draws almost nothing. Heat with no transfer means current is going somewhere it should not — most often a cracked or shorted ceramic capacitor across the rail, which then takes the whole supply down with it.",
    partIds: ["caps", "controller"],
    checks: [
      "Unplug it the moment it is hot at idle: a shorted capacitor can take the port's supply with it.",
      "Smell the connector end. A hot plastic smell is a short, not a busy drive.",
      "Do not leave it in a laptop. Move the data off with a short, cool session instead.",
    ],
  },
  "hot-load": {
    kind: "result",
    title: "The flash is throttling, which is normal",
    body:
      "Writing flash is not free: the controller erases blocks and rewrites them, and that work turns into heat. Once the package reaches its limit the controller drops to a slower mode rather than cook the die, so a long copy slows down near the end. A warm casing is the design working.",
    partIds: ["nand", "controller"],
    checks: [
      "Time the first gigabyte and the last: a fall is throttling, not a fault.",
      "Keep the drive out of the sun and off a soft surface while it works.",
      "A metal-cased drive will always feel hotter than a plastic one; it is conducting the heat out.",
    ],
  },

  /* ---------------- corrupted files ---------------- */
  corrupt: {
    kind: "question",
    question: "Does it fail at the same file every time?",
    hint: "Copy the folder twice and note whether the same file errors both times.",
    options: [
      { label: "Yes, the same file every time", next: "corrupt-cells" },
      { label: "No, it is random — and writes fail too", next: "corrupt-write" },
    ],
  },
  "corrupt-cells": {
    kind: "result",
    title: "Worn flash cells, not the port",
    body:
      "A block that cannot hold charge fails the same way on every read, which is why the file and the offset stay constant. The controller corrects what it can with its error-correcting code; once a block needs more correction than the code allows, the data is gone and the block should be retired.",
    partIds: ["nand", "controller"],
    checks: [
      "Copy the file to the computer and compare its checksum against a good copy.",
      "If the data matters, stop writing to the drive now: retired blocks hide more failures behind them.",
      "A full-surface read test will map how much of the flash is already bad.",
    ],
  },
  "corrupt-write": {
    kind: "result",
    title: "A brown-out while writing, or a signal line that is marginal",
    body:
      "Random corruption that comes with failed writes points at the supply or the data path, not at one address. The rail dips during a write burst, the controller resets, and the file it was writing is left half-committed.",
    partIds: ["caps", "controller", "pcb"],
    checks: [
      "Copy a large file through a powered hub and then directly: the hub's extra load makes a weak rail show itself.",
      "Check the drive's SMART-style wear data if the vendor tool reports it; sudden resets count there.",
      "Re-seat the shell and the board once: a marginal ground shows up as random writes failing.",
    ],
  },

  /* ---------------- capacity ---------------- */
  capacity: {
    kind: "question",
    question: "Does it report far less than the label says?",
    hint: "Check the size in Disk Management, not in the file manager's 'free space'.",
    options: [
      { label: "Yes, a fraction of the label", next: "capacity-map" },
      { label: "The size is right, but folders are empty", next: "capacity-lost" },
    ],
  },
  "capacity-map": {
    kind: "result",
    title: "The controller's flash map, or a drive that was never the size it claimed",
    body:
      "The size you see is not the size of the chips: it is what the controller's mapping table says they are. A corrupted table reports a fraction of the real capacity, and a counterfeit drive has a table rewritten to claim more flash than is fitted — which is why it loops and overwrites itself once it passes the real limit.",
    partIds: ["controller", "nand"],
    checks: [
      "Fill it past the reported size with a known file, then check that file still reads back.",
      "A drive that suddenly shrinks after a bad unplug has lost its table, not its chips.",
      "Vendor tools can sometimes rebuild the table; a counterfeit cannot be fixed, only returned.",
    ],
  },
  "capacity-lost": {
    kind: "result",
    title: "The directory, not the flash",
    body:
      "If the capacity is correct but whole folders have vanished, the drive is reading an old or damaged root directory. That is a filesystem problem, and the surest sign is that the space those files used is still reported as occupied.",
    partIds: ["nand", "controller"],
    checks: [
      "Image the drive before running any repair tool: a repair writes, and writing is what loses the rest.",
      "Recover files to a different disk, never back onto the drive.",
      "'Folder is empty' with no free space is the classic signature of a damaged directory entry.",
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
