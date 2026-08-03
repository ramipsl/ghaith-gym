import type { Metadata } from "next";
import {
  Barlow_Condensed,
  IBM_Plex_Mono,
  IBM_Plex_Sans_Arabic,
  Noto_Kufi_Arabic,
} from "next/font/google";
import { notFound } from "next/navigation";

import "../globals.css";
import { LOCALES, dirFor, htmlLangFor, isLocale } from "@/content/locales";
import { getCopy } from "@/content/site-copy";

/**
 * Body face for both scripts. IBM Plex Sans Arabic ships a matching Latin,
 * so Arabic and English body copy share one skeleton instead of two families
 * fighting each other on the same page.
 */
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-arabic",
  display: "swap",
});

/** Arabic display face: geometric, square, and strong at very large sizes. */
const kufi = Noto_Kufi_Arabic({
  subsets: ["arabic"],
  weight: ["500", "700", "800"],
  variable: "--font-kufi",
  display: "swap",
});

/** Latin display face: disciplined and condensed, never decorative. */
const barlow = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow",
  display: "swap",
});

/** Technical labels: section numbers, coordinates, status chips. */
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};

  const copy = getCopy(lang);

  return {
    // Proposal-stage placeholder. Point this at the real origin before launch.
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL ?? "https://ghaithgymgroup.example",
    ),
    title: copy.meta.title,
    description: copy.meta.description,
    alternates: {
      canonical: `/${lang}`,
      languages: { ar: "/ar", en: "/en", "x-default": "/ar" },
    },
    openGraph: {
      title: copy.meta.title,
      description: copy.meta.description,
      locale: lang === "ar" ? "ar_IQ" : "en_US",
      type: "website",
      images: [
        {
          url: "/images/scenes/scene-01-entering-poster.jpg",
          width: 1920,
          height: 1080,
          alt: copy.meta.ogAlt,
        },
      ],
    },
    other: { "theme-color": "#080A0A" },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <html
      lang={htmlLangFor(lang)}
      dir={dirFor(lang)}
      className={`${plexArabic.variable} ${kufi.variable} ${barlow.variable} ${plexMono.variable}`}
    >
      <body className="bg-ink text-bone antialiased">{children}</body>
    </html>
  );
}
