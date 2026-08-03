/**
 * Locale primitives shared by the routing layer, the copy deck and every
 * component. Arabic is the default and canonical language of the site.
 */

export const LOCALES = ["ar", "en"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "ar";

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** Writing direction for a locale. Drives `dir` on <html> and logical CSS. */
export function dirFor(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** BCP-47 tag used for `lang`, `hreflang` and `Intl` formatting. */
export function htmlLangFor(locale: Locale): string {
  return locale === "ar" ? "ar-IQ" : "en";
}

/** The locale a user switches *to* from the current one. */
export function otherLocale(locale: Locale): Locale {
  return locale === "ar" ? "en" : "ar";
}

/**
 * Digits. Arabic-Indic numerals read as more native in Iraqi UI, but mixing
 * them into phone numbers and ratings hurts scannability, so this is opt-in
 * per call site rather than a global transform.
 */
export function toArabicIndic(value: string): string {
  return value.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

export function localizeNumber(value: string, locale: Locale): string {
  return locale === "ar" ? toArabicIndic(value) : value;
}
