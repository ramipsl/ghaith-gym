/**
 * Gets a harness past the entry gate.
 *
 * The site opens on a language selector that also covers the scene-video
 * preload, so every harness that drives a real page has to answer it before it
 * can measure anything. This is that answer, in one place.
 *
 * Deliberately picks the language the page is *already* on: choosing the other
 * one navigates, which would silently move a test off the route it asked for.
 *
 * Polls with `page.evaluate` rather than `waitForFunction`, because Puppeteer
 * and Playwright order that method's arguments differently and this file is
 * imported by harnesses written against both.
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function poll(page, predicate, { timeout, interval = 100 }) {
  const deadline = Date.now() + timeout;
  for (;;) {
    let value = false;
    try {
      value = await page.evaluate(predicate);
    } catch {
      // A navigation can tear the execution context down mid-poll; the next
      // iteration runs against the new one.
    }
    if (value) return true;
    if (Date.now() > deadline) return false;
    await sleep(interval);
  }
}

export async function enterSite(page, { timeout = 90000 } = {}) {
  // The gate is server-rendered, so it is usually already in the DOM — but give
  // it a moment rather than assuming, so a page without one costs only 5s.
  const appeared = await poll(
    page,
    () => document.querySelector("[data-entry-gate]") !== null,
    { timeout: 5000 },
  );
  if (!appeared) return;

  // Hydration has to have run before the buttons do anything.
  await poll(
    page,
    () => Boolean(document.querySelector("[data-entry-locale]")),
    {
      timeout: 20000,
    },
  );

  // Answer with the current locale, so nothing navigates. Retried, because the
  // click can land in the frame before React has attached its handler.
  const entered = await poll(
    page,
    () => {
      if (document.querySelectorAll("[data-entry-gate]").length === 0) {
        return true;
      }
      const current = document.documentElement.lang.startsWith("en")
        ? "en"
        : "ar";
      document.querySelector(`[data-entry-locale="${current}"]`)?.click();
      return false;
    },
    { timeout, interval: 250 },
  );

  if (!entered) {
    throw new Error("enterSite: the entry gate never dismissed");
  }
}
