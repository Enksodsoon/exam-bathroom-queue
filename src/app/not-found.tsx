"use client";

import Link from "next/link";
import { useAppPreferences } from "@/components/AppPreferencesProvider";
import { AuthorFooter } from "@/components/AuthorFooter";
import { ThemeLangToggle } from "@/components/ThemeLangToggle";

export default function NotFound() {
  const { t } = useAppPreferences();

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-between overflow-x-hidden px-4 py-6 sm:px-6 sm:py-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition-[background-color,border-color,color] duration-150 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          <span>{t.appName}</span>
        </Link>
        <ThemeLangToggle />
      </div>

      <section className="my-auto py-10">
        <div className="mx-auto max-w-md rounded-3xl border border-slate-200/90 bg-white p-7 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="font-mono text-xs font-semibold tracking-wider text-slate-600 uppercase dark:text-slate-300">
            404
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.sessionNotFoundTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t.sessionNotFoundBody}
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-slate-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 focus-visible:outline-none dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              {t.backHome}
            </Link>
          </div>
        </div>
      </section>

      <AuthorFooter />
    </main>
  );
}
