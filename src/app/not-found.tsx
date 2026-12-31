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
          className="inline-flex h-11 items-center gap-2.5 rounded-full px-2 text-sm font-bold tracking-tight text-[#181817] transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:text-[#F5F4F0] dark:hover:bg-[#1A1A18]"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#181817] dark:bg-[#F5F4F0]">
            <span className="h-2 w-2 rounded-full bg-[#7ED487] dark:bg-[#2D7A47]" />
          </span>
          <span>{t.appName}</span>
        </Link>
        <ThemeLangToggle />
      </div>

      <section className="my-auto py-12">
        <div className="mx-auto max-w-sm rounded-[28px] border border-[#E7E4DC] bg-white p-7 text-center shadow-[0_2px_16px_rgba(24,24,22,0.04)] dark:border-[#2C2B27] dark:bg-[#1A1A18]">
          <p className="inline-flex rounded-full bg-[#FCEAD0] px-3 py-1 font-mono text-xs font-bold tracking-widest text-[#5C3108] uppercase dark:bg-[#2C2014] dark:text-[#F8C88A]">
            404
          </p>
          <h1 className="mt-3 text-lg font-bold tracking-tight text-[#181817] dark:text-[#F5F4F0]">
            {t.sessionNotFoundTitle}
          </h1>
          <p className="mt-1.5 text-sm text-[#66645E] dark:text-[#A3A097]">
            {t.sessionNotFoundBody}
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#181817] px-6 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#30302E] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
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
