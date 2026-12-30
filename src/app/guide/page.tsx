"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAppPreferences } from "@/components/AppPreferencesProvider";
import { AuthorFooter } from "@/components/AuthorFooter";
import { ThemeLangToggle } from "@/components/ThemeLangToggle";
import { useRecentSessions } from "@/lib/client/storage";
import { GUIDE_CONTENT, type GuideRole } from "@/lib/i18n/guideContent";

export default function GuidePage() {
  const { locale, t } = useAppPreferences();
  const recentSessions = useRecentSessions();
  const latestSession = recentSessions[0] ?? null;
  const bundle = GUIDE_CONTENT[locale];
  const [roleFilter, setRoleFilter] = useState<GuideRole>("all");

  const visibleSections =
    roleFilter === "all"
      ? bundle.sections
      : bundle.sections.filter(
          (s) => s.role === "all" || s.role === roleFilter,
        );

  return (
    <main
      id="main-content"
      className="mx-auto min-h-dvh w-full max-w-6xl overflow-x-hidden px-4 py-5 sm:px-6 sm:py-8"
    >
      {/* Slim Top Utility Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          href={latestSession ? `/s/${encodeURIComponent(latestSession.sessionId)}` : "/"}
          data-testid="guide-back-link"
          className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full border border-slate-200/90 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-[background-color,transform] duration-150 hover:bg-slate-50 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <span aria-hidden="true">←</span>
          <span className="break-words">{latestSession ? t.backToSession : t.backToApp}</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-[background-color,transform] duration-150 hover:bg-slate-50 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {bundle.printBtn}
          </button>
          <ThemeLangToggle />
        </div>
      </div>

      {/* Compact Guide Header */}
      <header className="mb-6 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              <span>{t.appName}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 break-words sm:text-3xl dark:text-slate-100">
              {bundle.heroTitle}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 break-words dark:text-slate-300">
              {bundle.heroSubtitle}
            </p>
            <p
              data-testid="guide-verified-version"
              className="mt-2 inline-flex max-w-full items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium break-words text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300"
            >
              {bundle.verifiedNote}
            </p>
          </div>

          {/* Role filter */}
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {(["all", "controller", "staff"] as GuideRole[]).map((role) => {
              const active = roleFilter === role;
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRoleFilter(role)}
                  className={`inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none ${
                    active
                      ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {role === "all" ? bundle.allRoles : bundle.roleLabels[role]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile/Tablet Collapsible Jump-to-Section Menu (keeps Section 1 above the fold!) */}
        <details className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 lg:hidden dark:border-slate-800 dark:bg-slate-800/50 print:hidden">
          <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 px-4 py-2 text-xs font-semibold text-slate-800 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:text-slate-100">
            <span>
              {t.jumpToSectionLabel} ({visibleSections.length})
            </span>
          </summary>
          <nav
            aria-label="Manual sections"
            className="flex flex-col gap-1 border-t border-slate-200/80 p-2 dark:border-slate-700"
          >
            {visibleSections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="inline-flex min-h-[44px] w-full items-center rounded-xl px-3 py-2 text-xs font-medium break-words text-slate-700 transition-[background-color] duration-150 hover:bg-slate-200/70 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {section.title}
              </a>
            ))}
          </nav>
        </details>
      </header>

      {/* Main Content: Sticky Desktop TOC Sidebar + Illustrated Sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <aside className="hidden lg:sticky lg:top-6 lg:col-span-3 lg:block print:hidden">
          <nav
            aria-label="Manual sections"
            className="rounded-3xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="mb-2 px-2.5 text-[11px] font-semibold tracking-wider text-slate-600 uppercase dark:text-slate-400">
              {t.jumpToSectionLabel}
            </p>
            <div className="flex flex-col gap-1">
              {visibleSections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="inline-flex min-h-[44px] items-center rounded-xl px-2.5 py-2 text-xs font-medium leading-snug break-words text-slate-700 transition-[background-color,color] duration-150 hover:bg-slate-100 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  {section.title}
                </a>
              ))}
            </div>
          </nav>
        </aside>

        <div className="min-w-0 space-y-6 lg:col-span-9">
          {visibleSections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              data-testid={`guide-section-${section.id}`}
              className="scroll-mt-6 min-w-0 rounded-3xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900 print:break-inside-avoid"
            >
              <div className="mb-4 flex flex-wrap items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold text-slate-900 break-words sm:text-xl dark:text-slate-100">
                    {section.title}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 break-words dark:text-slate-300">
                    {section.subtitle}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    section.role === "controller"
                      ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      : section.role === "staff"
                        ? "bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                        : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {bundle.roleLabels[section.role]}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
                <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 xl:col-span-7 dark:border-slate-700 dark:bg-slate-950">
                  <Image
                    src={section.image}
                    alt={section.title}
                    width={1120}
                    height={860}
                    className="h-auto w-full object-contain"
                  />
                </div>

                <div className="min-w-0 space-y-2.5 xl:col-span-5">
                  {section.steps.map((step) => (
                    <div
                      key={step.num}
                      className="flex min-w-0 items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <span
                        style={{ backgroundColor: step.color }}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
                      >
                        {step.num}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold break-words text-slate-900 dark:text-slate-100">
                          {step.action}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed break-words text-slate-600 dark:text-slate-300">
                          {step.detail}
                        </p>
                      </div>
                    </div>
                  ))}

                  {section.tip && (
                    <div className="rounded-2xl border border-amber-200/80 bg-amber-50/80 p-3.5 text-xs leading-relaxed break-words text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                      <span className="font-semibold">{bundle.tipLabel}: </span>
                      {section.tip}
                    </div>
                  )}
                </div>
              </div>
            </section>
          ))}
        </div>
      </div>

      <AuthorFooter />
    </main>
  );
}
