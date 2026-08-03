"use client";

import {
  Children,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { localizeNumber, type Locale } from "@/content/locales";
import { getCopy } from "@/content/site-copy";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

export interface CarouselProps {
  locale: Locale;
  /** Names the carousel as a whole, e.g. "Training tracks". */
  label: string;
  /** One <li> per card. The caller owns the card design and its width. */
  children: ReactNode;
  /** Extra classes for the scroll track (card widths live on the cards). */
  trackClassName?: string;
  className?: string;
}

/**
 * The shared carousel foundation for Training and Branches.
 *
 * Movement is native overflow scrolling with CSS scroll-snap — not a JS
 * animation loop. Touch swiping, trackpad panning, keyboard arrows inside the
 * track and the momentum/rubber-banding of the platform all come for free and
 * feel native, because they *are* native. The buttons only ever ask the
 * browser to scroll; nothing here owns a scroll position of its own.
 *
 * Direction
 * ---------
 * Nothing below reads `scrollLeft`, and that is deliberate. Its origin and
 * sign under `direction: rtl` differ across engines and engine versions, and
 * carousels that depend on it are exactly the ones that break in Arabic. Every
 * measurement here is instead taken from `getBoundingClientRect()` and
 * expressed in *logical* terms — leading edge, trailing edge — resolved from
 * the computed direction. Every movement is a *relative* `scrollBy`, which is
 * well-defined in both directions regardless of where the engine puts its
 * scroll origin.
 *
 * The upshot: in English the track starts at the left and "next" moves content
 * leftwards; in Arabic it starts at the right and "next" moves content
 * rightwards. Both are the same code path, and both are the direction the
 * reader is already reading in.
 *
 * Deliberately not implemented
 * ----------------------------
 * - No autoplay, and no infinite loop: the DOM order is the reading order, so
 *   screen readers and the tab key traverse the cards exactly once, in order.
 * - No mouse drag-to-scroll. Cards carry real links (maps, phone), and a drag
 *   handler that has to guess whether a mouseup was a click or the end of a
 *   drag will eventually guess wrong on one of them. Wheel, trackpad, touch,
 *   keyboard and the buttons are all covered without that risk.
 * - No wheel hijacking: a vertical wheel over the track scrolls the page, as
 *   it should. Horizontal movement stays inside the track.
 */
export function Carousel({
  locale,
  label,
  children,
  trackClassName = "",
  className = "",
}: CarouselProps) {
  const copy = getCopy(locale);
  const reducedMotion = usePrefersReducedMotion();
  const trackRef = useRef<HTMLUListElement>(null);
  const labelId = useId();

  /**
   * How many cards there are, known at render time on both the server and the
   * client — not measured from the DOM.
   *
   * This is what keeps the control row out of the layout-shift business. It
   * used to be derived from a measured `state.count` that started at 0, so the
   * server HTML and the first client paint contained no controls at all, and
   * the row was inserted only once a post-mount effect had measured the track.
   * That inserted 80px into the middle of the page for each carousel — 160px
   * in total — a fraction of a second after load, sliding everything below it
   * downwards. To a reader already scrolling, content moving down under them
   * reads exactly like the page jumping back up.
   */
  const cardCount = Children.count(children);

  const [state, setState] = useState({
    index: 0,
    count: cardCount,
    atStart: true,
    /* With more than one card the track always overflows at these card widths,
       so `Next` starts live rather than spending the first frame disabled. The
       first `sync()` corrects it from the real geometry either way. */
    atEnd: cardCount <= 1,
  });

  /**
   * Reads the track's logical geometry.
   *
   * `lead`/`trail` are the inline-start and inline-end edges: left/right in
   * English, right/left in Arabic. Once positions are expressed this way the
   * rest of the component never has to think about direction again.
   */
  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return null;

    const rtl = getComputedStyle(track).direction === "rtl";
    const cards = [...track.children] as HTMLElement[];
    if (cards.length === 0) return null;

    const trackRect = track.getBoundingClientRect();
    const lead = (rect: DOMRect) => (rtl ? -rect.right : rect.left);
    const trail = (rect: DOMRect) => (rtl ? -rect.left : rect.right);

    // Scroll padding keeps a snapped card off the container's very edge, so
    // the "is the first card home?" test has to account for it.
    const padding = parseFloat(
      getComputedStyle(track)[rtl ? "paddingRight" : "paddingLeft"],
    );
    const trackLead = lead(trackRect) + padding;
    const trackTrail = trail(trackRect);

    const rects = cards.map((card) => card.getBoundingClientRect());

    // The active card is whichever one's leading edge sits closest to the
    // track's own leading edge — true for one visible card or for four.
    let index = 0;
    let best = Infinity;
    rects.forEach((rect, i) => {
      const distance = Math.abs(lead(rect) - trackLead);
      if (distance < best) {
        best = distance;
        index = i;
      }
    });

    // A one-pixel tolerance: sub-pixel layout must not leave a button live
    // when there is nothing left to scroll to.
    return {
      index,
      count: cards.length,
      atStart: lead(rects[0]) >= trackLead - 1,
      atEnd: trail(rects[rects.length - 1]) <= trackTrail + 1,
    };
  }, []);

  const sync = useCallback(() => {
    const next = measure();
    if (!next) return;
    setState((prev) =>
      prev.index === next.index &&
      prev.count === next.count &&
      prev.atStart === next.atStart &&
      prev.atEnd === next.atEnd
        ? prev
        : next,
    );
  }, [measure]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    sync();

    // `scroll` covers every way the track can move — swipe, trackpad, arrow
    // keys, snap settle, and our own buttons — so state stays true to the DOM
    // rather than to what we last asked for.
    track.addEventListener("scroll", sync, { passive: true });

    // Card count and card widths both change under us: the Branches track is
    // re-filtered, and every track re-lays-out at a breakpoint.
    const observer = new ResizeObserver(sync);
    observer.observe(track);
    [...track.children].forEach((card) => observer.observe(card));

    return () => {
      track.removeEventListener("scroll", sync);
      observer.disconnect();
    };
    // `children` is in the deps so a re-filtered track re-observes its cards.
  }, [sync, children]);

  /** Brings the card `step` places from the active one to the leading edge. */
  const move = useCallback(
    (step: number) => {
      const track = trackRef.current;
      if (!track) return;

      const geometry = measure();
      if (!geometry) return;

      const cards = [...track.children] as HTMLElement[];
      const target =
        cards[Math.min(Math.max(geometry.index + step, 0), cards.length - 1)];
      if (!target) return;

      const rtl = getComputedStyle(track).direction === "rtl";
      const padding = parseFloat(
        getComputedStyle(track)[rtl ? "paddingRight" : "paddingLeft"],
      );
      const trackRect = track.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();

      // A *physical* delta for a *relative* scroll: unambiguous in both
      // directions, and the browser clamps it at the ends for us.
      const delta = rtl
        ? targetRect.right - (trackRect.right - padding)
        : targetRect.left - (trackRect.left + padding);

      track.scrollBy({
        left: delta,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    },
    [measure, reducedMotion],
  );

  /*
   * Whether the control row exists at all depends *only* on the card count,
   * which both renders agree on. A single card still gets no controls — it
   * cannot be scrolled anywhere, and offering to move it would be a lie — but
   * that is now decided from the children, so the server emits the same markup
   * the client keeps, and the row never appears or disappears under a reader.
   *
   * Whether the buttons are *usable* stays measured: `atStart`/`atEnd` come
   * from the real geometry and only ever change `aria-disabled`, which costs
   * no layout.
   */
  const showControls = cardCount > 1;

  const button = (direction: -1 | 1, disabled: boolean) => (
    <button
      type="button"
      /* `aria-disabled` rather than `disabled`: a real disabled attribute
         drops focus to <body> the moment you reach the last card with the
         keyboard, which is precisely when you still need somewhere to go. */
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) move(direction);
      }}
      className="carousel-control"
    >
      <span className="sr-only">
        {direction === -1
          ? copy.common.carouselPrevious
          : copy.common.carouselNext}
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
        /* Mirrors with the document, so the arrow always points the way the
           content will actually travel. */
        className="h-4 w-4 rtl:-scale-x-100"
      >
        {direction === -1 ? (
          <path d="M12.5 4L6.5 10l6 6" />
        ) : (
          <path d="M7.5 4l6 6-6 6" />
        )}
      </svg>
    </button>
  );

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-labelledby={labelId}
      className={className}
    >
      <span id={labelId} className="sr-only">
        {label}
      </span>

      {/*
        The bleed.

        Only the *track* runs edge to edge — the controls below stay on the
        page's text column, where every other section's content starts. These
        negative margins cancel `CONTAINER`'s padding exactly, and
        `.carousel-track` adds the same values back as its own inline padding,
        so a snapped card lands on the text column while the track itself can
        still carry a card off the edge. Nothing ends up wider than the
        container's own box, which is what keeps the page free of horizontal
        overflow.
      */}
      <div className="-mx-5 sm:-mx-8 lg:-mx-14">
        <ul
          ref={trackRef}
          /* Focusable so the arrow keys can scroll it — a scrollable region
             that only a mouse can reach is a keyboard trap in reverse. */
          tabIndex={0}
          aria-label={copy.common.carouselTrack}
          className={`carousel-track ${trackClassName}`}
        >
          {children}
        </ul>
      </div>

      {showControls ? (
        <div className="mt-8 flex items-center gap-4">
          <div className="flex items-center gap-2">
            {button(-1, state.atStart)}
            {button(1, state.atEnd)}
          </div>

          {/* The rail and the counter say the same thing twice, visually and
              numerically. Both are decorative: a screen reader gets position
              from the list itself, and announcing it on every scroll frame
              would be noise. */}
          <div aria-hidden="true" className="flex flex-1 items-center gap-4">
            <div className="carousel-rail">
              <span
                className="carousel-rail__fill"
                style={{
                  // Inline because it is a live value, not a design token.
                  inlineSize: `${((state.index + 1) / Math.max(state.count, 1)) * 100}%`,
                }}
              />
            </div>
            <p className="tech-label shrink-0 tabular-nums">
              {localizeNumber(String(state.index + 1).padStart(2, "0"), locale)}
              <span className="px-1 text-sage/50">/</span>
              {localizeNumber(String(state.count).padStart(2, "0"), locale)}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
