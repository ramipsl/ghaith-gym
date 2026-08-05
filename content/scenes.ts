/**
 * Scene media manifest.
 *
 * Every file here is generated, encoded and committed locally — nothing is
 * hotlinked from a generation service, because those URLs expire. See
 * `docs/higgsfield-assets.md` for the prompts and generation IDs behind each
 * master, and the encode settings used to produce these derivatives.
 *
 * One derivative for everyone
 * ---------------------------
 * `video` is the 854-wide MP4, and it is what every viewport gets — phone,
 * laptop and 1920 desktop alike. That is a deliberate trade.
 *
 * These scenes are scrubbed, not played, so the whole file has to be in memory
 * before the first frame can be shown: the bytes are paid for up front, as
 * waiting, rather than streamed as you watch. At 1280 the desktop set was
 * 7.31MB and took 13–16s to become usable on a real connection. The 854 set is
 * 2.74MB and lands in a fraction of that. Behind `object-fit: cover`, a heavy
 * grade and a full-height scrim, the difference in sharpness is far less
 * noticeable than the difference in waiting.
 *
 * `highRes` keeps the 1280 derivatives addressed rather than orphaned. They are
 * still in the repository and still encoded; nothing requests them today. If
 * these scenes ever stop being scrubbed — or a tier for fast connections is
 * introduced — this is where to start.
 */

export interface SceneMedia {
  poster: string;
  /** The single MP4 every viewport downloads and scrubs. */
  video: string;
  /** Retained, higher-resolution encodes. Never requested in production. */
  highRes: { mp4: string; webm?: string };
  /** Master duration in seconds, for reference. */
  durationSeconds: number;
}

export const scenes = {
  hero: {
    poster: "/images/scenes/scene-01-entering-poster.jpg",
    video: "/video/scene-01-entering-854.mp4",
    highRes: {
      mp4: "/video/scene-01-entering-1280.mp4",
      webm: "/video/scene-01-entering-1280.webm",
    },
    durationSeconds: 8.04,
  },
  disciplines: {
    poster: "/images/scenes/scene-02-detail-poster.jpg",
    video: "/video/scene-02-detail-854.mp4",
    highRes: {
      mp4: "/video/scene-02-detail-1280.mp4",
      webm: "/video/scene-02-detail-1280.webm",
    },
    durationSeconds: 8.04,
  },
  closing: {
    poster: "/images/scenes/scene-03-transition-poster.jpg",
    video: "/video/scene-03-transition-854.mp4",
    highRes: {
      mp4: "/video/scene-03-transition-1280.mp4",
      webm: "/video/scene-03-transition-1280.webm",
    },
    durationSeconds: 6.04,
  },
} satisfies Record<string, SceneMedia>;
