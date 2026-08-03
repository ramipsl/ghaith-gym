/**
 * Single source of truth for every outbound contact channel.
 *
 * Every value here is sourced in `docs/research.md`. Nothing in this file may
 * be invented: if a channel cannot be traced to a public source it does not
 * belong on the site.
 */

/** Central public number, in E.164 without the leading "+". */
const CENTRAL_MSISDN = "9647704516757";

/** Public number listed on the women-only branch's Google listing. */
const WOMENS_MSISDN = "9647710303516";

function telHref(msisdn: string): string {
  return `tel:+${msisdn}`;
}

function whatsappHref(msisdn: string, message: string): string {
  return `https://wa.me/${msisdn}?text=${encodeURIComponent(message)}`;
}

export const WHATSAPP_PREFILL = {
  ar: "مرحباً، أريد الاستفسار عن الاشتراك وأوقات الدوام في غيث جم كروب.",
  en: "Hello, I'd like to ask about membership and opening hours at Ghaith Gym Group.",
} as const;

export const contact = {
  /** Display forms. `local` is what an Iraqi visitor expects to see. */
  phone: {
    local: "0770 451 6757",
    international: "+964 770 451 6757",
    href: telHref(CENTRAL_MSISDN),
  },
  womensPhone: {
    international: "+964 771 030 3516",
    href: telHref(WOMENS_MSISDN),
  },
  whatsapp: {
    ar: whatsappHref(CENTRAL_MSISDN, WHATSAPP_PREFILL.ar),
    en: whatsappHref(CENTRAL_MSISDN, WHATSAPP_PREFILL.en),
  },
  instagram: {
    handle: "@ghaith_gym_group",
    href: "https://www.instagram.com/ghaith_gym_group/",
  },
  linktree: {
    label: "linktr.ee/ghaithgymgroup",
    href: "https://linktr.ee/ghaithgymgroup",
  },
} as const;

export function whatsappFor(locale: "ar" | "en"): string {
  return contact.whatsapp[locale];
}
