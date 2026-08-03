# Ghaith Gym Group — website proposal

An Arabic-first bilingual site for **غيث جم كروب**, a Baghdad fitness group
operating since 2002. This is a design proposal and prototype: it is not
deployed, has no backend, takes no bookings and collects nothing.

**Creative platform:** «مو بس تتمرّن. تتغيّر.» / "DON'T JUST TRAIN. CHANGE."

```bash
npm install
npm run dev     # http://localhost:3013 → redirects to /ar
```

## What's here

Arabic is the default and canonical language. `/` redirects to `/ar`; `/en` is
the English rendering. Switching language swaps navigation, body copy, branch
details, accessible labels, `dir`, the display typeface, and numerals — not just
headings.

Three scroll-driven scenes carry the story. Each pins with CSS
`position: sticky` and maps scroll progress deterministically onto
`video.currentTime`, so dragging the scrollbar backwards rewinds the scene
exactly. Under `prefers-reduced-motion` all three become ordinary sections with
a strong poster and the same copy — nothing is lost.

## Layout

```
app/[lang]/          Root layout (html lang/dir, fonts, metadata) and the page
components/          Section components
components/scroll/   ScrollVideoScene, ScrollChapter, ScrollProgressRail,
                     ReducedMotionPoster
content/             All copy and data — branches, bilingual deck, scenes,
                     gallery, contact channels
lib/                 GSAP registration, reduced-motion hook
public/video/        Encoded scene derivatives (masters are not committed)
public/images/       Posters and gallery stills
scripts/             Screenshot, accessibility and contrast harnesses
docs/                Research log, Higgsfield asset log, asset inventory
```

## Editing content

Prose lives in `content/site-copy.ts`, never in JSX. `SiteCopy` is derived from
the Arabic deck, so the English deck fails type-checking the moment the two
drift apart, and lists like services and chapters are keyed records — adding an
item forces both languages to supply it.

Branches live in `content/branches.ts`. Read the comment at the top before
editing: the file distinguishes an official Google listing from a dropped map
pin, treats ratings as dated snapshots, and keeps unconfirmed branches in
`branchesRequiringConfirmation`, which the UI never renders.

**No opening hours, prices or per-branch facility claims appear anywhere**,
because none could be verified. See `docs/research.md` for what is sourced and
what still needs confirming with the gym.

## Checks

```bash
npm run check           # prettier, eslint, tsc, production build
npm run contrast        # WCAG ratios for every colour pairing
npm run audit ar        # landmarks, headings, focus order, filters, mobile menu
npm run test:scenes     # scroll-video init state machine: no autoplay, exact scrubbing
npm run test:carousel   # Training/Branches carousel: keyboard, RTL, filters, links
npm run test:scroll     # no unsolicited page movement while scrolling
npm run test:mobile-audit  # overflow, touch targets, page length across breakpoints
```

All of the above drive headless Chrome against a running dev server
(`npm run dev`, port 3013) — start it first.

Screenshot passes, against a running dev server:

```bash
npm run shoot ar desktop-ar
npm run shoot ar mobile-ar -- --mobile
npm run shoot ar reduced-ar -- --reduced
npm run shoot ar reverse-ar -- --reverse
```

`shoot` and `audit` drive headless Chrome and write to `.assets/`, which is
git-ignored.

## Before this goes live

- Replace the generated imagery with the gym's own photography —
  `docs/asset-sources.md` explains how and what must change.
- The official client-supplied logo is in use. Ask the gym for a vector or
  transparent-background version — the supplied PNG has an opaque black
  background that shows as a faint box over the transparent header. See
  `docs/asset-sources.md`.
- Confirm the open questions in `docs/research.md` §5.
- Set `NEXT_PUBLIC_SITE_URL` so Open Graph URLs resolve.
