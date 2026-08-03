import type { LocalizedText } from "./branches";

/**
 * Gallery inventory.
 *
 * NOT CURRENTLY RENDERED. The "Inside / The environment" section was removed
 * from the page, but the images under `public/images/gallery/` were kept, and
 * this file is the only record of what they are: their dimensions, their
 * bilingual alt text, and their provenance. Deleting it would leave the
 * retained assets undocumented. Re-introducing a gallery means writing a
 * component against this list — the data side is already done.
 *
 * Every item is representative brand imagery generated for this proposal, not
 * documentation of a specific branch — see `docs/asset-sources.md`. Swapping
 * in the gym's own photography means replacing `src` and `alt` here and
 * nothing else; no component reads image paths directly.
 */
export interface GalleryItem {
  id: string;
  src: string;
  width: number;
  height: number;
  alt: LocalizedText;
  /** Short technical caption, in the spirit of a contact sheet. */
  caption: LocalizedText;
  /** Grid emphasis. "wide" items span two columns on large screens. */
  span: "wide" | "tall" | "single";
}

export const galleryItems: GalleryItem[] = [
  {
    id: "training-hall",
    src: "/images/gallery/training-hall.jpg",
    width: 1600,
    height: 900,
    alt: {
      ar: "ممر واسع داخل صالة تدريب معتمة، تصطف على جانبيه أرفف أوزان وأجهزة سوداء بإضاءة سقفية صفراء.",
      en: "A wide aisle inside a dark training hall, lined with black weight racks and machines under yellow ceiling light.",
    },
    caption: { ar: "صالة التدريب", en: "Training hall" },
    span: "wide",
  },
  {
    id: "dumbbell-rack",
    src: "/images/gallery/dumbbell-rack.jpg",
    width: 1600,
    height: 1194,
    alt: {
      ar: "صف طويل من الدمبلات السوداء مرتبة على رف، يمر على حافته شريط ضوء أصفر.",
      en: "A long row of black dumbbells arranged on a rack, with a yellow light strip running along its edge.",
    },
    caption: { ar: "الأوزان الحرة", en: "Free weights" },
    span: "single",
  },
  {
    id: "functional-floor",
    src: "/images/gallery/functional-floor.jpg",
    width: 1600,
    height: 1194,
    alt: {
      ar: "منطقة تدريب وظيفي فيها هيكل حديدي وحبل تدريب وصندوق قفز، مع مضمار مرقّم على الأرض.",
      en: "A functional training area with a steel rig, a battle rope and a plyo box, beside a marked lane on the floor.",
    },
    caption: { ar: "التدريب الوظيفي", en: "Functional floor" },
    span: "single",
  },
  {
    id: "heavy-bag",
    src: "/images/gallery/heavy-bag.jpg",
    width: 1600,
    height: 1194,
    alt: {
      ar: "كيس ملاكمة جلدي أسود معلق بسلسلة في قاعة معتمة، يضيئه ضوء جانبي دافئ.",
      en: "A black leather heavy bag hanging by its chain in a dark hall, lit from the side by a warm light.",
    },
    caption: { ar: "الملاكمة", en: "Boxing" },
    span: "single",
  },
  {
    id: "barbell-detail",
    src: "/images/gallery/barbell-detail.jpg",
    width: 1600,
    height: 900,
    alt: {
      ar: "لقطة قريبة لبار حديد وعليه قرص وزن أسود ومشبك تثبيت، بخلفية معتمة.",
      en: "A close-up of a barbell with a black weight plate and spring collar against a dark background.",
    },
    caption: { ar: "التفاصيل", en: "Detail" },
    span: "wide",
  },
];
