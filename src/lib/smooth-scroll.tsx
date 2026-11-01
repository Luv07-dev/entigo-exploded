import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";

gsap.registerPlugin(ScrollTrigger);

let instance: Lenis | null = null;

export function getLenis(): Lenis | null {
  return instance;
}

/** Jump to the top without animation — used when a route changes. */
export function resetScroll(): void {
  if (instance) {
    instance.scrollTo(0, { immediate: true });
  } else if (typeof window !== "undefined") {
    window.scrollTo(0, 0);
  }
  ScrollTrigger.refresh();
}

/**
 * Lenis drives scrolling and GSAP's ticker drives Lenis, so there is exactly
 * one clock. ScrollTrigger is updated from Lenis's scroll event rather than the
 * native one, which is what keeps scrubbed animations in step with the
 * smoothed position.
 *
 * With `prefers-reduced-motion` the whole layer steps aside and the page uses
 * the browser's own scrolling.
 */
export function SmoothScroll({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    /*
     * Phones keep their own scrolling. Lenis is tuned for a wheel and adds a
     * frame of lag before the page follows a thumb; native momentum is both
     * faster and what the operating system expects. The scroll-driven hero
     * still works because ScrollTrigger reads the native scroll position too.
     */
    const touchOnly =
      typeof window !== "undefined" &&
      window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    if (!enabled || touchOnly) {
      ScrollTrigger.refresh();
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.6,
      autoRaf: false,
      /*
       * Without this, a wheel event over any panel is swallowed: Lenis
       * preventDefaults it to smooth-scroll the document, and on a page that
       * does not scroll (the Explorer, the compare bench) nothing happens at
       * all — so a parts list or a details sheet could only be moved by
       * dragging its scrollbar. With it, a wheel over anything that can scroll
       * is left to the browser, and a wheel over the page still smooth-scrolls.
       */
      allowNestedScroll: true,
    });
    instance = lenis;

    const onScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onScroll);

    const raf = (time: number) => {
      // gsap.ticker reports seconds; Lenis wants milliseconds.
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    ScrollTrigger.refresh();

    return () => {
      gsap.ticker.remove(raf);
      lenis.off("scroll", onScroll);
      lenis.destroy();
      instance = null;
      ScrollTrigger.refresh();
    };
  }, [enabled]);

  return null;
}
