# Higgsfield asset log

Every moving image on the site was generated through the connected Higgsfield
MCP server on **2026-08-02**. This file records what was asked for, what came
back, and how it was encoded, so any of it can be reproduced or replaced.

## Method

Each scene was made in two stages rather than one:

1. **Start frame** — a still generated first, to lock composition, palette and
   the "no people / no text / no logos" constraint before spending a video
   generation on it.
2. **Video** — that still passed back as `start_image` to an image-to-video
   model, with a prompt describing one continuous camera move.

Driving the video from an art-directed frame is what keeps the three scenes
looking like one campaign instead of three unrelated clips, and it made all
three usable on the first render.

**Preset declined.** Scenes 01 and 03 first returned a preset recommendation
("IN THE DARK", `24bae836-2c4a-48e0-89b6-49fcc0b21612`) instead of generating.
Both were re-submitted with `declined_preset_id` set: a stylistic preset would
have overridden the specific, constant-velocity camera motion these scenes need
for scroll scrubbing.

**Rejections/regenerations:** none. All three masters were inspected frame by
frame (8-frame contact sheets, `.assets/inspect/`) and passed on the first
render — no distorted equipment, no invented text, no watermark, no people, no
inconsistent frames.

## Credits

| Stage                      | Cost    |
| -------------------------- | ------- |
| 6 stills (2 credits each)  | 12      |
| Scene 01 video, 8 s, 1080p | 80      |
| Scene 02 video, 8 s, 1080p | 80      |
| Scene 03 video, 6 s, 1080p | 60      |
| **Total**                  | **232** |

Balance before: 471.66. Balance after: 239.66.

---

## Scene 01 — Entering

Used by `components/HeroScene.tsx`.

**Start frame** — `nano_banana_pro` (served by `nano_banana_2`), 16:9, 2k,
2752×1536. Generation ID `3b818d0f-9beb-47a9-9d0a-a32776320043`.

> Cinematic photorealistic wide interior of a premium strength-training gym at
> night, viewed from the entrance looking down a long central aisle. Black
> powder-coated steel racks and organized rows of dumbbells on both sides. Deep
> charcoal and near-black shadows dominate; a restrained warm yellow
> architectural light source glows far down the aisle, with subtle yellow
> geometric light slats on the ceiling inspired by Middle Eastern arch geometry.
> Polished dark rubber flooring with a faint specular reflection of the yellow
> light. Moody, underexposed, high dynamic range, anamorphic 35mm look, fine
> film grain, volumetric haze. Colour palette strictly near-black #080A0A,
> graphite #151818, and a single saturated yellow #F2D20A accent. Absolutely no
> people, no text, no signage, no logos, no watermark. Editorial sports campaign
> still, landscape 16:9.

**Video** — model `cinematic_studio_3_0`, 16:9, 8 s, `resolution: 1080p`,
`genre: drama`, `generate_audio: false`, `start_image` = the frame above.
Generation ID `94a9e9a9-e9d8-4bab-ba1e-23b13ff6bef9`.
Master: 1920×1080, 24 fps, 193 frames, 8.04 s, 9.6 MB.

> Slow, smooth, perfectly controlled forward dolly gliding down the central
> aisle of the dark gym, as if a person is walking in. The camera never stops,
> never shakes, constant velocity. As it advances, the yellow ceiling light
> slats brighten progressively and the black steel racks and dumbbell rows
> emerge out of the shadows into readable detail. Faint volumetric haze catches
> the light. Nothing else moves in the frame. No people ever enter the shot. No
> text, no signage, no logos, no watermark. Photorealistic, anamorphic 35mm,
> deep charcoal shadows, single yellow accent. Continuous single take with
> linear motion suitable for frame-by-frame scroll scrubbing.

## Scene 02 — The detail

Used by `components/DisciplineScene.tsx`.

**Start frame** — `nano_banana_pro`, 16:9, 2k, 2752×1536. Generation ID
`6a1dc8fd-e500-4ab6-9da3-9cd1ce6fddac`.

