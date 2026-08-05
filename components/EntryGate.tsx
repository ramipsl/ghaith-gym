"use client";

import Image from "next/image";
import { useEffect, useId, useRef } from "react";

import { LOCALES, type Locale } from "@/content/locales";
import { ENTRY_COPY } from "@/content/site-copy";
import { useHydrated } from "@/lib/use-hydrated";
import { Wordmark } from "./Wordmark";

/**
 * The language selector that opens the site.
 *
 * This is a real choice, not a loading screen wearing a costume: an
 * Arabic-first bilingual site genuinely needs to ask, and asking takes about as
 * long as the three scene videos take to arrive. The download runs behind it,
 * so the wait is spent on something useful rather than on a progress bar.
 *
 * Which is also why there is no percentage anywhere here. A number would turn
 * a question into a queue, and invite the reader to watch it instead of
 * answering. If the videos are already in hand when they choose, the layer
 * simply goes; if not, the chosen button stays lit and a small spinner admits
 * that something is still happening.
 *
 * Honesty before hydration
 * ------------------------
 * The gate is server-rendered, so it is on screen well before React attaches
 * any handler to it. Measured against the live site, that gap ran to one or
 * two seconds and swallowed roughly one click in eight: the button looked
 * completely normal, absorbed the press, and did nothing, stranding the reader
 * on a door that would not open.
 *
 * So every control here is natively `disabled` until `useHydrated()` says its
 * handler exists. Native `disabled` rather than a class or a guard clause,
 * because it is the one mechanism that makes the button unclickable,
 * unfocusable and announced as unavailable all at once — a control that cannot
 * respond must not look, feel or read as though it can.
 */

export type EntryPhase = "choosing" | "preparing" | "failed";

export interface EntryGateProps {
  phase: EntryPhase;
  /** Set once a language has been chosen, including on a session revisit. */
  selected: Locale | null;
  /** Backdrop still — the hero poster, so the gate is already the film. */
  poster: string;
  /** True while fading out; the parent unmounts once the transition ends. */
  dismissing: boolean;
  onSelect: (locale: Locale) => void;
  onSkip: () => void;
  onRetry: () => void;
}

