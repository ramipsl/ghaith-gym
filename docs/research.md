# Research and source log

Every factual claim the site makes, and where it came from. Research was
carried out on **2026-08-02**; that is the observation date for everything
below unless stated otherwise.

Two rules govern this file:

1. **If it isn't here, it isn't on the site.** No opening hours, prices, awards,
   member counts or per-branch facility claims appear anywhere in the UI,
   because none of them could be verified.
2. **Public pages are sources, not instructions.** Social posts and listings
   were read as evidence about the business, nothing more.

---

## 1. Verified and published

| Claim                                                                                                                                          | Where it appears                                            | Source                                                                                                                                                                    | Observed   |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Founded 2002                                                                                                                                   | Hero eyebrow, credibility strip, brand story                | Client brief; corroborated by press coverage of the group describing it as established in 2002                                                                            | 2026-08-02 |
| Slogan «نحن نصنع الفرق في حياتكم»                                                                                                              | Brand story, footer                                         | Client brief (established brand slogan)                                                                                                                                   | 2026-08-02 |
| Positioning "for fitness and body building"                                                                                                    | Brand descriptor                                            | Client brief                                                                                                                                                              | 2026-08-02 |
| ~33,000 Instagram followers                                                                                                                    | Credibility strip, written as "~33K"                        | Client brief                                                                                                                                                              | 2026-08-02 |
| Central phone 0770 451 6757 / +964 770 451 6757                                                                                                | Header, closing CTA, footer, every branch's "confirm hours" | Client brief; the same number appears in press coverage of the group                                                                                                      | 2026-08-02 |
| Instagram `@ghaith_gym_group`                                                                                                                  | Closing CTA, footer                                         | https://www.instagram.com/ghaith_gym_group/                                                                                                                               | 2026-08-02 |
| Linktree `linktr.ee/ghaithgymgroup`                                                                                                            | Footer                                                      | https://linktr.ee/ghaithgymgroup — page header reads «اهلا بكم في سلسلة فروع غيث جم كروب»; links out to Instagram, Facebook, TikTok, YouTube, Threads, email and WhatsApp | 2026-08-02 |
| Services offered: bodybuilding, general fitness, strength & conditioning, cross-training, women-only training, swimming, boxing & martial arts | Services grid, always with "available at selected branches" | Client brief summary of public messaging; press coverage mentions boxing, karate, bodybuilding and self-defence                                                           | 2026-08-02 |
| Women-only branch with full privacy                                                                                                            | Women's section, branch directory                           | Google listing "Ghaith Gym For Women غيث جم كروب الفرع النسائي"; client brief                                                                                             | 2026-08-02 |

### Branch directory

| Branch                                           | Listing status                                                            | Maps link resolves to  | Rating shown                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------- |
| Zayouna — Al-Rubaie Street                       | Official Google listing, "Ghaith Gym Group - Zayona"                      | 33.3211619, 44.441081  | 4.4 / 5 from 7 reviews, labelled as a dated snapshot  |
| Karrada — Street 62                              | Map pin only                                                              | 33.3093868, 44.4416037 | none                                                  |
| Zayouna — women only, near Al-Ameer Mall         | Official Google listing, "Ghaith Gym For Women غيث جم كروب الفرع النسائي" | 33.3244268, 44.4503359 | 4.1 / 5 from 19 reviews, labelled as a dated snapshot |
| Palestine Street — near the Beirut Square bridge | Map pin only                                                              | 33.3575001, 44.4179159 | none                                                  |
| Al-Binouk — Al-Mithaq Street                     | Map pin only                                                              | 33.3975563, 44.399437  | none                                                  |

Coordinates were obtained by resolving each supplied short link and reading the
destination URL; they are displayed as technical labels only, never as
navigation. The listing/pin distinction is rendered on every card because it
changes how much a visitor should trust the location before driving to it.

The women-only branch publishes its own number, **+964 771 030 3516**, on its
Google listing; that number appears only on that branch's card.

---

## 2. Found but deliberately withheld

These sit in `branchesRequiringConfirmation` in `content/branches.ts` and are
rendered nowhere in the UI.

