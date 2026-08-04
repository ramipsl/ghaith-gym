"use client";

import { scenes } from "@/content/scenes";

/**
 * Explicit, one-time download of the scene videos a viewport actually needs.
 *
 * Why this exists
 * ---------------
 * The scenes seek rather than play, and a `<video src="/video/…">` answers a
 * seek by asking the network for the byte range around the target frame. Range
 * support and immutable caching on the origin are both correct — that was
 * verified against production — but a cold visitor still pays a round trip
 * *per seek*, and a scrubbing reader generates a lot of seeks. Measured against
 * the live deployment before this module existed, one 2.4MB scene was
 * re-requested 3 times in WebKit and 14 times in Chromium **while the reader
 * was scrubbing it**, pulling 17.4MB over the wire. That is the stutter.
 *
 * `preload="auto"` does not fix it: it is a hint, and mobile Safari in
 * particular declines it. So the bytes are fetched explicitly, held as a Blob,
 * and handed to the element as an object URL. After that a seek is a local
 * memory read and the network is not involved at all.
 *
 * Order matters as much as the mechanism
 * --------------------------------------
 * Downloading all three scenes before letting anyone in costs 23.6s on a 3Mbps
 * connection, which is not a price a landing page can charge. Only scene one
 * blocks entry; the rest arrive quietly afterwards. `preloadScene` and
 * `preloadMany` exist to keep those two phases genuinely separate — scene one
 * gets the connection to itself, so it finishes as early as it possibly can.
 *
 * Scope
 * -----
 * The cache lives at module scope, not in React state. Client-side navigation
 * between `/ar` and `/en` re-renders the tree but never re-evaluates the
 * module, so switching locale re-uses the same blobs and downloads nothing.
 */

/** The one breakpoint that decides which derivative a viewport gets. */
const NARROW_QUERY = "(max-width: 767px)";

export type Derivative = "mobile" | "desktop";
export type SceneKey = keyof typeof scenes;
export const SCENE_KEYS = Object.keys(scenes) as SceneKey[];

/** The scene that blocks entry. Everything else is fetched after unlock. */
export const PRIMARY_SCENE: SceneKey = "hero";
export const DEFERRED_SCENES = SCENE_KEYS.filter((k) => k !== PRIMARY_SCENE);

export interface PreloadProgress {
  loaded: number;
  total: number;
  /** True only when every file reported a length, so a percentage is honest. */
  determinate: boolean;
  done: number;
  count: number;
}

interface Entry {
  promise: Promise<string>;
  objectUrl: string | null;
  loaded: number;
  total: number;
  controller: AbortController;
}

/** Keyed by network URL, so a file is never fetched twice in one document. */
const cache = new Map<string, Entry>();

// --- "Continue without videos", for this browser session only ---------------

const SKIP_KEY = "ghaith:scene-video-skipped";
const skipListeners = new Set<() => void>();

/** Read through an external store so it can be used during render safely. */
export function readSkip(): boolean {
  try {
    return window.sessionStorage.getItem(SKIP_KEY) === "1";
  } catch {
    // Private mode, or storage disabled. Not being able to remember the
    // choice is survivable; throwing during render is not.
    return false;
  }
}

export function subscribeToSkip(onChange: () => void): () => void {
  skipListeners.add(onChange);
  return () => skipListeners.delete(onChange);
}

/**
 * Records the reader's choice for this session and stops everything in flight.
 *
 * `sessionStorage`, deliberately: the decision survives a locale switch and a
 * reload within the same tab, and is gone the next time they visit. A reader
 * who skipped once on a bad connection should not be permanently opted out.
 */
export function skipVideos(): void {
  try {
    window.sessionStorage.setItem(SKIP_KEY, "1");
  } catch {
    /* Nothing to do — the in-memory listeners below still fire. */
  }
  abortPending();
  skipListeners.forEach((fn) => fn());
}

/** Cancels every download that has not finished, and forgets it. */
export function abortPending(): void {
  for (const [url, entry] of cache) {
    if (entry.objectUrl) continue;
    entry.controller.abort();
    cache.delete(url);
  }
}

// --- Derivative selection ---------------------------------------------------

/**
 * Which derivative this viewport wants. Feature detection only, no UA
 * sniffing. `saveData` is honoured because the smaller derivative is a third
 * of the size and a reader who asked for less data meant it.
 */
export function pickDerivative(): Derivative {
  if (typeof window === "undefined") return "desktop";
  const narrow = window.matchMedia(NARROW_QUERY).matches;
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  return narrow || connection?.saveData === true ? "mobile" : "desktop";
}

/**
 * Notifies when the viewport crosses the breakpoint, and only then.
 *
 * A `change` listener on the query rather than a `resize` handler: resizing a
 * window, or a mobile URL bar collapsing, fires `resize` constantly and would
 * re-evaluate — and potentially re-download — on every frame of a drag.
 */
