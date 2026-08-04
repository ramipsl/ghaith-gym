import type { Locale } from "@/content/locales";
import { scenes } from "@/content/scenes";
import { DISCIPLINE_CHAPTER_IDS, getCopy } from "@/content/site-copy";
import { ReducedMotionPoster } from "./scroll/ReducedMotionPoster";
import { ScrollChapter } from "./scroll/ScrollChapter";
import { ScrollProgressRail } from "./scroll/ScrollProgressRail";
import { ScrollVideoScene } from "./scroll/ScrollVideoScene";
import { CONTAINER } from "./SectionShell";

/**
 * Scene 02 — effort, in three chapters.
 *
 * The footage is one continuous move rather than a montage of disciplines,
 * because hard cuts scrub badly: dragging the scrollbar through a cut reads
 * as a glitch, not as editing. The variety the brief asks for is carried by
 * the chapters and by the services grid above, which is also the honest place
 * for it — a generated clip is not evidence that a given branch has a pool.
 */
export function DisciplineScene({ locale }: { locale: Locale }) {
  const copy = getCopy(locale);
  const media = scenes.disciplines;

  const chapters = DISCIPLINE_CHAPTER_IDS.map(
    (id) => copy.disciplines.chapters[id],
  );

  const availability = (
    <p className="inline-flex items-center gap-2 border border-[color:var(--color-rule-strong)] bg-ink/70 px-3 py-2 font-mono text-[11px] tracking-[0.12em] text-bone uppercase backdrop-blur-sm rtl:font-sans rtl:text-xs rtl:tracking-normal rtl:normal-case">
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 bg-signal" />
      {copy.disciplines.availabilityOverlay}
    </p>
  );

  return (
    <ScrollVideoScene
      id="disciplines"
      sceneKey="disciplines"
      preparingLabel={copy.common.preparingVideo}
      poster={media.poster}
      posterAlt={copy.disciplines.posterAlt}
      scrollLengthVh={280}
      reducedMotionFallback={
        <ReducedMotionPoster
          poster={media.poster}
          posterAlt={copy.disciplines.posterAlt}
        >
          <div className={`${CONTAINER} py-20 sm:py-28`}>
            <span className="tech-label text-signal">
              {copy.disciplines.index}
            </span>
            <h2 className="display mt-5 text-[clamp(2.25rem,6vw,4.5rem)] text-bone">
              {copy.disciplines.title}
            </h2>
            <p className="mt-6 max-w-[54ch] text-lg text-sage">
              {copy.disciplines.lede}
            </p>
            <ol className="mt-12 grid gap-8 sm:grid-cols-3">
              {chapters.map((chapter) => (
                <li key={chapter.title}>
                  <h3 className="display text-2xl text-signal">
                    {chapter.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-bone/85">
                    {chapter.body}
                  </p>
                </li>
              ))}
            </ol>
            <div className="mt-10">{availability}</div>
          </div>
        </ReducedMotionPoster>
      }
    >
      <div
        className={`${CONTAINER} relative flex h-full flex-col justify-center py-24`}
      >
        <h2 id="disciplines-heading" className="sr-only">
          {copy.disciplines.title}
        </h2>

        {/* Negative start: the intro must already be drawn when the scene
            first pins, not one scroll notch later. */}
        <ScrollChapter
          start={-0.05}
          end={0.22}
          fade={0.06}
          className="max-w-[52ch]"
        >
          <span className="tech-label text-signal">
            {copy.disciplines.index}
          </span>
          <p
            aria-hidden="true"
            className="display mt-5 text-[clamp(2rem,5.5vw,4rem)] text-bone"
          >
            {copy.disciplines.title}
          </p>
          <p className="mt-5 text-lg leading-relaxed text-bone/85">
            {copy.disciplines.lede}
          </p>
        </ScrollChapter>

        {DISCIPLINE_CHAPTER_IDS.map((id, index) => {
          const chapter = copy.disciplines.chapters[id];
          const start = 0.3 + index * 0.22;
          return (
            <ScrollChapter
              key={id}
              start={start}
              end={start + 0.17}
              fade={0.05}
              className="absolute inset-x-5 top-1/2 -translate-y-1/2 sm:inset-x-8 lg:inset-x-14"
            >
              <div className="max-w-[46ch]">
                <span className="tech-label text-signal tabular-nums">
                  {String(index + 1).padStart(2, "0")} / 03
                </span>
                <h3 className="display mt-4 text-[clamp(2.5rem,7vw,5rem)] text-bone">
                  {chapter.title}
                </h3>
                <p className="mt-5 text-lg leading-relaxed text-bone/85">
                  {chapter.body}
                </p>
              </div>
            </ScrollChapter>
          );
        })}

        <div className="absolute bottom-10 start-5 sm:start-8 lg:start-14">
          {availability}
        </div>

        <div className="pointer-events-none absolute bottom-24 end-14 hidden h-40 lg:flex">
          <ScrollProgressRail
            label={copy.disciplines.sceneLabel}
            stops={DISCIPLINE_CHAPTER_IDS.map((id, index) => ({
              at: 0.3 + index * 0.22,
              label: copy.disciplines.chapters[id].title,
            }))}
          />
        </div>

        <span
          aria-hidden="true"
          className="tech-label absolute top-10 end-14 hidden lg:block"
        >
          {copy.disciplines.sceneLabel}
        </span>
      </div>
    </ScrollVideoScene>
  );
}
