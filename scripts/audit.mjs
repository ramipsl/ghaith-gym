/**
 * Accessibility, link and interaction audit.
 *
 * Walks the page with the keyboard the way a keyboard-only visitor would,
 * exercises the filters, language switch and mobile menu, and reports every
 * outbound link so each one can be checked by hand against the sources.
 */
import puppeteer from "puppeteer-core";
import { enterSite } from "./enter-site.mjs";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const lang = process.argv[2] ?? "ar";

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox"],
  defaultViewport: { width: 1440, height: 900 },
});
const page = await browser.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error") problems.push(`console: ${m.text()}`);
});

await page.goto(`http://localhost:3013/${lang}`, { waitUntil: "networkidle0" });
await enterSite(page);
await page.evaluate(() => document.fonts.ready);

const structure = await page.evaluate(() => {
  const headings = [...document.querySelectorAll("h1,h2,h3,h4")].map((h) => ({
    level: Number(h.tagName[1]),
    text: h.textContent.trim().slice(0, 60),
    hidden: h.closest("[aria-hidden='true']") !== null,
  }));

  const imagesMissingAlt = [...document.querySelectorAll("img")]
    .filter((i) => i.getAttribute("alt") === null)
    .map((i) => i.currentSrc || i.src);

  const videos = [...document.querySelectorAll("video")].map((v) => ({
    ariaHidden: v.getAttribute("aria-hidden"),
    muted: v.muted,
    playsInline: v.playsInline,
    controls: v.controls,
    tabIndex: v.tabIndex,
  }));

  const links = [...document.querySelectorAll("a[href]")].map((a) => ({
    href: a.href,
    text: (a.getAttribute("aria-label") || a.textContent).trim().slice(0, 70),
    target: a.target,
    rel: a.rel,
  }));

  const landmarks = {
    header: document.querySelectorAll("header").length,
    main: document.querySelectorAll("main").length,
    footer: document.querySelectorAll("footer").length,
    nav: [...document.querySelectorAll("nav")].map(
      (n) => n.getAttribute("aria-label") || "(unlabelled)",
    ),
  };

  const html = document.documentElement;
  return {
    lang: html.lang,
    dir: html.dir,
    headings,
    imagesMissingAlt,
    videos,
    links,
    landmarks,
    title: document.title,
  };
});

// --- Keyboard walk -----------------------------------------------------------
const focusOrder = [];
for (let i = 0; i < 24; i += 1) {
  await page.keyboard.press("Tab");
  const info = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const style = getComputedStyle(el);
    return {
      tag: el.tagName,
      label: (el.getAttribute("aria-label") || el.textContent || "")
        .trim()
        .slice(0, 44),
      outline: style.outlineStyle !== "none" && style.outlineWidth !== "0px",
      visible: el.getBoundingClientRect().width > 0,
    };
  });
  if (info) focusOrder.push(info);
}

// --- Branch filters, driven by keyboard -------------------------------------
const filterRun = [];
for (const index of [1, 2, 0]) {
  const result = await page.evaluate((i) => {
    const chips = [
      ...document.querySelectorAll("#branches [role='group'] button"),
    ];
    chips[i].focus();
    return {
      label: chips[i].textContent.trim(),
      focused: document.activeElement === chips[i],
    };
  }, index);
  await page.keyboard.press("Enter");
  await new Promise((r) => setTimeout(r, 200));
  const shown = await page.evaluate(
    () => document.querySelectorAll("#branches ul > li").length,
  );
  const pressed = await page.evaluate(
    (i) =>
      [...document.querySelectorAll("#branches [role='group'] button")][
        i
      ].getAttribute("aria-pressed"),
    index,
  );
  filterRun.push({ ...result, shown, pressed });
}

// --- Mobile menu -------------------------------------------------------------
await page.setViewport({ width: 390, height: 844 });
await new Promise((r) => setTimeout(r, 400));
const menu = await page.evaluate(async () => {
  const trigger = document.querySelector("[aria-controls='mobile-menu']");
  trigger.focus();
  trigger.click();
  await new Promise((r) => setTimeout(r, 150));
  const panel = document.getElementById("mobile-menu");
  return {
    expandedAfterOpen: trigger.getAttribute("aria-expanded"),
    panelVisible: !panel.hidden,
    bodyLocked: document.body.style.overflow,
    focusInsidePanel: panel.contains(document.activeElement),
  };
});
await page.keyboard.press("Escape");
await new Promise((r) => setTimeout(r, 200));
const menuAfterEscape = await page.evaluate(() => {
  const trigger = document.querySelector("[aria-controls='mobile-menu']");
  return {
    expanded: trigger.getAttribute("aria-expanded"),
    panelHidden: document.getElementById("mobile-menu").hidden,
    focusReturned: document.activeElement === trigger,
    bodyOverflow: document.body.style.overflow,
  };
});

console.log(
  JSON.stringify(
    { structure, focusOrder, filterRun, menu, menuAfterEscape, problems },
    null,
    1,
  ),
);
await browser.close();
