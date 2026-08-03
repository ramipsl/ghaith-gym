"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Opt-in scroll-jump recorder.
 *
 * Absent unless the URL carries `?scrolldebug=1`. Without it this renders
 * `null` and its effect returns before creating a single observer, listener or
 * timer, so an ordinary visit pays one string comparison and nothing else.
 *
 * Why it has a panel
 * ------------------
 * The first version reported only through `window.__scrollTrace` and a
 * `console.info`. That is a Chrome-shaped assumption: on Safari — and
 * especially on iOS Safari — getting to a console at all means attaching a Mac
 * and Web Inspector, which is not something you can do at the moment a bug
 * happens to appear. So the readout is now on the page: a small fixed panel
 * that shows recording is live, counts jumps as they happen, and copies the
 * whole trace to the clipboard from a button. `window.__scrollTrace` is still
 * set for anyone who does have a console.
 *
 * The panel is `position: fixed` with its own stacking context and is never in
 * flow, so it cannot change the document's height, the scroll extent, or the
 * scrollbar — which matters, because those are the very things being measured.
 *
 * What it records
 * ---------------
 * Every frame: the scrollbar thumb's own normalized position
 * (`scrollY / (scrollHeight - innerHeight)`) plus the three values that can
 * move it, the locale path, and the hash. When the thumb moves *up*, the entry
 * is attributed to whichever input changed and carries the preceding few
 * seconds of layout shifts, DOM mutations, route changes and programmatic
 * scrolls with it.
 *
 * Nothing personal is captured: element tag names, class names, ids and
 * numbers. No form values, no storage, no cookies, no URLs beyond the site's
 * own path and hash.
 *
 * How to use it
 * -------------
 *   1. Open any page with `?scrolldebug=1` — e.g. `/ar?scrolldebug=1`.
 *   2. Browse until the page jumps. The panel's counter increments.
 *   3. Press "Copy trace" and paste it wherever it needs to go.
 */

/** Roughly six seconds of frames at 60fps — "the preceding few seconds". */
const FRAME_BUFFER = 360;

/**
 * Is `?scrolldebug` on the URL?
 *
 * Read through `useSyncExternalStore` rather than during render, because the
 * query string is not part of the server's output: the server always says
 * "off", the client answers for real on the first commit, and React reconciles
 * the two without a hydration mismatch. The subscription is a no-op — the flag
 * is fixed for the life of the document.
 */
const subscribeToNothing = () => () => {};
const readDebugFlag = () =>
  new URLSearchParams(window.location.search).has("scrolldebug");
const debugOffOnServer = () => false;

