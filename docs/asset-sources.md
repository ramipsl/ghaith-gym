# Asset source inventory

What every image and video on the site is, where it came from, and what has to
happen to it before this goes anywhere near production.

## Summary

The **logo is the real, client-supplied artwork** — see "The logo" below.
Everything else is generated.

**No photograph on this site is of a Ghaith Gym Group branch.** All other
visuals are atmospheric brand imagery generated for this proposal. That was a
deliberate choice over the alternative the brief allowed — using public
Instagram frames as tracked reference material — for three reasons:

- Instagram CDN URLs expire, and the brief rules out depending on them.
- Re-hosting someone's social posts raises a rights question the client
  shouldn't inherit from a prototype.
- Generated footage can be art-directed to one consistent look, which is the
  whole point of the redesign: the existing social graphics are inconsistent.

The trade-off is that **none of this imagery documents a real branch**, and the
site never claims it does. The gallery says so in both languages.

## Inventory

| Path                                            | Type  | Origin                                          | Status                                                       |
| ----------------------------------------------- | ----- | ----------------------------------------------- | ------------------------------------------------------------ |
| `public/video/scene-01-entering-*.{mp4,webm}`   | Video | Higgsfield, generated 2026-08-02                | Replace with a real walk-in shot when the gym can supply one |
| `public/video/scene-02-detail-*.{mp4,webm}`     | Video | Higgsfield, generated 2026-08-02                | Replace with real equipment macro footage                    |
| `public/video/scene-03-transition-*.{mp4,webm}` | Video | Higgsfield, generated 2026-08-02                | Replace, or keep as an abstract brand transition             |
| `public/images/scenes/scene-0*-poster.jpg`      | Image | First decoded frame of the shipping `-1280.mp4` | Regenerate from whatever video replaces it                   |
| `public/images/gallery/dumbbell-rack.jpg`       | Image | Higgsfield `ef8ba192…`                          | **Replace** with gym photography                             |
| `public/images/gallery/heavy-bag.jpg`           | Image | Higgsfield `2f62f0ed…`                          | **Replace** with gym photography                             |
| `public/images/gallery/functional-floor.jpg`    | Image | Higgsfield `b9ae0b5a…`                          | **Replace** with gym photography                             |
| `public/images/gallery/training-hall.jpg`       | Image | Frame 150 of the scene 01 master                | **Replace** with gym photography                             |
| `public/images/gallery/barbell-detail.jpg`      | Image | Frame 96 of the scene 02 master                 | **Replace** with gym photography                             |

Full prompts and generation IDs are in `docs/higgsfield-assets.md`.

## The logo

**This is the official Ghaith Gym Group logo, supplied by the client.** It is
the genuine yellow-on-black artwork — the line-art lifter holding two dumbbells
above the "GHAITH GYM GROUP / For Body Building & Fitness" lockup. The earlier
placeholder (a type treatment with three decorative yellow bars) has been
removed entirely, along with its `data-logo-slot` marker.

| Path                                                   | Role                                                                                   |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `public/images/gallery/Ghaith Gym logo.PNG`            | The file as supplied. Preserved untouched.                                             |
| `public/images/brand/ghaith-gym-logo.png`              | Byte-identical copy at a production-safe filename. Master reference.                   |
| `public/images/brand/ghaith-gym-logo-lockup.png`       | The artwork cropped to its bounding box, background still opaque.                      |
| `public/images/brand/ghaith-gym-logo-lockup-alpha.png` | **Shipped** — navbar and footer. The crop, matted off its black background.            |
| `public/images/brand/ghaith-gym-logo-lockup-hero.png`  | **Shipped** — `#experience`. As above, but the figure's enclosed interior stays black. |

**What was done to the artwork: nothing but a crop.** The supplied file is
1254×1254 with wide empty black margins. The non-black bounding box was measured
at x 9–1245, y 347–898; the lockup is that box plus a 6px safety margin on each
side, giving 1249×564 (`crop=1249:564:3:341`). No redraw, trace, recolour,
regeneration, reinterpretation or sharpening — the pixels inside the crop are
the supplied pixels.

`components/Wordmark.tsx` renders it with `next/image`, `object-contain` and
`w-auto`, so the artwork is only ever scaled, never stretched or cropped. It is
sized per context: `h-9 sm:h-11` in the header (≈97×44, comfortable inside the
72px bar) and `h-16 sm:h-20` in the footer (≈177×80, enough for the strapline to
read). In the header the surrounding home link already carries the brand name,
so the image takes `alt=""`; in the footer it stands alone and carries the
localised brand name as its alt text.

### The transparent derivative

The supplied PNG has no alpha: its background is opaque `#000`, which showed as
a black rectangle against the floating glass header and over the hero footage.
`scripts/make-transparent-logo.mjs` mattes it out. Re-run it any time the crop
changes:

