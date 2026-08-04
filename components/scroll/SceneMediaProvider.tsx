"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { localizeNumber, type Locale } from "@/content/locales";
import { getCopy } from "@/content/site-copy";
import {
  DEFERRED_SCENES,
  PRIMARY_SCENE,
  isSceneReady,
  objectUrlFor,
  pickDerivative,
  preloadMany,
  preloadScene,
  readSkip,
  releaseDerivative,
  skipVideos,
  subscribeToBreakpoint,
  subscribeToSkip,
  type Derivative,
  type PreloadProgress,
  type SceneKey,
} from "@/lib/scene-preload";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/**
 * Owns the scene videos for the whole page.
 *
 * Two phases, and the split is the whole point.
 *
 * Phase one blocks entry on **scene one alone**. It gets the connection to
 * itself, so it lands as early as it possibly can, and the overlay lifts the
 * moment that one scene is downloaded, attached, parked on its correct frame
 * and painted. Waiting for all three instead cost 23.6s on a 3Mbps connection,
 * which is not a price a landing page can charge a first-time visitor.
 *
 * Phase two starts only after the page is already usable, and fetches the
 * remaining scenes two at a time. A reader who outruns it meets a poster and a
 * quiet "preparing video" note rather than a stalled scrub, and the scene
 * crossfades in at whatever progress they are actually at.
 *
 * The blob cache lives in `lib/scene-preload`, at module scope, so a locale
 * switch re-uses it and downloads nothing.
 */

interface SceneMediaValue {
  derivative: Derivative;
  /** Object URL for a scene, or null while it is still downloading. */
  urlFor: (scene: SceneKey) => string | null;
  /** The reader opted out of video for this session — posters only, forever. */
  videoDisabled: boolean;
  /** A scene reports that it has parked on its correct frame. */
  reportReady: (scene: SceneKey, ready: boolean) => void;
}

const SceneMediaContext = createContext<SceneMediaValue | null>(null);

export function useSceneMedia(): SceneMediaValue | null {
  return useContext(SceneMediaContext);
}

/** Deferred scenes in flight at once, once the page is already usable. */
const BACKGROUND_CONCURRENCY = 2;

export function SceneMediaProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const copy = getCopy(locale);
  const reducedMotion = usePrefersReducedMotion();

  /*
   * Both of these are read through external stores rather than assigned from
   * an effect: the server has no answer for either, and this is the pattern
   * that lets the client answer on its first commit without a hydration
   * mismatch.
   */
  const derivative = useSyncExternalStore(
    subscribeToBreakpoint,
    pickDerivative,
    () => "desktop" as Derivative,
  );
  const skipped = useSyncExternalStore(subscribeToSkip, readSkip, () => false);

  const [tick, setTick] = useState(0);
  const bump = useCallback(() => setTick((n) => n + 1), []);
  const [progress, setProgress] = useState<PreloadProgress | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [readyScenes, setReadyScenes] = useState<Set<SceneKey>>(new Set());

  const reportReady = useCallback((scene: SceneKey, ready: boolean) => {
    setReadyScenes((prev) => {
      if (prev.has(scene) === ready) return prev;
      const next = new Set(prev);
      if (ready) next.add(scene);
      else next.delete(scene);
      return next;
    });
  }, []);

  /** Whether this visit wants video at all. */
  const active = reducedMotion === false && !skipped;

  // --- Phase one: scene one, with nothing competing for the connection ------
  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    const handle = preloadScene(PRIMARY_SCENE, derivative, (p) => {
      if (cancelled) return;
      setProgress(p);
      bump();
    });

    handle.done.then(
      () => {
        if (!cancelled) bump();
      },
      () => {
        // An abort is the reader leaving or opting out, not a failure to show.
        if (!cancelled && !readSkip()) setFailed(true);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [active, derivative, attempt, bump]);

  /* `tick` is the render-time dependency that makes the cache read reactive. */
  void tick;
  const primaryDownloaded = active && isSceneReady(PRIMARY_SCENE, derivative);
  const primaryParked = readyScenes.has(PRIMARY_SCENE);
  const unlocked = !active || (primaryDownloaded && primaryParked);

  // --- Phase two: the rest, only once the reader is already inside ----------
  useEffect(() => {
    if (!active || !unlocked) return;
    let cancelled = false;

    preloadMany(DEFERRED_SCENES, derivative, BACKGROUND_CONCURRENCY, () => {
      if (!cancelled) bump();
    });

    return () => {
      cancelled = true;
    };
  }, [active, unlocked, derivative, bump]);

  // --- Release a derivative that is no longer in use ------------------------
  // Never the one currently feeding the elements: revoking a URL a <video>
  // still points at blanks it.
  const previousDerivative = useRef<Derivative | null>(null);
  useEffect(() => {
    if (!primaryDownloaded) return;
    const previous = previousDerivative.current;
    if (previous && previous !== derivative) releaseDerivative(previous);
    previousDerivative.current = derivative;
  }, [derivative, primaryDownloaded]);

  const urlFor = useCallback(
    (scene: SceneKey) => (skipped ? null : objectUrlFor(scene, derivative)),
    // `tick` is a genuine dependency: the cache it reads changes underneath.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [derivative, skipped, tick],
  );

  const value = useMemo<SceneMediaValue>(
    () => ({ derivative, urlFor, videoDisabled: skipped, reportReady }),
    [derivative, urlFor, skipped, reportReady],
  );

  const overlayVisible = active && !unlocked;
  useScrollLock(overlayVisible);

  /*
   * The percentage describes scene one and nothing else, because scene one is
   * the only thing standing between the reader and the page. Once they are in,
   * there is no global progress to report — the rest is genuinely background
   * work, and a bar for it would only imply the site was still unusable.
   */
  const percent =
    progress && progress.determinate && progress.total > 0
      ? Math.min(100, Math.round((progress.loaded / progress.total) * 100))
      : null;

  return (
    <SceneMediaContext.Provider value={value}>
      {children}
      {overlayVisible ? (
        <SceneLoader
          locale={locale}
          label={failed ? copy.common.loadingFailed : copy.common.loading}
          percent={failed ? null : percent}
          failed={failed}
          retryLabel={copy.common.loadingRetry}
          skipLabel={copy.common.loadingSkip}
          onRetry={() => {
            setFailed(false);
            setProgress(null);
            setAttempt((n) => n + 1);
          }}
          onSkip={skipVideos}
        />
      ) : null}
    </SceneMediaContext.Provider>
  );
}