export function ScrollJumpProbe() {
  const active = useSyncExternalStore(
    subscribeToNothing,
    readDebugFlag,
    debugOffOnServer,
  );
  const [copied, setCopied] = useState<string | null>(null);
  const traceRef = useRef<(() => unknown) | null>(null);
  const readoutRef = useRef<HTMLPreElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!active) return;

    const cap = <T,>(arr: T[], n: number) => {
      if (arr.length > n) arr.splice(0, arr.length - n);
    };
    type Frame = {
      t: number;
      y: number;
      sh: number;
      ih: number;
      vv: number;
      norm: number;
      path: string;
      hash: string;
    };
    const frames: Frame[] = [];
    const shifts: unknown[] = [];
    const events: unknown[] = [];
    const jumps: unknown[] = [];

    const now = () => Math.round(performance.now());
    const log = (type: string, detail: unknown) => {
      events.push({ t: now(), type, detail });
      cap(events, 400);
    };

    const observers: { disconnect(): void }[] = [];

    // --- layout shifts (Chromium-only API; absent in Safari, which is fine) --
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
      log("note", "layout-shift observer unavailable (expected on WebKit)");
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

    // --- programmatic scrolling, so a jump can name its caller --------------
    const originalScrollTo = window.scrollTo;
    const originalScrollBy = window.scrollBy;
    const wrapScroll =
      (name: string, original: (...a: never[]) => void) =>
      (...args: never[]) => {
        log(name, JSON.stringify(args).slice(0, 120));
        return original.apply(window, args);
      };
    window.scrollTo = wrapScroll(
      "window.scrollTo",
      originalScrollTo as (...a: never[]) => void,
    ) as typeof window.scrollTo;
    window.scrollBy = wrapScroll(
      "window.scrollBy",
      originalScrollBy as (...a: never[]) => void,
    ) as typeof window.scrollBy;

    const onHash = () => log("hashchange", location.hash);
    window.addEventListener("hashchange", onHash);
    const onPop = () => log("popstate", location.pathname + location.hash);
    window.addEventListener("popstate", onPop);

    let raf = 0;
    const tick = () => {
      const de = document.documentElement;
      const max = de.scrollHeight - window.innerHeight;
      const sample: Frame = {
        t: now(),
        y: Math.round(window.scrollY),
        sh: de.scrollHeight,
        ih: window.innerHeight,
        vv: window.visualViewport
          ? Math.round(window.visualViewport.height)
          : -1,
        norm: max > 0 ? window.scrollY / max : 0,
        path: location.pathname,
        hash: location.hash,
      };
      const prev = frames[frames.length - 1];

      if (prev && prev.path !== sample.path) {
        log("route", `${prev.path} -> ${sample.path}`);
      }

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
          routeChanged: prev.path !== sample.path,
          hashChanged: prev.hash !== sample.hash,
          focused: document.activeElement?.nodeName ?? "-",
          // The preceding few seconds, carried with the jump itself.
          precedingFrames: frames.slice(-FRAME_BUFFER),
          precedingShifts: shifts.slice(-6),
          precedingEvents: events.slice(-12),
        });
        cap(jumps, 25);
        if (countRef.current)
          countRef.current.textContent = String(jumps.length);
      }

      frames.push(sample);
      cap(frames, FRAME_BUFFER * 2);

      // Written straight to the DOM rather than through React state: this runs
      // every frame, and re-rendering at 60fps would itself be a cost worth
      // measuring.
      if (readoutRef.current) {
        readoutRef.current.textContent =
          `y ${sample.y}  norm ${sample.norm.toFixed(4)}\n` +
          `sh ${sample.sh}  ih ${sample.ih}  vv ${sample.vv}\n` +
          `${sample.path}${sample.hash}`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const buildTrace = () => ({
      userAgent: navigator.userAgent,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      jumps,
      shifts,
      events,
      frames: frames.slice(-FRAME_BUFFER),
    });
    traceRef.current = buildTrace;

    const w = window as typeof window & { __scrollTrace?: () => unknown };
    w.__scrollTrace = buildTrace;

    return () => {
      cancelAnimationFrame(raf);
      observers.forEach((o) => o.disconnect());
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onPop);
      window.scrollTo = originalScrollTo;
      window.scrollBy = originalScrollBy;
      traceRef.current = null;
      delete w.__scrollTrace;
    };
  }, [active]);

  if (!active) return null;

  const copy = async () => {
    const text = JSON.stringify(traceRef.current?.() ?? {}, null, 1);
    try {
      // The click is the user gesture Safari requires for clipboard access.
      await navigator.clipboard.writeText(text);
      setCopied("copied");
    } catch {
      // Older WebKit without the async clipboard API: fall back to a
      // throwaway textarea and the legacy command.
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(ok ? "copied" : "copy failed");
    }
    window.setTimeout(() => setCopied(null), 2000);
  };

  return (
    /*
     * `position: fixed` and never in flow, so the panel cannot alter document
     * height, scroll extent or the scrollbar — the exact quantities under
     * measurement. `dir="ltr"` keeps the readout in one orientation on the
     * Arabic route, and a high z-index keeps it above the sticky scenes.
     */
    <div
      dir="ltr"
      data-scrolldebug="1"
      style={{
        position: "fixed",
        insetInlineStart: 8,
        insetBlockEnd: 8,
        zIndex: 2147483647,
        background: "rgba(8,10,10,0.92)",
        color: "#f3f0e8",
        border: "1px solid #f2d20a",
        borderRadius: 6,
        padding: "8px 10px",
        font: "11px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace",
        maxWidth: 260,
        pointerEvents: "auto",
      }}
    >
      <div style={{ color: "#f2d20a", marginBottom: 4 }}>
        ● scrolldebug — jumps: <span ref={countRef}>0</span>
      </div>
      <pre
        ref={readoutRef}
        style={{ margin: 0, whiteSpace: "pre", fontSize: 11 }}
      >
        …
      </pre>
      <button
        type="button"
        onClick={copy}
        style={{
          marginTop: 6,
          width: "100%",
          minHeight: 32,
          background: "#f2d20a",
          color: "#080a0a",
          border: 0,
          borderRadius: 4,
          font: "inherit",
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        {copied ?? "Copy trace"}
      </button>
    </div>
  );
}
