import Image from "next/image";
import type { ReactNode } from "react";

export interface ReducedMotionPosterProps {
  poster: string;
  /**
   * Describes the image for anyone who cannot see it. This scene is a real
   * part of the page under reduced motion, so the still is meaningful content
   * rather than decoration.
   */
  posterAlt: string;
  children: ReactNode;
  /** Set on the first scene so its poster is fetched with priority. */
  priority?: boolean;
  className?: string;
}

/**
 * The `prefers-reduced-motion` presentation of a scroll scene.
 *
 * One strong still, the scene's copy laid out as an ordinary section, and no
 * pinning, scrubbing or parallax. Nothing is lost: the chapters carry the
 * same words they do in the animated version.
 */
export function ReducedMotionPoster({
  poster,
  posterAlt,
  children,
  priority = false,
  className = "",
}: ReducedMotionPosterProps) {
  return (
    <div className={`relative overflow-hidden bg-ink ${className}`}>
      <div className="absolute inset-0">
        <Image
          src={poster}
          alt={posterAlt}
          fill
          priority={priority}
          sizes="100vw"
          quality={72}
          className="h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-ink via-ink/75 to-ink/55"
        />
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}
