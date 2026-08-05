/**
 * Regression harness for locale switching and the reader's place on the page.
 *
 * The bug this exists for
 * -----------------------
 * Next's router scrolls on navigation by default, and switching locale is a
 * navigation. `LanguageSwitcher` did not opt out, so every switch threw the
 * reader somewhere else — and the damage depended on what happened to be in
 * the URL bar at the time:
 *
 *   - no hash      -> scrolled to the top of the document
 *   - a stale hash -> scrolled back to whichever anchor was last clicked,
 *                     often several sections above the reader
 *   - the current section's hash -> scrolled to that section's *start*, which
 *                     inside the 280vh `#disciplines` scene means being dumped
 *                     at scene progress 0 from wherever you were
 *
 * All three collapsed scene progress to 0. None of them are browser-specific,
 * though they are most obvious in a long sticky scene.
 *
 * What is asserted
 * ----------------
 * Position is checked twice, in two different currencies, because they answer
 * different questions:
 *
 *   - absolute `scrollY` and normalized thumb position: did the page move?
 *   - scene-relative progress: is the reader still looking at the same moment
 *     of the same scene?
 *
 * A locale switch legitimately changes section offsets a little, because
 * Arabic and English do not set to the same height — the story section above
 * `#disciplines` differs by enough to move the scene start ~54–92px. That is
 * real content, not a defect, so scene progress is allowed a small tolerance
 * while `scrollY` is required to be exact.
 *
 * Engines
 * -------
 * Runs in WebKit (the engine Safari ships) and Chromium. WebKit is the point:
 * the report that started this came from Safari. Real Safari via `safaridriver`
 * needs "Allow Remote Automation" enabled by hand, so it cannot run here.
 *
 * Usage: node scripts/locale-scroll.mjs [--engine=webkit|chromium|all]
 */
import { chromium, webkit } from "playwright";
import { enterSite } from "./enter-site.mjs";

const ORIGIN = process.env.ORIGIN ?? "http://localhost:3013";
const SCENE = "#disciplines";
/** Section offsets differ between locales by up to ~92px on a 1296px travel. */
const PROGRESS_TOLERANCE = 0.09;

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

/** Absolute and scene-relative position, read together. */
const PROBE = (sceneSel) => {
  const de = document.documentElement;
  const s = document.querySelector(sceneSel);
  const top = s.getBoundingClientRect().top + window.scrollY;
  const travel = s.offsetHeight - window.innerHeight;
  return {
    y: Math.round(window.scrollY),
    sh: de.scrollHeight,
    ih: window.innerHeight,
    norm: Number(
      (window.scrollY / (de.scrollHeight - window.innerHeight)).toFixed(4),
    ),
    sceneTop: Math.round(top),
    sceneProgress: Number(
      Math.max(0, Math.min(1, (window.scrollY - top) / travel)).toFixed(3),
    ),
    hash: location.hash,
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
  };
};

/** Which section fills the middle of the viewport right now. */
const ACTIVE_SECTION = () => {
  const mid = window.innerHeight / 2;
  const hit = [...document.querySelectorAll("main > section")].find((s) => {
    const r = s.getBoundingClientRect();
    return r.top <= mid && r.bottom >= mid;
  });
  return hit ? hit.id : "-";
};

