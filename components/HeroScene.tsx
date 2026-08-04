"use client";

import { whatsappFor } from "@/content/contact";
import type { Locale } from "@/content/locales";
import { scenes } from "@/content/scenes";
import { HERO_FACT_IDS, getCopy } from "@/content/site-copy";
import { ReducedMotionPoster } from "./scroll/ReducedMotionPoster";
import { ScrollChapter } from "./scroll/ScrollChapter";
import { ScrollProgressRail } from "./scroll/ScrollProgressRail";
import { ScrollVideoScene } from "./scroll/ScrollVideoScene";
import { CONTAINER } from "./SectionShell";
import { Wordmark } from "./Wordmark";

export interface HeroSceneProps {
  locale: Locale;
}

/** Where each hero chapter lands on the 0–1 scroll timeline. */
const BEAT = {
  /* Negative so the first line is already fully drawn at rest — the hero must
     never open as an empty black frame waiting for a scroll. */
  one: -0.05,
  two: 0.2,
  three: 0.42,
  /* The two facts occupy the beat, and the column, that the lede used to: the
     sentence finishes, the facts answer it, then the buttons arrive. Keeping
     the original timing is what leaves the CTA exactly where it was. */
  facts: 0.62,
  cta: 0.76,
} as const;

/**
 * Scene 01 — entering the gym.
 *
 * The scroll walks the reader out of near-darkness into focused yellow light
 * while the headline builds one clause at a time — "مو بس" → "تتمرّن." →
 * "تتغيّر." — as a staircase that accumulates rather than replacing itself, so
 * the finished sentence is on screen when the calls to action arrive.
 *
 * The full headline exists once as a real <h1>. The visible clauses are marked
 * decorative so the sentence isn't announced in three disconnected fragments.
 */
