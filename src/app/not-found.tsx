"use client";

import Link from "next/link";
import { useAppPreferences } from "@/components/AppPreferencesProvider";
import { AuthorFooter } from "@/components/AuthorFooter";
import { ArrowLeftIcon } from "@/components/Icons";
import { ThemeLangToggle } from "@/components/ThemeLangToggle";

export default function NotFound() {
  const { t } = useAppPreferences();

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-between overflow-x-hidden px-4 py-4 sm:px-6 sm:py-6"
    >
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold tracking-tight text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          <span>{t.appName}</span>
        </Link>
        <ThemeLangToggle />
      </div>

      <section className="my-auto py-12">
        <div className="mx-auto max-w-sm rounded-xl border border-zinc-200/90 bg-white p-6 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-[#161922]">
          <p className="font-mono text-xs font-semibold tracking-widest text-zinc-400 uppercase dark:text-zinc-500">
            404
          </p>
          <h1 className="mt-2 text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {t.sessionNotFoundTitle}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            {t.sessionNotFoundBody}
          </p>
          <div className="mt-5">
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              <span>{t.backHome}</span>
            </Link>
          </div>
        </div>
      </section>

      <AuthorFooter />
    </main>
  );
}
