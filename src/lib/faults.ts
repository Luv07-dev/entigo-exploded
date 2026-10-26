/**
 * What actually goes wrong, written per part role.
 *
 * The rest of the library explains what a part *does*. This is the other half
 * of the same story, and the half people search for: a capacitor is a fast tiny
 * battery until it cracks and the drive resets mid-write; a controller is the
 * translator until its firmware stops running and the drive enumerates with a
 * generic ID. Every entry is two lines — the failure, and the one check that
 * separates it from the neighbouring one — because that is what a support
 * desk can act on.
 *
 * Keyed by role for the generated drives and by name for the models that are
 * authored by hand, so the same words cannot drift apart between the drive on
 * the landing page and the drive in the library.
 */
export interface Fault {
  /** How this part fails, in the field, in plain words. */
  failure: string;
  /** The one test that tells this failure from the next one. */
  check: string;
}

/** Roles in `src/lib/pendrive.ts`, plus the hand-authored drive's own parts. */
export const DRIVE_FAULTS: Record<string, Fault> = {
  cap: {
    failure:
      "The friction ribs wear smooth and the cap starts falling off in a bag, or it splits at the seam after a knock.",
    check: "Push it on and shake the drive: a cap that comes off has lost its grip, not its shape.",
  },
  "cap-clip": {
    failure:
      "The two spring arms relax or one snaps at the fold. The cap then slides off instead of clicking onto the shell.",
    check: "Look along the clip: one arm bent outward or a bright line at the fold is the start of the crack.",
  },
  "body-upper": {
    failure:
      "The snap clips crack where they meet the wall, or the moulding splits at the nose. The two halves then separate under load and the board is no longer held down.",
    check: "Run a thumbnail along the seam and watch for a white stress line beside a clip.",
  },
  "body-lower": {
    failure:
      "The board's rails wear and it begins to rattle, or a drop cracks the moulding at the plug opening, which lets the shell move.",
    check: "Shake the drive gently: a rattle is the board sitting off its rails.",
  },
  keyring: {
    failure:
      "The moulded eye cracks at its thinnest point and the ring pulls through — the classic end of a drive that lived on a keyring.",
    check: "Look at the inner corner of the eye in daylight; the crack opens there first.",
  },
  "lanyard-eye": {
    failure:
      "There is no metal in this eye at all, so it is the first thing to crack on a drive that is carried on a ring.",
    check: "Flex it gently: a crack opens at the inner corner and does not close again.",
  },
  "swivel-arm": {
    failure:
      "The rivet hole wears oval and the arm hangs loose, and the detent nub flattens until it no longer clicks shut.",
    check: "Open and close it: it should still snap at both ends, not flop.",
  },
  pivot: {
    failure:
      "The rivet loosens in the shell and the nylon washer wears through, so the joint gains play and the arm flaps.",
    check: "Hold the body and wiggle the arm: any movement at the rivet is wear, not stiffness.",
  },
  "usb-shell": {
    failure:
      "The two side springs flatten, so the drive no longer grips the port and every movement is transferred to the solder joints behind the shell. The seam can also split, or a rear tab crack where it is soldered to the board.",
    check: "Look into the mouth for a bent spring or a split along the folded seam.",
  },
  "usb-c-shell": {
    failure:
      "The oval distorts when the plug is levered sideways, and the folded seam splits along the bend.",
    check: "Sight along the oval: a dented shell will not seat fully in a phone or a laptop port.",
  },
  "usb-c-tongue": {
    failure:
      "The mid-plate snaps if the plug is twisted, and the gold pads wear through where the port's springs rub them.",
    check: "Look for a bent or chipped tongue, and for a pad that has gone dull instead of gold.",
  },
  pcb: {
    failure:
      "Cracks at the plug end, where the shell loads the board, or across the narrow contact tongue if the drive is bent while it is in a port.",
    check: "Flex it very gently over a light and look for a hairline across the board just behind the shell.",
  },
  "contact-plate": {
    failure:
      "The gold wears through to nickel and then copper. The pads tarnish, contact resistance climbs, and the drive becomes intermittent before it becomes dead.",
    check: "A worn pad looks dull or copper-coloured in the middle instead of bright gold.",
  },
  nand: {
    failure:
      "Worn cells stop holding charge. The controller maps them out until there is no spare area left, so writes slow down and then fail. A cracked solder joint shows up as a drive that vanishes under load.",
    check: "A full read test that fails at the same file every time is the flash, not the port.",
  },
  controller: {
    failure:
      "Corrupted firmware, or an ESD strike through the connector. The drive still powers up but enumerates with a generic vendor ID and no capacity, because nothing is running the translation between USB and flash.",
    check: "Read the USB ID: a fallback or generic vendor string means the controller is not running its own firmware.",
  },
  "secure-element": {
    failure:
      "A failed key update bricks it. The drive then refuses to unlock even with the correct finger, and gives no error to say why.",
    check: "Try a known-good finger twice. A locked element reports nothing; it simply never opens.",
  },
  crystal: {
    failure:
      "The quartz cracks, or a solder joint under the can goes dry. The controller has no clock, so the drive draws current and never enumerates.",
    check: "No clock, no enumeration: a drive that is warm but invisible points at the crystal or its joints.",
  },
  caps: {
    failure:
      "The ceramic cracks under thermal or mechanical stress. The 3.3 V rail dips on every write burst and the controller resets, which looks like the drive dropping out on its own.",
    check: "Look for a chipped or discoloured capacitor beside the controller; a shorted one gets hot.",
  },
  resistors: {
    failure:
      "A cracked pull-up or a dry joint floats the data line. The drive appears and disappears, and the port reports a device it cannot identify.",
    check: "If it enumerates on one port and not another, suspect the signal line before the controller.",
  },
  led: {
    failure:
      "The LED itself rarely dies. The series resistor or the solder joint does, so the drive works with no activity light.",
    check: "A working drive with no light is the indicator circuit, not the storage.",
  },
  "light-pipe": {
    failure:
      "The acrylic yellows with heat, or its foot lifts off the LED, so the light no longer reaches the window in the casing.",
    check: "Watch the window in a dark room during a write; a glow with no visible LED means the pipe has moved.",
  },
  "slider-button": {
    failure:
      "The narrow neck snaps where it passes through the slot, or the screw boss strips and the pad comes loose in the hand.",
    check: "Push it fully both ways: any sideways wobble is a cracked neck.",
  },
  carriage: {
    failure:
      "The rails wear and the sled tilts, so the plug jams halfway; a cracked seat lets the board lift off its ledges.",
    check: "Slide it through its travel: it should run straight, with no rock across the width.",
  },
  spring: {
    failure:
      "The spring loses tension, or escapes entirely when the casing is opened — and then the plug has to be pulled out by hand.",
    check: "Push the plug in and let go: it should return fully on its own.",
  },
  pawl: {
    failure:
      "The tooth wears round, so the plug no longer locks at either end and drifts in a pocket.",
    check: "Click it at both ends of the travel; a soft click followed by movement is a worn tooth.",
  },
  bezel: {
    failure:
      "The ring cracks and drops out, leaving a sharp open seam at the nose of the casing.",
    check: "Press on the ring: any movement means the press fit is gone.",
  },
  "tail-collar": {
    failure:
      "The boss cracks where the oval bore leaves the wall thin, and the Type-C shell then levers against the end plate.",
    check: "Look for a hairline running out from the bore at the tail.",
  },
  "retaining-loop": {
    failure:
      "The loop cracks at the hinge eye, or the pin walks out and the drive drops off the ring.",
    check: "Pull on the loop: it should not open, and the pin should not sit proud on either side.",
  },
  "loop-pin": {
    failure:
      "The press fit loosens and the pin walks sideways until the loop comes off.",
    check: "Look at both ends of the pin; one standing proud of the moulding is on its way out.",
  },
  "outer-shell": {
    failure:
      "The steel plate is bonded into a plastic frame. A knock cracks that bond and the plate rattles against the board.",
    check: "Tap the casing: a loose plate buzzes rather than thuds.",
  },
  carrier: {
    failure:
      "The rails wear, the board lifts, and the plug no longer lines up with the opening in the nose.",
    check: "Look straight into the nose: an off-centre plug is a worn carrier, not a bent shell.",
  },
  "end-plug": {
    failure:
      "The pressed end plate works loose and the whole shell can rotate in the casing.",
    check: "Twist the plug gently: any rotation is a loose end plate.",
  },
  sensor: {
    failure:
      "A scratch or a lifted coating makes every finger fail, and moisture under the coating does the same thing more slowly.",
    check: "Enrol the same finger twice. One bad read is normal; both failing is the sensor.",
  },
  "sensor-bezel": {
    failure:
      "The adhesive lets go at one edge and dust collects over the sensor window.",
    check: "Look for a lifted edge, or dust trapped under the glass.",
  },
  flex: {
    failure:
      "The folded flex cracks at the crease after repeated assembly, or a trace lifts where it enters the connector.",
    check: "Look for a crease that has gone white across a trace.",
  },
  zif: {
    failure:
      "The locking bar snaps, or the flex walks out of the connector and the sensor stops answering.",
    check: "Push the flex in, close the bar, then tug it gently: it should not move.",
  },
  "sliding-cover": {
    failure:
      "The cover's rails wear or crack, and it no longer stays over the plug.",
    check: "Slide it closed and shake the drive: movement means worn rails.",
  },
  "esd-diode": {
    failure:
      "The diode is meant to fail short and clamp a strike. When it does, the drive looks completely dead because the supply is shorted at the connector.",
    check: "Measure across it: a dead short is the diode doing its job and taking the drive with it.",
  },
  "card-top": {
    failure:
      "The two halves of the card are welded. A cracked weld lets the shell open and the board flex inside it.",
    check: "Squeeze the edges: a clicking seam is a split weld.",
  },
  "card-bottom": {
    failure:
      "The same weld, plus a thin end that cracks at the plug opening.",
    check: "Look at the corners either side of the plug.",
  },
  "frame-spacer": {
    failure:
      "The spacer crushes or cracks, and the board sits low enough for the metal shell to touch it.",
    check: "Look for a crushed edge, or a shiny mark where metal has been touching the board.",
  },
  "write-protect": {
    failure:
      "The little slide switch loses its detent and drifts to the locked position in a pocket, so every write fails with a write-protect error.",
    check: "Move it through both positions; a switch that will not stay put is the fault, not the drive.",
  },
  "casing-upper": {
    failure:
      "The seam clips crack first, usually at the nose, and the top half lifts away from the board.",
    check: "Press the two halves together: a click means a clip is already broken.",
  },
  "casing-lower": {
    failure:
      "The screw bosses or the board's step crack after a drop, so the board no longer sits flat.",
    check: "Hold it up to the light: a board sitting proud at one end is a cracked step.",
  },
  "keyring-loop": {
    failure:
      "The metal loop is fine; the plastic eye it passes through is what cracks.",
    check: "Look at the inner corner of the eye for a hairline that does not close.",
  },
};

