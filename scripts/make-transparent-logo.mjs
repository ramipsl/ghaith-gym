/**
 * Builds the transparent derivative of the official logo lockup.
 *
 * The supplied artwork is flat yellow line-art that was flattened onto opaque
 * black. That is exactly the premultiplied case, so the background can be
 * recovered analytically instead of guessed at:
 *
 *   observed = foreground * alpha + black * (1 - alpha)
 *            = foreground * alpha
 *
 * so `alpha = observed / foreground`, and the straight (unpremultiplied)
 * colour is the foreground itself. Every antialiased edge pixel therefore
 * keeps full-strength yellow and simply carries partial alpha — which is what
 * stops the black halo a binary threshold would leave behind. Roughly 10% of
 * this image is edge pixels, so that distinction is the whole job.
 *
 * Nothing is redrawn, traced, recoloured, sharpened or regenerated: the
 * foreground colour is measured from the artwork itself and the geometry is
 * untouched.
 *
 * Usage: node scripts/make-transparent-logo.mjs
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";

const SOURCE = "public/images/brand/ghaith-gym-logo-lockup.png";
const OUTPUT = "public/images/brand/ghaith-gym-logo-lockup-alpha.png";
const RAW_IN = "/tmp/ghaith-logo-in.raw";
const RAW_OUT = "/tmp/ghaith-logo-out.raw";

const ff = (args) =>
  execFileSync("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });

/** Reads WxH from the source so the script survives a re-crop. */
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

// --- Measure the foreground colour ------------------------------------------
// Taken from solid interior pixels only. An edge pixel is a blend, so letting
// one influence the estimate would bias the whole matte.
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const channels = [[], [], []];

for (let y = 1; y < H - 1; y += 1) {
  for (let x = 1; x < W - 1; x += 1) {
    const i = (y * W + x) * 3;
    if (lum(src[i], src[i + 1], src[i + 2]) <= 200) continue;

    // Solid interior: all four neighbours are bright too.
    const up = ((y - 1) * W + x) * 3;
    const down = ((y + 1) * W + x) * 3;
    const left = (y * W + x - 1) * 3;
    const right = (y * W + x + 1) * 3;
    const solid = [up, down, left, right].every(
      (n) => lum(src[n], src[n + 1], src[n + 2]) > 200,
    );
    if (!solid) continue;

    channels[0].push(src[i]);
    channels[1].push(src[i + 1]);
    channels[2].push(src[i + 2]);
  }
}

/**
 * The median, not a high percentile: the fill is tightly clustered around
 * rgb(247, 224, 4) with a thin bright tail, and letting that tail set the
 * scale would leave the whole fill fractionally transparent.
 */
const percentile = (values, p) => {
  const sorted = Float64Array.from(values).sort();
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
};

const FG = channels.map((c) => Math.max(1, percentile(c, 0.5)));
const FG_LUM = lum(FG[0], FG[1], FG[2]);

// --- Build the matte ---------------------------------------------------------
/**
 * The source's black is not quite black: a large population of pixels sit at
 * 1-2% implied coverage, roughly ten times the density of the genuine edge
 * ramp above them. Left alone they would wash faint yellow across a light
 * background. This gate suppresses that floor and reaches 1 before real edge
 * coverage begins, so antialiasing is passed through untouched — a hard
 * threshold here is what would eat the edges.
 */
const NOISE_LO = 0.012;
const NOISE_HI = 0.05;
const gate = (alpha) => {
  if (alpha <= NOISE_LO) return 0;
  if (alpha >= NOISE_HI) return 1;
  const t = (alpha - NOISE_LO) / (NOISE_HI - NOISE_LO);
  return t * t * (3 - 2 * t);
};

const out = Buffer.alloc(W * H * 4);
let opaque = 0;
let partial = 0;
let clear = 0;

for (let i = 0; i < W * H; i += 1) {
  const r = src[i * 3];
  const g = src[i * 3 + 1];
  const b = src[i * 3 + 2];

  // Coverage from the luminance ratio. Luminance is linear in alpha under
  // premultiplication, and unlike a per-channel maximum it cannot be fooled by
  // this yellow's near-zero blue channel, where a single stray unit of blue in
  // the background would otherwise read as full coverage.
  const raw = Math.min(1, Math.max(0, lum(r, g, b) / FG_LUM));
  const alpha = raw * gate(raw);

  const o = i * 4;
  if (alpha <= 0.004) {
    // Fully background. Still write the foreground colour rather than black so
    // that any resampler blending into this pixel pulls in yellow, not black.
    out[o] = FG[0];
    out[o + 1] = FG[1];
    out[o + 2] = FG[2];
    out[o + 3] = 0;
    clear += 1;
  } else {
    // Straight colour is the foreground by construction — this is the
    // decontamination step that removes the black the edge was blended with.
    out[o] = FG[0];
    out[o + 1] = FG[1];
    out[o + 2] = FG[2];
    out[o + 3] = Math.round(alpha * 255);
    if (alpha >= 0.996) opaque += 1;
    else partial += 1;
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

const total = W * H;
console.log(`source        ${SOURCE} (${W}x${H})`);
console.log(`foreground    rgb(${FG.join(", ")}) measured from solid interior`);
console.log(
  `opaque        ${opaque} (${((100 * opaque) / total).toFixed(2)}%)`,
);
console.log(
  `antialiased   ${partial} (${((100 * partial) / total).toFixed(2)}%)`,
);
console.log(`transparent   ${clear} (${((100 * clear) / total).toFixed(2)}%)`);
console.log(`wrote         ${OUTPUT}`);
