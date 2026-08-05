"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import type { Locale } from "@/content/locales";
import { scenes } from "@/content/scenes";
import { EntryGate, type EntryPhase } from "../EntryGate";
import {
  SCENE_KEYS,
  areAllDownloaded,
  chooseLocale,
  consumeFocusHandoff,
  hasEnteredThisDocument,
  markEntered,
  objectUrlFor,
  preloadAll,
  readEntryState,
  readServerEntryState,
  skipVideos,
  subscribeToEntry,
  subscribeToPreload,
  type SceneKey,
} from "@/lib/scene-preload";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/**
 * Owns the scene videos, and the door in front of them.
 *
 * All three videos are downloaded before anyone gets in — a total of 2.74MB —
 * and the wait is spent on the language selector, which an Arabic-first
 * bilingual site has to show anyway. By the time most readers have read two
 * words and pressed a button, the files are already resident, and the gate
 * simply fades. Nobody is shown a percentage, and nobody meets a half-loaded
 * scene later on.
 *
 * The blob cache and the session record both live outside React — at module
 * scope in `lib/scene-preload`, and in `sessionStorage` — which is what lets
 * this component be remounted by a locale change without re-downloading
 * anything or asking the question twice.
 */

interface SceneMediaValue {
  /** Object URL for a scene, or null when video is off for this session. */
  urlFor: (scene: SceneKey) => string | null;
  /** The reader chose to enter without video — posters only, all session. */
  videoDisabled: boolean;
  /** A scene reports that it has parked on its correct frame. */
  reportReady: (scene: SceneKey, ready: boolean) => void;
}

const SceneMediaContext = createContext<SceneMediaValue | null>(null);

export function useSceneMedia(): SceneMediaValue | null {
  return useContext(SceneMediaContext);
}

/** Matches the gate's CSS transition; the node is unmounted after it. */
const FADE_MS = 320;

