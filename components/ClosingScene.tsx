import { FaInstagram, FaPhoneAlt, FaWhatsapp } from "react-icons/fa";
import { SiGooglemaps } from "react-icons/si";

import { contact, whatsappFor } from "@/content/contact";
import type { Locale } from "@/content/locales";
import { scenes } from "@/content/scenes";
import { getCopy } from "@/content/site-copy";
import { ReducedMotionPoster } from "./scroll/ReducedMotionPoster";
import { ScrollChapter } from "./scroll/ScrollChapter";
import { ScrollVideoScene } from "./scroll/ScrollVideoScene";
import { CONTAINER } from "./SectionShell";

/**
 * Scene 03 — transition into action.
 *
 * The yellow floor line runs across the frame and the camera settles into
 * empty space, which is where the four ways of getting in touch land. This is
 * the last thing on the page before the footer, so it carries the actual
 * conversion: call, WhatsApp, Instagram, branches.
 */
export function ClosingScene({ locale }: { locale: Locale }) {
  const copy = getCopy(locale);
  const media = scenes.closing;

  /*
   * Shared icon sizing for the four action buttons below. `shrink-0` is what
   * keeps the glyph from being squeezed once a label wraps onto two lines —
   * without it a flex row treats the icon as just another flexible child.
   *
   * No explicit left/right placement anywhere: each icon is simply the first
   * child in DOM order, and `.btn` is already an inline flex row with `gap`.
   * A flex row's main-axis start follows `dir`, so the same markup places the
   * icon before the label in English and at the leading edge of the
   * right-to-left label in Arabic, with no per-locale branching.
   */
  const iconClass = "h-[18px] w-[18px] shrink-0";

  const actions = (
    <div className="flex flex-wrap gap-3">
      <a href={contact.phone.href} className="btn btn-primary">
        <FaPhoneAlt aria-hidden="true" className={iconClass} />
        {copy.closing.ctaCall}
        <span dir="ltr" className="font-mono">
          {contact.phone.local}
        </span>
      </a>
      <a
        href={whatsappFor(locale)}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-ghost"
      >
        <FaWhatsapp aria-hidden="true" className={iconClass} />
        {copy.closing.ctaWhatsapp}
        <span className="sr-only"> — {copy.common.newTab}</span>
      </a>
      <a
        href={contact.instagram.href}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-ghost"
      >
        <FaInstagram aria-hidden="true" className={iconClass} />
        {copy.closing.ctaInstagram}
        <span className="sr-only"> — {copy.common.newTab}</span>
      </a>
      <a href="#branches" className="btn btn-ghost">
        <SiGooglemaps aria-hidden="true" className={iconClass} />
        {copy.closing.ctaBranches}
      </a>
    </div>
  );

  const heading = (
    <h2
      id="contact-heading"
      className="display text-[clamp(2.25rem,6.5vw,5rem)] text-bone"
    >
      {copy.closing.title}
    </h2>
  );

  return (
    <ScrollVideoScene
      id="contact"
      sceneKey="closing"
      preparingLabel={copy.common.preparingVideo}
      poster={media.poster}
      posterAlt={copy.closing.posterAlt}
      scrollLengthVh={220}
      reducedMotionFallback={
        <ReducedMotionPoster
          poster={media.poster}
          posterAlt={copy.closing.posterAlt}
        >
          <div className={`${CONTAINER} py-20 sm:py-28`}>
            <span className="tech-label text-signal">{copy.closing.index}</span>
            <div className="mt-5">{heading}</div>
            <p className="mt-5 max-w-[46ch] text-lg text-bone/85">
              {copy.closing.lede}
            </p>
            <div className="mt-10">{actions}</div>
          </div>
        </ReducedMotionPoster>
      }
    >
      <div className={`${CONTAINER} relative flex h-full items-center`}>
        {/* Scene 03 leaves its negative space on the physical right of frame,
            so the block sits there in both writing directions. Text alignment
            still follows `dir`, so Arabic reads right-aligned into it. */}
        <div className="w-full lg:w-[54%] ltr:lg:ms-auto rtl:lg:me-auto">
          <ScrollChapter start={-0.02} fade={0.1}>
            <span className="tech-label text-signal">{copy.closing.index}</span>
            <div className="mt-5">{heading}</div>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-bone/85">
              {copy.closing.lede}
            </p>
          </ScrollChapter>

          <ScrollChapter start={0.22} fade={0.1} className="mt-10">
            {actions}
          </ScrollChapter>
        </div>

        <span
          aria-hidden="true"
          className="tech-label absolute top-10 start-14 hidden lg:block"
        >
          {copy.closing.sceneLabel}
        </span>
      </div>
    </ScrollVideoScene>
  );
}
