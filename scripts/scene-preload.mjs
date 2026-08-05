/**
 * Regression harness for the scene preloader and the entry gate.
 *
 * The bug this exists for
 * -----------------------
 * The scenes seek rather than play, and a `<video src="/video/…">` answers a
 * seek by asking the network for a byte range. Range support and immutable
 * caching on the origin are both correct — verified against production — but a
 * cold visitor still paid a round trip *per seek*. Measured against the live
 * deployment before the preloader existed, scrubbing one scene issued 3 extra
 * requests in WebKit and 14 in Chromium, pulling 17.4MB over the wire. That is
 * the stutter. The fix downloads each file once into a Blob and hands the
 * element an object URL, so a seek becomes a local memory read.
 *
 * What replaced the phased loader
 * -------------------------------
 * An earlier design let readers in as soon as scene one had landed and fetched
 * the rest behind them. It made the first paint quick but the experience
 * ragged: a visitor who had already waited through a loader could still reach
 * scene two and find a poster. Now all three files — 2.74MB total, the same
 * 854 derivatives on every viewport — arrive before anyone enters, and the wait
 * is spent on the language selector the site has to show anyway.
 *
 * So the ordering assertions here are the opposite of the ones they replaced:
 * nothing may be deferred, and the gate may not lift until every scene can
 * paint its parked frame.
 *
 * Usage: node scripts/scene-preload.mjs [--engine=webkit|chromium|all]
 */
import { chromium, webkit } from "playwright";

const ORIGIN = process.env.ORIGIN ?? "http://localhost:3099";
const FRAME = 1 / 24;
const EXPECTED = [
  "/video/scene-01-entering-854.mp4",
  "/video/scene-02-detail-854.mp4",
  "/video/scene-03-transition-854.mp4",
];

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

/** Counts object URLs and records `play()` calls, before page scripts run. */
const INSTRUMENT = () => {
  window.__objectUrls = { created: 0, revoked: 0 };
  const create = URL.createObjectURL;
  const revoke = URL.revokeObjectURL;
  URL.createObjectURL = function (...args) {
    window.__objectUrls.created += 1;
    return create.apply(this, args);
  };
  URL.revokeObjectURL = function (...args) {
    window.__objectUrls.revoked += 1;
    return revoke.apply(this, args);
  };

  window.__playCalls = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    window.__playCalls.push(this.currentSrc || "(none)");
    return play.call(this);
  };

  window.__geom = [];
  const sample = () => {
    window.__geom.push({
      sh: document.documentElement.scrollHeight,
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
      y: Math.round(window.scrollY),
      gate: document.querySelectorAll("[data-entry-gate]").length,
    });
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
};

const newPage = async (browser, opts = {}) => {
  const context = await browser.newContext({
    viewport: opts.mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    deviceScaleFactor: opts.mobile ? 2 : 1,
    reducedMotion: opts.reducedMotion ? "reduce" : "no-preference",
  });
  const page = await context.newPage();
  await page.addInitScript(INSTRUMENT);

  const requests = [];
  const finished = new Set();
  page.on("request", (r) => {
    if (/\.(mp4|webm)(\?|$)/.test(r.url())) {
      requests.push({ url: new URL(r.url()).pathname, at: Date.now() });
    }
  });
  page.on("requestfinished", (r) => {
    if (/\.(mp4|webm)(\?|$)/.test(r.url()))
      finished.add(new URL(r.url()).pathname);
  });
  return { context, page, requests, finished };
};

const gate = (page) => page.locator("[data-entry-gate]");
const waitForGate = (page) =>
  gate(page).waitFor({ state: "visible", timeout: 20000 });
const waitForEntry = (page, timeout = 90000) =>
  page.waitForFunction(
    () => document.querySelectorAll("[data-entry-gate]").length === 0,
    undefined,
    { timeout },
  );

/** Holds every video response until the returned function is called. */
const holdVideos = async (page) => {
  let release;
  const held = new Promise((r) => (release = r));
  await page.route(/854\.mp4/, async (route) => {
    await held;
    await route.continue();
  });
  return release;
};