/** Mouse roles in `src/lib/mouse.ts`. */
export const MOUSE_FAULTS: Record<string, Fault> = {
  feet: {
    failure:
      "The PTFE wears through to the plastic underneath, and the mouse starts to drag or scratch the desk.",
    check: "Run a fingernail across a foot: a hole or a rough edge is the wear.",
  },
  screws: {
    failure:
      "The heads strip, or the thread pulls out of the plastic boss and the shell will not clamp shut.",
    check: "Press down while turning: a screw that spins has stripped its boss, not its head.",
  },
  "bottom-shell": {
    failure:
      "Cracks at the screw bosses or around the sensor window. The shell then flexes, the switches move, and a click can double.",
    check: "Squeeze the sides: creaks and clicks are cracks at a boss.",
  },
  "top-shell": {
    failure:
      "The button hinge webs crack, so a button feels mushy or stays pressed down.",
    check: "Press each button at its outer edge: it should spring back level with the shell.",
  },
  battery: {
    failure:
      "An ageing cell leaks and corrodes the contacts; a swollen one lifts the cover off the body.",
    check: "Look for white crust at the contacts, and for a case that will not sit flat.",
  },
  "battery-cover": {
    failure:
      "The clip tab snaps and the cover will not stay on, so the cell loses contact mid-session.",
    check: "Fit it and turn the mouse over: it should not fall off.",
  },
  "power-slider": {
    failure:
      "The detent flattens and the mouse switches itself on in a bag, flattening the cell overnight.",
    check: "Slide it: it should click into both ends, not glide.",
  },
  receiver: {
    failure:
      "The tiny dongle is the most-lost part of any wireless mouse, and its contacts wear from living in a laptop bag.",
    check: "Re-pair on a second port before blaming the mouse.",
  },
  "cable-clamp": {
    failure:
      "The strain relief hardens and splits, and the cable then breaks inside the shell where nobody can see it.",
    check: "Bend the cable at the clamp: a permanent crease means the strands are going.",
  },
  pcb: {
    failure:
      "Cracks at the cable or switch joints, because every click and every cable tug loads the same corner of the board.",
    check: "Wiggle the cable while the mouse is live: dropouts are a cracked joint, not a driver.",
  },
  sensor: {
    failure:
      "A hair or a scratch on the lens makes the cursor jump, and an ageing illumination LED dims the tracking surface until it only works on a mousepad.",
    check: "Blow out the window and test on plain paper before opening the mouse.",
  },
  "sensor-bezel": {
    failure:
      "The ring and cover are clipped in, and a cracked clip lets them lift. Dust then collects over the lens and the tracking gets worse the longer the mouse is used.",
    check: "Press around the ring: movement or a lifted edge means a broken clip.",
  },
  "touch-surface": {
    failure:
      "The capacitive layer delaminates at an edge, or the top surface cracks. Gestures then stop working over part of the surface, or the mouse clicks without being pressed.",
    check: "Run a finger across the whole surface: a dead strip or a phantom click is the layer, not the software.",
  },
  "left-switch": {
    failure:
      "The microswitch's contacts oxidise or its spring leaf weakens. It double-clicks, then stops registering.",
    check: "Use a click counter: extra clicks per press are the switch, not the software.",
  },
  "right-switch": {
    failure:
      "The same microswitch wear as the left button, just slower because it is used less.",
    check: "Swap the button assignment in software: if the fault follows the button, it is the switch.",
  },
  "middle-switch": {
    failure:
      "Usually the first switch to go, because pressing the wheel adds a lever's worth of force to a part built for a thumb.",
    check: "Press the wheel straight down: a soft click or no click is the switch.",
  },
  wheel: {
    failure:
      "The rubber tread wears smooth, or the encoder's slotted wheel clogs with dust and the scroll jumps backwards.",
    check: "Scroll one notch at a time: a jump in the wrong direction is a dirty encoder.",
  },
  "left-plate": {
    failure:
      "The plate's clips snap, or the pad finish wears to a shine that slips under a sweaty thumb.",
    check: "Lift the edge of the plate: a loose plate clicks.",
  },
  "right-plate": {
    failure:
      "The same clips and the same worn finish, on the side that takes less abuse.",
    check: "Lift the edge and look for a crack around the clip.",
  },
  "side-buttons": {
    failure:
      "The membrane dome collapses, or the ribbon that carries its signal cracks at the fold.",
    check: "Press each button in turn; one dead button is a dome or a ribbon, not firmware.",
  },
  "dpi-button": {
    failure:
      "The dome under the button wears out, or the cap jams in its slot and cannot be pressed at all.",
    check: "Press it and watch the LED change: no change means no contact.",
  },
  "led-strip": {
    failure:
      "One LED in the chain dies and takes everything after it with it, so half the strip goes dark.",
    check: "Look for a single dark segment; that is the failed one, not the driver.",
  },
  "weight-tray": {
    failure:
      "The magnet or the clip loses its grip and the tray falls out mid-game.",
    check: "Turn the mouse over and shake it: any rattle is a loose tray.",
  },
  cable: {
    failure:
      "Breaks at the strain relief or just behind the plug. The braid hides it until the mouse disconnects whenever the cable moves.",
    check: "Flex the cable near both ends while watching for disconnects.",
  },
  "usb-plug": {
    failure:
      "The shell's side springs flatten, so the plug falls out of the port and the mouse drops out at the worst moment.",
    check: "Try another port: a plug that wobbles in every one is the plug.",
  },
  radio: {
    failure:
      "The antenna is a trace on the board. A cracked trace cuts range to about a metre, which reads as a dead mouse across a desk.",
    check: "Test at distance: range that halves points at the antenna, not the battery.",
  },
  "usb-c-port": {
    failure:
      "The port's tongue snaps, or the solder pads crack where the cable levers against them.",
    check: "Wiggle the cable while the mouse is live: dropouts mean cracked pads.",
  },
  wordmark: {
    failure:
      "The pad print wears off. Nothing electrical changes, which is why it is worth saying out loud.",
    check: "Cosmetic only: no test, no fix, and no effect on the mouse.",
  },
  "thumb-rest": {
    failure:
      "The soft-touch coating goes tacky with age, or the rest cracks along the seam where it meets the shell.",
    check: "Look for a split at the seam, and feel for a surface that stays sticky after cleaning.",
  },
  caps: {
    failure:
      "A shorted decoupling capacitor takes the whole rail down, and the mouse is simply dead with no sign of life.",
    check: "Feel the board after power-up: a hot ceramic is a shorted one.",
  },
};