export function SceneMediaProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const router = useRouter();
  const pathname = usePathname();

  /*
   * Both of these are external stores rather than effect-assigned state: the
   * server has no answer for either, and this is the pattern that lets the
   * client answer on its very first commit without a hydration mismatch.
   */
  const entry = useSyncExternalStore(
    subscribeToEntry,
    readEntryState,
    readServerEntryState,
  );
  const downloaded = useSyncExternalStore(
    subscribeToPreload,
    areAllDownloaded,
    () => false,
  );

  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [parked, setParked] = useState<Set<SceneKey>>(new Set());

  const reportReady = useCallback((scene: SceneKey, ready: boolean) => {
    setParked((prev) => {
      if (prev.has(scene) === ready) return prev;
      const next = new Set(prev);
      if (ready) next.add(scene);
      else next.delete(scene);
      return next;
    });
  }, []);

  const wantsVideo = reducedMotion === false && !entry.skipped;

  // --- Download, starting immediately behind the gate -----------------------
  useEffect(() => {
    if (!wantsVideo) return;
    let cancelled = false;

    preloadAll().done.catch(() => {
      // An abort is the reader opting out or leaving, not a failure to report.
      if (!cancelled && !readEntryState().skipped) setFailed(true);
    });

    return () => {
      cancelled = true;
    };
  }, [wantsVideo, attempt]);

  /*
   * Ready means every file is resident *and* every scene has parked on its
   * correct frame. Downloading is not the same as being able to paint, and the
   * second is what the reader actually sees.
   */
  const allParked = SCENE_KEYS.every((key) => parked.has(key));
  /*
   * `hasEnteredThisDocument()` is what keeps a locale switch from flashing the
   * gate back open. Switching language remounts this provider, which empties
   * `parked` — but the blobs are still in memory and the scenes re-park within
   * a frame or two, so re-gating would be theatre. Worse than theatre: the
   * reopened gate took focus, `html:focus-within` turned on smooth scrolling,
   * and ScrollTrigger's measure-and-restore refresh then animated instead of
   * jumping and dropped the reader at the top of the page.
   *
   * It is document-scoped, so a real reload — where the blobs genuinely are
   * gone — still shows the gate while they rebuild.
   */
  const videosReady = (downloaded && allParked) || hasEnteredThisDocument();

  /*
   * The gate is open while a language is still unchosen, or while video is
   * still wanted and not yet ready. The second clause is what covers a
   * mid-session reload: `sessionStorage` remembers the language, but the blob
   * cache died with the document, so the gate returns briefly — with that
   * language already selected — rather than letting anyone scrub over the
   * network.
   */
  const gateOpen = !entry.chosen || (wantsVideo && !videosReady);

  // Start closed if the gate was never needed, so a locale switch — which
  // remounts this component — cannot flash a fade-out of a door nobody opened.
  const [closed, setClosed] = useState(() => !gateOpen);

  useEffect(() => {
    if (gateOpen || closed) return;
    // Record the crossing before the fade, so a locale switch that remounts
    // mid-fade still knows the reader is already inside.
    markEntered();
    // Asynchronous by construction: the unmount happens after the fade, and
    // this is the timer that ends it even where no transition event fires.
    const timer = window.setTimeout(() => setClosed(true), FADE_MS);
    return () => window.clearTimeout(timer);
  }, [gateOpen, closed]);

  useScrollLock(gateOpen && !closed);

  /*
   * Hand focus to the page once the gate is gone. Focus was inside the dialog,
   * and letting it fall back to <body> would drop a keyboard reader at the very
   * start of the tab order with no sense of where the door went. `#main` is
   * already `tabIndex={-1}` for the skip link, so it can receive focus without
   * joining the tab order itself.
   *
   * Only when a gate was actually dismissed, which is what `consumeFocusHandoff`
   * answers. Switching language from the header remounts this provider with the
   * door already shut, and focusing `#main` there is not merely pointless —
   * `html:focus-within` turns on `scroll-behavior: smooth`, which makes
   * ScrollTrigger's refresh (it zeroes the scroll to measure, then restores it)
   * *animate* the restore instead of jumping. The animation is then overtaken by
   * the next frame and the reader slides from wherever they were back to the
   * top. `preventScroll` does not help: the focus itself moves nothing, the CSS
   * it activates does.
   */
  useEffect(() => {
    if (!closed || !consumeFocusHandoff()) return;
    const main = document.getElementById("main");
    // `preventScroll`, or focusing would scroll the reader to the top — the
    // exact class of jump this page has been debugged for twice already.
    main?.focus({ preventScroll: true });
  }, [closed]);

  const handleSelect = useCallback(
    (chosen: Locale) => {
      chooseLocale(chosen);
      if (chosen === locale) return;
      const segments = pathname.split("/");
      if (segments.length > 1) segments[1] = chosen;
      // `scroll: false` for the same reason the language switcher uses it —
      // the router would otherwise scroll the new route, and this one starts
      // at the top only by coincidence.
      router.push(segments.join("/") || `/${chosen}`, { scroll: false });
    },
    [locale, pathname, router],
  );

  const handleSkip = useCallback(() => {
    skipVideos(entry.locale ?? locale);
  }, [entry.locale, locale]);

  const handleRetry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  const urlFor = useCallback(
    (scene: SceneKey) => (entry.skipped ? null : objectUrlFor(scene)),
    // `downloaded` is a genuine dependency: the cache it reads changes under it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entry.skipped, downloaded],
  );

  const value = useMemo<SceneMediaValue>(
    () => ({ urlFor, videoDisabled: entry.skipped, reportReady }),
    [urlFor, entry.skipped, reportReady],
  );

  const phase: EntryPhase = failed
    ? "failed"
    : entry.chosen
      ? "preparing"
      : "choosing";

  return (
    <SceneMediaContext.Provider value={value}>
      {children}
      {closed ? null : (
        <EntryGate
          phase={phase}
          selected={entry.locale}
          poster={scenes.hero.poster}
          dismissing={!gateOpen}
          onSelect={handleSelect}
          onSkip={handleSkip}
          onRetry={handleRetry}
        />
      )}
    </SceneMediaContext.Provider>
  );
}

/**
 * Holds the page still while the gate is up.
 *
 * Cancels the scroll *events* rather than touching `overflow` or `position` on
 * the document. The usual `overflow: hidden` lock removes the scrollbar, which
 * changes the layout width; `position: fixed` on the body throws the scroll
 * offset away and makes Safari jump on release. Both are failure modes this
 * page has already been debugged for once. Cancelling events leaves `scrollY`,
 * `scrollHeight` and the scrollbar exactly as they were.
 *
 * Dragging the scrollbar thumb is not a cancellable event and so remains the
 * one way past it. That is safe rather than merely tolerated: scenes park from
 * `trigger.progress` at the moment their source attaches, so a reader who drags
 * behind the opaque gate gets their scene initialised wherever they actually
 * ended up. `scripts/scene-preload.mjs` asserts exactly that.
 */
function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;

    const stop = (event: Event) => event.preventDefault();

    const SCROLL_KEYS = new Set([
      " ",
      "PageDown",
      "PageUp",
      "End",
      "Home",
      "ArrowUp",
      "ArrowDown",
    ]);
    const onKey = (event: KeyboardEvent) => {
      if (!SCROLL_KEYS.has(event.key)) return;
      // Space still has to reach a focused button inside the gate, or the
      // keyboard path through the language choice breaks.
      if (
        event.target instanceof Element &&
        event.target.closest("[data-entry-gate]")
      ) {
        return;
      }
      event.preventDefault();
    };

    window.addEventListener("wheel", stop, { passive: false });
    window.addEventListener("touchmove", stop, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", onKey);
    };
  }, [locked]);
}
