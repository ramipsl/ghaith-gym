/**
 * Scene media manifest.
 *
 * Every file here is generated, encoded and committed locally — nothing is
 * hotlinked from a generation service, because those URLs expire. See
 * `docs/higgsfield-assets.md` for the prompts and generation IDs behind each
 * master, and the encode settings used to produce these derivatives.
 */

export interface SceneMedia {
  poster: string;
  desktop: { mp4: string; webm?: string };
  mobile: { mp4: string };
  /** Master duration in seconds, for reference. */
  durationSeconds: number;
}

export const scenes = {
  hero: {
    poster: "/images/scenes/scene-01-entering-poster.jpg",
    desktop: {
      mp4: "/video/scene-01-entering-1280.mp4",
      webm: "/video/scene-01-entering-1280.webm",
    },
    mobile: { mp4: "/video/scene-01-entering-854.mp4" },
    durationSeconds: 8.04,
  },
  disciplines: {
    poster: "/images/scenes/scene-02-detail-poster.jpg",
    desktop: {
      mp4: "/video/scene-02-detail-1280.mp4",
      webm: "/video/scene-02-detail-1280.webm",
    },
    mobile: { mp4: "/video/scene-02-detail-854.mp4" },
    durationSeconds: 8.04,
  },
  closing: {
    poster: "/images/scenes/scene-03-transition-poster.jpg",
    desktop: {
      mp4: "/video/scene-03-transition-1280.mp4",
      webm: "/video/scene-03-transition-1280.webm",
    },
    mobile: { mp4: "/video/scene-03-transition-854.mp4" },
    durationSeconds: 6.04,
  },
} satisfies Record<string, SceneMedia>;
