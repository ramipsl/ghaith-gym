/**
 * Regression harness for scroll-scene initialisation.
 *
 * Reproduces the original bug: a scroll-driven video used to advance on its
 * own after load (the decoder-priming `play()`), then snap backwards to frame
 * zero when the reader finally scrolled into its scene.
 *
 * Every assertion below fails on the old behaviour and passes on the fixed
 * state machine.
 *
 * Usage: node scripts/scene-init.mjs [--mobile] [--reduced]
 */
import puppeteer from "puppeteer-core";
import { enterSite } from "./enter-site.mjs";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const flags = process.argv.slice(2);
const mobile = flags.includes("--mobile");
const reduced = flags.includes("--reduced");

/** One frame at 24fps, the smallest change that could be visible. */
const FRAME = 1 / 24;
/** How long to sit still at the top before deciding nothing moved. */
const IDLE_MS = 5500;

const viewport = mobile
  ? { width: 390, height: 844, deviceScaleFactor: 2 }
  : { width: 1440, height: 900, deviceScaleFactor: 1 };

const failures = [];
const notes = [];

function check(ok, label, detail = "") {
  if (ok) {
    notes.push(`  PASS  ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures.push(`  FAIL  ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

/** Reads every scene's live state straight off the DOM. */
const readScenes = () =>
  [...document.querySelectorAll(".scene-stage")].map((stage) => {
    const video = stage.querySelector("video");
    const section = stage.closest("section");
    return {
      id: section?.id ?? "?",
      progress: Number(stage.style.getPropertyValue("--p") || 0),
      currentTime: video ? video.currentTime : null,
      duration: video && Number.isFinite(video.duration) ? video.duration : 0,
      paused: video ? video.paused : null,
      ready: video?.dataset.ready === "true",
      hasSource: Boolean(video?.querySelector("source")),
      posterAttr: Boolean(video?.getAttribute("poster")),
      readyState: video?.readyState ?? -1,
    };
  });

/**
 * Installs the in-page probes before any page script runs.
 *
 * Polling cannot prove "never played": the old decoder-priming call paused
 * again within a frame or two, so a sampler could step straight over it.
 * Every probe below is synchronous with the behaviour it watches — `play()`
 * is recorded at the call site, `timeupdate` is captured, and the crossfade
 * attribute is watched with a MutationObserver — so a single frame of
 * unrequested playback or one wrong-frame reveal fails the run.
 */
async function instrument(target) {
  await target.evaluateOnNewDocument(() => {
    window.__playCalls = [];
    window.__maxTime = {};

    const originalPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function play() {
      window.__playCalls.push({
        src: this.currentSrc || "(none)",
        at: this.currentTime,
      });
      return originalPlay.call(this);
    };

    // Record the exact state at the instant a scene is revealed. Polling can
    // step straight over a brief wrong-frame flash; a MutationObserver on the
    // attribute that drives the crossfade cannot.
    window.__reveals = [];
    const watchReveals = () => {
      const stages = document.querySelectorAll(".scene-stage");
      if (!stages.length) {
        requestAnimationFrame(watchReveals);
        return;
      }
      stages.forEach((stage) => {
        const video = stage.querySelector("video");
        if (!video) return;
        new MutationObserver(() => {
          if (video.dataset.ready !== "true") return;
          const section = stage.closest("section");
          window.__reveals.push({
            id: section ? section.id : "?",
            at: video.currentTime,
            progress: Number(stage.style.getPropertyValue("--p") || 0),
            duration: Number.isFinite(video.duration) ? video.duration : 0,
          });
        }).observe(video, {
          attributes: true,
          attributeFilter: ["data-ready"],
        });
      });
    };
    requestAnimationFrame(watchReveals);

    // Media events don't bubble, but a capturing listener still sees them.
    document.addEventListener(
      "timeupdate",
      (event) => {
        const video = event.target;
        if (!(video instanceof HTMLVideoElement)) return;
        const section = video.closest("section");
        const id = section ? section.id : "?";
        window.__maxTime[id] = Math.max(
          window.__maxTime[id] || 0,
          video.currentTime,
        );
      },
      true,
    );
  });
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
  defaultViewport: viewport,
});

for (const lang of ["ar", "en"]) {
  const page = await browser.newPage();
  if (reduced) {
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
  }

  await instrument(page);

  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") pageErrors.push(m.text());
  });

  await page.goto(`http://localhost:3013/${lang}`, {
    waitUntil: "networkidle0",
    timeout: 60000,
  });
  await enterSite(page);
  await page.evaluate(() => document.fonts.ready);

  const label = `[${lang}${mobile ? " mobile" : ""}${reduced ? " reduced" : ""}]`;

  if (reduced) {
    // Under reduced motion there are no scrubbing scenes at all.
    const count = await page.evaluate(
      () => document.querySelectorAll(".scene-stage").length,
    );
    const videos = await page.evaluate(
      () => document.querySelectorAll("video").length,
    );
    check(count === 0, `${label} no scrubbing stages`, `stages=${count}`);
    check(videos === 0, `${label} no video elements`, `videos=${videos}`);
    check(pageErrors.length === 0, `${label} no console errors`);
    await page.close();
    continue;
  }

  // --- 1-4. Sit at the top and confirm nothing moves on its own -------------
  const samples = [];
  const started = Date.now();
  while (Date.now() - started < IDLE_MS) {
    samples.push(await page.evaluate(readScenes));
    await new Promise((r) => setTimeout(r, 250));
  }

  // Nothing may ever ask the element to play — not even to prime the decoder.
  const playCalls = await page.evaluate(() => window.__playCalls);
  check(
    playCalls.length === 0,
    `${label} play() is never called on any scene video`,
    playCalls.length ? JSON.stringify(playCalls) : "0 calls",
  );

  // Every frame the element ever advanced to while the reader sat still.
  const observedMax = await page.evaluate(() => window.__maxTime);

  const sceneIds = samples.at(-1).map((s) => s.id);
  for (const [index, id] of sceneIds.entries()) {
    const series = samples.map((s) => s[index]).filter(Boolean);
    const sampledMax = Math.max(...series.map((s) => s.currentTime ?? 0));
    const eventMax = observedMax[id] ?? 0;
    const maxTime = Math.max(sampledMax, eventMax);
    const everPlaying = series.some((s) => s.paused === false);

    // The original bug showed up here: currentTime climbed while scroll was 0.
    // Exact zero, not "within a frame" — any self-advance at all is the bug.
    check(
      maxTime <= 0.001,
      `${label} ${id}: stays on frame zero for ${IDLE_MS / 1000}s at top`,
      `max currentTime=${maxTime.toFixed(3)}s (sampled ${sampledMax.toFixed(3)}, via timeupdate ${eventMax.toFixed(3)})`,
    );
    check(
      !everPlaying,
      `${label} ${id}: never leaves the paused state`,
      everPlaying ? "observed paused=false" : "paused throughout",
    );

    const last = series.at(-1);
    check(last.posterAttr, `${label} ${id}: native poster attribute present`);

    // Poster and video may only crossfade when they show the same position.
    const badReveal = series.find(
      (s) =>
        s.ready &&
        s.duration > 0 &&
        Math.abs(s.currentTime - s.progress * s.duration) > 0.2,
    );
    check(
      !badReveal,
      `${label} ${id}: never revealed while off its progress position`,
      badReveal
        ? `revealed at t=${badReveal.currentTime.toFixed(3)} with progress ${badReveal.progress.toFixed(3)}`
        : "reveal always matched progress",
    );

    // An unreached scene must be showing its poster, not a revealed video.
    if (index > 0) {
      const revealedOffFrame = series.some(
        (s) => s.ready && (s.currentTime ?? 0) > FRAME,
      );
      check(
        !revealedOffFrame,
        `${label} ${id}: unreached scene never reveals an off-frame video`,
      );
    }
  }

  // The hero should park and reveal itself while still on frame zero.
  const heroLast = samples.at(-1)[0];
  check(
    heroLast.ready && (heroLast.currentTime ?? 0) <= FRAME,
    `${label} hero: revealed while parked on frame zero`,
    `ready=${heroLast.ready} t=${(heroLast.currentTime ?? 0).toFixed(3)}`,
  );

  // --- 5-8. Scroll slowly forward; progress must map to time, monotonically -
  const height = await page.evaluate(() => document.body.scrollHeight);
  const step = Math.round((height - viewport.height) / 60);
  const forward = [];
  for (let y = 0; y <= height - viewport.height; y += step) {
    await page.evaluate((top) => {
      window.scrollTo({ top, behavior: "instant" });
    }, y);
    await new Promise((r) => setTimeout(r, 220));
    forward.push({ y, scenes: await page.evaluate(readScenes) });
  }

  for (const [index, id] of sceneIds.entries()) {
    let backwardJump = null;
    let worstMap = 0;
    let prev = null;

    for (const frame of forward) {
      const s = frame.scenes[index];
      if (!s || s.duration === 0 || !s.ready) continue;

      // Progress -> time accuracy, ignoring the deliberate end-of-clip clamp.
      const expected = Math.min(s.progress * s.duration, s.duration - 0.05);
      worstMap = Math.max(worstMap, Math.abs(expected - s.currentTime));

      if (prev && s.progress >= prev.progress) {
        const delta = s.currentTime - prev.currentTime;
        // Scrolling forward must never wind the video backwards.
        if (delta < -FRAME && backwardJump === null) {
          backwardJump = `at y=${frame.y}: ${prev.currentTime.toFixed(3)} -> ${s.currentTime.toFixed(3)}`;
        }
      }
      prev = s;
    }

    check(
      backwardJump === null,
      `${label} ${id}: no backward jump when scroll control begins`,
      backwardJump ?? "monotonic through the scene",
    );
    check(
      worstMap < 0.3,
      `${label} ${id}: progress maps to currentTime`,
      `worst delta=${worstMap.toFixed(3)}s`,
    );
  }

  // --- 9. Reverse scrubbing --------------------------------------------------
  const reverse = [];
  for (let y = height - viewport.height; y >= 0; y -= step) {
    await page.evaluate((top) => {
      window.scrollTo({ top, behavior: "instant" });
    }, y);
    await new Promise((r) => setTimeout(r, 220));
    reverse.push({ y, scenes: await page.evaluate(readScenes) });
  }

  for (const [index, id] of sceneIds.entries()) {
    let worst = 0;
    for (const frame of reverse) {
      const s = frame.scenes[index];
      if (!s || s.duration === 0 || !s.ready) continue;
      const expected = Math.min(s.progress * s.duration, s.duration - 0.05);
      worst = Math.max(worst, Math.abs(expected - s.currentTime));
    }
    check(
      worst < 0.3,
      `${label} ${id}: reverse scrubbing tracks progress`,
      `worst delta=${worst.toFixed(3)}s`,
    );
  }

  await page.close();

  // --- 10. A restored mid-scene position -------------------------------------
  // A fresh load that lands inside a scene must initialise straight to the
  // frame for that position rather than starting at zero and catching up.
  const restored = await browser.newPage();
  await instrument(restored);
  await restored.goto(`http://localhost:3013/${lang}`, {
    waitUntil: "domcontentloaded",
  });
  /*
   * The scroll is restored *before* the entry gate is answered, which is the
   * order a real mid-page reload happens in: the browser puts the reader back
   * where they were, the gate holds them there while the videos download, and
   * the scene has to come up on the frame for that position rather than on
   * frame zero. Scrolling after entry would instead measure an ordinary scroll
   * of an already-parked scene, which is a different — and much weaker — claim.
   */
  const midY = await restored.evaluate(() => {
    const section = document.querySelector("#experience");
    return Math.round(section.offsetHeight * 0.45);
  });
  await restored.evaluate(
    (y) => window.scrollTo({ top: y, behavior: "instant" }),
    midY,
  );
  await enterSite(restored);
  await restored.evaluate(() => document.fonts.ready);

  // Watch from the moment the video becomes visible.
  const restoredSeries = [];
  for (let i = 0; i < 24; i += 1) {
    restoredSeries.push((await restored.evaluate(readScenes))[0]);
    await new Promise((r) => setTimeout(r, 200));
  }
  // Captured synchronously as the crossfade begins, so a momentary flash of
  // the wrong frame is caught even though a poller would miss it.
  const reveals = await restored.evaluate(() => window.__reveals);
  const heroReveal = reveals.find((r) => r.id === "experience");
  check(
    Boolean(heroReveal),
    `${label} restored mid-scene: hero reveal was observed`,
  );
  if (heroReveal && heroReveal.duration > 0) {
    const expected = heroReveal.progress * heroReveal.duration;
    check(
      Math.abs(heroReveal.at - expected) < 0.2,
      `${label} restored mid-scene: revealed exactly on the parked frame`,
      `revealed at t=${heroReveal.at.toFixed(3)}, progress implies ${expected.toFixed(3)}`,
    );
  }

  const firstVisible = restoredSeries.find((s) => s.ready);
  const finalState = restoredSeries.at(-1);
  check(
    Boolean(firstVisible),
    `${label} restored mid-scene: hero video becomes ready`,
  );
  if (firstVisible) {
    const expected = firstVisible.progress * firstVisible.duration;
    check(
      Math.abs(firstVisible.currentTime - expected) < 0.3,
      `${label} restored mid-scene: revealed already on the right frame`,
      `t=${firstVisible.currentTime.toFixed(3)} expected=${expected.toFixed(3)}`,
    );
    check(
      firstVisible.currentTime > FRAME,
      `${label} restored mid-scene: did not fall back to frame zero`,
      `t=${firstVisible.currentTime.toFixed(3)} progress=${firstVisible.progress.toFixed(3)}`,
    );
  }
  check(
    finalState.paused !== false,
    `${label} restored mid-scene: still paused`,
  );
  await restored.close();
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
