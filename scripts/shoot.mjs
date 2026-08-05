/**
 * Deterministic screenshot harness.
 *
 * Drives headless Chrome to fixed scroll positions, waits for the scene video
 * to actually finish seeking, and writes numbered PNGs. Used for design review
 * and for testing RTL/LTR, reduced motion, and reverse scrolling.
 *
 * Usage: node .assets/shoot.mjs <lang> <label> [--mobile] [--reduced] [--reverse]
 */
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
import { enterSite } from "./enter-site.mjs";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const [, , lang = "ar", label = "shot", ...flags] = process.argv;
const mobile = flags.includes("--mobile");
const reduced = flags.includes("--reduced");
const reverse = flags.includes("--reverse");

const outDir = `.assets/shots/${label}`;
mkdirSync(outDir, { recursive: true });

const viewport = mobile
  ? { width: 390, height: 844, deviceScaleFactor: 2 }
  : { width: 1440, height: 900, deviceScaleFactor: 1 };

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
  defaultViewport: viewport,
});

const page = await browser.newPage();
if (reduced) {
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
}

const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));

await page.goto(`http://localhost:3013/${lang}`, {
  waitUntil: "networkidle0",
  timeout: 60000,
});
await enterSite(page);
await page.evaluate(() => document.fonts.ready);
await new Promise((r) => setTimeout(r, 1500));

const total = await page.evaluate(() => document.body.scrollHeight);
const steps = 26;
let positions = Array.from({ length: steps }, (_, i) =>
  Math.round((total - viewport.height) * (i / (steps - 1))),
);
if (reverse) positions = positions.reverse();

const report = [];
for (const [i, y] of positions.entries()) {
  await page.evaluate((top) => {
    window.scrollTo({ top, behavior: "instant" });
  }, y);
  // Let ScrollTrigger fire, the rAF tick run, and the decoder land the seek.
  await new Promise((r) => setTimeout(r, 550));

  const state = await page.evaluate(() => {
    const scenes = [...document.querySelectorAll(".scene-stage")].map((s) => ({
      id: s.closest("section")?.id,
      p: Number(s.style.getPropertyValue("--p") || 0),
      ct: Number(
        (s.parentElement?.querySelector("video")?.currentTime ?? 0).toFixed(2),
      ),
      dur: Number(
        (s.parentElement?.querySelector("video")?.duration || 0).toFixed(2),
      ),
    }));
    return {
      y: window.scrollY,
      overflowX:
        document.documentElement.scrollWidth > window.innerWidth + 1
          ? document.documentElement.scrollWidth
          : 0,
      scenes,
    };
  });
  report.push(state);

  const n = String(i).padStart(2, "0");
  await page.screenshot({ path: `${outDir}/${n}.png` });
}

console.log(JSON.stringify({ label, lang, total, errors, report }, null, 1));
await browser.close();