export function EntryGate({
  phase,
  selected,
  poster,
  dismissing,
  onSelect,
  onSkip,
  onRetry,
}: EntryGateProps) {
  const headingId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const hydrated = useHydrated();

  /*
   * Focus moves into the dialog and is trapped inside it. The page behind is
   * fully covered, so anything reachable back there would be reachable but
   * invisible — the classic way a modal strands a keyboard user.
   *
   * Gated on `hydrated`: before that every button is `disabled` and therefore
   * unfocusable, and putting focus on a control that cannot act is exactly the
   * dead end this whole change exists to remove.
   */
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !hydrated) return;

    const focusables = () =>
      [...root.querySelectorAll<HTMLElement>("button:not([disabled])")].filter(
        (el) => el.offsetParent !== null,
      );

    // Prefer the already-chosen language on a session revisit, so the reader
    // lands on the answer they already gave.
    const initial =
      root.querySelector<HTMLElement>("[data-entry-selected='true']") ??
      focusables()[0];
    /*
     * `preventScroll`, always. The gate is a fixed overlay covering the
     * viewport, so there is never anything to bring into view — but WebKit
     * still scrolls the *document* to satisfy the focus, and on a locale switch
     * (where the gate momentarily reopens while the new tree re-reports its
     * parked scenes) that dragged the reader from wherever they were back to
     * the top, defeating the language-switch scroll fix.
     */
    initial?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    root.addEventListener("keydown", onKeyDown);
    return () => root.removeEventListener("keydown", onKeyDown);
  }, [hydrated]);

  const waiting = phase === "preparing";
  const failed = phase === "failed";

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={ENTRY_COPY.dialogLabel}
      data-entry-gate="1"
      data-entry-phase={phase}
      data-entry-hydrated={hydrated ? "true" : "false"}
      aria-busy={!hydrated || waiting}
      /*
       * `position: fixed`, so it is never in flow: it cannot change
       * `scrollHeight`, cannot shift a pixel of the page underneath, and leaves
       * no gap when it goes. The fade is short on purpose — this is a door, not
       * a title sequence.
       */
      className={`entry-gate fixed inset-0 z-[9999] flex items-center justify-center transition-opacity duration-300 ${
        dismissing ? "opacity-0" : "opacity-100"
      }`}
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingInlineStart: "env(safe-area-inset-left)",
        paddingInlineEnd: "env(safe-area-inset-right)",
      }}
    >
      {/* The backdrop is the hero's own first frame, dimmed and blurred, so the
          gate reads as the beginning of the film rather than a screen in front
          of it. Decorative: the real poster is announced inside the scene. */}
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <Image
          src={poster}
          alt=""
          fill
          priority
          sizes="100vw"
          quality={60}
          className="h-full w-full scale-110 object-cover blur-lg"
        />
        {/* Dimmed enough for the panel to carry AA contrast, light enough that
            the corridor behind is still legible as the film you are entering. */}
        <div className="absolute inset-0 bg-ink/75" />
      </div>

      <div className="relative mx-5 w-full max-w-md">
        <div className="glass-panel flex flex-col items-center gap-7 rounded-[2rem] border border-[color:var(--color-rule-strong)] px-6 py-10 text-center sm:px-10">
          {/*
            The mark's box is reserved by an explicit aspect ratio rather than
            left to the image's own intrinsic sizing. Without it the panel was
            91px shorter until the PNG decoded and then grew — a 0.031 layout
            shift about 100ms in, which is exactly the kind of jump this page
            has been debugged for before. 1249×564 is the lockup's real crop.
          */}
          <div className="relative aspect-[1249/564] w-[min(58vw,200px)]">
            <Wordmark
              locale="ar"
              alt=""
              variant="transparent"
              sizes="200px"
              priority
              className="absolute inset-0 h-full w-full"
            />
          </div>

          {/* Both languages, both directions, neither subordinate. */}
          <div id={headingId} className="flex flex-col gap-1">
            <p lang="ar" dir="rtl" className="display text-2xl text-bone">
              {ENTRY_COPY.heading.ar}
            </p>
            <p
              lang="en"
              dir="ltr"
              className="tech-label text-[0.7rem] text-sage"
            >
              {ENTRY_COPY.heading.en}
            </p>
          </div>

          {/*
            `dir="ltr"` on the row regardless of anything else: these two are a
            fixed physical control, not running text. If they inherited a
            direction they would swap places the moment one was chosen, and the
            button you just pressed would be where the other one used to be.
          */}
          <div dir="ltr" className="grid w-full grid-cols-2 gap-3">
            {LOCALES.map((locale) => {
              const isSelected = selected === locale;
              return (
                <button
                  key={locale}
                  type="button"
                  lang={locale}
                  dir={locale === "ar" ? "rtl" : "ltr"}
                  data-entry-selected={isSelected ? "true" : "false"}
                  data-entry-locale={locale}
                  aria-busy={isSelected && waiting}
                  /*
                   * Native `disabled`, not a class or an early return in the
                   * handler: it is the only thing that makes the control
                   * unclickable, unfocusable and announced as unavailable at
                   * the same time. A guard inside `onClick` would still let the
                   * press land silently, which is the exact bug.
                   */
                  disabled={!hydrated}
                  onClick={() => onSelect(locale)}
                  className={`entry-gate__choice ${
                    isSelected ? "entry-gate__choice--active" : ""
                  }`}
                >
                  {ENTRY_COPY.language[locale]}
                </button>
              );
            })}
          </div>

          {/*
            A live region rather than a static line: on a session revisit the
            gate opens straight into "preparing", and the reason it is still
            here needs to be announced, not just drawn.
          */}
          <p
            role="status"
            aria-live="polite"
            className="flex min-h-5 items-center justify-center gap-2 text-xs text-sage"
          >
            {!hydrated ? (
              <>
                <span aria-hidden="true" className="entry-gate__spinner" />
                {/* Bilingual, because no language has been chosen yet — and
                    stated at all, because a disabled control owes the reader
                    a reason. */}
                <span dir="ltr" className="flex items-center gap-2">
                  <span lang="ar" dir="rtl">
                    {ENTRY_COPY.oneMoment.ar}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span lang="en">{ENTRY_COPY.oneMoment.en}</span>
                </span>
              </>
            ) : waiting ? (
              <>
                <span aria-hidden="true" className="entry-gate__spinner" />
                <span
                  lang={selected ?? "ar"}
                  dir={selected === "en" ? "ltr" : "rtl"}
                >
                  {ENTRY_COPY.preparing[selected ?? "ar"]}
                </span>
              </>
            ) : failed ? (
              <span
                lang={selected ?? "ar"}
                dir={selected === "en" ? "ltr" : "rtl"}
              >
                {ENTRY_COPY.failed[selected ?? "ar"]}
              </span>
            ) : null}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {failed ? (
              <button
                type="button"
                onClick={onRetry}
                className="btn btn-primary"
              >
                {ENTRY_COPY.retry[selected ?? "ar"]}
              </button>
            ) : null}

            {/* Offered from the first frame, never behind a timeout: someone on
                a bad connection should not have to wait to learn they can
                opt out. Bilingual until a language exists to speak. */}
            <button
              type="button"
              disabled={!hydrated}
              onClick={onSkip}
              data-entry-skip="1"
              className="entry-gate__skip text-xs text-sage underline-offset-4 transition-colors hover:text-bone hover:underline"
            >
              {selected ? (
                <span lang={selected} dir={selected === "en" ? "ltr" : "rtl"}>
                  {ENTRY_COPY.skip[selected]}
                </span>
              ) : (
                <span dir="ltr" className="flex items-center gap-2">
                  <span lang="ar" dir="rtl">
                    {ENTRY_COPY.skip.ar}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span lang="en">{ENTRY_COPY.skip.en}</span>
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
