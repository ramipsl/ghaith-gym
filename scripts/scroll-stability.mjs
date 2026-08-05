/**
 * Regression harness for unsolicited page movement.
 *
 * The bug this exists for
 * -----------------------
 * `Carousel` used to decide whether to render its control row from a *measured*
 * card count that started at zero. The server HTML and the first client paint
 * therefore had no controls; a post-mount effect measured the track, flipped
 * the row on, and inserted 80px into the middle of the page for each carousel.
 * A reader who was already scrolling saw everything below that point slide
 * *down* by 160px — which, at an unchanged scroll offset, looks exactly like
 * the page jumping back upward.
 *
 * Note that `window.scrollY` never went backwards while this happened, so a
 * test that only watches the scroll offset does not catch it. The assertions
 * below therefore watch three things at once:
 *
 *   1. scrollY never decreases during a downward-only scroll,
 *   2. no section moves within the document while the reader scrolls,
 *   3. the document's height does not change under them,
 *
 * and additionally check the *cause* directly: the server-rendered HTML must
 * already contain the controls, because anything the client adds afterwards is
 * a layout shift by definition.
 *
 * Scrolling starts immediately after `domcontentloaded` — before fonts, media
 * and hydration have settled — because that is the window the bug lived in.
 *
 * Usage: node scripts/scroll-stability.mjs
 */
import puppeteer from "puppeteer-core";
import { enterSite } from "./enter-site.mjs";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ORIGIN = process.env.ORIGIN ?? "http://localhost:3013";

const VIEWPORTS = [
  { w: 1440, h: 900 },
  { w: 1280, h: 720 },
  { w: 768, h: 1024 },
  { w: 390, h: 844 },
];

const failures = [];
const notes = [];
const check = (ok, label, detail = "") =>
  (ok ? notes : failures).push(
    `  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`,
  );

/** Absolute document offset of every section, plus height and control count. */
const PROBE = () => {
  const out = {
    y: Math.round(window.scrollY),
    h: document.documentElement.scrollHeight,
    controls: document.querySelectorAll(".carousel-control").length,
    sections: {},
  };
  document.querySelectorAll("main > section").forEach((s) => {
    out.sections[s.id] = Math.round(
      s.getBoundingClientRect().top + window.scrollY,
    );
  });
  return out;
};

/**
 * In-page instrumentation for the scrollbar thumb itself.
 *
 * The thumb's position is `scrollY / (scrollHeight - innerHeight)`. It can jump
 * upward for three different reasons, and a test that only watches `scrollY`
 * sees none of the other two:
 *
 *   - scrollY decreases
 *   - scrollHeight increases   (the page grew below/around you)
 *   - innerHeight decreases    (the viewport shrank)
 *
 * Sampled every frame, so a one-frame jump cannot slip between polls. Layout
 * shifts are recorded alongside, with the offending node, because a shift is
 * usually the cause and always the best evidence.
 */