/** Clicks the other locale the way a reader does, then waits for the swap. */
const switchLocale = async (page, to) => {
  await page.evaluate((t) => {
    const link = [...document.querySelectorAll("header a[hreflang]")].find(
      (a) => a.getAttribute("hreflang") === t,
    );
    link.click();
  }, to);
  // Deterministic readiness: the <html lang> attribute is what the new locale
  // layout changes, so wait for that rather than for a duration.
  await page.waitForFunction(
    (t) => document.documentElement.lang.startsWith(t),
    to,
    { timeout: 15000 },
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
};

for (const engine of ENGINES) {
  const browser = await engine.launcher.launch();
  const E = engine.name;

  // --- 1. Inside the second scroll scene, at five progress points ----------
  for (const from of ["ar", "en"]) {
    const to = from === "ar" ? "en" : "ar";
    for (const hashState of ["none", "stale", "own"]) {
      for (const target of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        const page = await browser.newPage({
          viewport: { width: 1440, height: 900 },
        });
        await page.goto(`${ORIGIN}/${from}`, { waitUntil: "networkidle" });
        await enterSite(page);
        await page.evaluate(() => document.fonts.ready);

        if (hashState === "stale") {
          await page.evaluate(() =>
            document.querySelector('header a[href="#training"]').click(),
          );
          await page.waitForTimeout(1200);
        } else if (hashState === "own") {
          await page.evaluate(() => {
            location.hash = "#disciplines";
          });
          await page.waitForTimeout(800);
        }

        await page.evaluate(
          ([sel, t]) => {
            const s = document.querySelector(sel);
            const top = s.getBoundingClientRect().top + window.scrollY;
            const travel = s.offsetHeight - window.innerHeight;
            window.scrollTo({
              top: Math.round(top + travel * t),
              behavior: "instant",
            });
          },
          [SCENE, target],
        );
        await page.waitForTimeout(600);

        const before = await page.evaluate(PROBE, SCENE);
        const beforeSection = await page.evaluate(ACTIVE_SECTION);

        await switchLocale(page, to);

        const after = await page.evaluate(PROBE, SCENE);
        const afterSection = await page.evaluate(ACTIVE_SECTION);
        const label = `[${E} ${from}->${to} hash:${hashState} p=${target}]`;

        check(
          after.y === before.y,
          `${label} scrollY is untouched by the locale switch`,
          `${before.y} -> ${after.y}`,
        );
        check(
          after.y > 5,
          `${label} does not jump to the document top`,
          `y=${after.y}`,
        );
        check(
          after.sceneProgress > 0.02 || target <= 0.02,
          `${label} does not jump to the scene start`,
          `progress ${before.sceneProgress} -> ${after.sceneProgress}`,
        );
        check(
          Math.abs(after.sceneProgress - before.sceneProgress) <=
            PROGRESS_TOLERANCE,
          `${label} scene progress is preserved`,
          `${before.sceneProgress} -> ${after.sceneProgress}`,
        );
        check(
          afterSection === beforeSection,
          `${label} the same section stays active`,
          `${beforeSection} -> ${afterSection}`,
        );
        check(
          Math.abs(after.norm - before.norm) < 0.01,
          `${label} no normalized scrollbar regression`,
          `${before.norm} -> ${after.norm}`,
        );
        check(
          after.hash === before.hash,
          `${label} the hash is preserved`,
          `"${before.hash}" -> "${after.hash}"`,
        );
        check(
          after.lang.startsWith(to) &&
            after.dir === (to === "ar" ? "rtl" : "ltr"),
          `${label} locale and direction actually changed`,
          `lang=${after.lang} dir=${after.dir}`,
        );
        await page.close();
      }
    }
  }

  // --- 2. The other positions a reader can switch from --------------------
  const positions = [
    { name: "top", go: async () => {} },
    {
      name: "just-after-the-scene",
      go: async (page) =>
        page.evaluate(() => {
          const s = document.querySelector("#disciplines");
          window.scrollTo({
            top: Math.round(
              s.getBoundingClientRect().top +
                window.scrollY +
                s.offsetHeight +
                40,
            ),
            behavior: "instant",
          });
        }),
    },
    {
      name: "after-navbar-anchor",
      go: async (page) => {
        await page.evaluate(() =>
          document.querySelector('header a[href="#branches"]').click(),
        );
        await page.waitForTimeout(1400);
      },
    },
  ];

  for (const from of ["ar", "en"]) {
    const to = from === "ar" ? "en" : "ar";
    for (const pos of positions) {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 900 },
      });
      await page.goto(`${ORIGIN}/${from}`, { waitUntil: "networkidle" });
      await enterSite(page);
      await page.evaluate(() => document.fonts.ready);
      await pos.go(page);
      await page.waitForTimeout(600);

      const before = await page.evaluate(PROBE, SCENE);
      await switchLocale(page, to);
      const after = await page.evaluate(PROBE, SCENE);
      const label = `[${E} ${from}->${to} at:${pos.name}]`;

      check(
        after.y === before.y,
        `${label} scrollY is untouched`,
        `${before.y} -> ${after.y}`,
      );
      check(
        after.hash === before.hash,
        `${label} hash preserved`,
        `"${before.hash}" -> "${after.hash}"`,
      );
      await page.close();
    }
  }

  // --- 3. Switching back and forth repeatedly must not drift --------------
  for (const start of ["ar", "en"]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    await page.goto(`${ORIGIN}/${start}`, { waitUntil: "networkidle" });
    await enterSite(page);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate((sel) => {
      const s = document.querySelector(sel);
      const top = s.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: Math.round(top + (s.offsetHeight - window.innerHeight) * 0.5),
        behavior: "instant",
      });
    }, SCENE);
    await page.waitForTimeout(600);

    const first = await page.evaluate(PROBE, SCENE);
    let current = start;
    for (let i = 0; i < 6; i += 1) {
      current = current === "ar" ? "en" : "ar";
      await switchLocale(page, current);
    }
    const last = await page.evaluate(PROBE, SCENE);
    check(
      last.y === first.y,
      `[${E}] six round-trip locale switches do not drift scrollY`,
      `${first.y} -> ${last.y}`,
    );
    check(
      current === start,
      `[${E}] ended back on the starting locale`,
      `${start} -> ${current}`,
    );
    await page.close();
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
