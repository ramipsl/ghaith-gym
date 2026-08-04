/**
 * Regression harness for the scene video preloader.
 *
 * The bug this exists for
 * -----------------------
 * The scenes seek rather than play, and a `<video src="/video/…">` answers a
 * seek by asking the network for a byte range. Range support and immutable
 * caching on the origin are both correct — verified against production — but a
 * cold visitor still paid a round trip *per seek*. Measured against the live
 * deployment before the preloader existed, scrubbing one 2.4MB scene issued 3
 * extra requests in WebKit and 14 in Chromium, pulling 17.4MB over the wire.
 * That is the stutter.
 *
 * The fix downloads each file once into a Blob and hands the element an object
 * URL, so a seek becomes a local memory read.
 *
 * The second thing this guards
 * ----------------------------
 * Downloading all three scenes before letting anyone in cost 23.6s at 3Mbps.
 * Only scene one may block entry now; scenes two and three arrive afterwards,
 * in the background, and a reader who outruns them meets a poster rather than a
 * stalled scrub. The ordering assertions below are as load-bearing as the
 * byte-level ones.
 *
 * Usage: node scripts/scene-preload.mjs [--engine=webkit|chromium|all]
 */
import { chromium, webkit } from "playwright";

const ORIGIN = process.env.ORIGIN ?? "http://localhost:3099";
const FRAME = 1 / 24;
const PRIMARY = "scene-01-entering";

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
      loader: document.querySelectorAll("[data-scene-loader]").length,
    });
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
};

const newPage = async (browser, { mobile = false, throttleKbps = 0 } = {}) => {
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    deviceScaleFactor: mobile ? 2 : 1,
  });
  const page = await context.newPage();
  await page.addInitScript(INSTRUMENT);

  if (throttleKbps && browser.browserType().name() === "chromium") {
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 100,
      downloadThroughput: (throttleKbps * 1024) / 8,
      uploadThroughput: (throttleKbps * 1024) / 8,
    });
  }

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

/**
 * Waits for the entry overlay to appear and then lift.
 *
 * Both halves matter. The overlay mounts only once the reduced-motion
 * preference has resolved on the client, so a test that merely polls for its
 * *absence* passes on the frame before it exists — and then measures the
 * download as though it had happened during scrubbing.
 */
const waitForUnlock = async (page, timeout = 90000) => {
  await page
    .locator("[data-scene-loader]")
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {
      /* Warm cache or opted out: no overlay was needed. */
    });
  await page.waitForFunction(
    () => document.querySelectorAll("[data-scene-loader]").length === 0,
    undefined,
    { timeout },
  );
};