const INSTRUMENT = () => {
  window.__frames = [];
  window.__shifts = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        window.__shifts.push({
          t: Math.round(e.startTime),
          value: Number(e.value.toFixed(5)),
          sources: (e.sources ?? []).slice(0, 3).map((s) => ({
            node: s.node
              ? `${s.node.nodeName}${s.node.id ? "#" + s.node.id : ""}${s.node.className ? "." + s.node.className.toString().trim().split(/\s+/).slice(0, 2).join(".") : ""}`
              : "?",
            from: `y${Math.round(s.previousRect.y)} h${Math.round(s.previousRect.height)}`,
            to: `y${Math.round(s.currentRect.y)} h${Math.round(s.currentRect.height)}`,
          })),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    /* Chromium-only; the other assertions still hold without it. */
  }
  const frame = () => {
    const de = document.documentElement;
    const max = de.scrollHeight - window.innerHeight;
    window.__frames.push({
      t: Math.round(performance.now()),
      y: Math.round(window.scrollY),
      sh: de.scrollHeight,
      ih: window.innerHeight,
      norm: max > 0 ? window.scrollY / max : 0,
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};

/** First upward move of the thumb, attributed to whichever input caused it. */
const FIND_THUMB_JUMP = (from) => {
  const f = window.__frames.slice(from);
  for (let i = 1; i < f.length; i += 1) {
    const a = f[i - 1];
    const b = f[i];
    // 0.0015 of the track is well under a pixel of thumb travel; anything
    // larger than this would be visible on screen.
    if (b.norm < a.norm - 0.0015) {
      return {
        normFrom: Number(a.norm.toFixed(4)),
        normTo: Number(b.norm.toFixed(4)),
        atY: b.y,
        cause:
          b.y < a.y
            ? `scrollY decreased ${a.y} -> ${b.y}`
            : b.sh > a.sh
              ? `scrollHeight increased ${a.sh} -> ${b.sh}`
              : b.ih < a.ih
                ? `innerHeight decreased ${a.ih} -> ${b.ih}`
                : "unattributed",
      };
    }
  }
  return null;
};

// --- 1. The cause, checked directly on the server HTML ----------------------
for (const lang of ["ar", "en"]) {
  const html = await fetch(`${ORIGIN}/${lang}`).then((r) => r.text());
  const controls = (html.match(/carousel-control/g) ?? []).length;
  check(
    controls >= 4,
    `[${lang}] server HTML already contains both carousels' controls`,
    `found ${controls} (expected >= 4; 0 means the client inserts them = layout shift)`,
  );
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});

// --- 2. A continuous downward scroll must not move anything -----------------
for (const vp of VIEWPORTS) {
  for (const lang of ["ar", "en"]) {
    const page = await browser.newPage();
    await page.setViewport({ width: vp.w, height: vp.h });
    await page.evaluateOnNewDocument(INSTRUMENT);
    await page.goto(`${ORIGIN}/${lang}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await enterSite(page);
    await page.mouse.move(Math.round(vp.w / 2), Math.round(vp.h / 2));

    const label = `[${lang} ${vp.w}x${vp.h}]`;
    const series = [await page.evaluate(PROBE)];
    for (let i = 0; i < 70; i += 1) {
      await page.mouse.wheel({ deltaY: 160 });
      await new Promise((r) => setTimeout(r, 60));
      series.push(await page.evaluate(PROBE));
    }
    // Keep watching while sitting still, to catch late-arriving shifts.
    for (let i = 0; i < 15; i += 1) {
      await new Promise((r) => setTimeout(r, 120));
      series.push(await page.evaluate(PROBE));
    }

    let backward = null;
    let moved = null;
    let resized = null;
    for (let i = 1; i < series.length; i += 1) {
      const a = series[i - 1];
      const b = series[i];
      if (b.y < a.y - 2 && backward === null)
        backward = `step ${i}: scrollY ${a.y} -> ${b.y}`;
      if (b.h !== a.h && resized === null)
        resized = `step ${i}: height ${a.h} -> ${b.h}`;
      for (const id of Object.keys(b.sections)) {
        const delta = b.sections[id] - (a.sections[id] ?? b.sections[id]);
        if (Math.abs(delta) > 2 && moved === null)
          moved = `step ${i}: #${id} moved ${delta > 0 ? "+" : ""}${delta}px while the reader was at y=${b.y}`;
      }
    }

    // The scrollbar thumb itself: this is what the reader actually sees move,
    // and it can jump upward without `scrollY` ever going backwards.
    const thumb = await page.evaluate(FIND_THUMB_JUMP, 0);
    const shifts = await page.evaluate(() => window.__shifts);
    const worst = shifts.sort((a, b) => b.value - a.value)[0];

    check(
      backward === null,
      `${label} scrollY never goes backwards`,
      backward ?? "",
    );
    check(
      moved === null,
      `${label} no section moves under the reader`,
      moved ?? "",
    );
    check(
      resized === null,
      `${label} document height is stable`,
      resized ?? "",
    );
    check(
      thumb === null,
      `${label} the scrollbar thumb never jumps upward`,
      thumb
        ? `${thumb.normFrom} -> ${thumb.normTo} at y=${thumb.atY} (${thumb.cause})`
        : "",
    );
    // A layout shift during load is the usual cause of a thumb jump, and is
    // worth failing on in its own right. 0.01 is well below Core Web Vitals'
    // 0.1 "good" threshold, so this catches shifts long before they'd be
    // flagged elsewhere.
    check(
      !worst || worst.value < 0.01,
      `${label} no significant layout shift`,
      worst
        ? `CLS ${worst.value} from ${worst.sources.map((s) => `${s.node} (${s.from} -> ${s.to})`).join("; ")}`
        : "none recorded",
    );
    await page.close();
  }
}

// --- 2b. Nothing may change size after the page is "ready" ------------------
//
// "Ready" = load fired, fonts resolved, one settle. From that point the
// document height and the viewport height are contractual: a reader who has
// stopped and started reading must never have the page resize around them, and
// any late resize is exactly what moves the scrollbar thumb.
for (const vp of VIEWPORTS) {
  for (const lang of ["ar", "en"]) {
    const page = await browser.newPage();
    await page.setViewport({ width: vp.w, height: vp.h });
    await page.evaluateOnNewDocument(INSTRUMENT);
    await page.goto(`${ORIGIN}/${lang}`, { waitUntil: "load", timeout: 60000 });
    await enterSite(page);
    await page.evaluate(() => document.fonts.ready);
    await new Promise((r) => setTimeout(r, 1200));

    const mark = await page.evaluate(() => ({
      frame: window.__frames.length,
      sh: document.documentElement.scrollHeight,
      ih: window.innerHeight,
    }));

    // Idle, then scroll, then idle again — late media, late fonts and lazy
    // scenes all get their chance to move something.
    await new Promise((r) => setTimeout(r, 1500));
    await page.mouse.move(Math.round(vp.w / 2), Math.round(vp.h / 2));
    for (let i = 0; i < 40; i += 1) {
      await page.mouse.wheel({ deltaY: 200 });
      await new Promise((r) => setTimeout(r, 60));
    }
    await new Promise((r) => setTimeout(r, 1500));

    const after = await page.evaluate((from) => {
      const f = window.__frames.slice(from);
      let sh = null;
      let ih = null;
      for (let i = 1; i < f.length; i += 1) {
        if (f[i].sh !== f[i - 1].sh && sh === null)
          sh = `${f[i - 1].sh} -> ${f[i].sh} at t=${f[i].t}`;
        if (f[i].ih !== f[i - 1].ih && ih === null)
          ih = `${f[i - 1].ih} -> ${f[i].ih} at t=${f[i].t}`;
      }
      return { sh, ih };
    }, mark.frame);

    const label = `[${lang} ${vp.w}x${vp.h}]`;
    check(
      after.sh === null,
      `${label} document height never changes after ready`,
      after.sh ?? "",
    );
    check(
      after.ih === null,
      `${label} viewport height never changes after ready`,
      after.ih ?? "",
    );
    await page.close();
  }
}

// --- 3. Reduced motion ------------------------------------------------------
//
// Measured from the settled page rather than from `domcontentloaded`, unlike
// the runs above, and deliberately so. `prefers-reduced-motion` cannot be read
// on the server, so `ScrollVideoScene` server-renders the scrubbing markup and
// swaps in the poster fallback once the preference resolves on the client —
// which shortens the document by roughly 3,200px at hydration. That is a known
// architectural property of the scene component, not the carousel defect this
// harness exists for, and reworking it is a separate piece of work. What must
// hold, and what is asserted here, is that once the preference has resolved a
// reduced-motion reader's page is completely stable while they scroll.
for (const lang of ["ar", "en"]) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
  await page.goto(`${ORIGIN}/${lang}`, { waitUntil: "networkidle0" });
  await enterSite(page);
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 900));
  const series = [await page.evaluate(PROBE)];
  for (let i = 0; i < 50; i += 1) {
    await page.mouse.wheel({ deltaY: 200 });
    await new Promise((r) => setTimeout(r, 60));
    series.push(await page.evaluate(PROBE));
  }
  let bad = null;
  for (let i = 1; i < series.length && !bad; i += 1) {
    if (series[i].y < series[i - 1].y - 2)
      bad = `scrollY ${series[i - 1].y} -> ${series[i].y}`;
    for (const id of Object.keys(series[i].sections)) {
      const d = series[i].sections[id] - (series[i - 1].sections[id] ?? 0);
      if (Math.abs(d) > 2) bad = `#${id} moved ${d}px`;
    }
  }
  check(
    bad === null,
    `[${lang} reduced] nothing moves during a downward scroll`,
    bad ?? "",
  );
  await page.close();
}

