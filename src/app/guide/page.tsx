"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAppPreferences } from "@/components/AppPreferencesProvider";
import { AuthorFooter } from "@/components/AuthorFooter";
import { ArrowLeftIcon, CloseIcon, ExpandIcon } from "@/components/Icons";
import { ThemeLangToggle } from "@/components/ThemeLangToggle";
import { useRecentSessions } from "@/lib/client/storage";
import {
  GUIDE_CONTENT,
  type GuideRole,
  type GuideSection,
} from "@/lib/i18n/guideContent";

export default function GuidePage() {
  const { locale, t } = useAppPreferences();
  const recentSessions = useRecentSessions();
  const latestSession = recentSessions[0] ?? null;
  const bundle = GUIDE_CONTENT[locale];
  const [roleFilter, setRoleFilter] = useState<GuideRole>("all");
  const [lightboxSection, setLightboxSection] = useState<GuideSection | null>(
    null,
  );
  const lightboxRef = useRef<HTMLDivElement | null>(null);
  const lightboxCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const lightboxOpenerRef = useRef<HTMLButtonElement | null>(null);

  const visibleSections =
    roleFilter === "all"
      ? bundle.sections
      : bundle.sections.filter(
          (s) => s.role === "all" || s.role === roleFilter,
        );

  const openLightbox = useCallback(
    (section: GuideSection, trigger: HTMLButtonElement | null) => {
      lightboxOpenerRef.current = trigger;
      setLightboxSection(section);
    },
    [],
  );

  const closeLightbox = useCallback(() => {
    setLightboxSection(null);
    requestAnimationFrame(() => lightboxOpenerRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!lightboxSection) return;
    lightboxCloseBtnRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeLightbox();
        return;
      }
      if (event.key === "Tab") {
        const container = lightboxRef.current;
        if (!container) return;
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length <= 1) {
          event.preventDefault();
          (focusables[0] ?? lightboxCloseBtnRef.current)?.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            !container.contains(document.activeElement)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !container.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [closeLightbox, lightboxSection]);

  return (
    <main
      id="main-content"
      className="mx-auto min-h-dvh w-full max-w-5xl px-3.5 py-4 sm:px-6 sm:py-6"
    >
      {/* Top Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          href={
            latestSession
              ? `/s/${encodeURIComponent(latestSession.sessionId)}`
              : "/"
          }
          data-testid="guide-back-link"
          className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-3.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          <ArrowLeftIcon className="h-4 w-4 shrink-0" />
          <span>{latestSession ? t.backToSession : t.backToApp}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-11 items-center rounded-lg border border-zinc-200/90 bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {bundle.printBtn}
          </button>
          <ThemeLangToggle />
        </div>
      </div>

      {/* Compact Guide Header */}
      <header className="mb-5 rounded-xl border border-zinc-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5 dark:border-zinc-800 dark:bg-[#161922]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl dark:text-zinc-50">
              {bundle.heroTitle}
            </h1>
            <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
              {bundle.heroSubtitle}
            </p>
            <p
              data-testid="guide-verified-version"
              className="inline-flex max-w-full flex-wrap items-center rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] font-medium break-words text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
            >
              {bundle.verifiedNote}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 print:hidden">
            {(["all", "controller", "staff"] as GuideRole[]).map((role) => {
              const active = roleFilter === role;
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRoleFilter(role)}
                  className={`inline-flex h-11 min-w-[44px] items-center justify-center rounded-lg px-3.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                    active
                      ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                      : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  }`}
                >
                  {role === "all" ? bundle.allRoles : bundle.roleLabels[role]}
                </button>
              );
            })}
          </div>
        </div>

        <details className="mt-4 rounded-lg border border-zinc-200/80 bg-zinc-50/70 lg:hidden dark:border-zinc-800 dark:bg-zinc-900/50 print:hidden">
          <summary className="flex min-h-[44px] cursor-pointer items-center justify-between px-3.5 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-100">
            <span>
              {t.jumpToSectionLabel} ({visibleSections.length})
            </span>
          </summary>
          <nav
            aria-label="Manual sections"
            className="flex flex-col gap-0.5 border-t border-zinc-200/80 p-1.5 dark:border-zinc-800"
          >
            {visibleSections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="inline-flex min-h-[44px] items-center rounded-md px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {section.title}
              </a>
            ))}
          </nav>
        </details>
      </header>

      {/* Main Content: Sticky TOC + Illustrated Sections */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <aside className="hidden lg:sticky lg:top-5 lg:col-span-3 lg:block print:hidden">
          <nav
            aria-label="Manual sections"
            className="rounded-xl border border-zinc-200/90 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-[#161922]"
          >
            <p className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase dark:text-zinc-500">
              {t.jumpToSectionLabel}
            </p>
            <div className="flex flex-col gap-0.5">
              {visibleSections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 py-1.5 text-xs font-medium leading-snug text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                >
                  {section.title}
                </a>
              ))}
            </div>
          </nav>
        </aside>

        <div className="min-w-0 space-y-5 lg:col-span-9">
          {visibleSections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              data-testid={`guide-section-${section.id}`}
              className="scroll-mt-5 min-w-0 rounded-xl border border-zinc-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5 dark:border-zinc-800 dark:bg-[#161922] print:break-inside-avoid"
            >
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-zinc-950 sm:text-lg dark:text-zinc-50">
                    {section.title}
                  </h2>
                  <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
                    {section.subtitle}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    section.role === "controller"
                      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : section.role === "staff"
                        ? "bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                        : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {bundle.roleLabels[section.role]}
                </span>
              </div>

              {/* Large Clear Screenshot + Click-to-Enlarge Lightbox */}
              <div className="space-y-4">
                <button
                  type="button"
                  data-testid={`guide-zoom-${section.id}`}
                  onClick={(e) => openLightbox(section, e.currentTarget)}
                  aria-label={`${t.enlargeScreenshotAria}: ${section.title}`}
                  className="group relative block w-full min-w-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 text-left transition-[border-color,box-shadow] duration-150 hover:border-zinc-300 hover:shadow-md focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
                >
                  <Image
                    src={section.image}
                    alt={section.title}
                    width={1120}
                    height={860}
                    sizes="(max-width: 1024px) 100vw, 760px"
                    className="h-auto w-full object-contain"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 shadow-xs backdrop-blur-xs transition-colors group-hover:border-zinc-300 group-hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900/90 dark:text-zinc-200 print:hidden"
                  >
                    <ExpandIcon className="h-3.5 w-3.5" />
                    <span>{t.zoomHint}</span>
                  </span>
                </button>

                <div className="grid min-w-0 grid-cols-1 gap-2.5 md:grid-cols-2">
                  {section.steps.map((step) => (
                    <div
                      key={step.num}
                      className="flex min-w-0 items-start gap-2.5 rounded-lg border border-zinc-100 bg-zinc-50/70 p-3 dark:border-zinc-800/80 dark:bg-zinc-900/50"
                    >
                      <span
                        style={{ backgroundColor: step.color }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold text-white"
                      >
                        {step.num}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-zinc-950 sm:text-sm dark:text-zinc-50">
                          {step.action}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                          {step.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {section.tip && (
                  <div className="rounded-lg border border-amber-200/80 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
                    <span className="font-semibold">{bundle.tipLabel}: </span>
                    {section.tip}
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* Click-to-Enlarge Screenshot Lightbox Modal */}
      {lightboxSection && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxSection.title}
          data-testid="guide-lightbox-modal"
          onClick={closeLightbox}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-3 backdrop-blur-xs sm:p-6 print:hidden"
        >
          <div
            ref={lightboxRef}
            onClick={(e) => e.stopPropagation()}
            className="examq-modal flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col gap-3 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-4 shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:p-5 dark:border-zinc-800 dark:bg-[#161922]"
          >
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <h2 className="text-sm font-semibold text-zinc-950 sm:text-base dark:text-zinc-50">
                  {lightboxSection.title}
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {lightboxSection.subtitle}
                </p>
              </div>
              <button
                ref={lightboxCloseBtnRef}
                type="button"
                data-testid="guide-lightbox-close"
                onClick={closeLightbox}
                aria-label={t.closeLightboxAria}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
              <Image
                src={lightboxSection.image}
                alt={lightboxSection.title}
                width={1120}
                height={860}
                sizes="95vw"
                className="max-h-[calc(100dvh-11rem)] w-auto max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}

      <AuthorFooter />
    </main>
  );
}
