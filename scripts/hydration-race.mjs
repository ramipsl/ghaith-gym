/**
 * Regression harness for the swallowed-click race at the entry gate.
 *
 * The bug this exists for
 * -----------------------
 * The gate is server-rendered, so its buttons are painted before React has
 * attached a single handler. On localhost that window is invisible; against the
 * live Vercel edge it was one to two seconds, and roughly one cold visit in
 * eight lost its first click. The button reported `disabled:false` and
 * `pointer-events:auto`, absorbed the press, and did nothing — `sessionStorage`
 * never updated, the phase stayed `choosing`, and the reader sat on a door that
 * would not open with no reason to try again.
 *
 * Local testing could not have caught it: hydration on `localhost` finishes
 * before a test can click. So this harness manufactures the gap, by holding
 * back the application's JavaScript chunks while letting the HTML and CSS
 * through exactly as the server sent them.
 *
 * What is asserted
 * ----------------
 * Two different claims, and both matter:
 *
 *   - before hydration, nothing is clickable, focusable, or dressed as usable;
 *   - the *first* click after the controls report themselves enabled always
 *     registers — the fix would be worthless if it merely moved the race.
 *
 * The pass condition is zero swallowed clicks across randomized delays, not an
 * average or a rate.
 *
 * Usage: node scripts/hydration-race.mjs [--engine=webkit|chromium|all]
 *        HYDRATION_ATTEMPTS=30 (per engine, default 30)
 */
import { chromium, webkit } from "playwright";

const ORIGIN = process.env.ORIGIN ?? "http://localhost:3099";
const ATTEMPTS = Number(process.env.HYDRATION_ATTEMPTS ?? 30);
const MIN_DELAY = 250;
const MAX_DELAY = 3000;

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

/**
 * Holds the app's JS chunks for `delayMs`, letting everything else through.
 * The framework and app bundles are what carry hydration; CSS, fonts, images
 * and the document itself are untouched, so the gate paints on schedule.
 */
const delayHydration = (page, delayMs) =>
  page.route(/\/_next\/static\/chunks\/.*\.js(\?|$)/, async (route) => {
    await new Promise((r) => setTimeout(r, delayMs));
    await route.continue();
  });

const gateState = () => {
  const g = document.querySelector("[data-entry-gate]");
  if (!g) return null;
  const ar = g.querySelector('[data-entry-locale="ar"]');
  const en = g.querySelector('[data-entry-locale="en"]');
  const skip = g.querySelector("[data-entry-skip]");
  const panel = g.querySelector(".glass-panel");
  const cs = ar ? getComputedStyle(ar) : null;
  return {
    hydrated: g.getAttribute("data-entry-hydrated"),
    phase: g.getAttribute("data-entry-phase"),
    arDisabled: ar?.disabled ?? null,
    enDisabled: en?.disabled ?? null,
    skipDisabled: skip?.disabled ?? null,
    arOpacity: cs ? Number(cs.opacity) : null,
    arCursor: cs ? cs.cursor : null,
    panelH: panel ? Math.round(panel.getBoundingClientRect().height) : null,
    panelW: panel ? Math.round(panel.getBoundingClientRect().width) : null,
    statusText: g.querySelector("[role=status]")?.textContent?.trim() ?? "",
    activeIsButton: document.activeElement?.tagName === "BUTTON",
    activeLocale:
      document.activeElement?.getAttribute?.("data-entry-locale") ?? null,
    stored: (() => {
      try {
        return sessionStorage.getItem("ghaith:entry");
      } catch {
        return null;
      }
    })(),
  };
};

/** Clicks the raw coordinates of a control, bypassing actionability waits. */
const clickBox = async (page, selector) => {
  const box = await page.locator(selector).boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  return true;
};