// --- 4. Branch filters may move the track, never the page -------------------
for (const lang of ["ar", "en"]) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${ORIGIN}/${lang}`, { waitUntil: "networkidle0" });
  await enterSite(page);
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 900));

  await page.evaluate(() => {
    // Explicitly instant. Once the entry gate hands focus to `#main`,
    // `html:focus-within { scroll-behavior: smooth }` applies, and a test that
    // sets up a position must not depend on an animation finishing in time.
    document
      .querySelector("#branches")
      .scrollIntoView({ block: "start", behavior: "instant" });
  });
  await new Promise((r) => setTimeout(r, 600));

  for (const idx of [1, 2, 0]) {
    const r = await page.evaluate(async (i) => {
      const before = {
        y: Math.round(window.scrollY),
        top: Math.round(
          document.querySelector("#branches").getBoundingClientRect().top,
        ),
      };
      document.querySelectorAll("#branches [role='group'] button")[i].click();
      await new Promise((res) => setTimeout(res, 700));
      return {
        before,
        after: {
          y: Math.round(window.scrollY),
          top: Math.round(
            document.querySelector("#branches").getBoundingClientRect().top,
          ),
        },
      };
    }, idx);
    check(
      r.before.y === r.after.y,
      `[${lang}] filter ${idx}: page scroll offset unchanged`,
      `${r.before.y} -> ${r.after.y}`,
    );
    check(
      Math.abs(r.before.top - r.after.top) <= 2,
      `[${lang}] filter ${idx}: the Branches section does not move`,
      `top ${r.before.top} -> ${r.after.top}`,
    );
  }
  await page.close();
}

