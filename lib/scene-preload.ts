"use client";

import { LOCALES, type Locale } from "@/content/locales";
import { scenes } from "@/content/scenes";

/**
 * Explicit, one-time download of the three scroll-scene videos.
 *
 * Why this exists
 * ---------------
 * The scenes seek rather than play, and a `<video src="/video/…">` answers a
 * seek by asking the network for the byte range around the target frame. Range
 * support and immutable caching on the origin are both correct — that was
 * verified against production — but a cold visitor still pays a round trip
 * *per seek*, and a scrubbing reader generates a lot of seeks. Measured against
 * the live deployment before this module existed, one scene was re-requested 3
 * times in WebKit and 14 times in Chromium **while the reader was scrubbing
 * it**, pulling 17.4MB over the wire. That is the stutter.
 *
 * `preload="auto"` does not fix it: it is a hint, and mobile Safari in
 * particular declines it. So the bytes are fetched explicitly, held as a Blob,
 * and handed to the element as an object URL. After that a seek is a local
 * memory read and the network is not involved at all.
 *
 * One file per scene, for everyone
 * --------------------------------
 * There is no responsive derivative choice any more. Every viewport downloads
 * the same three 854-wide MP4s — 2.74MB in total — because a scrubbed video
 * must be wholly resident before it can show a frame, and the 7.31MB desktop
 * set simply cost too much waiting to justify the extra sharpness under a
 * `cover` crop and a heavy scrim. A consequence worth having: crossing a
 * breakpoint can no longer trigger a second download, because there is nothing
 * else to switch to.
 *
 * Scope
 * -----
 * The cache lives at module scope, not in React state. Client-side navigation
 * between `/ar` and `/en` re-renders the tree — and remounts the provider —
 * but never re-evaluates this module, so switching locale re-uses the same
 * blobs and downloads nothing.
 */

export type SceneKey = keyof typeof scenes;
export const SCENE_KEYS = Object.keys(scenes) as SceneKey[];

/**
 * How many of the three fetch at once.
 *
 * Measured against 3/8/20Mbps profiles: with only three small files the wire is
 * the bottleneck, not request scheduling, and three-at-once finished at least
 * as fast as two-at-once at every speed while getting the last file started
 * sooner. See the measurements in the pull request notes.
 */
export const PRELOAD_CONCURRENCY = 3;

interface Entry {
  promise: Promise<string>;
  objectUrl: string | null;
  controller: AbortController;
}

/** Keyed by network URL, so a file is never fetched twice in one document. */
const cache = new Map<string, Entry>();

/** Notified whenever the cache changes, so React can re-read it. */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export function subscribeToPreload(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

// --- Sources ----------------------------------------------------------------

export function sourceFor(scene: SceneKey): string {
  return scenes[scene].video;
}

export function allSources(): string[] {
  return SCENE_KEYS.map(sourceFor);
}

export function objectUrlFor(scene: SceneKey): string | null {
  return cache.get(sourceFor(scene))?.objectUrl ?? null;
}

/** Whether every scene's bytes are in hand. */
export function areAllDownloaded(): boolean {
  return allSources().every((url) => cache.get(url)?.objectUrl != null);
}

/**
 * Whether the gate has already opened once in *this document*.
 *
 * Module scope, so it survives the provider being remounted by a locale
 * switch but dies with the document on a real reload — which is exactly the
 * distinction that matters. Without it, switching language reset the React
 * state tracking which scenes had parked, the gate flashed back open for a few
 * frames, and its focus handling put `html:focus-within` into effect. That
 * turned on `scroll-behavior: smooth`, which in turn made ScrollTrigger's
 * refresh — which zeroes the scroll to measure and then restores it — animate
 * instead of jump, losing the restore and dropping the reader at the top.
 *
 * After a full reload this is `false` again, so a session that remembers a
 * language but has lost its blobs still shows the gate while they rebuild,
 * rather than letting anyone scrub over the network.
 */
let enteredThisDocument = false;

/**
 * Set alongside it: the gate has just been dismissed and focus still needs to
 * be handed to the page.
 *
 * One-shot and document-scoped rather than a ref inside the provider, because
 * the mount that opens the gate is often not the mount that closes it —
 * choosing the language you are *not* currently on pushes a new route, and the
 * provider is remounted while the old one is still fading. A per-mount flag
 * loses the handoff there and drops the keyboard reader on `<body>`.
 *
 * It has to be one-shot for the opposite case: switching language from the
 * header, already inside, must not focus anything. See the effect that consumes
 * it for what a stray focus does to the scroll position.
 */
let focusHandoffPending = false;

export function markEntered(): void {
  enteredThisDocument = true;
  focusHandoffPending = true;
}

export function hasEnteredThisDocument(): boolean {
  return enteredThisDocument;
}

/** True at most once per dismissal; clears itself. */
export function consumeFocusHandoff(): boolean {
  const pending = focusHandoffPending;
  focusHandoffPending = false;
  return pending;
}

/** Test seam: how many object URLs are currently held. */
export function liveObjectUrlCount(): number {
  let n = 0;
  for (const entry of cache.values()) if (entry.objectUrl) n += 1;
  return n;
}

// --- Session state ----------------------------------------------------------
//
// `sessionStorage`, never `localStorage`: the entry step is a per-visit
// courtesy, not a permanent preference. A reader who opted out of video once on
// a bad connection should meet the full experience again tomorrow.

const ENTRY_KEY = "ghaith:entry";
const SKIP_KEY = "ghaith:entry-skip-video";

export interface EntryState {
  /** The reader has chosen a language in this session. */
  chosen: boolean;
  /** Which one, if any. */
  locale: Locale | null;
  /** They asked to enter without video. */
  skipped: boolean;
}

const sessionListeners = new Set<() => void>();

function readStorage(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    // Private mode, or storage disabled. Not remembering is survivable;
    // throwing during render is not.
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    /* The in-memory listeners below still fire, so this session still works. */
  }
}

