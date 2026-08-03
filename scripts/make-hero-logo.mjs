/**
 * Builds the hero variant of the official logo lockup.
 *
 * The navbar/footer variant is fully transparent, which is right when the mark
 * is small. At hero size it is wrong: the lifter is drawn as thin yellow
 * outlines, and with its interior transparent the video shows through every
 * enclosed shape, so the figure dissolves into a tangle of lines over moving
 * footage. Against the original black background those interiors read as
 * solid, which is what makes the drawing legible.
 *
 * So this variant keeps the black — but *only* where the artwork actually
 * encloses it, never as a rectangle behind the mark. Which black is "inside"
 * is not a colour question and cannot be answered by a threshold: it is a
 * connectivity question. Background is every non-yellow pixel reachable from
 * outside the image; anything non-yellow that cannot be reached is enclosed by
 * the artwork and stays black.
 *
 * The fill is limited to the illustration above the wordmark, per the brief.
 * The letterforms are solid shapes whose counters need no help, and leaving
 * them transparent keeps the type honest on any background.
 *
 * The yellow itself is untouched: same measured foreground and same matte as
 * `make-transparent-logo.mjs`, so the two variants are pixel-identical
 * wherever the artwork is opaque.
 *
 * Usage: node scripts/make-hero-logo.mjs
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";

const SOURCE = "public/images/brand/ghaith-gym-logo-lockup.png";
const OUTPUT = "public/images/brand/ghaith-gym-logo-lockup-hero.png";
const RAW_IN = "/tmp/ghaith-hero-in.raw";
const RAW_OUT = "/tmp/ghaith-hero-out.raw";

const ff = (args) =>
  execFileSync("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });

const probe = execFileSync(
  "ffprobe",
  [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height",
    "-of",
    "csv=p=0",
    SOURCE,
  ],
  { encoding: "utf8" },
).trim();
const [W, H] = probe.split(",").map(Number);

ff([
  "-v",
  "error",
  "-y",
  "-i",
  SOURCE,
  "-f",
  "rawvideo",
  "-pix_fmt",
  "rgb24",
  RAW_IN,
]);
const src = readFileSync(RAW_IN);

// --- Matte, identical to the transparent variant ----------------------------
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const channels = [[], [], []];

for (let y = 1; y < H - 1; y += 1) {
  for (let x = 1; x < W - 1; x += 1) {
    const i = (y * W + x) * 3;
    if (lum(src[i], src[i + 1], src[i + 2]) <= 200) continue;
    const n = [
      ((y - 1) * W + x) * 3,
      ((y + 1) * W + x) * 3,
      (y * W + x - 1) * 3,
      (y * W + x + 1) * 3,
    ];
    if (!n.every((m) => lum(src[m], src[m + 1], src[m + 2]) > 200)) continue;
    channels[0].push(src[i]);
    channels[1].push(src[i + 1]);
    channels[2].push(src[i + 2]);
  }
}

const percentile = (values, p) => {
  const sorted = Float64Array.from(values).sort();
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};

const FG = channels.map((c) => Math.max(1, percentile(c, 0.5)));
const FG_LUM = lum(FG[0], FG[1], FG[2]);

const NOISE_LO = 0.012;
const NOISE_HI = 0.05;
const gate = (a) => {
  if (a <= NOISE_LO) return 0;
  if (a >= NOISE_HI) return 1;
  const t = (a - NOISE_LO) / (NOISE_HI - NOISE_LO);
  return t * t * (3 - 2 * t);
};

const alpha = new Float32Array(W * H);
for (let i = 0; i < W * H; i += 1) {
  const raw = Math.min(
    1,
    Math.max(0, lum(src[i * 3], src[i * 3 + 1], src[i * 3 + 2]) / FG_LUM),
  );
  alpha[i] = raw * gate(raw);
}

// --- Where does the illustration end and the wordmark begin? ----------------
// Measured from the artwork rather than hard-coded, so a re-crop cannot
// silently move it. The lockup is three stacked blocks — figure, wordmark,
// strapline — separated by empty rows, and the illustration is simply the
// first one. So: the *first* gap after content starts, not the widest. The
// widest is the wordmark/strapline gap, which would wrongly include the
// letterforms in the fill.
const COVER = 0.5;
const GAP_ROWS = 6;
const rowCoverage = new Int32Array(H);
for (let y = 0; y < H; y += 1) {
  let count = 0;
  for (let x = 0; x < W; x += 1) if (alpha[y * W + x] >= COVER) count += 1;
  rowCoverage[y] = count;
}

const firstInked = rowCoverage.findIndex((c) => c > 0);
let gapStart = -1;
let gapLength = 0;
for (let y = firstInked; y < H; y += 1) {
  if (rowCoverage[y] === 0) {
    if (gapStart === -1) gapStart = y;
    gapLength = y - gapStart + 1;
    if (gapLength >= GAP_ROWS) break;
  } else {
    gapStart = -1;
    gapLength = 0;
  }
}
const SPLIT = gapStart === -1 ? H : gapStart + Math.floor(gapLength / 2);

// --- Separate exterior background from enclosed negative space --------------
// Flood fill inward from a one-pixel transparent ring, four-connected, across
// pixels the artwork does not cover. Whatever it cannot reach is enclosed.
const PW = W + 2;
const PH = H + 2;
const covered = (px, py) => {
  const x = px - 1;
  const y = py - 1;
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  return alpha[y * W + x] >= COVER;
};

const exterior = new Uint8Array(PW * PH);
const stack = [0];
exterior[0] = 1;
while (stack.length) {
  const at = stack.pop();
  const px = at % PW;
  const py = (at - px) / PW;
  const neighbours = [
    [px - 1, py],
    [px + 1, py],
    [px, py - 1],
    [px, py + 1],
  ];
  for (const [nx, ny] of neighbours) {
    if (nx < 0 || ny < 0 || nx >= PW || ny >= PH) continue;
    const ni = ny * PW + nx;
    if (exterior[ni]) continue;
    if (covered(nx, ny)) continue;
    exterior[ni] = 1;
    stack.push(ni);
  }
}

// --- Composite yellow over the enclosed black ------------------------------
const out = Buffer.alloc(W * H * 4);
let enclosedCount = 0;

for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const i = y * W + x;
    const aY = alpha[i];

    const isEnclosed =
      y < SPLIT && aY < COVER && !exterior[(y + 1) * PW + (x + 1)];
    if (isEnclosed) enclosedCount += 1;

    // Black plate under the artwork, opaque only where the artwork encloses it.
    const aB = isEnclosed ? 1 : 0;
    const outA = aY + aB * (1 - aY);

    const o = i * 4;
    if (outA <= 0.001) {
      // Fully clear: still carry the foreground colour so a resampler blending
      // into this pixel pulls in yellow rather than black.
      out[o] = FG[0];
      out[o + 1] = FG[1];
      out[o + 2] = FG[2];
      out[o + 3] = 0;
    } else {
      // Base colour is black, so it contributes nothing but coverage.
      const k = aY / outA;
      out[o] = Math.round(FG[0] * k);
      out[o + 1] = Math.round(FG[1] * k);
      out[o + 2] = Math.round(FG[2] * k);
      out[o + 3] = Math.round(outA * 255);
    }
  }
}

writeFileSync(RAW_OUT, out);
ff([
  "-v",
  "error",
  "-y",
  "-f",
  "rawvideo",
  "-pix_fmt",
  "rgba",
  "-s",
  `${W}x${H}`,
  "-i",
  RAW_OUT,
  "-frames:v",
  "1",
  "-compression_level",
  "100",
  OUTPUT,
]);

unlinkSync(RAW_IN);
unlinkSync(RAW_OUT);

console.log(`source        ${SOURCE} (${W}x${H})`);
console.log(`foreground    rgb(${FG.join(", ")})`);
console.log(
  `split row     ${SPLIT} (gap of ${gapLength}px from y=${gapStart}) — fill applies above this`,
);
console.log(
  `enclosed      ${enclosedCount} px (${((100 * enclosedCount) / (W * H)).toFixed(2)}%) kept black`,
);
console.log(`wrote         ${OUTPUT}`);
