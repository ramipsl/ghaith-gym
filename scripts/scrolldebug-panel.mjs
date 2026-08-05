/**
 * Regression harness for the opt-in `?scrolldebug=1` recorder.
 *
 * The first version of this probe reported only through `window.__scrollTrace`
 * and a `console.info`, which is unusable on Safari without attaching a Mac and
 * Web Inspector — exactly the browser the bug was reported from. It now renders
 * a panel. These checks hold the three properties that make it safe to ship:
 *
 *   1. Without the flag it is completely absent — no panel, no global, and no
 *      effect on the document.
 *   2. With the flag the global exists and the panel is usable *in WebKit*.
 *   3. The panel never changes the quantities it is there to measure: document
 *      height, scroll extent, or horizontal overflow.
 *
 * Usage: node scripts/scrolldebug-panel.mjs [--engine=webkit|chromium|all]
 */
import { chromium, webkit } from "playwright";
import { enterSite } from "./enter-site.mjs";

const ORIGIN = process.env.ORIGIN ?? "http://localhost:3013";

const arg = process.argv.find((a) => a.startsWith("--engine="));
const requested = arg ? arg.split("=")[1] : "all";
const ENGINES = [
  { name: "webkit", launcher: webkit },
  { name: "chromium", launcher: chromium },
].filter((e) => requested === "all" || requested === e.name);

const failures = [];
const notes = [];
const check = (ok, label, detail = "") =>
  (ok ? notes : failures).push(
    `  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`,
  );

const GEOMETRY = () => ({
  sh: document.documentElement.scrollHeight,
  sw: document.documentElement.scrollWidth,
  cw: document.documentElement.clientWidth,
});

for (const engine of ENGINES) {
  const browser = await engine.launcher.launch();
  const E = engine.name;

  for (const lang of ["ar", "en"]) {
    // --- off by default ---------------------------------------------------
    const plain = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    await plain.goto(`${ORIGIN}/${lang}`, { waitUntil: "networkidle" });
    await enterSite(plain);
    await plain.evaluate(() => document.fonts.ready);
    const off = await plain.evaluate(() => ({
      panel: document.querySelectorAll("[data-scrolldebug]").length,
      global: typeof window.__scrollTrace,
    }));
    const plainGeom = await plain.evaluate(GEOMETRY);
    check(
      off.panel === 0,
      `[${E} ${lang}] no panel without the flag`,
      `found ${off.panel}`,
    );
    check(
      off.global === "undefined",
      `[${E} ${lang}] no __scrollTrace global without the flag`,
      off.global,
    );
    await plain.close();

    // --- on with the flag -------------------------------------------------
    const dbg = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    await dbg.goto(`${ORIGIN}/${lang}?scrolldebug=1`, {
      waitUntil: "networkidle",
    });
    await enterSite(dbg);
    await dbg.evaluate(() => document.fonts.ready);
    await dbg.waitForSelector("[data-scrolldebug]", { timeout: 10000 });

    // This is the check the previous implementation would have failed on
    // Safari: the trace has to be reachable, and it has to return real data.
    const globalOk = await dbg.evaluate(() => {
      if (typeof window.__scrollTrace !== "function") return { ok: false };
      const t = window.__scrollTrace();
      return {
        ok: true,
        keys: Object.keys(t).sort().join(","),
        frames: Array.isArray(t.frames) ? t.frames.length : -1,
        hasUA: typeof t.userAgent === "string" && t.userAgent.length > 0,
      };
    });
    check(
      globalOk.ok,
      `[${E} ${lang}] window.__scrollTrace exists and is callable`,
    );
    check(
      globalOk.keys === "events,frames,jumps,shifts,userAgent,viewport",
      `[${E} ${lang}] trace has the expected shape`,
      globalOk.keys,
    );
    check(
      globalOk.frames > 0,
      `[${E} ${lang}] the recorder is actually sampling frames`,
      `frames=${globalOk.frames}`,
    );

    // Panel is usable without a console: live readout + a working button.
    const panel = await dbg.evaluate(() => {
      const el = document.querySelector("[data-scrolldebug]");
      const cs = getComputedStyle(el);
      const btn = el.querySelector("button");
      const r = btn.getBoundingClientRect();
      return {
        position: cs.position,
        readout: el.querySelector("pre")?.textContent ?? "",
        btnLabel: btn.textContent.trim(),
        btnH: Math.round(r.height),
        inViewport: r.top >= 0 && r.bottom <= window.innerHeight,
      };
    });
    check(
      panel.position === "fixed",
      `[${E} ${lang}] panel is fixed, so it cannot enter the flow`,
      panel.position,
    );
    check(
      /y \d+/.test(panel.readout),
      `[${E} ${lang}] panel shows a live readout`,
      JSON.stringify(panel.readout.slice(0, 40)),
    );
    check(
      panel.btnLabel === "Copy trace" && panel.btnH >= 30,
      `[${E} ${lang}] panel has a usable Copy trace button`,
      `"${panel.btnLabel}" ${panel.btnH}px`,
    );
    check(
      panel.inViewport,
      `[${E} ${lang}] panel is on screen without scrolling`,
    );

    // The panel must not move the numbers it exists to report.
    const dbgGeom = await dbg.evaluate(GEOMETRY);
    check(
      dbgGeom.sh === plainGeom.sh,
      `[${E} ${lang}] panel does not change document height`,
      `${plainGeom.sh} -> ${dbgGeom.sh}`,
    );
    check(
      dbgGeom.sw - dbgGeom.cw <= 0,
      `[${E} ${lang}] panel introduces no horizontal overflow`,
      `overflow=${dbgGeom.sw - dbgGeom.cw}`,
    );

    // Scrolling still works normally with the panel up.
    const scrolled = await dbg.evaluate(async () => {
      window.scrollTo({ top: 3000, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(r));
      return Math.round(window.scrollY);
    });
    check(
      scrolled === 3000,
      `[${E} ${lang}] scrolling is unaffected by the panel`,
      `y=${scrolled}`,
    );

    await dbg.close();
  }

  await browser.close();
}

console.log(notes.join("\n"));
if (failures.length) {
  console.log("\n" + failures.join("\n"));
  console.log(`\n${failures.length} FAILURE(S)`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${notes.length} checks passed.`);
}
