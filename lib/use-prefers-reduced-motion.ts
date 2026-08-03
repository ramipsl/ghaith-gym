"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function getSnapshot(): boolean | null {
  return window.matchMedia(QUERY).matches;
}

/**
 * The preference is unknowable on the server, so the server snapshot is
 * `null`. React uses that for the hydration render and only then swaps in the
 * real value, which keeps markup identical on both sides.
 *
 * Callers treat `null` as "not decided yet" and hold off building a scroll
 * timeline until it resolves, rather than setting one up and tearing it down.
 */
function getServerSnapshot(): boolean | null {
  return null;
}

export function usePrefersReducedMotion(): boolean | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
