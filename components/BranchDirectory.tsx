"use client";

import { useMemo, useState } from "react";

import {
  branches,
  filterBranches,
  formatCoordinates,
  type BranchFilter,
} from "@/content/branches";
import { contact } from "@/content/contact";
import { localizeNumber, type Locale } from "@/content/locales";
import { fill, getCopy } from "@/content/site-copy";
import { Carousel } from "./Carousel";
import { CONTAINER, Section, SectionHeading } from "./SectionShell";

const FILTERS: BranchFilter[] = ["all", "mixed", "women"];

/**
 * The branch directory, as a carousel.
 *
 * Deliberately not a map embed: an API key belongs to the client, not to a
 * proposal, and the gym's own Maps links are more useful anyway. Each card
 * states how well-sourced it is — an official Google listing or just a dropped
 * pin — because that difference matters to someone deciding whether to drive
 * across Baghdad.
 *
 * Every card also offers "confirm hours", since no opening hours on this site
 * have been verified and pretending otherwise would be the one mistake a gym
 * directory cannot afford.
 *
 * As a track rather than a grid, each branch gets the room to be a
 * destination: the name and area are large enough to scan from across the
 * room, and the sourcing, rating, phone and coordinates sit underneath in the
 * quieter register they belong in.
 */
export function BranchDirectory({ locale }: { locale: Locale }) {
  const copy = getCopy(locale);
  const [filter, setFilter] = useState<BranchFilter>("all");

  const visible = useMemo(() => filterBranches(branches, filter), [filter]);

  return (
    <Section id="branches" labelledBy="branches-heading" className="bg-ink">
      <div className={`${CONTAINER} py-20 sm:py-28`}>
        <SectionHeading
          id="branches-heading"
          index={copy.directory.index}
          label={copy.directory.label}
          title={copy.directory.title}
          lede={copy.directory.lede}
        />

        <div className="mt-12 flex flex-wrap items-center gap-3">
          <span id="branch-filter-label" className="tech-label me-2">
            {copy.directory.filterLabel}
          </span>

          <div
            role="group"
            aria-labelledby="branch-filter-label"
            className="flex flex-wrap gap-2"
          >
            {FILTERS.map((value) => (
              <button
                key={value}
                type="button"
                className="chip"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {copy.directory.filters[value]}
              </button>
            ))}
          </div>
        </div>

        {/* Announces the new count when the filter changes. */}
        <p aria-live="polite" className="mt-4 text-sm text-sage">
          {copy.directory.resultsLabel}:{" "}
          <span className="text-bone tabular-nums">
            {localizeNumber(String(visible.length), locale)}
          </span>
        </p>

        {visible.length === 0 ? (
          <p className="mt-10 text-lg text-sage">{copy.directory.emptyState}</p>
        ) : (
          /*
           * `key` on the filter is what returns the track to its first card.
           * Remounting is not a shortcut here — it is the only way to be sure
           * the scroll position is the start rather than wherever the previous,
           * longer list happened to leave it. Without it a filter that shortens
           * the list leaves the track parked past its own end.
           */
          <Carousel
            key={filter}
            locale={locale}
            label={copy.directory.carouselLabel}
            className="mt-8"
          >
            {visible.map((branch) => {
              const isWomen = branch.category === "women";
              const isListed = branch.listing === "google-listing";

              return (
                <li
                  key={branch.id}
                  /* Width — and the next-card preview it produces — lives in
                     `.branch-card`; see the note beside it in globals.css. */
                  className="branch-card flex flex-col border border-[color:var(--color-rule)] bg-graphite p-7 transition-colors duration-500 hover:border-[color:var(--color-rule-strong)] hover:bg-raised sm:p-8"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={[
                        "inline-flex items-center gap-2 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] uppercase rtl:font-sans rtl:text-xs rtl:tracking-normal rtl:normal-case",
                        isWomen
                          ? "bg-signal text-ink"
                          : "border border-[color:var(--color-rule-strong)] text-sage",
                      ].join(" ")}
                    >
                      {copy.directory.category[branch.category]}
                    </span>

                    <span className="inline-flex items-center gap-2 px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-sage uppercase rtl:font-sans rtl:text-xs rtl:tracking-normal rtl:normal-case">
                      <span
                        aria-hidden="true"
                        className={[
                          "h-1.5 w-1.5 shrink-0",
                          isListed
                            ? "bg-signal"
                            : "border border-[color:var(--color-sage)]",
                        ].join(" ")}
                      />
                      {copy.directory.listing[branch.listing]}
                    </span>
                  </div>

                  {/* The scannable pair: name, then area. Everything below
                      this rule is the quieter supporting detail. */}
                  <h3 className="display mt-6 text-[clamp(2rem,3.4vw,2.75rem)] text-bone">
                    {branch.name[locale]}
                  </h3>
                  <p className="mt-2 text-lg text-sage">
                    {branch.area[locale]}
                  </p>

                  <div className="mt-6 border-t border-[color:var(--color-rule)] pt-5">
                    {branch.note ? (
                      <p className="text-sm leading-relaxed text-sage/90">
                        {branch.note[locale]}
                      </p>
                    ) : null}

                    {branch.rating ? (
                      <p className="mt-4 text-sm text-sage">
                        <span className="text-bone tabular-nums">
                          {localizeNumber(
                            branch.rating.value.toFixed(1),
                            locale,
                          )}
                        </span>
                        <span aria-hidden="true"> / </span>
                        <span className="sr-only">
                          {" "}
                          {copy.directory.ratingPrefix}{" "}
                        </span>
                        <span className="tabular-nums">
                          {localizeNumber("5", locale)}
                        </span>
                        {" · "}
                        <span className="tabular-nums">
                          {localizeNumber(String(branch.rating.count), locale)}
                        </span>{" "}
                        {copy.directory.ratingSuffix}
                        <br />
                        <span className="text-xs text-sage/70">
                          {copy.directory.ratingSnapshot}{" "}
                          <time dateTime={branch.rating.observedOn}>
                            {localizeNumber(branch.rating.observedOn, locale)}
                          </time>
                        </span>
                      </p>
                    ) : null}

                    {branch.phone ? (
                      <p className="mt-4 text-sm">
                        <span className="tech-label">
                          {copy.directory.phoneLabel}
                        </span>
                        <br />
                        <a
                          href={branch.phone.href}
                          dir="ltr"
                          className="link-underline mt-1 inline-block font-mono text-bone"
                        >
                          {branch.phone.display}
                        </a>
                      </p>
                    ) : null}

                    <p className="tech-label mt-5" dir="ltr">
                      {formatCoordinates(branch)}
                    </p>
                  </div>

                  <div className="mt-8 flex grow flex-col justify-end gap-3">
                    <a
                      href={branch.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={fill(copy.directory.openInMapsAria, {
                        branch: branch.name[locale],
                      })}
                      className="btn btn-primary w-full"
                    >
                      {copy.directory.openInMaps}
                    </a>
                    <a
                      href={contact.phone.href}
                      aria-label={fill(copy.directory.confirmHoursAria, {
                        branch: branch.name[locale],
                      })}
                      className="btn btn-ghost w-full"
                    >
                      {copy.directory.confirmHours}
                    </a>
                  </div>
                </li>
              );
            })}
          </Carousel>
        )}

        <div className="mt-10 space-y-3 border-t border-[color:var(--color-rule)] pt-6">
          <p className="max-w-[70ch] text-sm leading-relaxed text-sage">
            {copy.directory.scopeNote}
          </p>
          <p className="max-w-[70ch] text-sm leading-relaxed text-sage">
            {copy.directory.footnote}
          </p>
        </div>
      </div>
    </Section>
  );
}
