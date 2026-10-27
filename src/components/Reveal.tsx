import { motion } from "motion/react";
import type { ReactNode } from "react";
import { SPRING, useReducedMotion } from "@/lib/motion";

/**
 * Content that arrives as you reach it.
 *
 * The site already had exactly one entrance: the route transition. Nothing came
 * after it. Everything below the fold was simply *there* when you scrolled to
 * it, so a page of black with type on it read as a stack of static blocks —
 * not empty because there was nothing to look at, but because nothing ever
 * arrived. This is the rest of that idea, and it is deliberately the smallest
 * version of it.
 *
 * - It uses `SPRING.ui`, the preset already documented as "general UI: panels,
 *   buttons, small reveals". It cannot drift from the rest of the site because
 *   there is no new easing curve anywhere in here.
 * - It plays **once**. Nothing re-animates on the way back up, which is the
 *   whole difference between motion that reads as craft and motion that nags.
 * - The travel is 12px, or 8 for dense rows. Past roughly 20px it stops being
 *   a lift and becomes a slide, and a slide is what makes a page feel like it
 *   is performing at you.
 * - Under `prefers-reduced-motion` the movement is dropped and only the fade
 *   remains, exactly as `PageTransition` does it.
 *
 * `delay` is for small groups that genuinely arrive together — a row of cards,
 * the two columns of a header. Do not thread a list index through it: a long
 * list is revealed row by row as each row enters, so a delay derived from
 * position would just make the last row sit and wait for no reason.
 */
export function Reveal({
  children,
  delay = 0,
  distance = 12,
  className,
}: {
  children: ReactNode;
  /** Seconds before the spring starts. Keep it under ~0.1; it is not a queue. */
  delay?: number;
  /** How far the content travels, in pixels. */
  distance?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: distance }}
      whileInView={{ opacity: 1, y: 0 }}
      /*
       * `once` is the important one. The bottom margin holds the trigger until
       * the element is properly into the viewport rather than firing the
       * moment a sliver of it appears, which is what makes a reveal feel late
       * and twitchy instead of anticipatory.
       */
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ type: "spring", ...SPRING.ui, delay }}
    >
      {children}
    </motion.div>
  );
}
