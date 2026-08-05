/**
 * Regression harness for the Training and Branches carousels.
 *
 * Covers the things that are easy to break and invisible in a screenshot: the
 * track staying keyboard-reachable and arrow-scrollable, controls keeping a
 * name and a 44px target, `aria-disabled` holding focus at the ends of the
 * track, a filter change returning the Branches track to its first card, a
 * single-result filter not advertising controls it cannot use, every map and
 * phone link surviving the rewrite, and both hero facts rendering as ordinary
 * visible content under reduced motion.
 *
 * Runs against both locales, so RTL is never assumed to behave like LTR.
 *
 * Usage: node scripts/carousel.mjs
 */
import puppeteer from "puppeteer-core";
import { enterSite } from "./enter-site.mjs";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox"],
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const notes = [];
const check = (ok, label, detail = "") =>
  (ok ? notes : fails).push(
    `  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`,
  );

for (const lang of ["ar", "en"]) {
  // ---------- Reduced motion: both facts must be visible static content -----
  {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
    await page.goto(`http://localhost:3013/${lang}`, {
      waitUntil: "networkidle0",
    });
    await enterSite(page);
    await page.evaluate(() => document.fonts.ready);
    await wait(600);
    const rm = await page.evaluate(() => {
      const grp = document.querySelector('#experience [role="group"]');
      if (!grp) return null;
      const vals = [...grp.querySelectorAll("dd")].map((d) =>
        d.textContent.trim(),
      );
      const labels = [...grp.querySelectorAll("dt")].map((d) =>
        d.textContent.trim(),
      );
      const r = grp.getBoundingClientRect();
      return {
        vals,
        labels,
        opacity: getComputedStyle(grp).opacity,
        visible: r.width > 0 && r.height > 0,
        // No carousel should animate its rail under reduced motion.
        railTransition: getComputedStyle(
          document.querySelector(".carousel-rail__fill"),
        ).transitionDuration,
        snap: getComputedStyle(document.querySelector(".carousel-track"))
          .scrollSnapType,
      };
    });
    check(
      rm && rm.vals.length === 2,
      `[${lang}] reduced: both facts present`,
      JSON.stringify(rm?.vals),
    );
    check(
      rm && rm.visible && rm.opacity === "1",
      `[${lang}] reduced: facts visible`,
    );
    // Chrome serialises "inline proximity" as just "inline" (proximity is the
    // initial strictness), so the assertion is that it is no longer mandatory.
    check(
      rm && rm.snap === "inline",
      `[${lang}] reduced: snap relaxed off mandatory`,
      rm?.snap,
    );
    check(
      rm && rm.railTransition === "0s",
      `[${lang}] reduced: rail transition disabled`,
      rm?.railTransition,
    );
    await page.close();
  }

  // ---------- Carousels: keyboard, filters, links --------------------------
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`http://localhost:3013/${lang}`, {
    waitUntil: "networkidle0",
  });
  await enterSite(page);
  await page.evaluate(() => document.fonts.ready);
  await wait(800);

  // Every card reachable by keyboard: focus the track, then tab through.
  const kb = await page.evaluate(async () => {
    const track = document.querySelector("#training .carousel-track");
    track.focus();
    const focusedIsTrack = document.activeElement === track;
    const before = track.scrollLeft;
    return { focusedIsTrack, tabIndex: track.tabIndex, before };
  });
  check(
    kb.focusedIsTrack && kb.tabIndex === 0,
    `[${lang}] training track is focusable`,
  );

  // Arrow key scrolls the focused track.
  await page.evaluate(() =>
    document.querySelector("#training .carousel-track").focus(),
  );
  await page.keyboard.press(lang === "ar" ? "ArrowLeft" : "ArrowRight");
  await wait(500);
  const arrowMoved = await page.evaluate(() => {
    const t = document.querySelector("#training .carousel-track");
    return Math.abs(t.scrollLeft) > 0;
  });
  check(arrowMoved, `[${lang}] arrow key scrolls the focused track`);

  // Controls: labels, size, aria-disabled state, focus retained at the end.
  const controls = await page.evaluate(() => {
    const car = document.querySelector(
      "#training [aria-roledescription=carousel]",
    );
    const btns = [...car.querySelectorAll(".carousel-control")];
    return btns.map((b) => {
      const r = b.getBoundingClientRect();
      return {
        name: b.textContent.trim(),
        w: Math.round(r.width),
        h: Math.round(r.height),
        ariaDisabled: b.getAttribute("aria-disabled"),
        hasDisabledAttr: b.hasAttribute("disabled"),
        tabbable: b.tabIndex >= 0,
      };
    });
  });
  controls.forEach((c, i) => {
    check(
      c.w >= 44 && c.h >= 44,
      `[${lang}] control ${i} is >= 44x44`,
      `${c.w}x${c.h}`,
    );
    check(
      Boolean(c.name),
      `[${lang}] control ${i} has an accessible name`,
      c.name,
    );
    check(
      !c.hasDisabledAttr && c.tabbable,
      `[${lang}] control ${i} stays focusable (aria-disabled)`,
    );
  });

  // Run to the very end: next must end up aria-disabled, and keep focus.
  const endState = await page.evaluate(async () => {
    const car = document.querySelector(
      "#training [aria-roledescription=carousel]",
    );
    const next = car.querySelectorAll(".carousel-control")[1];
    next.focus();
    for (let i = 0; i < 10; i += 1) {
      next.click();
      await new Promise((r) => setTimeout(r, 350));
    }
    return {
      nextDisabled: next.getAttribute("aria-disabled"),
      focusKept: document.activeElement === next,
      prevDisabled: car
        .querySelectorAll(".carousel-control")[0]
        .getAttribute("aria-disabled"),
    };
  });
  check(
    endState.nextDisabled === "true",
    `[${lang}] next becomes aria-disabled at the end`,
  );
  check(
    endState.focusKept,
    `[${lang}] focus is retained on the disabled control`,
  );
  check(endState.prevDisabled === "false", `[${lang}] prev is live at the end`);

  // ---------- Branch filters reset the carousel ---------------------------
  const filterRun = [];
  for (const idx of [2, 1, 0]) {
    const r = await page.evaluate(async (i) => {
      const chips = [
        ...document.querySelectorAll("#branches [role='group'] button"),
      ];
      // First scroll the track well away from its start.
      const car = document.querySelector(
        "#branches [aria-roledescription=carousel]",
      );
      const next = car?.querySelectorAll(".carousel-control")[1];
      if (next) {
        for (let k = 0; k < 3; k += 1) {
          next.click();
          await new Promise((r) => setTimeout(r, 300));
        }
      }
      chips[i].click();
      await new Promise((r) => setTimeout(r, 600));

      const track = document.querySelector("#branches .carousel-track");
      const newCar = document.querySelector(
        "#branches [aria-roledescription=carousel]",
      );
      const cards = track ? [...track.children] : [];
      const trackRect = track?.getBoundingClientRect();
      const rtl = track ? getComputedStyle(track).direction === "rtl" : false;
      const pad = track
        ? parseFloat(
            getComputedStyle(track)[rtl ? "paddingRight" : "paddingLeft"],
          )
        : 0;
      const firstRect = cards[0]?.getBoundingClientRect();
      const atStart = firstRect
        ? Math.abs(
            rtl
              ? trackRect.right - pad - firstRect.right
              : firstRect.left - (trackRect.left + pad),
          ) < 2
        : null;
      return {
        chip: chips[i].textContent.trim(),
        pressed: chips[i].getAttribute("aria-pressed"),
        cards: cards.length,
        atStart,
        controlsShown: newCar
          ? newCar.querySelectorAll(".carousel-control").length
          : 0,
      };
    }, idx);
    filterRun.push(r);
  }
  filterRun.forEach((r) => {
    check(r.pressed === "true", `[${lang}] filter "${r.chip}" is pressed`);
    check(
      r.atStart === true,
      `[${lang}] filter "${r.chip}" returns the track to the first card`,
      `cards=${r.cards}`,
    );
    if (r.cards <= 1)
      check(
        r.controlsShown === 0,
        `[${lang}] filter "${r.chip}" hides controls for a single card`,
      );
  });

  // Women-only filter yields exactly one card and no misleading controls.
  const single = await page.evaluate(async () => {
    const chips = [
      ...document.querySelectorAll("#branches [role='group'] button"),
    ];
    chips[2].click();
    await new Promise((r) => setTimeout(r, 600));
    const car = document.querySelector(
      "#branches [aria-roledescription=carousel]",
    );
    return {
      cards: document.querySelectorAll("#branches .carousel-track > li").length,
      controls: car ? car.querySelectorAll(".carousel-control").length : 0,
    };
  });
  check(
    single.cards === 1,
    `[${lang}] women-only filter shows 1 card`,
    String(single.cards),
  );
  check(
    single.controls === 0,
    `[${lang}] no carousel controls for a single card`,
    String(single.controls),
  );

  // ---------- Links intact ------------------------------------------------
  const links = await page.evaluate(async () => {
    document.querySelectorAll("#branches [role='group'] button")[0].click();
    await new Promise((r) => setTimeout(r, 500));
    const maps = [
      ...document.querySelectorAll("#branches a[href*='maps.app.goo.gl']"),
    ].map((a) => ({
      href: a.href,
      target: a.target,
      rel: a.rel,
      label: a.getAttribute("aria-label"),
    }));
    const tels = [
      ...document.querySelectorAll("#branches a[href^='tel:']"),
    ].map((a) => a.href);
    return { maps, tels };
  });
  check(
    links.maps.length === 5,
    `[${lang}] all 5 map links present`,
    String(links.maps.length),
  );
  check(
    links.maps.every(
      (m) => m.target === "_blank" && m.rel.includes("noopener") && m.label,
    ),
    `[${lang}] map links keep target/rel/aria-label`,
  );
  check(
    links.tels.length >= 5,
    `[${lang}] phone links present`,
    String(links.tels.length),
  );

  check(errors.length === 0, `[${lang}] no console errors`, errors.join(" | "));
  await page.close();
}

await browser.close();
console.log(notes.join("\n"));
if (fails.length) {
  console.log("\n" + fails.join("\n"));
  console.log(`\n${fails.length} FAILURE(S)`);
  process.exitCode = 1;
} else console.log(`\nAll ${notes.length} checks passed.`);
