import type { Locale } from "./locales";

/**
 * Branch directory.
 *
 * Editing rules for whoever maintains this file:
 *  - `listing: "google-listing"` means an official Google Business listing was
 *    observed. `listing: "map-pin"` means only a dropped coordinate pin exists.
 *    The UI renders these differently on purpose — never upgrade a pin to a
 *    listing without checking Google Maps.
 *  - `rating` is a dated snapshot. If you cannot re-observe it, delete it
 *    rather than letting it go stale.
 *  - Never add opening hours here until they are verified with the branch. The
 *    site is built to say "confirm before you visit" instead of guessing.
 *  - Unconfirmed branches go in `branchesRequiringConfirmation` below. They are
 *    deliberately NOT rendered anywhere in the public UI.
 */

export type BranchCategory = "mixed" | "women";

export type BranchListingKind = "google-listing" | "map-pin";

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface BranchRatingSnapshot {
  /** Star rating out of 5, as observed. */
  value: number;
  /** Number of reviews backing that rating, as observed. */
  count: number;
  /** ISO date the snapshot was taken. Rendered next to the rating. */
  observedOn: string;
}

export interface Branch {
  id: string;
  name: LocalizedText;
  /** Neighbourhood / street, as a visitor would describe it to a taxi driver. */
  area: LocalizedText;
  category: BranchCategory;
  listing: BranchListingKind;
  /** Official short link supplied by the brand. Opens in a new tab. */
  mapsUrl: string;
  /** Resolved from the short link; used for the technical coordinate label. */
  coordinates: { lat: number; lng: number };
  /** Only present when the number is published on that branch's own listing. */
  phone?: { display: string; href: string };
  rating?: BranchRatingSnapshot;
  /** Short, factual, non-promotional context line. */
  note?: LocalizedText;
}

export const branches: Branch[] = [
  {
    id: "zayouna",
    name: { ar: "زيونة", en: "Zayouna" },
    area: { ar: "شارع الربيعي", en: "Al-Rubaie Street" },
    category: "mixed",
    listing: "google-listing",
    mapsUrl: "https://maps.app.goo.gl/89EwPyEm1xc3iv5i6",
    coordinates: { lat: 33.3211619, lng: 44.441081 },
    rating: { value: 4.4, count: 7, observedOn: "2026-08-02" },
    note: {
      ar: "الفرع المُدرج رسمياً على خرائط غوغل باسم غيث جم كروب — زيونة.",
      en: "Listed on Google Maps as Ghaith Gym Group – Zayona.",
    },
  },
  {
    id: "karrada",
    name: { ar: "الكرادة", en: "Karrada" },
    area: { ar: "شارع ٦٢", en: "Street 62" },
    category: "mixed",
    listing: "map-pin",
    mapsUrl: "https://maps.app.goo.gl/tLSLCXereUEwgz3M7",
    coordinates: { lat: 33.3093868, lng: 44.4416037 },
    note: {
      ar: "الموقع محدّد بنقطة على الخارطة وليس بصفحة رسمية — تأكد من الفرع قبل الزيارة.",
      en: "Located by map pin rather than an official listing — confirm with the branch before visiting.",
    },
  },
  {
    id: "zayouna-women",
    name: { ar: "زيونة — الفرع النسائي", en: "Zayouna — Women only" },
    area: {
      ar: "شارع الربيعي، قرب مول الأمير",
      en: "Al-Rubaie Street, near Al-Ameer Mall",
    },
    category: "women",
    listing: "google-listing",
    mapsUrl: "https://maps.app.goo.gl/b7cacAg3uUKRyHV78",
    coordinates: { lat: 33.3244268, lng: 44.4503359 },
    phone: { display: "+964 771 030 3516", href: "tel:+9647710303516" },
    rating: { value: 4.1, count: 19, observedOn: "2026-08-02" },
    note: {
      ar: "فرع نسائي بالكامل، بخصوصية تامة.",
      en: "A fully women-only branch with complete privacy.",
    },
  },
  {
    id: "palestine",
    name: { ar: "شارع فلسطين", en: "Palestine Street" },
    area: {
      ar: "قرب بداية جسر ساحة بيروت",
      en: "Near the start of the Beirut Square bridge",
    },
    category: "mixed",
    listing: "map-pin",
    mapsUrl: "https://maps.app.goo.gl/K34wNqpMaVNAS7n87",
    coordinates: { lat: 33.3575001, lng: 44.4179159 },
    note: {
      ar: "المنشورات العامة تذكر تدريباً رجالياً ونسائياً في هذا الفرع.",
      en: "Public posts describe both men's and women's training at this branch.",
    },
  },
  {
    id: "al-binouk",
    name: { ar: "البنوك", en: "Al-Binouk" },
    area: { ar: "حي البنوك، شارع الميثاق", en: "Al-Binouk, Al-Mithaq Street" },
    category: "mixed",
    listing: "map-pin",
    mapsUrl: "https://maps.app.goo.gl/D8wvuqEefb4CjKXQ7",
    coordinates: { lat: 33.3975563, lng: 44.399437 },
    note: {
      ar: "المنشورات العامة تصفه كفرع مشترك للرجال والنساء.",
      en: "Public posts describe this as a mixed men's and women's branch.",
    },
  },
];

