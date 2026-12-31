"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppPreferences } from "./AppPreferencesProvider";
import { BookIcon, MoonIcon, SunIcon } from "./Icons";

export function ThemeLangToggle() {
  const pathname = usePathname();
  const { theme, toggleTheme, locale, toggleLocale, t } = useAppPreferences();
  const isGuide = pathname === "/guide";

  return (
    <div className="inline-flex items-center gap-1.5">
      {!isGuide && (
        <Link
          href="/guide"
          data-testid="guide-link"
          aria-label={t.guideAria}
          title={t.guideAria}
          className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full border border-[#E7E4DC] bg-white px-3 text-xs font-semibold text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-[background-color,border-color,color,transform] duration-150 hover:bg-[#F4F3EF] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2E2D29] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
        >
          <BookIcon className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">{t.guideLabel}</span>
        </Link>
      )}
      <button
        type="button"
        data-testid="locale-toggle"
        onClick={toggleLocale}
        aria-label={t.switchLanguageLabel}
        title={t.switchLanguageLabel}
        className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-full border border-[#E7E4DC] bg-white px-3 text-xs font-semibold text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-[background-color,border-color,color,transform] duration-150 hover:bg-[#F4F3EF] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2E2D29] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
      >
        {locale === "en" ? "ไทย" : "EN"}
      </button>

      <button
        type="button"
        data-testid="theme-toggle"
        onClick={toggleTheme}
        aria-label={theme === "dark" ? t.switchToLight : t.switchToDark}
        title={theme === "dark" ? t.switchToLight : t.switchToDark}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E7E4DC] bg-white text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-[background-color,border-color,color,transform] duration-150 hover:bg-[#F4F3EF] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2E2D29] dark:bg-[#1A1A18] dark:text-[#F8C88A] dark:hover:bg-[#242320]"
      >
        {theme === "dark" ? (
          <SunIcon className="h-4 w-4" />
        ) : (
          <MoonIcon className="h-4 w-4" />
        )}
      </button>
    </div>
  );
}