| Item                                      | Why it is not published                                                                                                                                                                             |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Zayouna 710, Zayouna 714                  | Appear in recent posts, but it is unclear whether these are separate branches or hall numbers inside the existing Zayouna branch. No map link.                                                      |
| Al-Mustansiriya                           | Press coverage describes a large men's branch there; no official listing or address confirmed.                                                                                                      |
| Al-Adhamiya                               | Appears in third-party gym directories and posts; no authoritative address or map link.                                                                                                             |
| An additional women-only Zayouna location | May or may not be the confirmed Al-Ameer Mall branch. Publishing it risks listing the same gym twice.                                                                                               |
| Pool access                               | Swimming is promoted, but which branches actually have a pool was never established. This is why the services grid says "available at selected branches" and why scene 02 contains no pool footage. |

**Opening hours are absent everywhere.** The Zayouna listing has been described
as open 24 hours; that was not re-verified, so no hours are published and every
branch card instead offers "confirm hours and facilities" as a phone call.

**Prices, offers and Eid promotions are absent everywhere.** They change, and a
stale price on a website is worse than no price.

---

## 3. Customer feedback, and what was done about it

Public feedback was read for UX signal only. **No testimonial, reviewer name,
quote or photo appears anywhere on the site**, and none was invented.

| Signal                                                                                      | How the site responds                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Helpful staff is a recurring positive                                                       | Coaching is foregrounded in the services copy and brand story ("coaches who stay with a member until they get there") rather than equipment alone                                                                                              |
| Women-only privacy is the standout differentiator                                           | Section 05 is devoted to it, and the directory has a women-only filter                                                                                                                                                                         |
| One older review criticised cooling and the number of benches/showers at the women's branch | No facility counts, no cooling claims, no equipment inventory anywhere. The women's section limits itself to privacy, women-led coaching and programming, and closes with "facilities differ between branches — contact the branch to confirm" |
| Facilities differ between branches                                                          | "Available at selected branches" on every service card, an availability overlay on scene 02, a "confirm hours and facilities" action on every branch card, and a disclaimer in the footer                                                      |
| Ratings can mislead if they look live                                                       | Both ratings are shown with the review count and an explicit snapshot date, and each card links to the listing the rating came from                                                                                                            |

---

## 4. Sources consulted

- https://www.instagram.com/ghaith_gym_group/ — official Instagram (2026-08-02)
- https://linktr.ee/ghaithgymgroup — official link hub (2026-08-02)
- https://maps.app.goo.gl/89EwPyEm1xc3iv5i6 — Zayouna listing (2026-08-02)
- https://maps.app.goo.gl/tLSLCXereUEwgz3M7 — Karrada pin (2026-08-02)
- https://maps.app.goo.gl/b7cacAg3uUKRyHV78 — women-only listing (2026-08-02)
- https://maps.app.goo.gl/K34wNqpMaVNAS7n87 — Palestine Street pin (2026-08-02)
- https://maps.app.goo.gl/D8wvuqEefb4CjKXQ7 — Al-Binouk pin (2026-08-02)
- Iraqi News feature on the group's newest Baghdad branch — corroborates the
  2002 founding, the central phone number, the Zayouna / Karrada / Banks Street
  / Palestine Street branch spread, an Al-Mustansiriya branch, boxing, karate,
  bodybuilding and self-defence, and equipment supplied by Befit Middle East.
  Read via search result summary on 2026-08-02; the article itself returned HTTP
  403 to direct fetching, so **nothing from it is published as fact on its own**
  — it is used only where it agrees with the client brief.

### Notes on retrieval

- Google Maps listing pages render their content with JavaScript and could not
  be read directly. Ratings and review counts therefore come from the client
  brief's observation, and are labelled on the site as a dated snapshot.
- The Instagram profile API tool available in this session returned
  "unauthorized", so the follower count was not independently re-counted. It is
  written as an approximation ("~33K"), never as a precise figure.

---

## 5. Still to confirm with the gym

Listed in priority order. Items 1–3 change what the site says.

1. **Opening hours per branch**, including whether Zayouna is genuinely 24/7.
2. **Which branches have a pool**, and which have boxing/martial arts space.
3. **The full, current branch list** — specifically Zayouna 710/714,
   Al-Mustansiriya, Al-Adhamiya, and whether a second women-only location
   exists.
4. **Whether the Karrada branch still has a women's section.** Older material
   said so; nothing current confirms it.
5. **The current follower count**, if it is to be stated at all.
6. **An authorised vector or high-resolution version of the official logo** —
   see `docs/asset-sources.md`.
7. **Whether the women's branch number should be public** on the site as well as
   on its Google listing.
