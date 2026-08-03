"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * GSAP is the single animation system on this site.
 *
 * There is deliberately no Framer Motion and no smooth-scroll library:
 * ScrollTrigger owns pinning and progress, native scrolling stays untouched,
 * and everything else is plain CSS transitions. Mixing systems is what makes
 * scroll-driven pages feel slippery and untrustworthy.
 */
let registered = false;

export function ensureScrollTrigger(): typeof ScrollTrigger {
  if (!registered) {
    gsap.registerPlugin(ScrollTrigger);
    // The page has no scroll-jacking, so ScrollTrigger only needs to recompute
    // on real layout changes.
    ScrollTrigger.config({ ignoreMobileResize: true });
    registered = true;
  }
  return ScrollTrigger;
}

export { gsap, ScrollTrigger };
