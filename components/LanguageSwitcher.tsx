"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";

import { LOCALES, type Locale } from "@/content/locales";
import { getCopy } from "@/content/site-copy";

export interface LanguageSwitcherProps {
  locale: Locale;
  className?: string;
}

/**
 * AR / EN switch.
 *
 * Rendered as real links to real URLs, so it works with the keyboard, with
 * middle-click, and before hydration. The click handler only adds a nicety:
 * it carries the current hash across so a copied URL still means something.
 *
 * Why `scroll={false}` is load-bearing
 * ------------------------------------
 * Next's router scrolls on navigation by default, and switching locale is a
 * navigation. That default lost the reader's place in three different ways,
 * every time, in every browser:
 *
 *   - No hash (the common case — the reader arrived by scrolling): the router
 *     scrolled to the top of the document. A reader 4,000px down was thrown
 *     back to the hero.
 *   - A stale hash (the reader clicked a nav anchor earlier, then kept
 *     scrolling — the hash outlives the visit to that section): the router
 *     scrolled back to that old anchor, often several sections up.
 *   - The current section's own hash: the router scrolled to the *start* of
 *     that section, which inside a 280vh scroll-driven scene means being
 *     dumped at scene progress 0 no matter how far in the reader was.
 *
 * Suppressing the router's scroll is the whole fix: the reader simply stays
 * at the offset they were already at. Nothing is captured, nothing is
 * restored, no timers, no scroll position is ever forced — the page just isn't
 * moved in the first place. The locale's own text metrics still shift section
 * offsets a little (Arabic and English do not set to the same height), which
 * is measured and asserted in `scripts/scroll-stability.mjs`.
 */
export function LanguageSwitcher({
  locale,
  className = "",
}: LanguageSwitcherProps) {
  const copy = getCopy(locale);
  const router = useRouter();
  const pathname = usePathname();

  const hrefFor = (target: Locale) => {
    const segments = pathname.split("/");
    // ["", "<lang>", ...rest]
    if (segments.length > 1) segments[1] = target;
    return segments.join("/") || `/${target}`;
  };

  return (
    <div
      role="group"
      aria-label={copy.language.groupLabel}
      /*
       * `dir="ltr"` regardless of locale. The two buttons are a fixed physical
       * control, not running text: if they inherited document direction they
       * would trade places on switch, so the button you just pressed would end
       * up where the other one used to be.
       */
      dir="ltr"
      className={`flex items-center gap-px border border-[color:var(--color-rule-strong)] ${className}`}
    >
      {LOCALES.map((target) => {
        const isCurrent = target === locale;
        const href = hrefFor(target);

        return (
          <Link
            key={target}
            href={href}
            hrefLang={target}
            lang={target}
            scroll={false}
            aria-current={isCurrent ? "true" : undefined}
            aria-label={
              isCurrent
                ? `${copy.language.current}: ${copy.language[target]}`
                : target === "en"
                  ? copy.language.switchToEn
                  : copy.language.switchToAr
            }
            onClick={(event) => {
              if (isCurrent) {
                event.preventDefault();
                return;
              }
              // Plain left-click only — leave modified clicks to the browser.
              if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              ) {
                return;
              }
              const { hash } = window.location;
              if (hash) {
                event.preventDefault();
                /* Same reason as `scroll={false}` on the Link above: keep the
                   hash in the URL for anyone who copies it, but do not let it
                   drag the viewport to that anchor. */
                router.push(`${href}${hash}`, { scroll: false });
              }
            }}
            className={[
              // A fixed min-width per button so the control keeps one footprint
              // whichever language is active and however the glyphs measure.
              "min-w-[4.5rem] px-3 py-1.5 text-center font-mono text-xs tracking-[0.1em] uppercase transition-colors",
              isCurrent
                ? "bg-signal text-ink"
                : "text-sage hover:bg-raised hover:text-bone",
            ].join(" ")}
          >
            {copy.language[target]}
          </Link>
        );
      })}
    </div>
  );
}