// --- 5. The mobile menu moves focus, never the page -------------------------
// Opening the menu focuses its first link and Escape returns focus to the
// trigger. Both live inside a `position: fixed` header, so neither focus call
// should scroll anything — but focus is a classic source of surprise scrolling,
// so it is asserted rather than assumed.
for (const lang of ["ar", "en"]) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(`${ORIGIN}/${lang}`, { waitUntil: "networkidle0" });
  await enterSite(page);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => scrollTo({ top: 3000, behavior: "instant" }));
  await new Promise((r) => setTimeout(r, 700));

  const r = await page.evaluate(async () => {
    const trigger = document.querySelector("[aria-controls='mobile-menu']");
    const before = Math.round(window.scrollY);
    trigger.click();
    await new Promise((res) => setTimeout(res, 400));
    const opened = Math.round(window.scrollY);
    const focusInside = document
      .getElementById("mobile-menu")
      .contains(document.activeElement);
    return { before, opened, focusInside };
  });
  await page.keyboard.press("Escape");
  await new Promise((r) => setTimeout(r, 400));
  const closed = await page.evaluate(() => ({
    y: Math.round(window.scrollY),
    focusReturned:
      document.activeElement ===
      document.querySelector("[aria-controls='mobile-menu']"),
  }));

  check(
    r.opened === r.before,
    `[${lang}] opening the menu does not scroll`,
    `${r.before} -> ${r.opened}`,
  );
  check(r.focusInside, `[${lang}] focus moves into the open menu`);
  check(
    closed.y === r.before,
    `[${lang}] closing the menu does not scroll`,
    `${r.before} -> ${closed.y}`,
  );
  check(closed.focusReturned, `[${lang}] focus returns to the trigger`);
  await page.close();
}

// --- 6. Anchors must still work (guard against over-fixing) -----------------
for (const lang of ["ar", "en"]) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(`${ORIGIN}/${lang}`, { waitUntil: "networkidle0" });
  await enterSite(page);
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 700));
  for (const href of ["#training", "#branches", "#contact"]) {
    const top = await page.evaluate(async (h) => {
      document.querySelector(`header a[href="${h}"]`).click();
      await new Promise((r) => setTimeout(r, 1500));
      return Math.round(document.querySelector(h).getBoundingClientRect().top);
    }, href);
    // `[id] { scroll-margin-top: 6rem }` parks the section 96px down.
    check(
      Math.abs(top - 96) <= 4,
      `[${lang}] anchor ${href} lands on its section`,
      `top=${top} (expected ~96)`,
    );
  }
  await page.close();
}

await browser.close();

console.log(notes.join("\n"));
if (failures.length) {
  console.log("\n" + failures.join("\n"));
  console.log(`\n${failures.length} FAILURE(S)`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${notes.length} checks passed.`);
}
