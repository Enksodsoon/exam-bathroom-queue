"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppPreferences } from "./AppPreferencesProvider";

export function AuthorFooter() {
  const pathname = usePathname();
  const { t } = useAppPreferences();
  const isGuide = pathname === "/guide";

  return (
    <footer
      data-testid="author-footer"
      className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-slate-200/70 pt-5 text-center text-xs text-slate-600 dark:border-slate-800/80 dark:text-slate-300"
    >
      <span>
        {t.copyrightNotice} · {t.authorRole}
      </span>
      {!isGuide && (
        <>
          <span aria-hidden="true">·</span>
          <Link
            href="/guide"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-2.5 font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 transition-[color] duration-150 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:text-slate-200 dark:decoration-slate-600 dark:hover:text-white"
          >
            {t.guideLabel}
          </Link>
        </>
      )}
      <span aria-hidden="true">·</span>
      <a
        href="https://github.com/Enksodsoon"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-2.5 font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 transition-[color] duration-150 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:text-slate-200 dark:decoration-slate-600 dark:hover:text-white"
      >
        GitHub
      </a>
    </footer>
  );
}
