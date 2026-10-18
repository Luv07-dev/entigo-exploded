import type { PartShape } from "./devices";

/**
 * One USB Type-A plug, measured once.
 *
 * Every drive that has a Type-A plug — the hand-authored Kingston, the
 * generated drives, the card-bodied ones and the mouse cables — takes its shell,
 * its tongue and its contacts from these numbers. A plug is a standard part:
 * 12 mm of folded steel with a 0.3 mm wall, a 0.35 mm corner radius and a
 * 0.15 mm lead-in, wrapped around an 11.4 × 1.0 mm tongue with four gold pads on
 * a 2.5 mm pitch. Nothing about it should change from model to model, so the
 * numbers live here and the models never spell them out again.
 */
export const USB_A_PLUG = {
  /** Outer sleeve: width × height × length, in millimetres. */
  width: 12.0,
  height: 4.5,
  length: 12.0,
  /** Sheet thickness of the folded sleeve. */
  wall: 0.3,
  /** Radius of all four long edges, so the section is a rounded rectangle. */
  corner: 0.35,
  /** Lead-in chamfer around the mouth of the sleeve. */
  chamfer: 0.15,
  /** The PCB tongue inside the sleeve. */
  tongueWidth: 11.4,
  tongueThickness: 1.0,
  /** The tongue stops this far short of the mouth. */
  tongueSetback: 0.5,
  /** Four pads, on USB's own pitch, running back from the tip of the tongue. */
  contactCount: 4,
  contactPitch: 2.5,
  contactWidth: 1.5,
  contactLength: 4.0,
} as const;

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
  };
}

/**
 * The tongue fields of a board shape: a 1.0 mm board is a 1.0 mm tongue, and
 * the tongue is the full 11.4 mm the sleeve's 12.0 mm bore allows. Spread into
 * a `board` shape so the board's own builder makes the tongue the plug expects.
 */
export function usbAPlugTongue(): { thickness: number; tongueWidth: number } {
  return {
    thickness: USB_A_PLUG.tongueThickness,
    tongueWidth: USB_A_PLUG.tongueWidth,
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