/**
 * INTERNAL ONLY — do not render.
 *
 * Names that appear in recent public posts but conflict with, or are not
 * covered by, the confirmed directory above. They are parked here so nothing is
 * silently added to or removed from the public list. Move an entry into
 * `branches` only once its address, category and a map link are confirmed by
 * the gym.
 */
export interface UnconfirmedBranch {
  id: string;
  label: LocalizedText;
  /** Why it is not public yet. */
  reason: string;
  /** Where it was seen. */
  seenIn: string;
}

export const branchesRequiringConfirmation: UnconfirmedBranch[] = [
  {
    id: "zayouna-710",
    label: { ar: "زيونة ٧١٠", en: "Zayouna 710" },
    reason:
      "Mentioned in recent public posts as a distinct location; unclear whether it is a separate branch or a sub-hall of the Zayouna branch. No map link confirmed.",
    seenIn:
      "Instagram @ghaith_gym_group (brief supplied by client, 2026-08-02)",
  },
  {
    id: "zayouna-714",
    label: { ar: "زيونة ٧١٤", en: "Zayouna 714" },
    reason:
      "Same ambiguity as Zayouna 710 — may be a hall number rather than a branch. No map link confirmed.",
    seenIn:
      "Instagram @ghaith_gym_group (brief supplied by client, 2026-08-02)",
  },
  {
    id: "mustansiriya",
    label: { ar: "المستنصرية", en: "Al-Mustansiriya" },
    reason:
      "Described in press coverage as a large men's branch, but no official map listing was confirmed during research.",
    seenIn:
      "iraqinews.com feature on Gaith Gym Group's newest Baghdad branch (search snapshot, 2026-08-02)",
  },
  {
    id: "adhamiya",
    label: { ar: "الأعظمية", en: "Al-Adhamiya" },
    reason:
      "Appears in third-party directory aggregators and public posts; no authoritative address or map link confirmed.",
    seenIn: "Third-party gym directory listings (search snapshot, 2026-08-02)",
  },
  {
    id: "womens-additional",
    label: {
      ar: "فرع نسائي إضافي في زيونة",
      en: "Additional women-only Zayouna location",
    },
    reason:
      "Recent posts reference a women-only Zayouna location that may or may not be the confirmed Al-Ameer Mall branch. Do not duplicate until clarified.",
    seenIn:
      "Instagram @ghaith_gym_group (brief supplied by client, 2026-08-02)",
  },
  {
    id: "pool-access",
    label: { ar: "المسبح", en: "Pool access" },
    reason:
      "Swimming is promoted publicly, but which branches actually have a pool was not confirmed. The site therefore labels swimming as available at selected branches only.",
    seenIn:
      "Instagram @ghaith_gym_group (brief supplied by client, 2026-08-02)",
  },
];

export type BranchFilter = "all" | "mixed" | "women";

export function filterBranches(list: Branch[], filter: BranchFilter): Branch[] {
  if (filter === "all") return list;
  return list.filter((branch) => branch.category === filter);
}

/** "33.3212° N, 44.4411° E" — used as a technical label, not as navigation. */
export function formatCoordinates(branch: Branch): string {
  const { lat, lng } = branch.coordinates;
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lng).toFixed(4)}° ${ew}`;
}

export function branchName(branch: Branch, locale: Locale): string {
  return branch.name[locale];
}
