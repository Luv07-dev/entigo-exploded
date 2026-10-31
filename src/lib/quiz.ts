/* Entigo device quiz — five to twenty questions per device, answered from what
 * the model itself teaches.
 *
 * Three kinds of question make up a quiz:
 *
 *   1. Facts. Hand-written per device (and per kind as a floor), covering the
 *      one thing that makes that device itself: the swivel on a Phison, the
 *      57° of the MX Vertical, the optical switches of the Huntsman Mini.
 *   2. From the parts list. A part's own summary, detail or failure text is the
 *      prompt and the answer is one of the device's part names — so the quiz
 *      cannot contradict the panel the user has been reading.
 *   3. From the spec rows. Which value belongs to which label, where every
 *      option is a real value off the same device.
 *
 * Everything is deterministic: the same device always produces the same quiz
 * in the same order, so a refresh does not shuffle a half-finished attempt.
 */

import type { Device, Part } from "./devices";

export interface QuizQuestion {
  prompt: string;
  options: string[];
  /** Index into `options`. */
  answer: number;
  /** Shown after the pick: why it is right. */
  why: string;
}

/** A hand-written question. The correct option is always written first. */
interface Fact {
  prompt: string;
  options: [string, string, string, string];
  why: string;
}

const hash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

/** Trim to one readable line, cutting on a word boundary. */
function sentence(text: string, max = 140): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[,:;]$/, "")}…`;
}

/**
 * Spread `count` picks evenly through a list, so the generated questions do not
 * all come from the first parts in teardown order.
 */
function spread<T>(pool: T[], count: number): T[] {
  if (pool.length <= count) return [...pool];
  const picks: T[] = [];
  const step = pool.length / count;
  for (let i = 0; i < count; i += 1) {
    picks.push(pool[Math.floor(i * step + step / 2) % pool.length] as T);
  }
  return picks;
}

/** Put the right option somewhere other than always first. */
function place(
  correct: string,
  wrong: string[],
  seed: number,
): { options: string[]; answer: number } {
  const options = [correct, ...wrong];
  const at = seed % options.length;
  const other = options[at] as string;
  options[at] = options[0] as string;
  options[0] = other;
  return { options, answer: at };
}

/** Parts whose name can stand on its own as a multiple-choice option. */
function uniqueNameParts(device: Device): Part[] {
  const counts = new Map<string, number>();
  for (const part of device.parts) {
    counts.set(part.name, (counts.get(part.name) ?? 0) + 1);
  }
  return device.parts.filter(
    (part) => (counts.get(part.name) ?? 0) === 1 && part.name.length <= 42,
  );
}

/** Does the text already give the answer away? */
function mentions(text: string, name: string): boolean {
  const hay = text.toLowerCase();
  const whole = name.toLowerCase();
  if (hay.includes(whole)) return true;
  // "Capacitors" is given away by a failure that says "the capacitors dry out",
  // so the first real word counts too.
  const first = whole.split(/[\s,&]/).find((word) => word.length > 3);
  return Boolean(first && hay.includes(first));
}

/** Three other part names, none of them named inside the prompt itself. */
function distractors(
  pool: Part[],
  answer: Part,
  seed: number,
  promptText = "",
): string[] {
  const others = pool.filter(
    (part) =>
      part.id !== answer.id &&
      part.name !== answer.name &&
      !mentions(promptText, part.name),
  );
  const shift = others.length ? seed % others.length : 0;
  const rotated = [...others.slice(shift), ...others.slice(0, shift)];
  const names: string[] = [];
  for (const part of spread(rotated, 4)) {
    if (part.name !== answer.name && !names.includes(part.name)) {
      names.push(part.name);
    }
    if (names.length === 3) break;
  }
  for (const part of others) {
    if (names.length === 3) break;
    if (!names.includes(part.name)) names.push(part.name);
  }
  return names.slice(0, 3);
}

/* -------------------------------------------------------------------------- */
/*  From the parts list                                                       */
/* -------------------------------------------------------------------------- */

/** "This is what X does — which part is it?" */
function roleQuestions(device: Device): QuizQuestion[] {
  const all = uniqueNameParts(device);
  const pool = all.filter(
    (part) =>
      part.summary.trim().length >= 24 &&
      // The prompt carries the device's name too: “Fingerprint drive” would
      // give away the fingerprint sensor.
      !mentions(`${device.name} ${part.summary}`, part.name),
  );
  return spread(pool, 3).map((part) => {
    const seed = hash(`${device.id}:${part.id}:role`);
    const { options, answer } = place(
      part.name,
      distractors(all, part, seed, part.summary),
      seed,
    );
    return {
      prompt: `${sentence(part.summary, 140)} Which part is that on the ${device.name}?`,
      options,
      answer,
      why: sentence(part.detail || part.connectsTo, 170),
    };
  });
}

/** "This is how X fails — which part fails like this?" */
function faultQuestions(device: Device): QuizQuestion[] {
  const all = uniqueNameParts(device);
  const pool = all.filter(
    (part) =>
      part.failure &&
      part.failure.length >= 32 &&
      !mentions(`${device.name} ${part.failure}`, part.name),
  );
  return spread(pool, 3).map((part) => {
    const seed = hash(`${device.id}:${part.id}:fault`);
    const failure = part.failure as string;
    const { options, answer } = place(
      part.name,
      distractors(all, part, seed, failure),
      seed,
    );
    return {
      prompt: `Something goes wrong with the ${device.name}: "${sentence(failure, 130)}" Which part is that?`,
      options,
      answer,
      why: sentence(
        part.check ? `Check: ${part.check}` : part.detail || part.connectsTo,
        170,
      ),
    };
  });
}

/** Which value belongs to which spec row — every option a real row of this device. */
function specQuestions(device: Device): QuizQuestion[] {
  const seen = new Set<string>();
  const specs = device.specs.filter((spec) => {
    if (seen.has(spec.value)) return false;
    seen.add(spec.value);
    return true;
  });
  if (specs.length < 4) return [];
  return spread(specs, Math.min(2, specs.length)).map((spec) => {
    const seed = hash(`${device.id}:${spec.label}:spec`);
    const wrong = spread(
      specs.filter((other) => other.label !== spec.label).map((other) => other.value),
      3,
    );
    const { options, answer } = place(spec.value, wrong, seed);
    return {
      prompt: `On the ${device.name}, which value belongs to the "${spec.label}" spec row?`,
      options,
      answer,
      why: `"${spec.label} — ${spec.value}".`,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*  Facts: per device                                                         */
/* -------------------------------------------------------------------------- */

const FACTS: Record<string, Fact[]> = {
  /* ---- flash drives ------------------------------------------------------ */
  pendrive: [
    {
      prompt: "The drive is unplugged. Which part still holds your files?",
      options: [
        "The NAND flash chip",
        "The controller",
        "The quartz crystal",
        "The status LED",
      ],
      why: "Flash memory is non-volatile: the NAND keeps its charge with no power at all.",
    },
    {
      prompt: "What is the little quartz can on the board doing?",
      options: [
        "Keeping time for the controller",
        "Storing file names",
        "Boosting the USB voltage",
        "Counting the write cycles",
      ],
      why: "The crystal oscillator is the clock the controller runs its logic and the USB link from.",
    },
    {
      prompt: "Slide the write-protect switch on. What happens next?",
      options: [
        "The drive goes read-only",
        "The drive formats itself",
        "Writes get twice as fast",
        "The cap locks shut",
      ],
      why: "The switch is wired into the controller: with it on, writes are refused and the files on the drive can only be read.",
    },
    {
      prompt: "The gold fingers inside the plug belong to which part?",
      options: [
        "The contact plate",
        "The controller",
        "The crystal",
        "The upper casing",
      ],
      why: "The contact plate carries power and data from the host into the PCB.",
    },
  ],
  "ultrafit-32": [
    {
      prompt:
        "Most small drives lose one in a pocket. Which part does this drive simply not have?",
      options: ["A cap", "A PCB", "A controller", "A casing"],
      why: "The Ultra Fit leaves its metal plug exposed — there is nothing to take off or lose.",
    },
    {
      prompt: "Why is the body so short?",
      options: [
        "So it clears the ports next to it when left plugged in",
        "Because there is no controller inside",
        "To fit a full-size SD card",
        "Because the shell is missing",
      ],
      why: "It is built to stay in a laptop: the short body leaves the neighbouring ports usable.",
    },
    {
      prompt: "What is identical between the 32 GB and the 128 GB model?",
      options: [
        "The case, plug and board layout",
        "Nothing — the 128 GB is twice as long",
        "Only the controller",
        "The 128 GB has no NAND chip",
      ],
      why: "Same family, same shell: only the flash capacity inside changes.",
    },
  ],
  "ultrafit-128": [
    {
      prompt:
        "Most small drives lose one in a pocket. Which part does this drive simply not have?",
      options: ["A cap", "A PCB", "A controller", "A casing"],
      why: "The Ultra Fit leaves its metal plug exposed — there is nothing to take off or lose.",
    },
    {
      prompt: "Why is the body so short?",
      options: [
        "So it clears the ports next to it when left plugged in",
        "Because there is no controller inside",
        "To fit a full-size SD card",
        "Because the shell is missing",
      ],
      why: "It is built to stay in a laptop: the short body leaves the neighbouring ports usable.",
    },
    {
      prompt: "What is identical between the 32 GB and the 128 GB model?",
      options: [
        "The case, plug and board layout",
        "Nothing — the 128 GB is twice as long",
        "Only the controller",
        "The 32 GB has no NAND chip",
      ],
      why: "Same family, same shell: only the flash capacity inside changes.",
    },
  ],
  "alcor-16": [
    {
      prompt: "Alcor Micro, the family this drive belongs to, is a:",
      options: [
        "Flash controller maker",
        "Keyboard maker",
        "Monitor brand",
        "Cable manufacturer",
      ],
      why: "Alcor Micro sells the controller chip that budget drives are built around.",
    },
    {
      prompt: "Compare its parts with the others. Which part does this one skip?",
      options: ["A status LED", "A PCB", "A controller", "A casing"],
      why: "There is no LED on this board — the drive gives no light signal of its own.",
    },
    {
      prompt: "What is the cap for?",
      options: [
        "Keeping dust and pocket lint off the contacts",
        "Cooling the NAND chip",
        "Holding the keyring loop",
        "Extending the plug",
      ],
      why: "An open Type-A plug collects lint, and lint is what stops contact being made.",
    },
  ],
  "phison-64": [
    {
      prompt: "Phison, the name in this drive, is best known for:",
      options: [
        "Designing the flash controller",
        "Pressing the steel shell",
        "Printing keyrings",
        "Building USB cables",
      ],
      why: "Phison Electronics designs the controller inside — the chip that runs the flash.",
    },
    {
      prompt: "What does the swivel arm do?",
      options: [
        "Swings aside instead of coming off like a cap",
        "Locks the NAND in place",
        "Acts as a heat sink",
        "Holds the keyring loop closed",
      ],
      why: "The metal cover swings on its pivot, so the protection is attached to the drive for good.",
    },
    {
      prompt: "The pivot rivet is what?",
      options: [
        "The pin the cover swings on",
        "A screw into the PCB",
        "A spare contact",
        "The reset switch",
      ],
      why: "The rivet passes through the body and the arm, so the cover rotates without coming apart.",
    },
  ],
  "phison-256": [
    {
      prompt: "Which part is on the 256 GB model but not the 64 GB one?",
      options: [
        "A second NAND flash chip",
        "The swivel arm",
        "A controller",
        "A crystal oscillator",
      ],
      why: "256 GB does not fit on one package at this size, so the board carries a second NAND.",
    },
    {
      prompt: "Phison, the name in this drive, is best known for:",
      options: [
        "Designing the flash controller",
        "Pressing the steel shell",
        "Printing keyrings",
        "Building USB cables",
      ],
      why: "Phison Electronics designs the controller inside — the chip that runs the flash.",
    },
    {
      prompt: "What does the swivel arm do?",
      options: [
        "Swings aside instead of coming off like a cap",
        "Locks the NAND in place",
        "Acts as a heat sink",
        "Holds the keyring loop closed",
      ],
      why: "The metal cover swings on its pivot, so the protection is attached to the drive for good.",
    },
  ],
  "cruzer-blade-16": [
    {
      prompt: "What keeps this drive's cap attached to the body?",
      options: [
        "A retaining clip inside the shell",
        "A magnet in the PCB",
        "The keyring loop",
        "A screw",
      ],
      why: "The cap clip springs into a recess in the body, so the cap pulls off straight but does not fall away.",
    },
    {
      prompt: "SanDisk, the maker of this drive, is now a brand of:",
      options: ["Western Digital", "Seagate", "Samsung", "Kingston"],
      why: "Western Digital bought SanDisk in 2016 and kept the name on the drives.",
    },
    {
      prompt: "What does the controller do with a write from your computer?",
      options: [
        "Splits it across flash pages and spreads wear",
        "Copies it to the crystal",
        "Sends it back to the host",
        "Stores it in the cap",
      ],
      why: "Wear levelling is the controller's job: writes are spread so no single cell is used up first.",
    },
  ],
  "slide-retract-64": [
    {
      prompt: "Why is there nothing to lose with this drive?",
      options: [
        "The shell slides back over the plug instead of a loose cap",
        "It has a tethered cap",
        "The plug folds in half",
        "It uses magnets",
      ],
      why: "The carriage pulls the plug back inside the body, so the protection is part of the drive.",
    },
    {
      prompt: "The thumb button rides on:",
      options: [
        "A slider carriage guided in the shell",
        "The NAND flash",
        "The contact plate",
        "A keyring loop",
      ],
      why: "The button is moulded to the carriage, which is guided down the bore of the casing.",
    },
    {
      prompt: "What is the detent spring for?",
      options: [
        "Clicking the slider into the open or shut position",
        "Making contact with the USB port",
        "Storing your files",
        "Lighting the LED",
      ],
      why: "The detent is the click you feel: it holds the slider at both ends so the plug does not creep back in.",
    },
    {
      prompt: "Shut the drive. What has just been covered?",
      options: [
        "The gold contacts",
        "The NAND chip",
        "The controller",
        "The keyring eye",
      ],
      why: "Only the plug is covered — the shell moves, the board stays put.",
    },
  ],
  "exodia-32": [
    {
      prompt: "What is the rotating loop at the back for?",
      options: [
        "Clipping the drive onto a keyring",
        "Cooling the controller",
        "A second USB plug",
        "Holding the cap on",
      ],
      why: "The retaining loop swings out of the way and takes a keyring or lanyard through its eye.",
    },
    {
      prompt: "What does the light pipe do?",
      options: [
        "Carries the LED's glow through the shell",
        "Stores files",
        "Guides the plug",
        "Earth the metal shell",
      ],
      why: "The status LED sits on the board; the light pipe is the clear strip that brings its light to the surface.",
    },
    {
      prompt: "Kingston's DataTraveler line is:",
      options: [
        "Its flash drive family",
        "Its mouse range",
        "Its keyboard range",
        "Its monitor stands",
      ],
      why: "DataTraveler is Kingston's flash drive brand — Exodia is one of its models.",
    },
  ],
  "bar-plus-64": [
    {
      prompt: "What wraps the electronics on a BAR Plus?",
      options: [
        "A one-piece metal shell over a plastic carrier",
        "A rubber sleeve",
        "Two soft-touch caps",
        "A fabric case",
      ],
      why: "The metal sleeve slides over the inner carrier and is sealed by the rear end plug.",
    },
    {
      prompt: "This drive has no status LED. How do you know it is working?",
      options: [
        "You don't, from the drive itself",
        "The shell glows",
        "The keyring flashes",
        "The plug turns green",
      ],
      why: "There is no LED in the parts list — activity only shows up on the computer's own indicators.",
    },
    {
      prompt: "What is the loop at the tail of the drive part of?",
      options: [
        "The rear end plug that seals the case",
        "The NAND chip",
        "The contact plate",
        "The controller",
      ],
      why: "The keyring bar moulds into the end plug, which is the piece that closes the metal sleeve.",
    },
  ],
  "dual-drive-64": [
    {
      prompt: "Why does this drive have two plugs?",
      options: [
        "USB-A for laptops, USB-C for phones and tablets",
        "One for reading, one for writing",
        "A spare in case one breaks",
        "One for USB 2.0, one for 3.0",
      ],
      why: "One end is a Type-A plug, the other a Type-C plug — the same drive fits both kinds of device.",
    },
    {
      prompt: "What are the two CC resistors on the board for?",
      options: [
        "Pulling the CC pins down so the port sees a device",
        "Amplifying the data signal",
        "Storing files",
        "Lighting the status LED",
      ],
      why: "Type-C ports identify a partner through the CC pins; the pull-down resistors say “a removable device is connected”.",
    },
    {
      prompt: "The ESD protection diode is there to:",
      options: [
        "Shunt static away from the controller",
        "Speed up transfers",
        "Store charge while unplugged",
        "Protect the crystal",
      ],
      why: "You touch the shell before the board is grounded — the diode takes that static hit instead of the controller.",
    },
    {
      prompt: "Both plugs hang off which part?",
      options: ["The PCB", "The cap", "The keyring loop", "The light pipe"],
      why: "The board runs the length of the body with a plug at each end.",
    },
  ],
  "fingerprint-64": [
    {
      prompt: "Where are your fingerprints checked?",
      options: [
        "In the secure element on the board",
        "On your computer",
        "In the NAND chip",
        "In the sliding cover",
      ],
      why: "The secure element holds the templates and does the matching, so the biometric check happens on the drive itself.",
    },
    {
      prompt: "How does the sensor talk to the board?",
      options: [
        "Over a flex cable into a ZIF connector",
        "Through the USB contacts",
        "Wirelessly",
        "Via the light pipe",
      ],
      why: "The sensor sits in the bezel on the shell, so it reaches the PCB on a flat flex cable clamped by a ZIF connector.",
    },
    {
      prompt: "What is the sliding cover for?",
      options: [
        "Protecting the plug when the drive is carried",
        "Cooling the sensor",
        "Locking the files",
        "Holding the battery",
      ],
      why: "It shutters the Type-A plug against dust and knocks in a bag or pocket.",
    },
    {
      prompt: "Why fit a fingerprint sensor at all?",
      options: [
        "Only a fingerprint unlocks the drive",
        "It makes transfers faster",
        "It increases capacity",
        "It cools the flash",
      ],
      why: "The point is access control: the files cannot be read without the enrolled finger, whatever machine the drive is plugged into.",
    },
  ],
  "card-flat-16": [
    {
      prompt: "How does this drive form its connector?",
      options: [
        "Gold contacts on a bare tongue — no metal shell",
        "A folding Type-A plug",
        "A slide-out carriage",
        "A tethered cap",
      ],
      why: "The card's edge carries the contacts directly: there is no separate USB shell around the plug.",
    },
    {
      prompt: "What is it shaped like?",
      options: ["A credit card", "A key", "A coin", "A pen drive stick"],
      why: "It is built to the credit-card outline, so it slots into a wallet.",
    },
    {
      prompt: "The two skins are:",
      options: [
        "Top and bottom card skins over a frame spacer",
        "Two spare caps",
        "The contact plate",
        "A protective sleeve",
      ],
      why: "The spacer sets the thickness between the skins and the board sandwiched between them.",
    },
    {
      prompt: "Which part does a card drive skip that a stick drive has?",
      options: ["The keyring loop", "The NAND chip", "The controller", "The PCB"],
      why: "Nothing projects past the card outline — there is nowhere for a loop or a cap to go.",
    },
  ],

  /* ---- mice ------------------------------------------------------------- */
  "mouse-gaming": [
    {
      prompt: "How much ballast can the weight tray carry?",
      options: ["5 × 3.6 g", "Nothing — the tray is a cover", "One 20 g block", "It removes 18 g"],
      why: "Five 3.6 g weights drop into the tray, so the balance and heft can be tuned to the hand.",
    },
    {
      prompt: "What does the G-Shift button do?",
      options: [
        "While held, every button switches to a second set of commands",
        "Shifts the sensor to a second DPI permanently",
        "Locks the scroll wheel",
        "Replaces the left click",
      ],
      why: "G-Shift is a modifier layer: hold it and the other buttons send their alternate assignments.",
    },
    {
      prompt: "What releases the wheel so it can spin freely?",
      options: [
        "The mode button next to it",
        "The DPI button",
        "A magnet under the shell",
        "A spring in the cable",
      ],
      why: "The wheel mode button releases the wheel's latch, so it spins freely until it is clicked back into notched mode.",
    },
    {
      prompt: "Which part would you replace for a double-clicking mouse?",
      options: [
        "The microswitch under the click button",
        "The braided cable",
        "The weight tray",
        "The feet",
      ],
      why: "Double clicks come from a tired microswitch contact — the switch bodies under the left and right buttons.",
    },
  ],
  "mouse-compact": [
    {
      prompt: "Which part does this mouse lack that the G502 has?",
      options: ["A weight tray", "A sensor", "A scroll wheel", "A cable"],
      why: "The G203 is a fixed-weight mouse: the shell is sealed around one layout with no tuning weights.",
    },
    {
      prompt: "Where does its lighting show?",
      options: [
        "A strip along the base edge",
        "Under the keycaps",
        "Inside the USB plug",
        "On the feet",
      ],
      why: "The side light strip runs round the lower shell, which is what Lightsync colours up.",
    },
    {
      prompt: "Its main clicks are rated for:",
      options: ["10 million clicks", "50 thousand", "One million", "Unlimited"],
      why: "The Omron switches in this mouse are rated 10 M clicks — half the 50 M of the G502's.",
    },
    {
      prompt: "How many buttons are on this mouse?",
      options: ["6", "11", "3", "9"],
      why: "Two main clicks, a wheel click, two side buttons and the DPI button make six.",
    },
  ],
  "mouse-touch": [
    {
      prompt: "How do you scroll on it?",
      options: [
        "Slide a finger anywhere on the top shell",
        "A wheel in the middle",
        "Buttons on the side",
        "A rocker on the back",
      ],
      why: "The whole top surface is capacitive: finger position is the scroll wheel.",
    },
    {
      prompt: "Why are there no visible buttons or a wheel?",
      options: [
        "The top shell is one continuous touch surface",
        "They were removed to save cost",
        "They are under the battery",
        "They are on the bottom",
      ],
      why: "Clicks are sensed through the same shell — press where you would on a normal mouse.",
    },
    {
      prompt: "Where does it charge?",
      options: [
        "A port on the underside",
        "A cable at the nose",
        "AA batteries",
        "A charging dock",
      ],
      why: "The charging port sits underneath, so it lies flat to a cable — which is also why you cannot use it while charging.",
    },
    {
      prompt: "What powers it?",
      options: ["A rechargeable lithium battery", "AA batteries", "A capacitor", "The USB cable alone"],
      why: "A built-in rechargeable cell — one of the parts you can see in the exploded view.",
    },
  ],
  "mouse-vertical": [
    {
      prompt: "What is the 57° angle of this mouse for?",
      options: [
        "Holding the forearm in a natural handshake posture",
        "Fitting in a bag",
        "Making the sensor faster",
        "Cooling the hand",
      ],
      why: "The angle stops the forearm twisting flat over — the strain a flat mouse puts on the wrist.",
    },
    {
      prompt: "Which part does a vertical mouse skip compared with a gaming mouse?",
      options: ["A weight tray", "A sensor", "A battery", "Side buttons"],
      why: "There is nothing to tune here: one shell, one layout, a fixed balance.",
    },
    {
      prompt: "Where is the charging port?",
      options: [
        "At the nose, under the front edge",
        "Underneath, flat to the desk",
        "On the side",
        "Inside the weight bay",
      ],
      why: "USB-C at the nose — reachable while the mouse sits in front of the computer.",
    },
    {
      prompt: "What holds the thumb?",
      options: [
        "A thumb-rest panel on the left of the shell",
        "A strap",
        "A groove in the feet",
        "The side buttons",
      ],
      why: "The thumb-rest panel is moulded into the side so the hand closes around the angled body instead of pressing down.",
    },
  ],

  /* ---- keyboards -------------------------------------------------------- */
  "keyboard-compact": [
    {
      prompt: "How does an optical switch register a keypress?",
      options: [
        "An infrared beam is interrupted by the moving stem",
        "Two metal contacts touch",
        "A magnet closes a reed",
        "Pressure on the plate",
      ],
      why: "The stem breaks a light beam — no metal contact at the trigger point, so nothing bounces or erodes there.",
    },
    {
      prompt: "Is the cable detachable?",
      options: [
        "Yes — it plugs into a USB-C socket on the board",
        "No — it is moulded in",
        "Only on the left side",
        "It is wireless only",
      ],
      why: "The board carries a USB-C socket, so the cable comes out for transport — and for a different cable.",
    },
    {
      prompt: "Why does a 61-key board still type arrows and symbols?",
      options: [
        "They live on a function layer",
        "The arrows are on the side",
        "They are touch-sensitive",
        "It has no arrows at all",
      ],
      why: "A 60% board holds the missing keys behind Fn — same switches, fewer caps.",
    },
    {
      prompt: "What colour are the legends on this board?",
      options: [
        "Razer green",
        "White",
        "Red",
        "They are not lit",
      ],
      why: "The Mini's legends are lit Razer green — the G413 in the library is the one with white legends on red.",
    },
  ],
  "keyboard-fullsize": [
    {
      prompt: "Who makes the Romer-G switches in this keyboard?",
      options: ["Logitech with Omron", "Cherry", "Razer", "Kailh"],
      why: "Romer-G is Logitech's own switch, manufactured with Omron — the same maker as the mouse microswitches.",
    },
    {
      prompt: "What is the top plate made of?",
      options: ["Brushed aluminium", "ABS plastic", "Steel", "Carbon fibre"],
      why: "The brushed aluminium plate is the keyboard's spine: the switches mount to it and it carries the flex.",
    },
    {
      prompt: "What colour is the backlight?",
      options: ["Red", "Per-key RGB", "Green", "No backlight"],
      why: "The G413 Carbon lights red only — single colour, one LED per key through its lens.",
    },
    {
      prompt: "What are the key light lenses for?",
      options: [
        "Piping each LED's light up through the switch to the legend",
        "Keeping dust off the board",
        "Returning the key",
        "Grounding the plate",
      ],
      why: "The LED sits below the switch; the lens carries its light up to the legend so every key lights evenly.",
    },
  ],
  "headphone-hdb630": [
    {
      prompt: "Where does the HDB 630 keep its 700 mAh cell?",
      options: [
        "In the left cup, behind the driver",
        "In the right cup, under the main board",
        "Inside the headband cushion",
        "In a bulge on the cable",
      ],
      why: "The pouch sits in a tray behind the left driver; its leads climb past the driver into the headband flex and cross to the right cup's main board.",
    },
    {
      prompt: "What do you actually unscrew to open a cup, once the pad is off?",
      options: [
        "Six T5 Torx screws around the baffle",
        "Two Phillips screws in the yoke",
        "Four hex bolts under the band",
        "None — the cup is glued",
      ],
      why: "The pad hides six Torx screws. They hold the baffle, not the outer shell, so the driver and the chamber come out together.",
    },
    {
      prompt: "How many microphones does the noise-cancelling loop use?",
      options: ["Four — two in each cup", "Two — one in each cup", "Six — three per cup", "One, in the right cup"],
      why: "Each cup has a feed-forward mic on the outside and a feedback mic inside beside the driver: four in total.",
    },
    {
      prompt: "Why is the analog input a 2.5 mm socket rather than 3.5 mm?",
      options: [
        "It fits the cup without a bulge; the cable adapts it",
        "It sounds better than 3.5 mm",
        "It is the only size that supports a microphone",
        "It carries more power",
      ],
      why: "A 3.5 mm barrel would stand proud of the lower cup. The 2.5 mm socket stays inside the shell, and the supplied cable adapts it back to 3.5 mm.",
    },
  ],
};

/* -------------------------------------------------------------------------- */
/*  Facts: per kind (the floor that gives every device at least a few)        */
/* -------------------------------------------------------------------------- */

const KIND_FACTS: Partial<Record<Device["category"], Fact[]>> = {
  pendrive: [
    {
      prompt:
        "Years of use later, which part of a flash drive wears out first?",
      options: [
        "The NAND cells, which take a finite number of writes",
        "The plastic shell",
        "The gold contacts after ten insertions",
        "The keyring loop",
      ],
      why: "Flash cells can only be rewritten so many times — which is exactly what the controller's wear levelling spreads out.",
    },
    {
      prompt: "Plug a flash drive in. Which part talks to the computer first?",
      options: [
        "The controller",
        "The NAND flash",
        "The crystal",
        "The upper casing",
      ],
      why: "The controller answers the USB enumeration, then reads and writes the flash on your behalf.",
    },
  ],
  mouse: [
    {
      prompt: "What is the light under a mouse that tracks movement from?",
      options: [
        "An LED beside the sensor, focused through its lens",
        "The scroll wheel",
        "The USB connector",
        "The side buttons",
      ],
      why: "The emitter shines through the lens onto the desk; the sensor reads that image to work out where the mouse moved.",
    },
    {
      prompt: "On a mouse like this, which part usually wears out first?",
      options: [
        "The glide feet on the bottom",
        "The circuit board",
        "The shell",
        "The sensor lens",
      ],
      why: "The PTFE feet scrape along the desk all day — once they go, the mouse drags instead of sliding.",
    },
  ],
  headset: [
    {
      prompt: "Which part actually moves to make the sound?",
      options: [
        "The diaphragm, pushed by the voice coil",
        "The magnet",
        "The acoustic mesh",
        "The cup shell",
      ],
      why: "The magnet is fixed. Current in the coil pushes against its field, and the diaphragm moves the air — in a bud and in a full-size cup alike.",
    },
    {
      prompt: "A poor seal between the headphone and your ear costs you what first?",
      options: [
        "Bass — the low frequencies leak out",
        "Treble — the high frequencies leak out",
        "The wireless range",
        "The battery life",
      ],
      why: "A leak lets the driver's pressure escape, and long wavelengths escape most easily. That is why a worn pad makes the sound thin rather than bright.",
    },
  ],
  keyboard: [
    {
      prompt: "What reads which key you pressed, a few hundred times a second?",
      options: [
        "The controller on the circuit board",
        "The keycap legends",
        "The USB-A shell",
        "The rubber feet",
      ],
      why: "The controller scans the matrix, works out the combination and reports it over USB.",
    },
    {
      prompt: "Where do the letters you see actually sit?",
      options: [
        "On the keycap legends",
        "On the circuit board",
        "On the bottom case",
        "On the switches",
      ],
      why: "The legends are their own layer above the caps — which is why they lift off separately when the board explodes.",
    },
  ],
  smartwatch: [
    {
      prompt: "How does a watch read your heart rate without touching a pulse?",
      options: [
        "It shines light into the skin and measures what reflects back",
        "It listens for the beat with a microphone",
        "It measures the wrist's temperature",
        "It reads the movement of the strap",
      ],
      why: "The green LEDs light the capillaries under the skin; the photodiodes beside them count the tiny changes in reflected light with every beat.",
    },
    {
      prompt: "What is the ECG measurement actually measuring?",
      options: [
        "A tiny electrical signal, through two electrodes and your body",
        "The pressure of the watch on your wrist",
        "The colour of your skin",
        "The sound the heart makes",
      ],
      why: "The back electrode and the one under your finger complete a circuit. The heart's electrical activity is what changes the voltage across it.",
    },
    {
      prompt: "Why can a watch charge without a cable?",
      options: [
        "A coil in the watch picks up the changing field of a coil in the pad",
        "A solar cell under the dial",
        "The strap carries the current",
        "The case is a capacitor",
      ],
      why: "The pad's coil drives an alternating field; the watch's coil turns that field back into current. The magnets are only there to line the two coils up.",
    },
    {
      prompt: "The watch is 5ATM and IP68. What is the seal that keeps water out of the case?",
      options: [
        "A compressed gasket under the back cover",
        "A coat of paint inside the case",
        "The battery, which blocks the opening",
        "The strap, which covers the seam",
      ],
      why: "The back cover is screwed down onto a rubber gasket. Every button shaft and the crown have their own small O-ring for the same reason.",
    },
    {
      prompt: "What makes the watch tap your wrist instead of buzzing?",
      options: [
        "A linear actuator that drives a small mass along one axis",
        "A spinning motor with an off-centre weight",
        "The speaker, played very low",
        "The charging magnet releasing",
      ],
      why: "A linear resonant actuator moves a sprung mass back and forth. It starts and stops in milliseconds, so it can make a sharp tap rather than a buzz.",
    },
    {
      prompt: "Why does the watch have a plastic window in one side of its aluminium case?",
      options: [
        "Radio waves pass through plastic and not through metal",
        "It is a spare button",
        "It lets light in to charge the battery",
        "It is where the microphone listens",
      ],
      why: "The case is the antenna's ground plane, but it is also a shield. A window of plastic leaves a gap the Wi-Fi and Bluetooth signals can get out through.",
    },
  ],
};

/* -------------------------------------------------------------------------- */
/*  Assembly                                                                  */
/* -------------------------------------------------------------------------- */

const fromFact = (device: Device, fact: Fact): QuizQuestion => {
  const seed = hash(`${device.id}:${fact.prompt}`);
  const { options, answer } = place(fact.options[0], [...fact.options.slice(1)], seed);
  return {
    prompt: fact.prompt.replace(/\{device\}/g, device.name),
    options,
    answer,
    why: fact.why,
  };
};

/**
 * The quiz for one device: its own facts, its kind's facts, and questions
 * generated from the parts, faults and spec rows the model already carries.
 *
 * Between five and twenty questions, always the same set for the same device.
 */
export function buildQuiz(device: Device): QuizQuestion[] {
  const facts = (FACTS[device.id] ?? []).map((fact) => fromFact(device, fact));
  const kind = (KIND_FACTS[device.category] ?? []).map((fact) =>
    fromFact(device, fact),
  );
  const generated = [
    ...roleQuestions(device),
    ...faultQuestions(device),
    ...specQuestions(device),
  ];

  const all = [...facts, ...generated, ...kind];
  // Two parts can carry the same summary, which would ask the same question
  // twice — keep the first of any repeated prompt.
  const seenPrompts = new Set<string>();
  const deduped = all.filter((question) => {
    if (seenPrompts.has(question.prompt)) return false;
    seenPrompts.add(question.prompt);
    return true;
  });
  const ordered = deduped
    .map((question, index) => ({
      question,
      // Stable pseudo-random order: shuffled once, the same way every time.
      key: hash(question.prompt) + index,
    }))
    .sort((a, b) => a.key - b.key)
    .map((entry) => entry.question);

  return ordered.slice(0, 20);
}
