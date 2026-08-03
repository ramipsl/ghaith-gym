"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { ensureScrollTrigger } from "@/lib/gsap";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

export interface SceneSources {
  /** H.264 MP4 — the primary source. Most reliable to seek in every browser. */
  mp4: string;
  /** VP9 WebM — fallback for browsers without H.264. */
  webm?: string;
}

export interface ScrollVideoSceneProps {
  id: string;
  /**
   * Poster still. Also the LCP candidate that sits under the video, and the
   * native `poster` attribute. It is the exact first frame of the encoded MP4,
   * so revealing an untouched video over it changes nothing on screen.
   */
  poster: string;
  posterAlt: string;
  desktop: SceneSources;
  /** Smaller derivative used on narrow screens and data-saver connections. */
  mobile: SceneSources;
  /**
   * Total scroll distance of the scene, in vh. One viewport of that is the
   * sticky stage itself, so 260 means roughly 160vh of actual scrubbing.
   */
  scrollLengthVh: number;
  /** Attach the video only when the scene approaches the viewport. */
  lazy?: boolean;
  /** Overlay content — chapters and rails read progress from CSS. */
  children: ReactNode;
  /** Rendered instead of the scrubbed video under `prefers-reduced-motion`. */
  reducedMotionFallback: ReactNode;
  className?: string;
}

/** One frame at 24fps — below this a seek is invisible but still costly. */
const FRAME = 1 / 24;

/**
 * A sticky scene whose video timeline is scrubbed by scroll position.
 *
 * How it works
 * ------------
 * The stage is held in place with plain CSS `position: sticky` rather than a
 * JS pin. Native stickiness cannot desynchronise from the scroll position, so
 * the scene can never trap the user, never shifts layout on refresh, and
 * behaves correctly when a mobile browser resizes the viewport.
 *
 * ScrollTrigger is used only to report a 0→1 progress value. That value is
 * written to one CSS custom property (`--p`) on the stage; every
 * `ScrollChapter` inside derives its own opacity and offset from it in pure
 * CSS, so no React state changes while scrolling.
 *
 * The same progress drives `video.currentTime`, but assignment is deferred to
 * a `requestAnimationFrame` loop and skipped when the delta is under one
 * frame — seeking on every scroll event overwhelms the decoder and produces
 * the stutter that makes these scenes feel broken.
 *
 * Because progress is a pure function of scroll position, scrolling backwards
 * reverses the scene exactly.
 *
 * Initialisation
 * --------------
 * The video is **never played**. It is paused for its whole lifetime and only
 * ever seeked. Until it has been explicitly parked on the frame that matches
 * the current scroll progress *and* the browser has actually presented that
 * frame, the element stays transparent and the poster is what the reader sees.
 * That gate is what stops a freshly-loaded scene from drifting forward on its
 * own and then snapping back when the reader finally arrives.
 */