export function subscribeToBreakpoint(onChange: () => void): () => void {
  const mql = window.matchMedia(NARROW_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/**
 * The MP4 for one scene at one derivative.
 *
 * Only ever MP4: WebM exists in the manifest as a `<source>` fallback for
 * browsers without H.264, but every engine that runs these scenes has H.264,
 * and fetching both would double the download for nothing.
 */
export function sourceFor(scene: SceneKey, derivative: Derivative): string {
  return scenes[scene][derivative].mp4;
}

export function isSceneReady(scene: SceneKey, derivative: Derivative): boolean {
  return cache.get(sourceFor(scene, derivative))?.objectUrl != null;
}

export function objectUrlFor(
  scene: SceneKey,
  derivative: Derivative,
): string | null {
  return cache.get(sourceFor(scene, derivative))?.objectUrl ?? null;
}

function snapshot(urls: string[]): PreloadProgress {
  let loaded = 0;
  let total = 0;
  let done = 0;
  let determinate = true;
  for (const url of urls) {
    const entry = cache.get(url);
    if (!entry) {
      determinate = false;
      continue;
    }
    loaded += entry.loaded;
    if (entry.total > 0) total += entry.total;
    else determinate = false;
    if (entry.objectUrl) done += 1;
  }
  return { loaded, total, determinate, done, count: urls.length };
}

/**
 * Downloads one file completely and turns it into an object URL.
 *
 * `cache: "force-cache"` lets the HTTP cache answer on a warm visit, so a
 * repeat visitor pays nothing. Progress comes from the response stream when
 * there is one; when there is not, the whole body is awaited at once and the
 * caller is told the progress is indeterminate rather than shown an invented
 * percentage.
 */
function fetchOne(url: string, onProgress: () => void): Entry {
  const existing = cache.get(url);
  if (existing) return existing;

  const controller = new AbortController();
  const entry: Entry = {
    objectUrl: null,
    loaded: 0,
    total: 0,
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

    const declared = Number(response.headers.get("content-length") ?? 0);
    if (Number.isFinite(declared) && declared > 0) entry.total = declared;

    let blob: Blob;
    if (response.body && typeof response.body.getReader === "function") {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          entry.loaded += value.byteLength;
          onProgress();
        }
      }
      // The MIME type has to be stated: a Blob built from raw chunks has none,
      // and a typeless blob: URL is not playable media.
      blob = new Blob(chunks as BlobPart[], { type: "video/mp4" });
    } else {
      const raw = await response.blob();
      blob =
        raw.type === "video/mp4" ? raw : raw.slice(0, raw.size, "video/mp4");
      entry.loaded = blob.size;
      if (entry.total === 0) entry.total = blob.size;
    }

    entry.objectUrl = URL.createObjectURL(blob);
    onProgress();
    return entry.objectUrl;
  })();

  entry.promise.catch(() => {
    // Drop the failed entry so Retry genuinely tries again rather than
    // re-awaiting the same rejected promise forever.
    cache.delete(url);
    onProgress();
  });

  cache.set(url, entry);
  return entry;
}

export interface PreloadHandle {
  done: Promise<void>;
  urls: string[];
}

/**
 * Downloads one scene, with nothing else competing for the connection.
 *
 * This is what the entry gate waits on. Keeping it to a single request is the
 * point: three parallel downloads all finish at roughly the same late moment,
 * whereas one alone finishes in a third of the time — which is the difference
 * between a 23.6s wait and an 8s one at 3Mbps.
 */
export function preloadScene(
  scene: SceneKey,
  derivative: Derivative,
  onProgress: (progress: PreloadProgress) => void,
): PreloadHandle {
  const url = sourceFor(scene, derivative);
  const report = () => onProgress(snapshot([url]));
  const entry = fetchOne(url, report);
  report();
  return { urls: [url], done: entry.promise.then(() => undefined) };
}

/**
 * Downloads several scenes with a bounded number in flight at once.
 *
 * Used for the deferred scenes after the page has already been unlocked, so
 * the cap keeps them from saturating a connection the reader is now also using
 * to browse.
 */
export function preloadMany(
  sceneKeys: SceneKey[],
  derivative: Derivative,
  concurrency: number,
  onProgress: (progress: PreloadProgress) => void,
): PreloadHandle {
  const urls = sceneKeys.map((key) => sourceFor(key, derivative));
  const report = () => onProgress(snapshot(urls));

  const queue = [...urls];
  const runNext = async (): Promise<void> => {
    const url = queue.shift();
    if (!url) return;
    await fetchOne(url, report).promise.catch(() => {
      /* A deferred scene that fails simply stays on its poster. */
    });
    return runNext();
  };

  const lanes = Array.from({ length: Math.min(concurrency, urls.length) }, () =>
    runNext(),
  );
  report();
  return { urls, done: Promise.all(lanes).then(() => undefined) };
}

/** Releases blobs for a derivative that is no longer in use. */
export function releaseDerivative(derivative: Derivative): void {
  for (const scene of SCENE_KEYS) {
    const url = sourceFor(scene, derivative);
    const entry = cache.get(url);
    if (entry?.objectUrl) {
      URL.revokeObjectURL(entry.objectUrl);
      cache.delete(url);
    }
  }
}
