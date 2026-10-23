import type { PartShape } from "./devices";

/**
 * One USB Type-A plug, measured once.
 *
 * Every drive that has a Type-A plug — the hand-authored Kingston, the
 * generated drives, the card-bodied ones and the mouse cables — takes its shell,
 * its tongue and its contacts from these numbers. A plug is a standard part:
 * 11.2 mm of folded steel with a 0.3 mm wall, a 0.35 mm corner radius and a
 * 0.15 mm lead-in, wrapped around a tongue with four gold pads on a 2.5 mm
 * pitch. Nothing about it should change from model to model, so the numbers live
 * here and the models never spell them out again.
 *
 * The 11.2 mm width is a millimetre under the 12.0 mm a plug is allowed to be.
 * That is what a moulded connector actually measures, and it is what keeps the
 * sleeve visibly narrower than the casing it comes out of: at 12.0 mm the plug
 * filled the nose of a 12.8 mm shell and the drive read as one flat slab with
 * a slot cut in it. The height stays at 4.5 mm, because that is the port's.
 *
 * The tongue does not sit in the middle of the sleeve. A real Type-A plug has
 * its contact tongue lying on the floor of the shell, with all the air above it:
 * the port's own tongue comes down into that gap, and the two must not collide.
 * Seen from the front, the opening reads wall, gap, contacts, tongue, wall.
 */
export const USB_A_PLUG = {
  /** Outer sleeve: width × height × length, in millimetres. */
  width: 11.2,
  height: 4.5,
  length: 12.0,
  /** Sheet thickness of the folded sleeve. */
  wall: 0.3,
  /** Radius of all four long edges, so the section is a rounded rectangle. */
  corner: 0.35,
  /** Lead-in chamfer around the mouth of the sleeve. */
  chamfer: 0.15,
  /**
   * The PCB tongue inside the sleeve: 10.4 mm in a 10.6 mm bore, so there is a
   * tenth of a millimetre of air down each side. A tongue cut to the bore's own
   * width shares both side faces with the shell's inner walls, and the two
   * surfaces fight for the same depth along the whole 11 mm the tongue is
   * inside; a real tongue is narrower than the opening it sits in.
   */
  tongueWidth: 10.4,
  /** The board the tongue is cut from: 0.8 mm, because 1.0 mm boards do not exist. */
  tongueThickness: 0.8,
  /**
   * The moulded stiffener under the tongue: a real tongue is a thin board built
   * up to the thickness the port needs, and that backing is what touches the
   * shell. PCB plus backing is the 1.5 mm the tongue is really made of.
   */
  tongueBacking: 0.7,
  /** Air between the underside of the stack and the sleeve's floor. */
  tongueClearance: 0.05,
  /** The tongue stops this far short of the mouth. */
  tongueSetback: 0.5,
  /** Four pads, on USB's own pitch, running back from the tip of the tongue. */
  contactCount: 4,
  contactPitch: 2.5,
  contactWidth: 1.5,
  contactLength: 4.0,
  /**
   * The two stamped windows in the top face of the sleeve: the openings a port's
   * spring fingers look through. They are square, 1.6 mm on a side, on a 4.9 mm
   * pitch: that is the pair you see on a SanDisk plug, measured off the face
   * rather than guessed — two small dark squares either side of a centre dimple,
   * set well back from the lip, cut clean through the roof plate.
   */
  window: {
    /** Distance from the mouth to the centre of the pair. */
    inset: 4.6,
    /** Width of one window along the plug's length. */
    length: 1.6,
    /** Width of one window across the plug. */
    width: 1.6,
    /** Centre-to-centre spacing across the plug. */
    pitch: 4.9,
    /** Radius of the stamped corners. */
    corner: 0.2,
  },
} as const;

/** The clear height of the sleeve: 3.9 mm between the two inner faces. */
export const USB_A_PLUG_BORE = USB_A_PLUG.height - USB_A_PLUG.wall * 2;

/** PCB plus backing: the 1.5 mm stack that actually goes into the port. */
export const USB_A_PLUG_TONGUE_STACK = USB_A_PLUG.tongueThickness + USB_A_PLUG.tongueBacking;

/**
 * The air left above the tongue: everything the port's own tongue needs. About
 * 2.4 mm, which is the gap you can see straight into from the front.
 */
export const USB_A_PLUG_TONGUE_GAP =
  USB_A_PLUG_BORE - USB_A_PLUG_TONGUE_STACK - USB_A_PLUG.tongueClearance;

/**
 * How far the board's own mid-plane sits below the sleeve's axis: −0.8 mm. The
 * stack stands on the floor of the shell with its 0.05 mm of clearance, so the
 * board — and every package soldered to it — runs low through the housing. That
 * is why the tongue looks off-centre from the front: it is.
 */
export const USB_A_PLUG_TONGUE_DROP =
  -USB_A_PLUG.height / 2 +
  USB_A_PLUG.wall +
  USB_A_PLUG.tongueClearance +
  USB_A_PLUG.tongueBacking +
  USB_A_PLUG.tongueThickness / 2;

/** The folded sleeve, as a part shape. One definition for every model. */
export function usbAPlugShell(
  length: number = USB_A_PLUG.length,
): Extract<PartShape, { kind: "plugShell" }> {
  return {
    kind: "plugShell",
    length,
    height: USB_A_PLUG.height,
    width: USB_A_PLUG.width,
    wall: USB_A_PLUG.wall,
    corner: USB_A_PLUG.corner,
    chamfer: USB_A_PLUG.chamfer,
    dimples: true,
    windows: true,
  };
}

/**
 * The tongue fields of a board shape: a 0.8 mm board is a 0.8 mm tongue, the
 * plastic backing under it makes up the 1.5 mm a port is cut for, and the gold
 * pads sit on the tongue's upper face where the gap is. Spread into a `board`
 * shape so the board's own builder makes the tongue the plug expects.
 */
export function usbAPlugTongue(): {
  thickness: number;
  tongueWidth: number;
  tongueBacking: number;
} {
  return {
    thickness: USB_A_PLUG.tongueThickness,
    tongueWidth: USB_A_PLUG.tongueWidth,
    tongueBacking: USB_A_PLUG.tongueBacking,
  };
}

/**
 * The gold pads on that tongue. The first row is always the four USB 2.0
 * contacts; a USB 3.0 tongue adds the second row of five behind them.
 */
export function usbAPlugContacts(
  count: number = USB_A_PLUG.contactCount,
): Extract<PartShape, { kind: "fingers" }> {
  const span = USB_A_PLUG.contactPitch * (USB_A_PLUG.contactCount - 1);
  return {
    kind: "fingers",
    count,
    length: USB_A_PLUG.contactLength,
    thickness: 0.1,
    span,
    stagger: 2.5,
    padWidth: USB_A_PLUG.contactWidth,
    stiffener: false,
  };
}