/** Polls in-page until the control reports itself enabled. Returns elapsed ms. */
const waitUntilEnabled = async (page, selector, timeout = 30000) => {
  const t0 = Date.now();
  for (;;) {
    const enabled = await page
      .evaluate((s) => {
        const el = document.querySelector(s);
        return Boolean(el) && !el.disabled;
      }, selector)
      .catch(() => false);
    if (enabled) return Date.now() - t0;
    if (Date.now() - t0 > timeout) return -1;
    await new Promise((r) => setTimeout(r, 10));
  }
};

for (const engine of ENGINES) {
  const browser = await engine.launcher.launch();
  const E = engine.name;

  // === Detailed single run: the pre-hydration contract =====================
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await delayHydration(page, 2500);
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-entry-gate]").waitFor({ state: "visible" });

    const before = await page.evaluate(gateState);
    check(Boolean(before), `[${E}] 1. the gate is visible before hydration`);
    check(
      before.hydrated === "false",
      `[${E}] the gate reports itself un-hydrated`,
      String(before.hydrated),
    );
    check(
      before.arDisabled === true &&
        before.enDisabled === true &&
        before.skipDisabled === true,
      `[${E}] 2. every action is natively disabled before hydration`,
      `ar=${before.arDisabled} en=${before.enDisabled} skip=${before.skipDisabled}`,
    );
    check(
      before.arOpacity !== null && before.arOpacity < 1,
      `[${E}] 4. disabled styling is visually apparent`,
      `opacity=${before.arOpacity} cursor=${before.arCursor}`,
    );
    check(
      /لحظة واحدة|One moment/.test(before.statusText),
      `[${E}] a bilingual "one moment" status explains the wait`,
      before.statusText,
    );
    check(
      !before.activeIsButton,
      `[${E}] 5. no action is focusable before hydration`,
      `active=${before.activeLocale ?? "(not a button)"}`,
    );

    // 3. Clicking the visible location must change nothing.
    const urlBefore = page.url();
    await clickBox(page, '[data-entry-locale="en"]');
    await clickBox(page, "[data-entry-skip]");
    await page.waitForTimeout(300);
    const afterClick = await page.evaluate(gateState);
    check(
      afterClick.stored === null && page.url() === urlBefore,
      `[${E}] 3. pre-hydration clicks change neither route nor sessionStorage`,
      `stored=${afterClick.stored} url=${page.url() === urlBefore ? "unchanged" : page.url()}`,
    );

    // 6/13. Enabling tracks hydration, and does not move the layout.
    const enabledAfter = await waitUntilEnabled(
      page,
      '[data-entry-locale="ar"]',
    );
    check(
      enabledAfter >= 0,
      `[${E}] 6. controls enable after hydration`,
      `${enabledAfter}ms after the gate appeared (JS held 2500ms)`,
    );
    const after = await page.evaluate(gateState);
    check(
      after.panelH === before.panelH && after.panelW === before.panelW,
      `[${E}] 13. no layout shift when the controls enable`,
      `${before.panelW}x${before.panelH} -> ${after.panelW}x${after.panelH}`,
    );
    check(
      after.activeLocale === "ar",
      `[${E}] 12. focus moves to the default language after hydration`,
      `active=${after.activeLocale}`,
    );
    await context.close();
  }

  // === 10. "Enter without videos" on its first enabled click ==============
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await delayHydration(page, 1500);
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-entry-gate]").waitFor({ state: "visible" });
    await waitUntilEnabled(page, "[data-entry-skip]");
    await clickBox(page, "[data-entry-skip]");
    const gone = await page
      .waitForFunction(
        () => document.querySelectorAll("[data-entry-gate]").length === 0,
        undefined,
        { timeout: 15000 },
      )
      .then(() => true)
      .catch(() => false);
    check(gone, `[${E}] 10. skip works on its first enabled click`);
    await context.close();
  }

  // === 11. Retry on its first enabled click after a failure ===============
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await delayHydration(page, 1200);
    let failNext = true;
    await page.route(/854\.mp4/, async (route) => {
      if (failNext) return route.abort();
      return route.continue();
    });
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-entry-gate]").waitFor({ state: "visible" });
    await waitUntilEnabled(page, '[data-entry-locale="ar"]');
    await clickBox(page, '[data-entry-locale="ar"]');

    const retry = page.locator("[data-entry-gate] button", {
      hasText: /إعادة المحاولة|Retry/,
    });
    const appeared = await retry
      .waitFor({ state: "visible", timeout: 20000 })
      .then(() => true)
      .catch(() => false);
    check(appeared, `[${E}] the failure surfaces a Retry control`);
    if (appeared) {
      const retryEnabled = await page.evaluate(() => {
        const b = [
          ...document.querySelectorAll("[data-entry-gate] button"),
        ].find((x) => /إعادة المحاولة|Retry/.test(x.textContent ?? ""));
        return b ? !b.disabled : null;
      });
      check(
        retryEnabled === true,
        `[${E}] Retry is enabled once hydrated`,
        String(retryEnabled),
      );
      failNext = false;
      await retry.click();
      const recovered = await page
        .waitForFunction(
          () => document.querySelectorAll("[data-entry-gate]").length === 0,
          undefined,
          { timeout: 40000 },
        )
        .then(() => true)
        .catch(() => false);
      check(recovered, `[${E}] 11. Retry works on its first enabled click`);
    }
    await context.close();
  }

  // === 7/8/9. Randomized delays: the first enabled click always registers ==
  let swallowed = 0;
  let storedTwice = 0;
  let cacheLost = 0;
  const enableLags = [];

  for (let i = 0; i < ATTEMPTS; i += 1) {
    const delay =
      MIN_DELAY + Math.floor(Math.random() * (MAX_DELAY - MIN_DELAY + 1));
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    const videoReqs = [];
    page.on("request", (r) => {
      if (/\.mp4(\?|$)/.test(r.url())) videoReqs.push(r.url());
    });
    await delayHydration(page, delay);
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-entry-gate]").waitFor({ state: "visible" });

    const lag = await waitUntilEnabled(page, '[data-entry-locale="en"]');
    enableLags.push(lag);

    // The instant it reports enabled — no settle, no retry.
    await clickBox(page, '[data-entry-locale="en"]');
    await page.waitForTimeout(250);

    const stored = await page.evaluate(() => {
      try {
        return {
          value: sessionStorage.getItem("ghaith:entry"),
          keys: Object.keys(sessionStorage).filter((k) =>
            k.startsWith("ghaith:"),
          ).length,
        };
      } catch {
        return { value: null, keys: 0 };
      }
    });
    if (stored.value !== "en") swallowed += 1;
    if (stored.keys > 1) storedTwice += 1;

    // 9. The prepared videos survive the selection (and its navigation).
    const gone = await page
      .waitForFunction(
        () => document.querySelectorAll("[data-entry-gate]").length === 0,
        undefined,
        { timeout: 60000 },
      )
      .then(() => true)
      .catch(() => false);
    if (gone) {
      const unique = new Set(videoReqs).size;
      if (unique !== 3 || videoReqs.length !== 3) cacheLost += 1;
    }
    await context.close();
  }

  const avgLag = Math.round(
    enableLags.reduce((a, b) => a + b, 0) / enableLags.length,
  );
  check(
    swallowed === 0,
    `[${E}] 7. first enabled click always registers`,
    `${ATTEMPTS} attempts, ${swallowed} swallowed, enable lag avg ${avgLag}ms`,
  );
  check(
    storedTwice === 0,
    `[${E}] 8. the language is stored exactly once`,
    `${storedTwice} attempts wrote more than one key`,
  );
  check(
    cacheLost === 0,
    `[${E}] 9. the three prepared videos stay cached through selection`,
    `${cacheLost} attempts re-fetched`,
  );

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