> Cinematic photorealistic macro detail shot inside a dark modern gym: a black
> cast-iron weight plate seated against a knurled steel barbell sleeve with a
> spring collar, shot at shallow depth of field. Background falls away into deep
> graphite darkness with a soft yellow rim light raking across the metal edge
> and catching the knurling. Slight chalk dust suspended in the air. Industrial,
> tactile, high-end sports editorial product photography, 100mm macro, fine film
> grain. Palette strictly near-black, graphite grey and one saturated yellow
> #F2D20A accent light. No people, no hands, no text, no logos, no watermark, no
> brand markings on the plate. Landscape 16:9.

**Video** — `cinematic_studio_3_0`, 16:9, 8 s, 1080p, drama, no audio.
Generation ID `11788404-54fa-42ce-a97c-1e43700cf723`.
Master: 1920×1080, 24 fps, 193 frames, 8.04 s, 8.4 MB.

> Continuous single-take developing shot. The camera begins tight on the weight
> plate and spring collar, then slowly and smoothly pulls back and drifts
> sideways, the focus racking from the knurled steel to the wider dark training
> floor behind, revealing a marked conditioning lane and a heavy battle rope
> resting on the floor. Chalk dust drifts gently through a raking yellow light.
> Motion is slow, steady and linear at constant velocity, no cuts, no shake, no
> zoom snaps. No people, no hands, no faces ever in frame. No text, no logos, no
> watermark, no brand markings. Photorealistic industrial sports editorial,
> black graphite and yellow palette, fine film grain. Designed for
> frame-by-frame scroll scrubbing.

**Deviation from the brief, and why.** The brief described this scene as match
cuts across seven disciplines (plate, lane, rope, gloves, pool, cardio). It was
produced instead as one continuous developing shot, for two reasons:

- **Hard cuts scrub badly.** Dragging a scrollbar through a cut reads as a
  glitch rather than as editing, and the brief's own engineering requirements
  ask for smooth reverse scrubbing.
- **A generated pool shot would be a claim.** Which branches have a pool was
  never confirmed (see `docs/research.md`), and footage implying one is exactly
  the "every service at every branch" impression the brief asks us to avoid.

The variety the scene was meant to carry now lives in the seven-item services
grid and the three accessible chapters overlaid on this scene, both of which
state "available at selected branches" in text.

## Scene 03 — The transition

Used by `components/ClosingScene.tsx`.

**Start frame** — `nano_banana_pro`, 16:9, 2k, 2752×1536. Generation ID
`555635ab-e03c-49cf-be28-9223533f03c9`.

> Cinematic photorealistic low wide shot across an empty dark gym training
> floor. In the left third, the base of a black steel power rack and a loaded
> barbell resting on the floor, slightly out of focus. Across the polished dark
> rubber floor runs a single clean painted yellow guide line, like a route
> marking, travelling from the foreground into the depth of the frame. The right
> two thirds of the frame is generous empty negative space in deep charcoal
> shadow, intentionally clear for a graphic overlay. Fine chalk particles drift
> in a shaft of cool light; a low warm yellow glow from the far wall. Anamorphic
> 35mm, shallow depth of field, film grain, volumetric haze. Palette strictly
> near-black #080A0A, graphite #151818, yellow #F2D20A. No people, no text, no
> signage, no logos, no watermark. Landscape 16:9.

**Video** — `cinematic_studio_3_0`, 16:9, 6 s, 1080p, drama, no audio.
Generation ID `ffc1c9f0-7cdc-4899-b395-dec9aad93169`.
Master: 1920×1080, 24 fps, 145 frames, 6.04 s, 11.0 MB.

