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
    <div className="inline-flex items-center gap-1">
      {!isGuide && (
        <Link
          href="/guide"
          data-testid="guide-link"
          aria-label={t.guideAria}
          title={t.guideAria}
          className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-[background-color,border-color,color,transform] duration-150 hover:bg-zinc-50 hover:text-zinc-950 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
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
        className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-lg border border-zinc-200/90 bg-white px-2.5 text-xs font-semibold text-zinc-700 transition-[background-color,border-color,color,transform] duration-150 hover:bg-zinc-50 hover:text-zinc-950 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
      >
        {locale === "en" ? "ไทย" : "EN"}
      </button>

      <button
        type="button"
        data-testid="theme-toggle"
        onClick={toggleTheme}
        aria-label={theme === "dark" ? t.switchToLight : t.switchToDark}
        title={theme === "dark" ? t.switchToLight : t.switchToDark}
        className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200/90 bg-white text-zinc-700 transition-[background-color,border-color,color,transform] duration-150 hover:bg-zinc-50 hover:text-zinc-950 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:text-amber-300 dark:hover:bg-zinc-800 dark:hover:text-amber-200"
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