const scrubScene = (page, selector) =>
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
      await new Promise((r) => setTimeout(r, 220));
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

  // === Phase ordering, on a cold load ======================================
  for (const mobile of [false, true]) {
    const label = `[${E} ${mobile ? "mobile" : "desktop"}]`;
    const { context, page, requests, finished } = await newPage(browser, {
      mobile,
    });
    /*
     * The deferred scenes are held back by a second, on purpose. On an
     * unthrottled localhost they finish microseconds after unlock, and "what
     * had finished at the moment of unlock" stops being a question the test
     * can actually ask. Delaying them does not affect what is under test —
     * whether scene one alone opens the gate — it just makes the answer
     * observable, in every engine rather than only the one with CDP.
     */
    await page.route(/scene-0[23].*\.mp4/, async (route) => {
      await new Promise((r) => setTimeout(r, 1000));
      await route.continue();
    });
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });

    // --- 1. scene one is the only request before unlock -------------------
    await page
      .locator("[data-scene-loader]")
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});
    const duringOverlay = [...requests];
    check(
      duringOverlay.length > 0 &&
        duringOverlay.every((r) => r.url.includes(PRIMARY)),
      `${label} only scene one is fetched while the overlay is up`,
      duringOverlay.map((r) => r.url.split("/").pop()).join(", ") ||
        "(none yet)",
    );

    await waitForUnlock(page);
    const atUnlock = requests.length;
    const finishedAtUnlock = [...finished];

    // --- 2/3. unlock waits for scene one only ------------------------------
    check(
      finishedAtUnlock.length === 1 && finishedAtUnlock[0].includes(PRIMARY),
      `${label} unlock waits for scene one and nothing else`,
      finishedAtUnlock.map((u) => u.split("/").pop()).join(", "),
    );
    check(
      requests.filter((r) => !r.url.includes(PRIMARY)).length === 0 ||
        requests.findIndex((r) => !r.url.includes(PRIMARY)) >=
          requests.findIndex((r) => r.url.includes(PRIMARY)),
      `${label} deferred scenes start no earlier than scene one`,
    );

    // --- correct derivative, MP4 only -------------------------------------
    const wanted = mobile ? "-854.mp4" : "-1280.mp4";
    check(
      requests.every((r) => r.url.endsWith(wanted)),
      `${label} only the ${mobile ? "mobile" : "desktop"} derivative`,
      requests.map((r) => r.url.split("/").pop()).join(", "),
    );
    check(
      !requests.some((r) => r.url.endsWith(".webm")),
      `${label} no WebM is ever fetched`,
    );

    // --- 6. the overlay changed no geometry --------------------------------
    const geom = await page.evaluate(() => {
      const g = window.__geom;
      const withLoader = g.filter((s) => s.loader > 0);
      const without = g.filter((s) => s.loader === 0);
      return {
        maxOverflow: Math.max(...g.map((s) => s.sw - s.cw)),
        sawLoader: withLoader.length > 0,
        shWith: withLoader.at(-1)?.sh ?? null,
        shWithout: without.at(-1)?.sh ?? null,
      };
    });
    check(geom.sawLoader, `${label} the overlay appeared on a cold load`);
    check(
      geom.shWith === null || geom.shWith === geom.shWithout,
      `${label} overlay does not change document height`,
      `with=${geom.shWith} without=${geom.shWithout}`,
    );
    check(
      geom.maxOverflow <= 0,
      `${label} overlay introduces no horizontal overflow`,
      `max=${geom.maxOverflow}`,
    );

    // --- 5. deferred scenes arrive and park at current progress -----------
    await page.waitForFunction(
      () => document.querySelectorAll('video[data-ready="true"]').length === 3,
      undefined,
      { timeout: 90000 },
    );
    check(true, `${label} deferred scenes become ready in the background`);
    check(
      new Set(requests.map((r) => r.url)).size === requests.length,
      `${label} no file is requested twice`,
      requests.map((r) => r.url.split("/").pop()).join(", "),
    );
    check(
      finished.size === 3,
      `${label} all three finished`,
      `${finished.size}/3`,
    );

    // --- 4. scrubbing issues no network requests --------------------------
    const beforeScrub = requests.length;
    const worst = await scrubScene(page, "#disciplines");
    check(
      requests.length === beforeScrub,
      `${label} zero network requests while scrubbing`,
      `${requests.length - beforeScrub} extra`,
    );
    check(
      worst <= FRAME * 1.5,
      `${label} progress -> currentTime accurate both ways`,
      `worst ${worst}s (one frame = ${FRAME.toFixed(4)}s)`,
    );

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
      `created=${urls.created} revoked=${urls.revoked} atUnlock=${atUnlock}`,
    );

    await context.close();
  }

  // === 4. an unready later scene stays on its poster, silently =============
  {
    const { context, page, requests } = await newPage(browser);
    // Let scene one through; stall the deferred scenes indefinitely.
    await page.route(/scene-0[23].*\.mp4/, async (route) => {
      await new Promise((r) => setTimeout(r, 120000));
      await route.abort();
    });
    await page.goto(`${ORIGIN}/en`, { waitUntil: "domcontentloaded" });
    await waitForUnlock(page);

    // Scroll aggressively into scene two before it can possibly be ready.
    await page.evaluate(() => {
      const s = document.querySelector("#disciplines");
      const top = s.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: Math.round(top + (s.offsetHeight - window.innerHeight) * 0.5),
        behavior: "instant",
      });
    });
    await page.waitForTimeout(1500);

    const state = await page.evaluate(() => {
      const sec = document.querySelector("#disciplines");
      const video = sec.querySelector("video");
      const poster = sec.querySelector("img");
      const note = sec.querySelector('[role="status"]');
      return {
        ready: video.dataset.ready,
        hasSource: Boolean(video.querySelector("source")),
        videoOpacity: getComputedStyle(video).opacity,
        posterVisible:
          Boolean(poster) && getComputedStyle(poster).opacity !== "0",
        noteText: note?.textContent?.trim() ?? null,
        notePosition: note ? getComputedStyle(note).position : null,
        scrollY: Math.round(window.scrollY),
      };
    });

    check(
      state.ready !== "true",
      `[${E}] unready scene stays hidden`,
      `ready=${state.ready}`,
    );
    check(!state.hasSource, `[${E}] unready scene attaches no source at all`);
    check(
      state.videoOpacity === "0",
      `[${E}] unready scene's video is transparent`,
    );
    check(state.posterVisible, `[${E}] unready scene keeps its poster`);
    check(
      Boolean(state.noteText),
      `[${E}] unready scene shows a preparing note`,
      state.noteText ?? "(none)",
    );
    check(
      state.notePosition === "absolute",
      `[${E}] the note is out of flow`,
      state.notePosition ?? "-",
    );

    // No media requests may be issued by scrubbing an unready scene.
    const before = requests.length;
    await page.evaluate(async () => {
      const s = document.querySelector("#disciplines");
      const top = s.getBoundingClientRect().top + window.scrollY;
      const travel = s.offsetHeight - window.innerHeight;
      for (const p of [0.2, 0.4, 0.6, 0.8, 0.5, 0.3]) {
        window.scrollTo({
          top: Math.round(top + travel * p),
          behavior: "instant",
        });
        await new Promise((r) => setTimeout(r, 150));
      }
    });
    check(
      requests.length === before,
      `[${E}] scrubbing an unready scene makes no media requests`,
      `${requests.length - before} extra`,
    );
    check(
      (await page.evaluate(() => window.__playCalls.length)) === 0,
      `[${E}] still no play() on an unready scene`,
    );
    await context.close();
  }

  // === 5. a late blob initialises at current progress, not frame zero ======
  {
    const { context, page } = await newPage(browser);
    let release;
    const gate = new Promise((r) => (release = r));
    await page.route(/scene-02.*\.mp4/, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto(`${ORIGIN}/en`, { waitUntil: "domcontentloaded" });
    await waitForUnlock(page);

    // Park mid-scene-2 while its bytes are still held back.
    const parked = await page.evaluate(() => {
      const s = document.querySelector("#disciplines");
      const top = s.getBoundingClientRect().top + window.scrollY;
      const travel = s.offsetHeight - window.innerHeight;
      const y = Math.round(top + travel * 0.6);
      window.scrollTo({ top: y, behavior: "instant" });
      return y;
    });
    await page.waitForTimeout(800);

    release();
    await page.waitForFunction(
      () =>
        document.querySelector("#disciplines video")?.dataset.ready === "true",
      undefined,
      { timeout: 60000 },
    );
    await page.waitForTimeout(400);

    const after = await page.evaluate(() => {
      const sec = document.querySelector("#disciplines");
      const stage = sec.querySelector(".scene-stage");
      const video = sec.querySelector("video");
      const cssP = Number(stage.style.getPropertyValue("--p") || 0);
      return {
        scrollY: Math.round(window.scrollY),
        cssP,
        ct: video.currentTime,
        expected: cssP * video.duration,
      };
    });

    check(
      after.scrollY === parked,
      `[${E}] a late blob does not move the page`,
      `${parked} -> ${after.scrollY}`,
    );
    check(
      Math.abs(after.ct - after.expected) <= FRAME * 1.5,
      `[${E}] a late blob initialises at current progress, not frame zero`,
      `t=${after.ct.toFixed(3)} expected=${after.expected.toFixed(3)}`,
    );
    check(
      after.ct > FRAME,
      `[${E}] no frame-zero flash on a late blob`,
      `t=${after.ct.toFixed(3)}`,
    );
    await context.close();
  }

  // === 6/7/8. "Continue without videos" ====================================
  {
    const { context, page, requests } = await newPage(browser);
    /*
     * Scene one is held back so the overlay stays on screen long enough to
     * inspect. Deliberately a route delay rather than network throttling:
     * throttling slows the app bundle too, so the overlay would not have
     * mounted yet and the test would be measuring the wrong wait.
     */
    await page.route(/scene-01.*\.mp4/, async (route) => {
      await new Promise((r) => setTimeout(r, 20000));
      await route.continue();
    });
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
    const skip = page.locator("[data-scene-loader] button", {
      hasText: /Continue without videos|المتابعة بدون فيديو/,
    });
    // Offered immediately, not after a timeout.
    const t0 = Date.now();
    const offered = await skip
      .waitFor({ state: "visible", timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    check(
      offered,
      `[${E}] the escape hatch is offered immediately`,
      `${Date.now() - t0}ms`,
    );

    if (offered) {
      await skip.click();
      await page.waitForFunction(
        () => document.querySelectorAll("[data-scene-loader]").length === 0,
        undefined,
        { timeout: 10000 },
      );
      const atSkip = requests.length;
      check(true, `[${E}] the page unlocks instantly on skip`);

      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const scrolled = await page.evaluate(async () => {
        window.scrollTo({ top: 3000, behavior: "instant" });
        await new Promise((r) => requestAnimationFrame(r));
        return Math.round(window.scrollY);
      });
      check(
        scrolled === 3000,
        `[${E}] scrolling works after skip`,
        `y=${scrolled}`,
      );
      await page.waitForTimeout(3000);
      check(
        requests.length === atSkip,
        `[${E}] skip aborts outstanding downloads and does not retry`,
        `${requests.length - atSkip} after skip`,
      );
      check(
        errors.length === 0,
        `[${E}] skip throws nothing`,
        errors.join(" | "),
      );
      check(
        (await page.locator("#disciplines img").count()) > 0,
        `[${E}] posters still render after skip`,
      );

      // 7. the choice survives a locale switch, within the session.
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
      await page.waitForTimeout(2000);
      check(
        (await page.locator("[data-scene-loader]").count()) === 0,
        `[${E}] the overlay does not return after a locale switch`,
      );
      check(
        requests.length === atSkip,
        `[${E}] a locale switch does not restart downloads after skip`,
        `${requests.length - atSkip} extra`,
      );

      // 8. a fresh session may try again.
      const fresh = await context.browser().newContext();
      const freshPage = await fresh.newPage();
      const freshRequests = [];
      freshPage.on("request", (r) => {
        if (/\.mp4(\?|$)/.test(r.url())) freshRequests.push(r.url());
      });
      await freshPage.goto(`${ORIGIN}/ar`, { waitUntil: "domcontentloaded" });
      await freshPage.waitForTimeout(4000);
      check(
        freshRequests.length > 0,
        `[${E}] a new session attempts video again`,
        `${freshRequests.length} request(s)`,
      );
      await fresh.close();
    }
    await context.close();
  }

  // === Scrollbar drag during the overlay ===================================
  /*
   * Dragging the thumb is not a cancellable event, so the event-based lock
   * cannot stop it. What must hold instead is that it is harmless: scenes park
   * from `trigger.progress` when their source attaches, so a reader who drags
   * behind the opaque overlay gets their scene initialised at wherever they
   * actually ended up — never at frame zero, and never snapped back.
   */
  {
    const { context, page } = await newPage(browser);
    /* Hold scene one back so the overlay is reliably still up while the
       wheel is dispatched; without it a fast localhost lifts the overlay
       first and the test measures an unlocked page. */
    let openGate;
    const gateOpen = new Promise((r) => (openGate = r));
    await page.route(/scene-01.*\.mp4/, async (route) => {
      await gateOpen;
      await route.continue();
    });
    await page.goto(`${ORIGIN}/en`, { waitUntil: "domcontentloaded" });
    await page
      .locator("[data-scene-loader]")
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});

    // Wheel is cancelled...
    await page.mouse.move(700, 450);
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(300);
    const afterWheel = await page.evaluate(() => Math.round(window.scrollY));
    check(
      afterWheel === 0,
      `[${E}] wheel is blocked by the overlay`,
      `y=${afterWheel}`,
    );

    // ...but a scrollbar drag is not, so simulate the position change it makes.
    const moved = await page.evaluate(() => {
      window.scrollTo({ top: 1200, behavior: "instant" });
      return Math.round(window.scrollY);
    });
    openGate();
    await waitForUnlock(page);
    await page.waitForTimeout(800);

    const hero = await page.evaluate(() => {
      const sec = document.querySelector("#experience");
      const stage = sec.querySelector(".scene-stage");
      const video = sec.querySelector("video");
      const cssP = Number(stage.style.getPropertyValue("--p") || 0);
      return {
        scrollY: Math.round(window.scrollY),
        cssP,
        ct: video.currentTime,
        expected: cssP * video.duration,
        ready: video.dataset.ready,
      };
    });
    check(
      hero.scrollY === moved,
      `[${E}] the overlay lifting does not move the reader`,
      `${moved} -> ${hero.scrollY}`,
    );
    check(
      Math.abs(hero.ct - hero.expected) <= FRAME * 1.5,
      `[${E}] a scene parks from the real scroll position after a drag`,
      `t=${hero.ct.toFixed(3)} expected=${hero.expected.toFixed(3)} p=${hero.cssP}`,
    );
    await context.close();
  }

  // === Reduced motion ======================================================
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const requests = [];
    page.on("request", (r) => {
      if (/\.(mp4|webm)(\?|$)/.test(r.url())) requests.push(r.url());
    });
    await page.goto(`${ORIGIN}/ar`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    check(
      requests.length === 0,
      `[${E} reduced] downloads no video`,
      `${requests.length}`,
    );
    check(
      (await page.locator("[data-scene-loader]").count()) === 0,
      `[${E} reduced] shows no overlay`,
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