```bash
node scripts/make-transparent-logo.mjs
```

It does **not** threshold. Flat artwork flattened onto black is the
premultiplied case, so alpha is recoverable analytically rather than guessed:

```
observed = foreground × alpha + black × (1 − alpha) = foreground × alpha
```

so `alpha = luminance(observed) / luminance(foreground)`, and the straight
colour is the foreground itself. That last part is the decontamination step:
every antialiased edge pixel keeps full-strength yellow and simply carries
partial coverage, instead of the darkened yellow that leaves a black halo.
Roughly a fifth of this image is edge pixels, so it matters.

Details that took a pass or two to get right, and are worth keeping:

- **Foreground is measured, never assumed** — from solid interior pixels only
  (all four neighbours also bright), so no blended edge pixel skews it. The
  **median** is used, not a high percentile: the fill clusters tightly at
  `rgb(247, 224, 4)` with a thin bright tail, and letting the tail set the scale
  left the entire fill fractionally transparent.
- **Luminance ratio, not a per-channel maximum.** This yellow's blue channel is
  about 4/255, so a single stray unit of blue in the background reads as full
  coverage under a per-channel max, speckling the transparent area.
- **A smoothstep noise gate** at 1.2%–5% coverage. The source's black is not
  quite black; that floor sits at roughly ten times the density of the genuine
  edge ramp above it and would wash faint yellow over light backgrounds. The
  gate reaches 1 before real edge coverage begins, so antialiasing passes
  through untouched.

Verified by compositing over black, `#080a0a`, mid-dark grey, mid-grey and
white, and at pixel zoom on letter edges: no halo, no fringe, no clipped
artwork. Result: 11.6% opaque, 21.4% antialiased, 67% clear, 281 KB.

### The hero variant

`components/Wordmark.tsx` takes `variant="transparent" | "hero"`. The navbar
and footer use `transparent`; `#experience` uses `hero`.

Fully transparent is right when the mark is small. At hero size it is wrong:
the lifter is thin yellow outlines, and with its interior clear the footage
shows through every enclosed shape and the drawing dissolves into a tangle.
`scripts/make-hero-logo.mjs` keeps the black — but only where the artwork
actually encloses it:

```bash
node scripts/make-hero-logo.mjs
```

Which black is "inside" is a connectivity question, not a colour one, so no
threshold can answer it. The script flood-fills inward from a one-pixel ring
outside the image, four-connected, across pixels the artwork does not cover.
Everything it reaches is background and becomes transparent; everything it
cannot reach is enclosed by the artwork and stays black. There is no rectangle
and no card — the black stops exactly where the artwork stops enclosing it.

The fill is limited to the illustration above the wordmark. The split is
measured, not hard-coded: the lockup is three stacked blocks separated by empty
rows, and the illustration is the first, so the script takes the **first** gap
of ≥6 empty rows after the artwork starts (row 384 for the current crop). Note
the widest gap is the wrong one — that is the wordmark/strapline gap, and using
it would wrongly pull the letterforms into the fill.

The yellow is untouched: same measured foreground and same matte as the
transparent variant, so the two are pixel-identical wherever the artwork is
opaque. Verified over black, `#080a0a`, dark grey, mid grey and white, and at
pixel zoom on both an interior edge and the outer silhouette: no halo, no
stray black islands, no clipped artwork.

A vector (SVG/EPS/AI) from the gym would still be better than any raster.
Swapping either means changing the paths in `SOURCES` and the two intrinsic
dimensions at the top of `components/Wordmark.tsx`; nothing else moves.

## How to swap the imagery

**Gallery** — everything is declared in `content/gallery.ts`: path, intrinsic
width and height, bilingual alt text, caption and grid emphasis. Replace the
file, update `width`/`height` and `alt`, and the layout follows. No component
reads an image path directly. Once the images are real photographs of the gym,
the "representative imagery" note in `content/site-copy.ts`
(`gallery.replacementNote`) should be removed — it is only true while they
aren't.

**Scenes** — `content/scenes.ts` is the manifest. Keep the same file naming and
encoding settings from `docs/higgsfield-assets.md`; the `-g 6` keyframe interval
is what makes scrubbing feel instant, and a normally-encoded replacement will
feel broken even though it plays fine.

Real footage should be shot as **one continuous move with no cuts**, since the
scenes are scrubbed rather than played. Anything with an edit in it will read as
a glitch when the reader drags the scrollbar.

## Alt text and consent

- Every meaningful image has bilingual alt text describing what is shown.
- Scene videos are `aria-hidden` and `tabIndex={-1}`: they are decorative, and
  every message layered over them exists as real text.
- No generated image contains a recognisable person; the prompts forbid people,
  hands and faces. When these are replaced with real photography, anyone
  identifiable in a frame needs to have agreed to appear.
- No reviewer names, quotes or photos are used anywhere on the site.
