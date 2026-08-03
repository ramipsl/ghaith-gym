import type { Locale } from "@/content/locales";
import { getCopy } from "@/content/site-copy";
import { CONTAINER, Section, SectionHeading } from "./SectionShell";

/**
 * The brand story, built around the established slogan.
 *
 * The slogan stays in Arabic in both languages — it is the brand's own line,
 * not a string to be localised — with an English gloss underneath so the
 * meaning still lands for an English reader.
 */
export function BrandStory({ locale }: { locale: Locale }) {
  const copy = getCopy(locale);

  return (
    <Section id="story" labelledBy="story-heading" className="bg-graphite">
      <div className={`${CONTAINER} py-20 sm:py-28`}>
        <SectionHeading
          id="story-heading"
          index={copy.story.index}
          label={copy.story.label}
          title={copy.story.title}
        />

        <div className="mt-14 grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7 lg:col-start-4">
            <div className="space-y-6">
              {copy.story.paragraphs.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 24)}
                  className="text-lg leading-relaxed text-bone/85"
                >
                  {paragraph}
                </p>
              ))}
            </div>

            <figure className="mt-12 border-s-2 border-signal ps-6">
              <blockquote>
                <p
                  lang="ar"
                  dir="rtl"
                  className="font-arabic text-[clamp(1.75rem,4vw,2.75rem)] leading-tight font-bold text-signal"
                >
                  {copy.story.slogan}
                </p>
              </blockquote>
              <figcaption className="tech-label mt-4">
                {copy.story.sloganTranslation}
              </figcaption>
            </figure>

            <p className="mt-10 max-w-[46ch] text-base text-sage italic">
              {copy.story.pullQuote}
            </p>
          </div>
        </div>
      </div>
    </Section>
  );
}
