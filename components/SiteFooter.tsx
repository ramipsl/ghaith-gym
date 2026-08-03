import { contact, whatsappFor } from "@/content/contact";
import type { Locale } from "@/content/locales";
import { getCopy } from "@/content/site-copy";
import { CONTAINER } from "./SectionShell";
import { Wordmark } from "./Wordmark";

export function SiteFooter({ locale }: { locale: Locale }) {
  const copy = getCopy(locale);

  const navLinks = [
    { href: "#experience", label: copy.nav.experience },
    { href: "#training", label: copy.nav.training },
    { href: "#branches", label: copy.nav.branches },
    { href: "#contact", label: copy.nav.contact },
  ];

  const social = [
    {
      href: contact.instagram.href,
      label: "Instagram",
      value: contact.instagram.handle,
    },
    {
      href: contact.linktree.href,
      label: "Linktree",
      value: contact.linktree.label,
    },
    {
      href: whatsappFor(locale),
      label: "WhatsApp",
      value: contact.phone.international,
    },
  ];

  return (
    <footer className="border-t border-[color:var(--color-rule)] bg-ink">
      <div className={`${CONTAINER} py-16 sm:py-20`}>
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            {/* Standalone here — no wrapping link — so it needs a real name. */}
            <Wordmark locale={locale} sizes="178px" className="h-16 sm:h-20" />
            <p
              lang="ar"
              dir="rtl"
              className="font-arabic mt-6 text-xl leading-snug font-bold text-signal"
            >
              {copy.story.slogan}
            </p>
            <p className="tech-label mt-2">{copy.footer.tagline}</p>
          </div>

          <div className="lg:col-span-3">
            <h2 className="tech-label">{copy.footer.phoneLabel}</h2>
            <a
              href={contact.phone.href}
              dir="ltr"
              className="link-underline mt-3 inline-block font-latin text-3xl tracking-wide text-bone"
            >
              {contact.phone.local}
            </a>
            <p className="mt-2 font-mono text-xs text-sage" dir="ltr">
              {contact.phone.international}
            </p>
          </div>

          <nav aria-label={copy.footer.navLabel} className="lg:col-span-2">
            <h2 className="tech-label">{copy.footer.navLabel}</h2>
            <ul className="mt-4 space-y-2.5">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="link-underline text-base text-bone transition-colors hover:text-signal"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <h2 className="tech-label">{copy.footer.followLabel}</h2>
            <ul className="mt-4 space-y-2.5">
              {social.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-underline inline-flex flex-col text-base text-bone transition-colors hover:text-signal"
                  >
                    <span>{item.label}</span>
                    <span dir="ltr" className="font-mono text-xs text-sage">
                      {item.value}
                    </span>
                    <span className="sr-only">{copy.common.newTab}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 space-y-3 border-t border-[color:var(--color-rule)] pt-8">
          <p className="max-w-[80ch] text-sm leading-relaxed text-sage">
            {copy.footer.disclaimer}
          </p>
          <p className="max-w-[80ch] text-sm leading-relaxed text-sage/70">
            {copy.footer.proposalNotice}
          </p>
          <p className="tech-label pt-2">{copy.footer.rights}</p>
        </div>
      </div>
    </footer>
  );
}
