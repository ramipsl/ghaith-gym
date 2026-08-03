import type { ReactNode } from "react";

/** Page-wide horizontal rhythm. Every section uses this, nothing else. */
export const CONTAINER = "mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-14";

export interface SectionHeadingProps {
  /** Numbered section marker, e.g. "٠٢" / "02". */
  index: string;
  /** Short technical label above the title. */
  label: string;
  title: string;
  lede?: string;
  /** Used for the heading's `id` so the label can name the section. */
  id: string;
  className?: string;
}

/**
 * The repeated editorial header: a numbered rule, a technical label, an
 * oversized title, and an optional lede. Consistency here is what stops the
 * page from reading like the gym's current social graphics.
 */
export function SectionHeading({
  index,
  label,
  title,
  lede,
  id,
  className = "",
}: SectionHeadingProps) {
  return (
    // A plain div, not <header>: six section headers on one page adds nothing
    // to the landmark map and only makes it noisier to navigate.
    <div className={`grid gap-6 lg:grid-cols-12 ${className}`}>
      <div className="flex items-start gap-4 lg:col-span-3">
        <span
          aria-hidden="true"
          className="tech-label pt-2 text-signal tabular-nums"
        >
          {index}
        </span>
        <span className="tech-label pt-2">{label}</span>
      </div>

      <div className="lg:col-span-9">
        <h2
          id={id}
          className="display text-balance text-[clamp(2.25rem,6vw,4.75rem)] text-bone"
        >
          {title}
        </h2>
        {lede ? (
          <p className="mt-6 max-w-[54ch] text-lg leading-relaxed text-sage sm:text-xl">
            {lede}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export interface SectionProps {
  id: string;
  labelledBy: string;
  children: ReactNode;
  className?: string;
}

export function Section({
  id,
  labelledBy,
  children,
  className = "",
}: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={`relative border-t border-[color:var(--color-rule)] ${className}`}
    >
      {children}
    </section>
  );
}

/** A hairline that sits under a group of items, used as a structural device. */
export function Rule({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`h-px w-full bg-[color:var(--color-rule)] ${className}`}
    />
  );
}
