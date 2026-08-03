import Image from "next/image";

import type { Locale } from "@/content/locales";
import { getCopy } from "@/content/site-copy";

/**
 * Which derivative of the official artwork to render.
 *
 * Both are built from the same crop by the same matte, so the yellow is
 * pixel-identical between them; they differ only in what happens to the black
 * the artwork was originally flattened onto.
 *
 * - `transparent` — every non-yellow pixel is clear. Correct at small sizes,
 *   where the mark sits on glass or on a solid surface.
 * - `hero` — clear outside the artwork, but the enclosed negative space inside
 *   the lifter stays black. At hero size the figure is thin outlines, and with
 *   its interior transparent the moving footage shows through every shape and
 *   the drawing dissolves. There is no rectangle and no card: the black stops
 *   exactly where the artwork stops enclosing it.
 */
export type WordmarkVariant = "transparent" | "hero";

/** Intrinsic size of the cropped lockup, used to preserve its aspect ratio. */
const LOCKUP_WIDTH = 1249;
const LOCKUP_HEIGHT = 564;

const SOURCES: Record<WordmarkVariant, string> = {
  transparent: "/images/brand/ghaith-gym-logo-lockup-alpha.png",
  hero: "/images/brand/ghaith-gym-logo-lockup-hero.png",
};

export interface WordmarkProps {
  locale: Locale;
  /** Controls the rendered height. Width always follows from the aspect ratio. */
  className?: string;
  /**
   * Empty when an ancestor link already carries the brand name, so the mark
   * isn't announced twice. Defaults to the brand name for standalone use.
   */
  alt?: string;
  /** Layout hint for the responsive srcset. */
  sizes?: string;
  priority?: boolean;
  variant?: WordmarkVariant;
}

/**
 * The official Ghaith Gym Group logo.
 *
 * This is the gym's own artwork — the yellow line-art lifter with two
 * dumbbells over the "GHAITH GYM GROUP / For Body Building & Fitness" lockup —
 * supplied as `public/images/gallery/Ghaith Gym logo.PNG`, cropped to its
 * bounding box and matted off its flattened black background. The geometry and
 * the yellow are the supplied ones; nothing has been redrawn, traced,
 * recoloured or reinterpreted.
 *
 * `object-contain` plus `w-auto` means the artwork is only ever scaled, never
 * stretched or cropped, at any size.
 */
export function Wordmark({
  locale,
  className = "",
  alt,
  sizes = "180px",
  priority = false,
  variant = "transparent",
}: WordmarkProps) {
  const copy = getCopy(locale);

  return (
    <Image
      src={SOURCES[variant]}
      alt={alt ?? copy.brand.name}
      width={LOCKUP_WIDTH}
      height={LOCKUP_HEIGHT}
      sizes={sizes}
      priority={priority}
      className={`w-auto object-contain ${className}`}
    />
  );
}
