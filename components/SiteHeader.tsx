"use client";

import { useEffect, useRef, useState } from "react";

import { contact } from "@/content/contact";
import { dirFor, type Locale } from "@/content/locales";
import { getCopy } from "@/content/site-copy";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { CONTAINER } from "./SectionShell";
import { Wordmark } from "./Wordmark";

export interface SiteHeaderProps {
  locale: Locale;
}

/**
 * Floating glass navigation.
 *
 * Not a bar. Three separate slabs of glass hover over the film — the mark, the
 * links, and the language switch — so the opening scene is never boxed in and
 * the header reads as part of the cinematography rather than as chrome bolted
 * on top of it. Off the hero the glass firms up, but it stays three objects at
 * every scroll position and never becomes a full-width bar.
 *
 * Behaviour is unchanged from the bar it replaces: the mobile menu is a normal
 * disclosure, Escape closes it, focus returns to the trigger, and the page
 * behind it is inert to scrolling while it is open.
 */
export function SiteHeader({ locale }: SiteHeaderProps) {
  const copy = getCopy(locale);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const links = [
    { href: "#experience", label: copy.nav.experience },
    { href: "#training", label: copy.nav.training },
    { href: "#branches", label: copy.nav.branches },
    { href: "#contact", label: copy.nav.contact },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Move focus into the panel so the keyboard order follows the visual one.
    panelRef.current?.querySelector<HTMLElement>("a, button")?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  /** Shared by all three slabs so they read as one system. */
  const glass = "glass-panel";
  const glassState = scrolled || open ? "true" : "false";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50">
      <a
        href="#main"
        className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:bg-signal focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:text-ink"
      >
        {copy.nav.skipToContent}
      </a>

      {/*
        `dir="ltr"` pins the three slabs to fixed physical positions — mark at
        the left, links in the middle, language at the right — in both locales.
        Without it the row inherits the document direction and the whole
        arrangement mirrors when you switch language, so the control you just
        pressed jumps to the opposite side of the screen under your cursor.
        Reading direction is restored on the children that contain language.
      */}
      <div
        dir="ltr"
        className={`${CONTAINER} flex items-center justify-between gap-3 pt-4 sm:pt-5`}
      >
        {/* 01 — the mark */}
        <a
          href="#top"
          aria-label={copy.brand.wordmarkAria}
          data-scrolled={glassState}
          className={`${glass} pointer-events-auto flex h-14 shrink-0 items-center px-4 sm:h-16 sm:px-5`}
        >
          {/* The link already carries the brand name, so the mark is silent. */}
          <Wordmark
            locale={locale}
            alt=""
            priority
            sizes="112px"
            className="relative h-8 sm:h-9"
          />
        </a>

        {/* 02 — the links */}
        {/* The slab holds its place; the links inside still read in the
            language's own order. */}
        <nav
          dir={dirFor(locale)}
          aria-label={copy.nav.primaryNavLabel}
          data-scrolled={glassState}
          className={`${glass} pointer-events-auto hidden h-14 items-center gap-1 px-2.5 lg:flex xl:h-16 xl:px-3`}
        >
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="relative rounded-xl px-3.5 py-2 font-mono text-[13px] tracking-[0.1em] text-bone uppercase transition-colors hover:bg-white/8 hover:text-signal rtl:font-sans rtl:text-[15px] rtl:tracking-normal rtl:normal-case"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* 03 — the language switch, and on small screens the menu trigger */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-3">
          <div
            data-scrolled={glassState}
            className={`${glass} hidden h-14 items-center px-2.5 sm:flex sm:h-16 sm:px-3`}
          >
            <LanguageSwitcher locale={locale} className="relative" />
          </div>

          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            data-scrolled={glassState}
            className={`${glass} flex h-14 w-14 items-center justify-center text-bone transition-colors hover:text-signal sm:h-16 sm:w-16 lg:hidden`}
          >
            <span className="sr-only">
              {open ? copy.nav.closeMenu : copy.nav.openMenu}
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="relative h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              {open ? (
                <path d="M4 4l12 12M16 4L4 16" />
              ) : (
                <path d="M2 5h16M2 10h16M2 15h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* The menu is a fourth slab of the same glass, not a full-width sheet. */}
      <div
        ref={panelRef}
        id="mobile-menu"
        hidden={!open}
        className={`${CONTAINER} pointer-events-auto mt-3 lg:hidden`}
      >
        <nav
          aria-label={copy.nav.menuLabel}
          data-scrolled="true"
          data-solid="true"
          className={`${glass} flex flex-col p-4`}
        >
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="display relative border-b border-[color:var(--color-rule)] py-3.5 text-3xl text-bone transition-colors hover:text-signal"
            >
              {link.label}
            </a>
          ))}

          <div className="relative flex flex-wrap items-center gap-3 pt-5">
            <LanguageSwitcher locale={locale} className="sm:hidden" />
            <a href={contact.phone.href} className="btn btn-ghost">
              {copy.nav.callNow}
            </a>
          </div>
        </nav>
      </div>
    </header>
  );
}
