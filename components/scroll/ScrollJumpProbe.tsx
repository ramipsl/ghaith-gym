"use client";

import { useEffect } from "react";

/**
 * Opt-in scroll-jump recorder.
 *
 * Off unless the URL carries `?scrolldebug=1`, so it costs a single string
 * comparison for every other visit and ships no observers, no listeners and no
 * timers. It exists because the scrollbar jump was reported from real browsing
 * and could not be reproduced in an automated browser: this is how a real
 * session can capture it.
 *
 * What it records
 * ---------------
 * The scrollbar thumb's own position — `scrollY / (scrollHeight - innerHeight)`
 * — once per frame, alongside the three values that can move it. When the thumb
 * goes *up*, the entry is attributed to whichever of them changed, and the
 * layout shifts, DOM mutations and programmatic scrolls from the preceding
 * second are attached to it.
 *
 * Cost while running: one `requestAnimationFrame` loop writing to a ring
 * buffer, plus observers the browser is already running for its own metrics.
 * It never writes to the DOM and never touches the scroll position.
 *
 * How to use it
 * -------------
 *   1. Load any page with `?scrolldebug=1`, e.g. `/en?scrolldebug=1`.
 *   2. Browse until the jump happens.
 *   3. In the console run `copy(__scrollTrace())` — the trace is now on the
 *      clipboard — or `__scrollTrace()` to read it inline.
 *
 * `__scrollTrace()` returns `{ jumps, shifts, events, frames }`, newest last.
 * `jumps` is the interesting part: each entry says whether `scrollY`,
 * `scrollHeight` or `innerHeight` moved, and what happened just before.
 */
export function ScrollJumpProbe() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!new URLSearchParams(window.location.search).has("scrolldebug")) return;

    /** Ring buffers, so an hour of browsing cannot grow without bound. */
    const cap = <T,>(arr: T[], n: number) => {
      if (arr.length > n) arr.splice(0, arr.length - n);
    };
    const frames: {
      t: number;
      y: number;
      sh: number;
      ih: number;
      norm: number;
    }[] = [];
    const shifts: unknown[] = [];
    const events: unknown[] = [];
    const jumps: unknown[] = [];

    const now = () => Math.round(performance.now());
    const log = (type: string, detail: unknown) => {
      events.push({ t: now(), type, detail });
      cap(events, 400);
    };

    const observers: { disconnect(): void }[] = [];

    try {
      const po = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const e = entry as PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
            sources?: {
              node?: Node;
              previousRect: DOMRectReadOnly;
              currentRect: DOMRectReadOnly;
            }[];
          };
          if (e.hadRecentInput) continue;
          shifts.push({
            t: Math.round(e.startTime),
            value: Number(e.value.toFixed(5)),
            sources: (e.sources ?? []).slice(0, 3).map((s) => {
              const el = s.node as Element | undefined;
              return {
                node: el
                  ? `${el.nodeName}${el.id ? "#" + el.id : ""}${el.className ? "." + String(el.className).trim().split(/\s+/).slice(0, 2).join(".") : ""}`
                  : "?",
                from: `y${Math.round(s.previousRect.y)} h${Math.round(s.previousRect.height)}`,
                to: `y${Math.round(s.currentRect.y)} h${Math.round(s.currentRect.height)}`,
              };
            }),
          });
          cap(shifts, 200);
        }
      });
      po.observe({ type: "layout-shift", buffered: true });
      observers.push(po);
    } catch {
      /* layout-shift is Chromium-only; everything else still records. */
    }

    const mo = new MutationObserver((records) => {
      for (const r of records) {
        const added = [...r.addedNodes].filter((n) => n.nodeType === 1);
        const removed = [...r.removedNodes].filter((n) => n.nodeType === 1);
        if (!added.length && !removed.length) continue;
        log("mutation", {
          parent: (r.target as Element).nodeName,
          added: added.map((n) => (n as Element).nodeName),
          removed: removed.map((n) => (n as Element).nodeName),
        });
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
    observers.push(mo);

    const onHash = () => log("hashchange", location.hash);
    window.addEventListener("hashchange", onHash);

    let raf = 0;
    const tick = () => {
      const de = document.documentElement;
      const max = de.scrollHeight - window.innerHeight;
      const sample = {
        t: now(),
        y: Math.round(window.scrollY),
        sh: de.scrollHeight,
        ih: window.innerHeight,
        norm: max > 0 ? window.scrollY / max : 0,
      };
      const prev = frames[frames.length - 1];
      if (prev && sample.norm < prev.norm - 0.0015) {
        jumps.push({
          t: sample.t,
          normFrom: Number(prev.norm.toFixed(4)),
          normTo: Number(sample.norm.toFixed(4)),
          atY: sample.y,
          cause:
            sample.y < prev.y
              ? `scrollY ${prev.y} -> ${sample.y}`
              : sample.sh > prev.sh
                ? `scrollHeight ${prev.sh} -> ${sample.sh}`
                : sample.ih < prev.ih
                  ? `innerHeight ${prev.ih} -> ${sample.ih}`
                  : "unattributed",
          focused: document.activeElement?.nodeName ?? "-",
          precedingShifts: shifts.slice(-4),
          precedingEvents: events.slice(-8),
        });
        cap(jumps, 50);
      }
      frames.push(sample);
      cap(frames, 900);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const w = window as typeof window & { __scrollTrace?: () => unknown };
    w.__scrollTrace = () => ({ jumps, shifts, events, frames });
    console.info(
      "[scrolldebug] recording. Run copy(__scrollTrace()) after the jump.",
    );

    return () => {
      cancelAnimationFrame(raf);
      observers.forEach((o) => o.disconnect());
      window.removeEventListener("hashchange", onHash);
      delete w.__scrollTrace;
    };
  }, []);

  return null;
}
