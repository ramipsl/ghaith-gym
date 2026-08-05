/**
 * Mobile UX audit harness.
 *
 * Walks the whole page at phone and small-tablet widths in both languages and
 * reports the measurements a mobile review actually turns on: page length,
 * scene share of that length, first-screen density, touch-target sizes,
 * horizontal padding, line lengths, tap-target spacing and video weight.
 *
 * Usage: node scripts/mobile-audit.mjs
 */
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
import { enterSite } from "./enter-site.mjs";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const VIEWPORTS = [
  { w: 360, h: 800, name: "360x800" },
  { w: 390, h: 844, name: "390x844" },
  { w: 430, h: 932, name: "430x932" },
  { w: 768, h: 1024, name: "768x1024" },
];

mkdirSync(".assets/mobile-audit", { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox"],
});

const report = [];

for (const lang of ["ar", "en"]) {
  for (const vp of VIEWPORTS) {
    const page = await browser.newPage();
    await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 2 });
    await page.goto(`http://localhost:3013/${lang}`, {
      waitUntil: "networkidle0",
      timeout: 60000,
    });
    await enterSite(page);
    await page.evaluate(() => document.fonts.ready);
    await new Promise((r) => setTimeout(r, 1400));

    const data = await page.evaluate((viewportHeight) => {
      const rect = (el) => {
        const b = el.getBoundingClientRect();
        return { w: Math.round(b.width), h: Math.round(b.height) };
      };

      const sections = [...document.querySelectorAll("main > section")].map(
        (s) => ({
          id: s.id || "(unnamed)",
          height: Math.round(s.getBoundingClientRect().height),
          screens: +(s.getBoundingClientRect().height / viewportHeight).toFixed(
            1,
          ),
        }),
      );

      // Everything a thumb has to hit.
      const targets = [...document.querySelectorAll("a, button")]
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({
          label: (el.getAttribute("aria-label") || el.textContent || "")
            .trim()
            .slice(0, 30),
          ...rect(el),
        }));
      const small = targets.filter((t) => t.h < 44 || t.w < 44);

      const container = document.querySelector("main section div");
      const pad = container
        ? parseFloat(getComputedStyle(container).paddingInlineStart)
        : null;

      // How much of the first screen is actually filled.
      const firstScreen = [...document.querySelectorAll("main *")].filter(
        (el) => {
          const b = el.getBoundingClientRect();
          return (
            b.top < viewportHeight &&
            b.bottom > 0 &&
            b.width > 0 &&
            (el.textContent || "").trim().length > 0 &&
            el.children.length === 0
          );
        },
      ).length;

      const bodyText = document.querySelector("#training p");
      const bodyStyle = bodyText ? getComputedStyle(bodyText) : null;

      return {
        pageHeight: document.body.scrollHeight,
        screens: +(document.body.scrollHeight / viewportHeight).toFixed(1),
        sections,
        sceneHeight: [...document.querySelectorAll(".scene-stage")].reduce(
          (sum, s) =>
            sum + (s.closest("section")?.getBoundingClientRect().height ?? 0),
          0,
        ),
        smallTargets: small.length,
        smallExamples: small.slice(0, 6),
        totalTargets: targets.length,
        paddingInline: pad,
        firstScreenTextNodes: firstScreen,
        bodyFontSize: bodyStyle?.fontSize,
        bodyLineHeight: bodyStyle?.lineHeight,
        overflowX:
          document.documentElement.scrollWidth > window.innerWidth + 1
            ? document.documentElement.scrollWidth
            : 0,
        videoBytes: performance
          .getEntriesByType("resource")
          .filter((r) => r.name.includes("/video/"))
          .reduce((sum, r) => sum + (r.transferSize || 0), 0),
      };
    }, vp.h);

    report.push({ lang, viewport: vp.name, ...data });

    // Full-page strip for visual review.
    await page.screenshot({
      path: `.assets/mobile-audit/${lang}-${vp.name}-full.png`,
      fullPage: true,
    });
    await page.screenshot({
      path: `.assets/mobile-audit/${lang}-${vp.name}-first.png`,
    });
    await page.close();
  }
}

await browser.close();

for (const row of report) {
  console.log(`\n--- ${row.lang} @ ${row.viewport} ---`);
  console.log(
    `page ${row.pageHeight}px (${row.screens} screens)  scenes ${Math.round(row.sceneHeight)}px (${((100 * row.sceneHeight) / row.pageHeight).toFixed(0)}% of page)`,
  );
  console.log(
    `padding-inline ${row.paddingInline}px  body ${row.bodyFontSize}/${row.bodyLineHeight}  first-screen text nodes ${row.firstScreenTextNodes}`,
  );
  console.log(
    `touch targets under 44px: ${row.smallTargets}/${row.totalTargets}  overflowX ${row.overflowX}  video bytes ${Math.round(row.videoBytes / 1024)}KB`,
  );
  console.log(
    `sections: ${row.sections.map((s) => `${s.id} ${s.screens}scr`).join(", ")}`,
  );
  if (row.smallExamples.length) {
    console.log(
      `  small: ${row.smallExamples.map((t) => `"${t.label}" ${t.w}x${t.h}`).join(" | ")}`,
    );
  }
}
