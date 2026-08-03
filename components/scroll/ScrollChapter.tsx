import type { CSSProperties, ReactNode } from "react";

export interface ScrollChapterProps {
  /** Scene progress (0–1) at which this chapter is fully in. */
  start: number;
  /** Scene progress (0–1) at which it begins leaving. Omit to hold to the end. */
  end?: number;
  /** Length of the cross-fade, in progress units. */
  fade?: number;
  children: ReactNode;
  className?: string;
}

/**
 * A chapter of text inside a `ScrollVideoScene`.
 *
 * Visibility is computed in CSS from the scene's `--p` custom property, so
 * scrolling never triggers a React render, and scrolling backwards reverses
 * the chapter exactly — it is a pure function of progress, not a played
 * animation with state of its own.
 *
 * The content is always present in the DOM and always in the accessibility
 * tree: this only changes how it looks, never whether it can be read.
 */
export function ScrollChapter({
  start,
  end = 1.1,
  fade = 0.08,
  children,
  className = "",
}: ScrollChapterProps) {
  return (
    <div
      className={`scroll-chapter ${className}`}
      style={
        {
          "--start": start,
          "--end": end,
          "--fade": fade,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