> Slow controlled camera move drifting low across the dark training floor,
> following the painted yellow guide line as it travels into the depth of the
> frame. Focus racks gently from the barbell and rack on the left to the clean
> empty negative space on the right, which stays completely clear and
> uncluttered. Fine chalk particles drift slowly through the cool light shaft.
> The camera decelerates and settles to a near stop in the final second,
> composing generous empty space on the right of the frame. No cuts, no shake,
> constant smooth motion. No people, no text, no signage, no logos, no
> watermark. Photorealistic, deep charcoal, single yellow accent, anamorphic
> 35mm, film grain. Designed for frame-by-frame scroll scrubbing.

Because this scene keeps its negative space on the physical right of frame, the
closing CTA block is placed there in both writing directions
(`ltr:lg:ms-auto rtl:lg:me-auto`).

---

## Gallery stills

All `nano_banana_pro`, 4:3, 2k, 2400×1792. Downscaled to 1600px JPEG.

| ID                                     | File                   | Subject                          |
| -------------------------------------- | ---------------------- | -------------------------------- |
| `ef8ba192-215a-4f9e-9c89-3408b7a09c1a` | `dumbbell-rack.jpg`    | Lit dumbbell rack in perspective |
| `2f62f0ed-0619-4c9b-a52c-99ca7334131c` | `heavy-bag.jpg`        | Heavy bag, side-lit, no people   |
| `b9ae0b5a-c377-454e-964f-293eeb6cb4a3` | `functional-floor.jpg` | Rig, lane markings, battle rope  |

Two further gallery stills are frames lifted from the masters above
(`training-hall.jpg` = scene 01 frame 150, `barbell-detail.jpg` = scene 02
frame 96), so the gallery and the scenes share one look.

---

## Encoding

Masters are kept out of the repo in `.assets/masters/`; only derivatives ship in
`public/video/`. Nothing is hotlinked from Higgsfield — those URLs expire.

**MP4 (primary, all browsers).** H.264 High profile, no audio:

```
-c:v libx264 -profile:v high -preset slow -crf 24 \
-g 6 -keyint_min 6 -sc_threshold 0 -bf 0 \
-x264-params aq-mode=3:aq-strength=1.1 \
-pix_fmt yuv420p -movflags +faststart
```

- `-g 6` puts a keyframe every 6 frames (0.25 s at 24 fps). This is the setting
  that makes scrubbing feel instant: a seek only ever decodes a few frames.
- `-bf 0` removes B-frames, which otherwise make short backward seeks jerky.
- `aq-mode=3` spends bitrate on the dark gradients, which is where this footage
  would otherwise band.
- Mobile derivatives use the same settings at 854px and CRF 27.

**WebM (fallback).** VP9, `-crf 32 -g 6`. Listed _after_ the MP4 deliberately:
H.264 is the most reliable format to seek in every current browser, so WebM is
there for anything that cannot play H.264 rather than as the preferred source.

**Posters** are the first decoded frame of the **shipping `-1280.mp4`**, not of
the master. That matters: the scene holds the poster until the video has been
parked on the frame matching current scroll progress and has actually painted
it, then crossfades. Deriving the poster from the same encode the browser plays
means the two are the identical picture at progress 0, so the handover is
invisible. Regenerate with:

```
ffmpeg -i public/video/<scene>-1280.mp4 -frames:v 1 -q:v 2 \
  public/images/scenes/<scene>-poster.jpg
```

| File                            | Size   |
| ------------------------------- | ------ |
| `scene-01-entering-1280.mp4`    | 3.8 MB |
| `scene-01-entering-854.mp4`     | 1.5 MB |
| `scene-01-entering-1280.webm`   | 4.5 MB |
| `scene-02-detail-1280.mp4`      | 2.5 MB |
| `scene-02-detail-854.mp4`       | 0.9 MB |
| `scene-02-detail-1280.webm`     | 2.6 MB |
| `scene-03-transition-1280.mp4`  | 1.3 MB |
| `scene-03-transition-854.mp4`   | 0.5 MB |
| `scene-03-transition-1280.webm` | 1.0 MB |

All desktop scenes are within the 5–8 MB target; the whole `public/video`
directory is 21 MB, and no visitor downloads more than one scene up front.