export function ScrollVideoScene({
  id,
  poster,
  posterAlt,
  desktop,
  mobile,
  scrollLengthVh,
  lazy = true,
  children,
  reducedMotionFallback,
  className = "",
}: ScrollVideoSceneProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const reducedMotion = usePrefersReducedMotion();
  const [sources, setSources] = useState<SceneSources | null>(null);

  /**
   * Which source has been parked on its correct frame and painted.
   *
   * Stored as the source URL rather than a boolean so that changing sources
   * invalidates readiness on its own — there is no reset to forget, and a
   * settle callback left over from a previous source can only ever write a key
   * that no longer matches.
   */
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const activeKey = sources?.mp4 ?? null;
  const videoReady = activeKey !== null && readyKey === activeKey;

  // --- Choose a derivative and attach it -------------------------------------
  // Deliberately client-side: the right file depends on viewport width and the
  // connection, and attaching it late keeps it off the critical path.
  useEffect(() => {
    if (reducedMotion !== false) return;

    const pickSources = () => {
      const narrow = window.matchMedia("(max-width: 767px)").matches;
      const connection = (
        navigator as Navigator & { connection?: { saveData?: boolean } }
      ).connection;
      return narrow || connection?.saveData === true ? mobile : desktop;
    };

    const node = sectionRef.current;
    if (!node) return;

    // The eager scene uses the same observer with a margin wide enough that it
    // fires on the first callback. Going through the observer in both cases
    // keeps the state update out of the effect body.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSources(pickSources());
          observer.disconnect();
        }
      },
      { rootMargin: lazy ? "150% 0px" : "400% 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [desktop, mobile, lazy, reducedMotion]);

  // Re-run load() whenever the <source> list appears.
  useEffect(() => {
    if (!sources) return;
    videoRef.current?.load();
  }, [sources]);

  // --- Scrub -----------------------------------------------------------------
  useEffect(() => {
    if (reducedMotion !== false) return;

    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;

    const ScrollTrigger = ensureScrollTrigger();
    const video = videoRef.current;
    const sourceKey = sources?.mp4 ?? null;

    let rafId = 0;
    let settleRaf = 0;
    let frameHandle = 0;
    let targetTime = 0;
    let lastApplied = -1;
    let visible = true;
    let duration = 0;
    let cancelled = false;
    let initialised = false;

    const readDuration = () => {
      if (video && Number.isFinite(video.duration) && video.duration > 0) {
        duration = video.duration;
      }
    };

    /** Never seek to the exact end: some decoders stall on the final frame. */
    const clampTime = (time: number) =>
      Math.min(Math.max(time, 0), Math.max(duration - 0.05, 0));

    const tick = () => {
      rafId = 0;
      if (!video || !visible || duration === 0 || video.readyState < 1) return;
      if (Math.abs(targetTime - lastApplied) < FRAME) return;

      const clamped = clampTime(targetTime);
      video.currentTime = clamped;
      lastApplied = clamped;
    };

    const requestTick = () => {
      if (rafId === 0) rafId = requestAnimationFrame(tick);
    };

    const applyProgress = (progress: number) => {
      stage.style.setProperty("--p", progress.toFixed(4));
      if (duration === 0) readDuration();
      targetTime = progress * duration;
      requestTick();
    };

    const trigger = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      invalidateOnRefresh: true,
      onUpdate: (self) => applyProgress(self.progress),
    });

    // Deep links and restored scroll positions land mid-scene without ever
    // firing an update, so seed the chapters from the current position.
    applyProgress(trigger.progress);

    // Don't touch the decoder while the scene is off screen.
    const visibility = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
      },
      { rootMargin: "50% 0px" },
    );
    visibility.observe(section);

    // --- Initial parking -----------------------------------------------------
    // Reveal the video only once the browser has presented the frame we asked
    // for. Idempotent, because more than one readiness signal can arrive.
    const settle = () => {
      if (cancelled || sourceKey === null) return;
      setReadyKey(sourceKey);
    };

    const whenDecoded = () => {
      if (cancelled) return;
      // HAVE_CURRENT_DATA means the frame at `currentTime` is decoded; one
      // animation frame later the compositor has drawn it.
      settleRaf = requestAnimationFrame(settle);
    };

    const awaitPaintedFrame = () => {
      if (cancelled || !video) return;

      // rVFC carries the strongest guarantee — the frame actually reached the
      // compositor — but it only fires when a *new* frame is presented, and a
      // seek on a paused element has usually presented ours already by the
      // time `seeked` runs. Relying on it alone leaves the poster up forever
      // on a restored mid-scene position. So it races the readyState path
      // instead, and `settle` is idempotent: whichever signal is sound first
      // wins, and neither can hang.
      if (typeof video.requestVideoFrameCallback === "function") {
        frameHandle = video.requestVideoFrameCallback(() => {
          frameHandle = 0;
          settle();
        });
      }

      if (video.readyState >= 2) whenDecoded();
      else video.addEventListener("canplay", whenDecoded, { once: true });
    };

    const onSeeked = () => awaitPaintedFrame();

    const parkOnCurrentProgress = () => {
      if (cancelled || !video || initialised) return;

      // Requirement one: this element is never played, only parked.
      video.pause();

      readDuration();
      if (duration === 0) return;
      initialised = true;

      const target = clampTime(trigger.progress * duration);
      targetTime = target;
      lastApplied = target;

      if (Math.abs(video.currentTime - target) < 1e-3) {
        // Already exactly there — no `seeked` will ever fire for this.
        awaitPaintedFrame();
        return;
      }

      video.addEventListener("seeked", onSeeked, { once: true });
      video.currentTime = target;
    };

    const onMeta = () => {
      readDuration();
      ScrollTrigger.refresh();
      parkOnCurrentProgress();
    };

    video?.addEventListener("loadedmetadata", onMeta);
    // Metadata may already be in hand when this effect re-runs after the
    // sources change, in which case no further event is coming.
    if (video && video.readyState >= 1) onMeta();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (settleRaf) cancelAnimationFrame(settleRaf);
      if (frameHandle && video?.cancelVideoFrameCallback) {
        video.cancelVideoFrameCallback(frameHandle);
      }
      visibility.disconnect();
      video?.removeEventListener("loadedmetadata", onMeta);
      video?.removeEventListener("seeked", onSeeked);
      video?.removeEventListener("canplay", whenDecoded);
      trigger.kill();
    };
  }, [reducedMotion, sources]);

  // --- Reduced motion --------------------------------------------------------
  // A strong poster plus the same copy as ordinary static content. The scene
  // is never pinned and nothing is scrubbed.
  if (reducedMotion) {
    return (
      <section id={id} className={`relative ${className}`}>
        {reducedMotionFallback}
      </section>
    );
  }

  return (
    <section
      id={id}
      ref={sectionRef}
      className={`relative ${className}`}
      style={{ height: `${scrollLengthVh}vh` }}
    >
      <div
        ref={stageRef}
        className="scene-stage grain sticky top-0 h-svh w-full overflow-hidden bg-ink"
      >
        {/* A real <img>, so the LCP candidate is an optimised still, not video. */}
        <Image
          src={poster}
          alt={posterAlt}
          fill
          priority={!lazy}
          loading={lazy ? "lazy" : undefined}
          sizes="100vw"
          quality={70}
          className="absolute inset-0 h-full w-full object-cover"
        />

        <video
          ref={videoRef}
          className="scene-video absolute inset-0 h-full w-full object-cover"
          data-ready={videoReady ? "true" : "false"}
          poster={poster}
          muted
          playsInline
          // "metadata" rather than "none": the element is driven entirely by
          // seeking, so it needs `loadedmetadata` to fire in order to park on
          // its first frame at all. Laziness still comes from attaching the
          // sources only when the scene approaches the viewport.
          preload={lazy ? "metadata" : "auto"}
          disablePictureInPicture
          // Decorative: every message in this scene also exists as real text.
          aria-hidden="true"
          tabIndex={-1}
        >
          {sources ? (
            <>
              <source src={sources.mp4} type="video/mp4" />
              {sources.webm ? (
                <source src={sources.webm} type="video/webm" />
              ) : null}
            </>
          ) : null}
        </video>

        {/* Legibility scrim, sized so overlaid type always clears AA contrast. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/40"
        />

        {children}
      </div>
    </section>
  );
}