const isLocale = (value: string | null): value is Locale =>
  value !== null && (LOCALES as readonly string[]).includes(value);

/*
 * Cached because `useSyncExternalStore` compares snapshots by identity: a
 * fresh object every call is an infinite render loop. The cache is rebuilt
 * only when one of the two stored strings actually differs.
 */
let entrySnapshot: EntryState = { chosen: false, locale: null, skipped: false };
let entryRaw = "\u0000";

export function readEntryState(): EntryState {
  const stored = readStorage(ENTRY_KEY);
  const skipped = readStorage(SKIP_KEY) === "1";
  const raw = `${stored}|${skipped}`;
  if (raw !== entryRaw) {
    entryRaw = raw;
    entrySnapshot = {
      chosen: isLocale(stored),
      locale: isLocale(stored) ? stored : null,
      skipped,
    };
  }
  return entrySnapshot;
}

/** The server cannot read sessionStorage, so it always describes a first visit. */
const SERVER_ENTRY: EntryState = {
  chosen: false,
  locale: null,
  skipped: false,
};
export function readServerEntryState(): EntryState {
  return SERVER_ENTRY;
}

export function subscribeToEntry(onChange: () => void): () => void {
  sessionListeners.add(onChange);
  return () => sessionListeners.delete(onChange);
}

/** Records the chosen language for this session. */
export function chooseLocale(locale: Locale): void {
  writeStorage(ENTRY_KEY, locale);
  sessionListeners.forEach((fn) => fn());
}

/** Records "enter without videos" and stops everything in flight. */
export function skipVideos(locale: Locale): void {
  writeStorage(ENTRY_KEY, locale);
  writeStorage(SKIP_KEY, "1");
  abortPending();
  sessionListeners.forEach((fn) => fn());
}

/** Cancels every download that has not finished, and forgets it. */
export function abortPending(): void {
  for (const [url, entry] of cache) {
    if (entry.objectUrl) continue;
    entry.controller.abort();
    cache.delete(url);
  }
  notify();
}

// --- Downloading ------------------------------------------------------------

/**
 * Downloads one file completely and turns it into an object URL.
 *
 * `cache: "force-cache"` lets the HTTP cache answer on a warm visit, so a
 * repeat visitor pays nothing. The response is drained to completion before the
 * Blob is built: "downloaded" here means the whole file, not the browser's
 * `canplaythrough` guess about whether playback would keep up.
 */
function fetchOne(url: string): Entry {
  const existing = cache.get(url);
  if (existing) return existing;

  const controller = new AbortController();
  const entry: Entry = {
    objectUrl: null,
    controller,
    promise: Promise.resolve(""),
  };

  entry.promise = (async () => {
    const response = await fetch(url, {
      cache: "force-cache",
      credentials: "same-origin",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`${url} responded ${response.status}`);

    // The MIME type has to be stated: a Blob assembled from raw bytes has none,
    // and a typeless blob: URL is not playable media.
    const raw = await response.blob();
    const blob =
      raw.type === "video/mp4" ? raw : raw.slice(0, raw.size, "video/mp4");

    entry.objectUrl = URL.createObjectURL(blob);
    notify();
    return entry.objectUrl;
  })();

  entry.promise.catch(() => {
    // Drop the failed entry so Retry genuinely tries again rather than
    // re-awaiting the same rejected promise forever.
    cache.delete(url);
    notify();
  });

  cache.set(url, entry);
  return entry;
}

export interface PreloadHandle {
  done: Promise<void>;
  urls: string[];
}

/**
 * Downloads every scene, at most `concurrency` at a time.
 *
 * Safe to call repeatedly: already-cached files are not re-fetched, and a call
 * made when everything is present resolves immediately.
 */
export function preloadAll(
  concurrency: number = PRELOAD_CONCURRENCY,
): PreloadHandle {
  const urls = allSources();
  const queue = [...urls];

  const runNext = async (): Promise<void> => {
    const url = queue.shift();
    if (!url) return;
    await fetchOne(url).promise;
    return runNext();
  };

  const lanes = Array.from({ length: Math.min(concurrency, urls.length) }, () =>
    runNext(),
  );
  return { urls, done: Promise.all(lanes).then(() => undefined) };
}
