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
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#E7E4DC] bg-white px-4 text-xs font-semibold text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-colors hover:bg-[#F4F3EF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
        >
          <ArrowLeftIcon className="h-4 w-4 shrink-0" />
          <span>{latestSession ? t.backToSession : t.backToApp}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-11 items-center rounded-full border border-[#E7E4DC] bg-white px-4 text-xs font-semibold text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-colors hover:bg-[#F4F3EF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
          >
            {bundle.printBtn}
          </button>
          <ThemeLangToggle />
        </div>
      </div>

      {/* Elevated Guide Hero Card */}
      <header className="mb-6 rounded-[28px] border border-[#E7E4DC] bg-white p-5 shadow-[0_2px_16px_rgba(24,24,22,0.04)] sm:p-6 dark:border-[#2C2B27] dark:bg-[#1A1A18]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 space-y-2">
            <h1 className="text-xl font-bold tracking-tight text-[#181817] sm:text-2xl dark:text-[#F5F4F0]">
              {bundle.heroTitle}
            </h1>
            <p className="max-w-2xl text-sm text-[#66645E] dark:text-[#A3A097]">
              {bundle.heroSubtitle}
            </p>
            <p
              data-testid="guide-verified-version"
              className="inline-flex max-w-full flex-wrap items-center rounded-full bg-[#F4F3EF] px-3 py-1 font-mono text-[11px] font-medium break-words text-[#5E5C56] dark:bg-[#242320] dark:text-[#B5B2A9]"
            >
              {bundle.verifiedNote}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5 print:hidden">
            {(["all", "controller", "staff"] as GuideRole[]).map((role) => {
              const active = roleFilter === role;
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRoleFilter(role)}
                  className={`inline-flex h-11 min-w-[44px] items-center justify-center rounded-full px-4 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none ${
                    active
                      ? "bg-[#181817] text-white dark:bg-[#F5F4F0] dark:text-[#181817]"
                      : "bg-[#F4F3EF] text-[#5E5C56] hover:bg-[#E7E4DC] hover:text-[#181817] dark:bg-[#242320] dark:text-[#CBC8BF] dark:hover:bg-[#302F2B]"
                  }`}
                >
                  {role === "all" ? bundle.allRoles : bundle.roleLabels[role]}
                </button>
              );
            })}
          </div>
        </div>

        <details className="mt-4 rounded-[20px] bg-[#F4F3EF] lg:hidden dark:bg-[#242320] print:hidden">
          <summary className="flex min-h-[44px] cursor-pointer items-center justify-between px-4 py-2 text-xs font-semibold text-[#181817] dark:text-[#F5F4F0]">
            <span>
              {t.jumpToSectionLabel} ({visibleSections.length})
            </span>
          </summary>
          <nav
            aria-label="Manual sections"
            className="flex flex-col gap-0.5 border-t border-[#E7E4DC] p-2 dark:border-[#34332E]"
          >
            {visibleSections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="inline-flex min-h-[44px] items-center rounded-full px-3.5 py-1.5 text-xs font-medium text-[#4E4C46] hover:bg-white dark:text-[#CBC8BF] dark:hover:bg-[#1A1A18]"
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
            className="rounded-[24px] border border-[#E7E4DC] bg-white p-3 shadow-[0_2px_12px_rgba(24,24,22,0.03)] dark:border-[#2C2B27] dark:bg-[#1A1A18]"
          >
            <p className="mb-2 px-3 text-[11px] font-bold tracking-wider text-[#7C7971] uppercase dark:text-[#8E8B82]">
              {t.jumpToSectionLabel}
            </p>
            <div className="flex flex-col gap-0.5">
              {visibleSections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="inline-flex min-h-[44px] items-center rounded-2xl px-3 py-1.5 text-xs font-medium leading-snug text-[#5E5C56] transition-colors hover:bg-[#F4F3EF] hover:text-[#181817] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:text-[#CBC8BF] dark:hover:bg-[#242320] dark:hover:text-[#F5F4F0]"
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
              className="scroll-mt-5 min-w-0 rounded-[26px] border border-[#E7E4DC] bg-white p-5 shadow-[0_2px_14px_rgba(24,24,22,0.03)] sm:p-6 dark:border-[#2C2B27] dark:bg-[#1A1A18] print:break-inside-avoid"
            >
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold text-[#181817] sm:text-lg dark:text-[#F5F4F0]">
                    {section.title}
                  </h2>
                  <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#66645E] sm:text-sm dark:text-[#A3A097]">
                    {section.subtitle}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold ${
                    section.role === "controller"
                      ? "bg-[#E2F2DB] text-[#174024] dark:bg-[#19291E] dark:text-[#A9DFB4]"
                      : section.role === "staff"
                        ? "bg-[#E5EFF7] text-[#153A5B] dark:bg-[#162330] dark:text-[#9AC9F2]"
                        : "bg-[#F4F3EF] text-[#5E5C56] dark:bg-[#242320] dark:text-[#CBC8BF]"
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
                  className="group relative block w-full min-w-0 overflow-hidden rounded-[20px] border border-[#E7E4DC] bg-[#F4F3EF] text-left transition-[border-color,box-shadow] duration-150 hover:border-[#C9C4B8] hover:shadow-md focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2C2B27] dark:bg-[#111110] dark:hover:border-[#3D3C36]"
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
                    className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full border border-[#E7E4DC] bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#181817] shadow-xs backdrop-blur-xs transition-colors group-hover:bg-[#181817] group-hover:text-white dark:border-[#34332E] dark:bg-[#1A1A18]/95 dark:text-[#F5F4F0] print:hidden"
                  >
                    <ExpandIcon className="h-3.5 w-3.5" />
                    <span>{t.zoomHint}</span>
                  </span>
                </button>

                <div className="grid min-w-0 grid-cols-1 gap-2.5 md:grid-cols-2">
                  {section.steps.map((step) => (
                    <div
                      key={step.num}
                      className="flex min-w-0 items-start gap-3 rounded-[18px] bg-[#F4F3EF] p-3.5 dark:bg-[#242320]"
                    >
                      <span
                        style={{ backgroundColor: step.color }}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold text-white"
                      >
                        {step.num}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#181817] sm:text-sm dark:text-[#F5F4F0]">
                          {step.action}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#5E5C56] dark:text-[#A3A097]">
                          {step.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {section.tip && (
                  <div className="rounded-[18px] border border-[#F0D3A8] bg-[#FCEAD0]/85 p-3.5 text-xs leading-relaxed text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]">
                    <span className="font-bold">{bundle.tipLabel}: </span>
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111110]/85 p-3 backdrop-blur-xs sm:p-6 print:hidden"
        >
          <div
            ref={lightboxRef}
            onClick={(e) => e.stopPropagation()}
            className="examq-modal flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col gap-3.5 overflow-y-auto rounded-[28px] border border-[#E7E4DC] bg-white p-5 shadow-2xl sm:max-h-[calc(100dvh-3rem)] sm:p-6 dark:border-[#2C2B27] dark:bg-[#1A1A18]"
          >
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <h2 className="text-sm font-bold text-[#181817] sm:text-base dark:text-[#F5F4F0]">
                  {lightboxSection.title}
                </h2>
                <p className="text-xs text-[#66645E] dark:text-[#A3A097]">
                  {lightboxSection.subtitle}
                </p>
              </div>
              <button
                ref={lightboxCloseBtnRef}
                type="button"
                data-testid="guide-lightbox-close"
                onClick={closeLightbox}
                aria-label={t.closeLightboxAria}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E7E4DC] bg-[#F4F3EF] text-[#181817] transition-colors hover:bg-[#E7E4DC] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#34332E] dark:bg-[#242320] dark:text-[#F5F4F0]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-center overflow-hidden rounded-[20px] border border-[#E7E4DC] bg-[#F4F3EF] dark:border-[#2C2B27] dark:bg-[#111110]">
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
