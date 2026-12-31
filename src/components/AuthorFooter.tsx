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
      className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-[#E4E1D9] pt-4 text-center text-xs text-[#66645E] dark:border-[#292824] dark:text-[#9D9A91]"
    >
      <span>{t.copyrightNotice}</span>
      {!isGuide && (
        <>
          <span aria-hidden="true">·</span>
          <Link
            href="/guide"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-2.5 font-semibold text-[#181817] transition-colors hover:bg-[#EAE7DF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:text-[#E5E3DC] dark:hover:bg-[#242320]"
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
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-2.5 font-semibold text-[#181817] transition-colors hover:bg-[#EAE7DF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:text-[#E5E3DC] dark:hover:bg-[#242320]"
      >
        GitHub
      </a>
    </footer>
  );
}
