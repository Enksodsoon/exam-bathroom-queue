"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAppPreferences } from "@/components/AppPreferencesProvider";
import { AuthorFooter } from "@/components/AuthorFooter";
import { ArrowLeftIcon } from "@/components/Icons";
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
      className="mx-auto min-h-dvh w-full max-w-5xl overflow-x-hidden px-4 py-4 sm:px-6 sm:py-6"
    >
      {/* Top Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          href={latestSession ? `/s/${encodeURIComponent(latestSession.sessionId)}` : "/"}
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
      <header className="mb-5 rounded-xl border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-[#161922]">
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
              className="inline-flex max-w-full items-center rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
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
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-400">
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

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:items-start">
                <div className="min-w-0 overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50 xl:col-span-7 dark:border-zinc-800 dark:bg-zinc-950">
                  <Image
                    src={section.image}
                    alt={section.title}
                    width={1120}
                    height={860}
                    className="h-auto w-full object-contain"
                  />
                </div>

                <div className="min-w-0 space-y-2 xl:col-span-5">
                  {section.steps.map((step) => (
                    <div
                      key={step.num}
                      className="flex min-w-0 items-start gap-2.5 rounded-lg border border-zinc-100 bg-zinc-50/70 p-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/50"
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

                  {section.tip && (
                    <div className="rounded-lg border border-amber-200/80 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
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
