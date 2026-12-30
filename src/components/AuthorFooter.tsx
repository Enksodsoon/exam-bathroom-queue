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
      className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-zinc-200/80 pt-4 text-center text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400"
    >
      <span>{t.copyrightNotice}</span>
      {!isGuide && (
        <>
          <span aria-hidden="true">·</span>
          <Link
            href="/guide"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-2 font-medium text-zinc-600 transition-colors hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-300 dark:hover:text-white"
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
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-2 font-medium text-zinc-600 transition-colors hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-300 dark:hover:text-white"
      >
        GitHub
      </a>
    </footer>
  );
}
