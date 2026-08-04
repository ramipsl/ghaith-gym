import { notFound } from "next/navigation";

import { BranchDirectory } from "@/components/BranchDirectory";
import { BrandStory } from "@/components/BrandStory";
import { ClosingScene } from "@/components/ClosingScene";
import { DisciplineScene } from "@/components/DisciplineScene";
import { HeroScene } from "@/components/HeroScene";
import { SceneMediaProvider } from "@/components/scroll/SceneMediaProvider";
import { ScrollJumpProbe } from "@/components/scroll/ScrollJumpProbe";
import { Services } from "@/components/Services";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { isLocale } from "@/content/locales";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    /*
     * Owns the scene videos: downloads the one derivative this viewport needs,
     * holds the blobs at module scope so a locale switch re-uses them, and
     * keeps a loading overlay up until every scene can paint its parked frame.
     */
    <SceneMediaProvider locale={lang}>
      <SiteHeader locale={lang} />

      {/* Inert unless the URL carries `?scrolldebug=1`. See the component. */}
      <ScrollJumpProbe />

      <main id="main" className="relative" tabIndex={-1}>
        <span id="top" className="sr-only" />

        {/* Entering the training environment. The two credibility facts —
            founded 2002, five branches — are annotated onto this film rather
            than restated as a strip underneath it. */}
        <HeroScene locale={lang} />

        {/* 01 — what you can actually train here. */}
        <Services locale={lang} />

        {/* 02 — where the brand came from. */}
        <BrandStory locale={lang} />

        {/* 03 — focus and effort, scrubbed. */}
        <DisciplineScene locale={lang} />

        {/* 04 — finding the right branch. */}
        <BranchDirectory locale={lang} />

        {/* 05 — taking the first step. */}
        <ClosingScene locale={lang} />
      </main>

      <SiteFooter locale={lang} />
    </SceneMediaProvider>
  );
}