/**
 * The headset family's own roles. Keyed by role rather than by model, because a
 * driver fails the same way in an open-fit bud as in a sealed one — and the two
 * meals a set of earbuds actually has are the battery and the one part the user
 * is expected to change.
 */
export const HEADSET_FAULTS: Record<string, Fault> = {
  "ear-tip": {
    failure:
      "The silicone goes hard and stops sealing, or the tip rolls off in a pocket. That side then sounds thin rather than broken, because an unsealed tip leaks the bass away instead of blocking it.",
    check:
      "Swap the two tips over: if the quiet side changes sides with the tip, nothing is wrong with the bud.",
  },
  "nozzle-mesh": {
    failure:
      "Wax and skin oil close the mesh up. High frequencies go first, so one bud sounds dull and, as it gets worse, quieter than the other.",
    check:
      "Take the tip off and hold the nozzle up to a bright light: a mesh you cannot see daylight through is blocked.",
  },
  driver: {
    failure:
      "The voice coil or its lead corrodes after water gets in, or the diaphragm creases. That bud buzzes at low notes and eventually stops producing sound altogether.",
    check:
      "Play a low sweep and listen to each bud alone: a rattle that follows the frequency is the driver, and one that follows the volume is not.",
  },
  mics: {
    failure:
      "One capsule's port blocks or its membrane fails. Calls get thin on your side, noise cancellation half-works, or the bud reports a fit test it cannot pass.",
    check:
      "Record a voice memo on each bud and compare: a muffled or quiet recording on one side points at that bud's voice mic.",
  },
  flex: {
    failure:
      "A conductor in the folded ribbon cracks at a fold. It usually shows up as one bud that charges in the case but will not connect, or that dies when the stem is squeezed.",
    check:
      "Press and release the stem while the bud plays: sound that cuts in and out with the pressure is a cracked flex, not the driver.",
  },
  "heart-rate": {
    failure:
      "The window over the sensor clouds with wax, or the infrared LED dims with age. Workout heart rate then drops out, reads low, or only appears when the bud is pushed deeper into the ear.",
    check:
      "Clean the nozzle window, then take a resting reading on each bud in turn: a side that is consistently lower or slower is the sensor, not the workout.",
  },
  "bud-battery": {
    failure:
      "Capacity falls with every cycle until a bud lasts a fraction of what it did, and it is welded and glued in behind the driver, so the realistic end of a bud is its cell.",
    check:
      "Read each bud's battery level over a full run: one that drains much faster than the other is a cell, not the chip.",
  },
  contacts: {
    failure:
      "The springs lose travel, or the gold wears through and the plating corrodes. A bud then charges only when you press it down, or refuses to charge at all in one well.",
    check:
      "Swap the buds between the wells: if the fault follows the well, it is the pins, and if it follows the bud, it is the bud's own contact pad.",
  },
  "case-battery": {
    failure:
      "The pouch swells as it ages, which lifts the board and eventually stops the lid closing flush. Capacity falls long before that, so a case that needs charging every day is the early warning.",
    check:
      "Lay the case on a flat surface and look along it: a rock or a bulge in the middle is a swelling cell.",
  },
  "wireless-coil": {
    failure:
      "A turn of the winding breaks where the case has been flexed, or the ferrite cracks. The case then charges on a cable and not on a mat, which is the clearest symptom there is.",
    check:
      "Set the case on a charger you know works, and watch the light for a full ten seconds before deciding.",
  },
  "case-pcb": {
    failure:
      "The charging IC fails first, usually after a bad charger or a shorted port. Nothing charges, the light does nothing, and the case is silent on a cable and a mat alike.",
    check:
      "Try a known-good cable and brick on the case alone, with no buds in it: no light at all is the board, not the port.",
  },
};
