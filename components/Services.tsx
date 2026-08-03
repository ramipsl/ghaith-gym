import { localizeNumber, type Locale } from "@/content/locales";
import { SERVICE_IDS, getCopy } from "@/content/site-copy";
import { Carousel } from "./Carousel";
import { CONTAINER, Section, SectionHeading } from "./SectionShell";

/**
 * The seven training tracks, as a carousel.
 *
 * A grid showed all seven at once and asked the reader to compare them; a
 * track shows two or three and asks them to consider one. That is the right
 * shape for this content — these are alternatives you pick between, not a
 * feature matrix — and it is why the cards are large enough to hold a real
 * sentence rather than sized down to fit a row.
 *
 * The availability caveat appears on every card and again as a sentence
 * underneath, on purpose: "we offer swimming" and "this branch has a pool"
 * are different claims, and only the first one is verified.
 */
export function Services({ locale }: { locale: Locale }) {
  const copy = getCopy(locale);

  return (
    <Section id="training" labelledBy="training-heading" className="bg-ink">
      <div className={`${CONTAINER} py-20 sm:py-28`}>
        <SectionHeading
          id="training-heading"
          index={copy.services.index}
          label={copy.services.label}
          title={copy.services.title}
          lede={copy.services.lede}
        />

        <Carousel
          locale={locale}
          label={copy.services.carouselLabel}
          className="mt-14"
        >
          {SERVICE_IDS.map((id, index) => {
            const service = copy.services.items[id];
            return (
              <li
                key={id}
                /* Percentages resolve against the track's content box, so the
                   card count per screen — and the peek that promises another
                   one — holds at every width without a breakpoint per size. */
                className="group relative flex w-[78%] flex-col border border-[color:var(--color-rule)] bg-graphite p-7 transition-colors duration-500 hover:border-[color:var(--color-rule-strong)] hover:bg-raised sm:w-[54%] sm:p-9 lg:w-[min(38%,26rem)] xl:w-[min(30%,27rem)]"
              >
                {/* The oversized ghosted numeral is the card's only ornament:
                    it gives the slide a focal point at a glance without adding
                    a photograph that would have to be sourced. */}
                <span
                  aria-hidden="true"
                  className="display pointer-events-none absolute end-5 top-3 text-[5.5rem] leading-none text-bone/[0.04] tabular-nums transition-colors duration-500 group-hover:text-signal/[0.07] sm:text-[7rem]"
                >
                  {localizeNumber(String(index + 1).padStart(2, "0"), locale)}
                </span>

                <span
                  aria-hidden="true"
                  className="tech-label relative text-signal tabular-nums"
                >
                  {localizeNumber(String(index + 1).padStart(2, "0"), locale)}
                </span>

                <h3 className="display relative mt-8 text-[clamp(1.75rem,3.4vw,2.5rem)] text-bone">
                  {service.name}
                </h3>

                <p className="relative mt-4 grow text-base leading-relaxed text-sage">
                  {service.description}
                </p>

                <p className="relative mt-8 inline-flex items-center gap-2 border-t border-[color:var(--color-rule)] pt-5 text-xs text-sage/80">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 bg-signal"
                  />
                  {copy.services.availabilityNote}
                </p>
              </li>
            );
          })}
        </Carousel>

        <div className="mt-10 flex flex-col gap-4 border-t border-[color:var(--color-rule)] pt-6 sm:flex-row sm:items-baseline sm:justify-between">
          <p className="max-w-[46ch] text-sm leading-relaxed text-sage">
            {copy.services.availabilityExplainer}
          </p>
          <a
            href="#branches"
            className="link-underline shrink-0 self-start font-mono text-xs tracking-[0.1em] text-signal uppercase rtl:font-sans rtl:text-sm rtl:tracking-normal rtl:normal-case"
          >
            {copy.directory.title}
          </a>
        </div>
      </div>
    </Section>
  );
}
