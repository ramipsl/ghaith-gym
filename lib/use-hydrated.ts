"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether React has finished hydrating this document.
 *
 * Why this exists
 * ---------------
 * Server-rendered controls are painted long before their event handlers exist.
 * On localhost that gap is invisible; against a real edge network it was
 * measured at one to two seconds on the live site, and roughly one in eight
 * first-time visitors clicked the language button inside it. The click landed
 * on a `<button>` that looked completely ordinary — `disabled:false`,
 * `pointer-events:auto` — and did nothing at all, leaving the reader stranded
 * on a gate that never opened and gave them no reason to try again.
 *
 * A control that cannot yet respond has to *say so*. This is the signal that
 * lets it.
 *
 * How it works
 * ------------
 * `useSyncExternalStore` is the one hook that distinguishes "rendering on the
 * server or hydrating" from "running on the client":
 *
 *   - the server snapshot is used for SSR *and* for the hydration render, so
 *     both produce `false` and the markup matches exactly;
 *   - once hydration commits, React re-reads the client snapshot, sees `true`,
 *     and schedules one re-render.
 *
 * The store never actually changes, so `subscribe` is a no-op — it exists only
 * to satisfy the signature. All three functions live at module scope so their
 * identities are stable across renders; defining them inline would make React
 * re-subscribe on every render.
 *
 * Deliberately not a timer, a `useEffect` flag, a user-agent check, or anything
 * derived from video readiness. Only React knows when React has hydrated.
 */
const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