/**
 * Holds the page still while the overlay is up.
 *
 * Implemented by cancelling the scroll *events*, not by touching `overflow` or
 * `position` on the document. The usual `overflow: hidden` lock removes the
 * scrollbar, which changes the layout width; `position: fixed` on the body
 * throws the scroll offset away and makes Safari jump on release. Both are
 * failure modes this page has already been debugged for once. Cancelling the
 * events leaves `scrollY`, `scrollHeight` and the scrollbar exactly as they
 * were, which is why a refresh deep inside a scene keeps its place.
 *
 * Dragging the scrollbar thumb is not a cancellable event, so it is the one
 * way past this lock. That is safe rather than merely tolerable: scenes park
 * from `trigger.progress` at the moment their source is attached, so a reader
 * who drags behind the opaque overlay simply gets their scene initialised at
 * wherever they actually are. `scripts/scene-preload.mjs` asserts exactly that.
 */
function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;

    const insideLoader = (target: EventTarget | null) =>
      target instanceof Element && target.closest("[data-scene-loader]");

    /*
     * Cancelled unconditionally, including over the overlay itself. The
     * overlay has nothing to scroll, and exempting it was a real hole: the
     * pointer sits over the overlay by definition, so every wheel event a
     * reader produced was landing in the exemption and scrolling the page
     * behind it.
     */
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
      if (insideLoader(event.target)) return;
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

/**
 * The entry overlay.
 *
 * `position: fixed` and rendered last, so it is never in flow: it cannot
 * change `scrollHeight`, cannot shift a pixel of the page underneath, and
 * leaves no gap when it goes.
 */
function SceneLoader({
  locale,
  label,
  percent,
  failed,
  retryLabel,
  skipLabel,
  onRetry,
  onSkip,
}: {
  locale: Locale;
  label: string;
  percent: number | null;
  failed: boolean;
  retryLabel: string;
  skipLabel: string;
  onRetry: () => void;
  onSkip: () => void;
}) {
  return (
    <div
      data-scene-loader="1"
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-6 bg-ink"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingInlineStart: "env(safe-area-inset-left)",
        paddingInlineEnd: "env(safe-area-inset-right)",
      }}
    >
      {/*
        A polite status region. When the percentage is unknown the label is
        announced on its own — a fabricated number would be worse than none,
        and the point is to be honest about which case this is.
      */}
      <p role="status" aria-live="polite" className="tech-label text-bone">
        {label}
        {percent !== null ? (
          <>
            {" "}
            <span className="tabular-nums text-signal">
              {localizeNumber(String(percent), locale)}%
            </span>
          </>
        ) : null}
      </p>

      <div
        className="h-px w-48 overflow-hidden bg-[color:var(--color-rule-strong)]"
        aria-hidden="true"
      >
        {percent !== null ? (
          <span
            className="block h-full bg-signal transition-[width] duration-200 ease-out"
            style={{ width: `${percent}%` }}
          />
        ) : (
          /* Indeterminate: says "working", never implies a position. */
          <span className="scene-loader__sweep block h-full w-1/3 bg-signal" />
        )}
      </div>

      {/* Offered immediately, not after a timeout: a reader on a slow
          connection should never have to wait to find out they can opt out. */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {failed ? (
          <button type="button" onClick={onRetry} className="btn btn-primary">
            {retryLabel}
          </button>
        ) : null}
        <button type="button" onClick={onSkip} className="btn btn-ghost">
          {skipLabel}
        </button>
      </div>
    </div>
  );
}