export function HeroScene({ locale }: HeroSceneProps) {
  const copy = getCopy(locale);
  const media = scenes.hero;

  const ctas = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <a href="#branches" className="btn btn-primary">
        {copy.hero.ctaBranches}
      </a>
      <a
        href={whatsappFor(locale)}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-ghost"
      >
        {copy.hero.ctaWhatsapp}
        <span className="sr-only"> — {copy.common.newTab}</span>
      </a>
    </div>
  );

  const eyebrow = (
    <div className="flex items-center gap-4">
      <span className="tech-label text-signal">{copy.hero.eyebrowSince}</span>
      <span
        aria-hidden="true"
        className="h-px w-10 bg-[color:var(--color-rule-strong)]"
      />
      <span className="tech-label">{copy.hero.eyebrowPlace}</span>
    </div>
  );

  /* The accessible headline: rendered once, in full, in reading order. */
  const headline = (
    <h1 className="sr-only">
      {copy.brand.name} — {copy.hero.headlineFull}
    </h1>
  );

  /**
   * The two facts, as one composition.
   *
   * This sits directly under the headline, in the headline's own column, and
   * occupies the slot the bilingual counterpart line and the lede paragraph
   * used to hold. Two numerals and two captions say more there than a sentence
   * did, and they read at a glance over moving footage in a way a paragraph
   * never does.
   *
   * Restrained on purpose: no card, no panel, no background of its own. Just
   * numerals in the display face, captions in the technical one, and a single
   * hairline between them — the scene's own scrim carries the contrast, so the
   * footage still reads through. `flex-col-reverse` puts each value above its
   * caption on screen while the DOM keeps term before definition.
   *
   * The row is a plain flex row, so it lays itself out left-to-right in English
   * and right-to-left in Arabic with no per-language handling.
   */
  const facts = (
    <div
      role="group"
      aria-label={copy.hero.facts.label}
      className="flex flex-row items-stretch gap-x-6 sm:gap-x-10"
    >
      {HERO_FACT_IDS.map((id, index) => {
        const item = copy.hero.facts.items[id];
        return (
          <div key={id} className="flex items-stretch gap-x-6 sm:gap-x-10">
            {index > 0 ? (
              <span
                aria-hidden="true"
                className="w-px shrink-0 bg-[color:var(--color-rule-strong)]"
              />
            ) : null}
            <dl>
              <div className="flex flex-col-reverse">
                <dt className="tech-label mt-2 max-w-[18ch]">{item.label}</dt>
                <dd className="display ms-0 text-[clamp(2rem,4vw,3.25rem)] leading-none text-bone tabular-nums">
                  {item.value}
                </dd>
              </div>
            </dl>
          </div>
        );
      })}
    </div>
  );

  /* Size and leading live in `.hero-clause`, which sets them per script. */
  const clauseClass = "display hero-clause block";

  /**
   * The brand plate.
   *
   * Sits directly on top of the headline stack, in the same column and on the
   * same starting edge, so the mark and the sentence read as one lockup rather
   * than as two objects that happen to share a screen. Because it is in normal
   * flow it inherits the column's alignment for free: right-aligned in Arabic,
   * left in English, with no per-language positioning.
   *
   * Deliberately not wrapped in a `ScrollChapter`: chapters key their opacity
   * to scene progress, and the mark is meant to hold at full strength for the
   * whole scene.
   *
   * Its width — the clause's width from `lg` up, plus a height guard on short
   * laptops so the buttons stay in frame — is entirely in `.hero-logo`. It is
   * computed from the clause's font-size rather than measured, so the server
   * renders the final size and the mark never resizes after load.
   *
   * Decorative: the brand name is already carried by the <h1> and the header.
   */
  const brandPlate = (
    <div
      aria-hidden="true"
      className="hero-logo pointer-events-none mb-4 sm:mb-6"
    >
      <Wordmark
        locale={locale}
        alt=""
        variant="hero"
        sizes="(min-width: 1024px) 30vw, (min-width: 640px) 40vw, 56vw"
        className="h-auto w-full"
      />
    </div>
  );

  return (
    <ScrollVideoScene
      id="experience"
      sceneKey="hero"
      preparingLabel={copy.common.preparingVideo}
      poster={media.poster}
      posterAlt={copy.hero.posterAlt}
      scrollLengthVh={260}
      lazy={false}
      reducedMotionFallback={
        <ReducedMotionPoster
          poster={media.poster}
          posterAlt={copy.hero.posterAlt}
          priority
          className="min-h-svh"
        >
          <div
            className={`${CONTAINER} relative flex min-h-svh flex-col justify-end pt-36 pb-20`}
          >
            {headline}
            {eyebrow}
            <div className="mt-8">{brandPlate}</div>
            <p aria-hidden="true">
              <span className={`${clauseClass} text-bone`}>
                {copy.hero.chapters.one}
              </span>
              <span className={`${clauseClass} text-bone ps-[1ch]`}>
                {copy.hero.chapters.two}
              </span>
              <span className={`${clauseClass} text-signal ps-[2ch]`}>
                {copy.hero.chapters.three}
              </span>
            </p>
            {/* The same facts, in the same place in the composition. With
                motion off there is no timeline to reveal them on, so they are
                simply part of the poster. */}
            <div className="mt-8">{facts}</div>

            <div className="mt-10">{ctas}</div>
          </div>
        </ReducedMotionPoster>
      }
    >
      {headline}

      <div
        className={`${CONTAINER} relative flex h-full flex-col justify-between pt-28 pb-10 sm:pt-36 sm:pb-12`}
      >
        <div className="flex items-start justify-between gap-6">
          <ScrollChapter start={BEAT.one} fade={0.05}>
            {eyebrow}
          </ScrollChapter>

          <span
            aria-hidden="true"
            className="tech-label hidden shrink-0 lg:block"
          >
            {copy.hero.sceneLabel}
          </span>
        </div>

        <div>
          {brandPlate}

          {/* The staircase. Each clause stays once it has arrived. */}
          <div aria-hidden="true">
            <ScrollChapter start={BEAT.one} fade={0.05}>
              <span className={`${clauseClass} text-bone`}>
                {copy.hero.chapters.one}
              </span>
            </ScrollChapter>
            <ScrollChapter start={BEAT.two} fade={0.07}>
              <span className={`${clauseClass} text-bone ps-[1ch]`}>
                {copy.hero.chapters.two}
              </span>
            </ScrollChapter>
            <ScrollChapter start={BEAT.three} fade={0.07}>
              <span className={`${clauseClass} text-signal ps-[2ch]`}>
                {copy.hero.chapters.three}
              </span>
            </ScrollChapter>
          </div>

          <div className="mt-8 grid gap-6 lg:mt-10 lg:grid-cols-12 lg:items-end lg:gap-10">
            <ScrollChapter
              start={BEAT.facts}
              fade={0.08}
              className="lg:col-span-6"
            >
              {facts}
            </ScrollChapter>

            <ScrollChapter
              start={BEAT.cta}
              fade={0.08}
              className="lg:col-span-6 lg:flex lg:justify-end"
            >
              {ctas}
            </ScrollChapter>
          </div>
        </div>

        {/* Inset matches the container's own padding: `end-0` would resolve
            against the padding box and push the rail off the content edge. */}
        <div className="pointer-events-none absolute top-1/2 end-14 hidden h-44 -translate-y-1/2 lg:flex">
          <ScrollProgressRail
            label={copy.hero.progressLabel}
            stops={[
              { at: 0.02, label: copy.hero.chapters.one },
              { at: BEAT.two, label: copy.hero.chapters.two },
              { at: BEAT.three, label: copy.hero.chapters.three },
            ]}
          />
        </div>
      </div>
    </ScrollVideoScene>
  );
}
