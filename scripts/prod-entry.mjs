/**
 * Cold-cache entry attempts against the live deployment.
 *
 * Not a unit of the local suite: this exists to answer the one question the
 * local harness cannot, which is whether a real reader on the real network can
 * lose a click on the language gate. `scripts/hydration-race.mjs` manufactures
 * the hydration gap by holding the chunks; this one takes whatever gap the
 * deployment actually produces, and simply presses the button at the first
 * instant it stops being disabled.
 *
 * Every attempt gets a brand new context, so the HTTP cache, the blob cache and
 * sessionStorage all start empty — a genuine first visit each time.
 *
 *   ORIGIN=https://ghaith-gym.vercel.app node scripts/prod-entry.mjs
 */

import { chromium, webkit } from "playwright";

const ORIGIN = process.env.ORIGIN ?? "https://ghaith-gym.vercel.app";
const ATTEMPTS = Number(process.env.PROD_ATTEMPTS ?? 30);
const ENGINES = { webkit, chromium };

let failures = 0;
const check = (ok, label, detail) => {
  if (!ok) failures += 1;
  const line = detail === undefined ? "" : ` — ${detail}`;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${line}`);
};

/**
 * Polls the DOM property rather than any class or attribute. `disabled` is what
 * decides whether the press reaches a handler, so it is what the test watches.
 */
async function waitUntilEnabled(page, selector, timeout = 45000) {
  const started = Date.now();
  for (;;) {
    const state = await page
      .evaluate((sel) => {
        const el = document.querySelector(sel);
        return el
          ? { present: true, disabled: el.disabled }
          : { present: false };
      }, selector)
      .catch(() => ({ present: false }));
    if (state.present && !state.disabled) return Date.now() - started;
    if (Date.now() - started > timeout) return -1;
    await page.waitForTimeout(10);
  }
}

/** Raw coordinate click: no actionability waiting, so nothing is papered over. */
async function clickBox(page, selector) {
  const box = await page.locator(selector).boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  return true;
}

async function run(name, engine) {
  const browser = await engine.launch();
  let swallowed = 0;
  let stranded = 0;
  let gateNeverShown = 0;
  const lags = [];
  const entered = [];

  for (let i = 0; i < ATTEMPTS; i += 1) {
    // A fresh context is the cold cache: nothing carries over from the last one.
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    try {
      await page.goto(`${ORIGIN}/ar`, { waitUntil: "commit", timeout: 60000 });
      const shown = await page
        .waitForSelector("[data-entry-gate]", { timeout: 30000 })
        .then(() => true)
        .catch(() => false);

      if (!shown) {
        gateNeverShown += 1;
        await context.close();
        continue;
      }

      const lag = await waitUntilEnabled(page, "[data-entry-locale='ar']");
      if (lag < 0) {
        stranded += 1;
        await context.close();
        continue;
      }
      lags.push(lag);

      // The earliest possible moment: the poll above returned on the very first
      // tick where `disabled` was false.
      await clickBox(page, "[data-entry-locale='ar']");

      const stored = await page
        .waitForFunction(
          () => window.sessionStorage.getItem("ghaith:entry") !== null,
          undefined,
          { timeout: 8000 },
        )
        .then(() => true)
        .catch(() => false);

      // A swallowed click is exactly this: the control reported itself enabled,
      // the press landed on it, and nothing was recorded.
      if (!stored) swallowed += 1;

      // And a stranded gate is the consequence the reader actually meets —
      // a door that never opens.
      const gone = await page
        .waitForSelector("[data-entry-gate]", {
          state: "detached",
          timeout: 90000,
        })
        .then(() => true)
        .catch(() => false);
      if (!gone) stranded += 1;
      else entered.push(true);
    } catch {
      stranded += 1;
    }

    await context.close();
  }

  await browser.close();

  const avg = lags.length
    ? Math.round(lags.reduce((a, b) => a + b, 0) / lags.length)
    : 0;
  const max = lags.length ? Math.max(...lags) : 0;

  check(
    swallowed === 0,
    `[${name}] no click is swallowed once the control reports itself enabled`,
    `${ATTEMPTS} cold attempts, ${swallowed} swallowed`,
  );
  check(
    stranded === 0,
    `[${name}] no gate is left permanently stranded`,
    `${stranded} stranded, ${entered.length} entered`,
  );
  check(
    gateNeverShown === 0,
    `[${name}] the gate appears on every cold visit`,
    `${gateNeverShown} misses`,
  );
  console.log(
    `        enable lag: avg ${avg}ms, max ${max}ms over ${lags.length} attempts`,
  );
}

console.log(`Cold-cache entry attempts against ${ORIGIN}\n`);
for (const [name, engine] of Object.entries(ENGINES)) {
  await run(name, engine);
}

if (failures > 0) {
  console.log(`\n${failures} FAILURE(S)`);
  process.exit(1);
}
console.log("\nProduction entry is clean.");
