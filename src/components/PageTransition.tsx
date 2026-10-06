import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useReducedMotion } from "@/lib/motion";

/**
 * Route changes get a short fade with a few pixels of vertical movement rather
 * than a hard cut. With `prefers-reduced-motion` the movement is dropped and
 * only the fade remains.
 */
export function PageTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
      transition={{ type: "spring", stiffness: 190, damping: 28, mass: 1 }}
    >
      {children}
    </motion.div>
  );
}