const scrub = (page, selector) =>
  page.evaluate(async (sel) => {
    const sec = document.querySelector(sel);
    const stage = sec.querySelector(".scene-stage");
    const video = sec.querySelector("video");
    const top = sec.getBoundingClientRect().top + window.scrollY;
    const travel = sec.offsetHeight - window.innerHeight;
    let worst = 0;
    const visit = async (p) => {
      window.scrollTo({
        top: Math.round(top + travel * p),
        behavior: "instant",
      });
      await new Promise((r) => setTimeout(r, 200));
      const cssP = Number(stage.style.getPropertyValue("--p") || 0);
      const dur = video.duration;
      if (Number.isFinite(dur) && dur > 0) {
        worst = Math.max(worst, Math.abs(video.currentTime - cssP * dur));
      }
    };
    const points = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];
    for (const p of points) await visit(p);
    for (const p of [...points].reverse()) await visit(p);
    return Number(worst.toFixed(4));
  }, selector);

for (const engine of ENGINES) {
  const browser = await engine.launcher.launch();
  const E = engine.name;

  // === The main path: choose a language, everything is ready, enter ========
  for (const mobile of [false, true]) {
    const label = `[${E} ${mobile ? "mobile" : "desktop"}]`;
    const { context, page, requests, finished } = await newPage(browser, {
      mobile,
    });
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await waitForGate(page);
    check(true, `${label} the entry gate opens on a fresh session`);

    // --- 1/2/3. only the three 854 files, once each -----------------------
    await page.waitForFunction(
      () => document.querySelectorAll("[data-entry-gate]").length === 1,
      undefined,
      { timeout: 5000 },
    );
    await page.locator('[data-entry-locale="ar"]').click();
    await waitForEntry(page);

    const paths = requests.map((r) => r.url);
    check(
      paths.length === 3 && EXPECTED.every((u) => paths.includes(u)),
      `${label} downloads exactly the three 854 files`,
      paths.join(", "),
    );
    check(
      !paths.some((u) => u.includes("1280")),
      `${label} never requests a 1280 derivative`,
      paths.filter((u) => u.includes("1280")).join(", "),
    );
    check(
      !paths.some((u) => u.endsWith(".webm")),
      `${label} never requests WebM`,
    );
    check(
      new Set(paths).size === paths.length,
      `${label} no file is requested twice`,
    );

    // --- 4. everything was ready before the gate lifted -------------------
    check(
      finished.size === 3,
      `${label} all three finished before the gate dismissed`,
      `${finished.size}/3`,
    );
    const ready = await page.evaluate(
      () => document.querySelectorAll('video[data-ready="true"]').length,
    );
    check(
      ready === 3,
      `${label} all three scenes are parked on entry`,
      `${ready}/3`,
    );

    // --- 15. no layout shift, no height change, no scroll jump ------------
    const geom = await page.evaluate(() => {
      const g = window.__geom;
      const withGate = g.filter((s) => s.gate > 0);
      const without = g.filter((s) => s.gate === 0);
      return {
        maxOverflow: Math.max(...g.map((s) => s.sw - s.cw)),
        shWith: withGate.at(-1)?.sh ?? null,
        shWithout: without.at(-1)?.sh ?? null,
        maxY: Math.max(...g.map((s) => s.y)),
      };
    });
    check(
      geom.shWith === geom.shWithout,
      `${label} the gate does not change document height`,
      `with=${geom.shWith} without=${geom.shWithout}`,
    );
    check(
      geom.maxOverflow <= 0,
      `${label} the gate adds no horizontal overflow`,
      `max=${geom.maxOverflow}`,
    );
    check(
      geom.maxY === 0,
      `${label} the page never scrolled while the gate was up`,
      `maxY=${geom.maxY}`,
    );

    // --- 12/13. every scene scrubs with no network ------------------------
    const before = requests.length;
    let worstAll = 0;
    for (const sel of ["#experience", "#disciplines", "#contact"]) {
      worstAll = Math.max(worstAll, await scrub(page, sel));
    }
    check(
      requests.length === before,
      `${label} zero requests while scrubbing all three scenes`,
      `${requests.length - before} extra`,
    );
    check(
      worstAll <= FRAME * 1.5,
      `${label} progress -> currentTime accurate both ways, all scenes`,
      `worst ${worstAll}s (one frame = ${FRAME.toFixed(4)}s)`,
    );

    // --- 14/18. never played, one object URL each, none leaked ------------
    const plays = await page.evaluate(() => window.__playCalls);
    check(
      plays.length === 0,
      `${label} video.play() is never called`,
      `${plays.length}`,
    );
    const urls = await page.evaluate(() => window.__objectUrls);
    check(
      urls.created === 3 && urls.revoked === 0,
      `${label} one object URL per file, none leaked`,
      `created=${urls.created} revoked=${urls.revoked}`,
    );

    // --- 11. crossing the old breakpoint downloads nothing ----------------
    const atResize = requests.length;
    await page.setViewportSize(
      mobile ? { width: 1440, height: 900 } : { width: 390, height: 844 },
    );
    await page.waitForTimeout(1500);
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    await page.waitForTimeout(1500);
    check(
      requests.length === atResize,
      `${label} crossing the old 767px breakpoint downloads nothing`,
      `${requests.length - atResize} extra`,
    );

    await context.close();
  }

  // === 5/6. choosing before vs after readiness =============================
  {
    const { context, page } = await newPage(browser);
    const release = await holdVideos(page);
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await waitForGate(page);

    await page.locator('[data-entry-locale="en"]').click();
    await page.waitForTimeout(1200);

    const waiting = await page.evaluate(() => {
      const g = document.querySelector("[data-entry-gate]");
      return {
        present: Boolean(g),
        phase: g?.getAttribute("data-entry-phase"),
        spinner: Boolean(g?.querySelector(".entry-gate__spinner")),
        active: g
          ?.querySelector('[data-entry-selected="true"]')
          ?.getAttribute("data-entry-locale"),
        status: g?.querySelector("[role=status]")?.textContent?.trim(),
        percent: /\d+\s*%/.test(g?.textContent ?? ""),
      };
    });
    check(waiting.present, `[${E}] choosing early keeps the gate up`);
    check(
      waiting.phase === "preparing",
      `[${E}] the gate reports "preparing"`,
      waiting.phase ?? "-",
    );
    check(waiting.spinner, `[${E}] a spinner is shown while preparing`);
    check(
      waiting.active === "en",
      `[${E}] the chosen language stays active`,
      waiting.active ?? "-",
    );
    check(
      !waiting.percent,
      `[${E}] no percentage is ever displayed`,
      waiting.status ?? "",
    );

    release();
    await waitForEntry(page);
    check(true, `[${E}] the gate dismisses once everything is ready`);
    await context.close();
  }

  {
    // Choosing *after* readiness must dismiss without a preparing phase.
    const { context, page } = await newPage(browser);
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await waitForGate(page);
    await page.waitForFunction(
      () => document.querySelectorAll('video[data-ready="true"]').length === 3,
      undefined,
      { timeout: 60000 },
    );
    const t0 = Date.now();
    await page.locator('[data-entry-locale="ar"]').click();
    await waitForEntry(page, 5000);
    check(
      Date.now() - t0 < 2000,
      `[${E}] choosing after readiness enters immediately`,
      `${Date.now() - t0}ms`,
    );
    await context.close();
  }

  // === 7. Enter without videos ============================================
  {
    const { context, page, requests } = await newPage(browser);
    const release = await holdVideos(page);
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await waitForGate(page);

    const skip = page.locator("[data-entry-skip]");
    check(
      await skip.isVisible(),
      `[${E}] the escape hatch is offered immediately`,
    );
    await skip.click();
    await waitForEntry(page, 10000);
    const atSkip = requests.length;
    release();
    await page.waitForTimeout(2500);

    check(
      requests.length === atSkip,
      `[${E}] skip aborts downloads and never retries`,
      `${requests.length - atSkip} after skip`,
    );
    const state = await page.evaluate(() => ({
      sources: document.querySelectorAll("#disciplines video source").length,
      posters: document.querySelectorAll("#disciplines img").length,
      ctas: document.querySelectorAll("#contact a.btn").length,
    }));
    check(state.sources === 0, `[${E}] skip attaches no video source`);
    check(state.posters > 0, `[${E}] skip keeps the posters`);
    check(state.ctas > 0, `[${E}] skip keeps the CTAs`);

    // Scrubbing must still make no range requests.
    const beforeScrub = requests.length;
    await page.evaluate(async () => {
      const s = document.querySelector("#disciplines");
      const top = s.getBoundingClientRect().top + window.scrollY;
      const travel = s.offsetHeight - window.innerHeight;
      for (const p of [0.2, 0.5, 0.8, 0.4]) {
        window.scrollTo({
          top: Math.round(top + travel * p),
          behavior: "instant",
        });
        await new Promise((r) => setTimeout(r, 150));
      }
    });
    check(
      requests.length === beforeScrub,
      `[${E}] no range requests after skip`,
      `${requests.length - beforeScrub} extra`,
    );

    // 8 (skip variant): switching language keeps the choice, no gate.
    await page.evaluate(() => {
      [...document.querySelectorAll("header a[hreflang]")]
        .find((a) => a.getAttribute("hreflang") === "en")
        .click();
    });
    await page.waitForFunction(
      () => document.documentElement.lang.startsWith("en"),
      undefined,
      { timeout: 15000 },
    );
    await page.waitForTimeout(1500);
    check(
      (await gate(page).count()) === 0,
      `[${E}] the gate does not return after a locale switch (skipped)`,
    );
    check(
      requests.length === beforeScrub,
      `[${E}] a locale switch after skip downloads nothing`,
      `${requests.length - beforeScrub} extra`,
    );
    await context.close();
  }

  // === 8. Language switching after a normal entry ==========================
  {
    const { context, page, requests } = await newPage(browser);
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await waitForGate(page);
    await page.locator('[data-entry-locale="ar"]').click();
    await waitForEntry(page);
    const atSwitch = requests.length;

    await page.evaluate(() => {
      const s = document.querySelector("#disciplines");
      const top = s.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: Math.round(top + (s.offsetHeight - window.innerHeight) * 0.5),
        behavior: "instant",
      });
    });
    await page.waitForTimeout(500);
    const yBefore = await page.evaluate(() => Math.round(window.scrollY));

    await page.evaluate(() => {
      [...document.querySelectorAll("header a[hreflang]")]
        .find((a) => a.getAttribute("hreflang") === "en")
        .click();
    });
    await page.waitForFunction(
      () => document.documentElement.lang.startsWith("en"),
      undefined,
      { timeout: 15000 },
    );
    await page.waitForTimeout(1500);

    check(
      (await gate(page).count()) === 0,
      `[${E}] the gate does not return after a locale switch`,
    );
    check(
      requests.length === atSwitch,
      `[${E}] a locale switch downloads nothing`,
      `${requests.length - atSwitch} extra`,
    );
    const yAfter = await page.evaluate(() => Math.round(window.scrollY));
    check(
      yAfter === yBefore,
      `[${E}] the existing locale-switch scroll fix still holds`,
      `${yBefore} -> ${yAfter}`,
    );
    const urls = await page.evaluate(() => window.__objectUrls);
    check(
      urls.created === 3,
      `[${E}] a locale switch creates no new object URLs`,
      `created=${urls.created}`,
    );
    await context.close();
  }

  // === 9. A fresh session asks again =======================================
  {
    const { context, page } = await newPage(browser);
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await waitForGate(page);
    check(true, `[${E}] a brand-new session shows the selector again`);
    await context.close();
  }

  // === 10. Reduced motion ==================================================
  {
    const { context, page, requests } = await newPage(browser, {
      reducedMotion: true,
    });
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await waitForGate(page);
    check(true, `[${E} reduced] the language selector still appears`);
    await page.locator('[data-entry-locale="ar"]').click();
    await waitForEntry(page, 10000);
    await page.waitForTimeout(1500);
    check(
      requests.length === 0,
      `[${E} reduced] downloads no video at all`,
      `${requests.length}`,
    );
    check(
      (await page.locator("#disciplines video").count()) === 0,
      `[${E} reduced] renders the poster version, no video element`,
    );
    await context.close();
  }

  // === 16. Keyboard accessibility ==========================================
  for (const lang of ["ar", "en"]) {
    const { context, page } = await newPage(browser);
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await waitForGate(page);

    // The gate is server-rendered, so it is visible before React has hydrated
    // and run the focus effect. Wait for focus rather than sampling once.
    const focusLanded = await page
      .waitForFunction(
        () =>
          document
            .querySelector("[data-entry-gate]")
            ?.contains(document.activeElement) ?? false,
        undefined,
        { timeout: 10000 },
      )
      .then(() => true)
      .catch(() => false);

    const dialog = await page.evaluate(() => {
      const g = document.querySelector("[data-entry-gate]");
      return {
        role: g?.getAttribute("role"),
        modal: g?.getAttribute("aria-modal"),
        label: g?.getAttribute("aria-label"),
      };
    });
    check(
      dialog.role === "dialog",
      `[${E} ${lang}] the gate is a dialog`,
      dialog.role ?? "-",
    );
    check(dialog.modal === "true", `[${E} ${lang}] it is aria-modal`);
    check(
      Boolean(
        dialog.label &&
        /اختر اللغة/.test(dialog.label) &&
        /Choose/.test(dialog.label),
      ),
      `[${E} ${lang}] its label is bilingual`,
      dialog.label ?? "-",
    );
    check(focusLanded, `[${E} ${lang}] focus moves into the gate`);

    // Tab to the target button and activate it with the keyboard.
    const reached = await page.evaluate(async (target) => {
      const btn = document.querySelector(`[data-entry-locale="${target}"]`);
      btn.focus();
      const outline = getComputedStyle(btn).outlineStyle;
      return { focused: document.activeElement === btn, outline };
    }, lang);
    check(reached.focused, `[${E} ${lang}] the language button is focusable`);
    await page.keyboard.press("Enter");
    await waitForEntry(page);
    check(true, `[${E} ${lang}] Enter activates the choice`);

    const focusAfter = await page.evaluate(
      () => document.activeElement?.id ?? "",
    );
    check(
      focusAfter === "main",
      `[${E} ${lang}] focus is restored to the page`,
      focusAfter || "(body)",
    );
    await context.close();
  }

  // === 17. Network failure =================================================
  {
    const { context, page } = await newPage(browser);
    await page.route(/854\.mp4/, (route) => route.abort());
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await waitForGate(page);
    await page.locator('[data-entry-locale="ar"]').click();

    const retry = page.locator("[data-entry-gate] button", {
      hasText: /إعادة المحاولة|Retry/,
    });
    const offered = await retry
      .waitFor({ state: "visible", timeout: 20000 })
      .then(() => true)
      .catch(() => false);
    check(offered, `[${E}] a failed download offers Retry`);
    check(
      await page.locator("[data-entry-skip]").isVisible(),
      `[${E}] a failed download still offers Enter without videos`,
    );
    check(
      (await page.evaluate(() =>
        document
          .querySelector("[data-entry-gate]")
          ?.getAttribute("data-entry-phase"),
      )) === "failed",
      `[${E}] the gate reports the failure`,
    );

    // Never permanently locked: the escape hatch still works.
    await page.locator("[data-entry-skip]").click();
    await waitForEntry(page, 10000);
    const scrolled = await page.evaluate(async () => {
      window.scrollTo({ top: 2500, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(r));
      return Math.round(window.scrollY);
    });
    check(
      scrolled === 2500,
      `[${E}] the page is never left scroll-locked`,
      `y=${scrolled}`,
    );
    await context.close();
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
