"use client";

import type { UsePushNotificationsResult } from "@/lib/client/usePushNotifications";
import { useWakeLock } from "@/lib/client/useWakeLock";
import { useAppPreferences } from "./AppPreferencesProvider";
import { BellIcon, BellOffIcon, SmartphoneIcon } from "./Icons";

interface PushAlertsButtonProps {
  push: UsePushNotificationsResult;
}

export function PushAlertsButton({ push }: PushAlertsButtonProps) {
  const { t } = useAppPreferences();
  if (!push.supported || !push.vapidConfigured) {
    return null;
  }

  const isDenied = push.permission === "denied";
  const needsHomeScreenInstall = push.isIosBrowserNotStandalone;
  const title = needsHomeScreenInstall
    ? t.iosHelpHint
    : push.isSubscribed
      ? t.pushOnTitle
      : isDenied
        ? t.pushBlockedTitle
        : t.pushOffTitle;

  return (
    <button
      type="button"
      data-testid="push-alerts-button"
      onClick={() => void push.togglePush()}
      disabled={push.isBusy || isDenied || needsHomeScreenInstall}
      aria-pressed={push.isSubscribed}
      aria-label={title}
      title={title}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
        push.isSubscribed
          ? "bg-emerald-700 text-white hover:bg-emerald-800"
          : isDenied || needsHomeScreenInstall
            ? "bg-rose-100 text-rose-900 dark:bg-rose-950/70 dark:text-rose-200"
            : "bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      }`}
    >
      {isDenied || needsHomeScreenInstall ? (
        <BellOffIcon className="h-4 w-4" />
      ) : (
        <BellIcon className="h-4 w-4" />
      )}
    </button>
  );
}

export function PushAlertsNotice({
  push,
}: PushAlertsButtonProps) {
  const { t } = useAppPreferences();
  const wakeLock = useWakeLock();

  const statusText =
    push.pilotStatus === "test_sent"
      ? t.pushStatusTestSent
      : push.pilotStatus === "test_needed"
        ? t.pushStatusTestNeeded
        : push.pilotStatus === "unavailable"
          ? t.pushStatusUnavailable
          : t.pushStatusNotEnabled;

  const statusTone =
    push.pilotStatus === "test_sent"
      ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200"
      : push.pilotStatus === "test_needed"
        ? "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
        : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";

  return (
    <div className="mt-2 flex min-h-[44px] flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-700 dark:border-slate-800/80 dark:text-slate-300">
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          data-testid="push-pilot-status"
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusTone}`}
        >
          {push.pilotStatus === "test_sent" || push.isSubscribed ? (
            <BellIcon className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <BellOffIcon className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>
            {t.pushStatusPrefix}: {statusText}
          </span>
        </span>

        {push.isSubscribed && (
          <button
            type="button"
            data-testid="test-lock-screen-button"
            aria-label={t.testLockScreen}
            title={t.testLockScreen}
            disabled={push.testState === "sending"}
            onClick={() => void push.testLockScreenAlert()}
            className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3 font-semibold text-sky-900 transition-[background-color,transform] duration-150 hover:bg-sky-50 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none disabled:opacity-50 dark:text-sky-300 dark:hover:bg-sky-950/40"
          >
            <BellIcon className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{t.testLockScreen}</span>
          </button>
        )}
      </div>

      {wakeLock.supported && (
        <button
          type="button"
          data-testid="wake-lock-toggle"
          aria-pressed={wakeLock.active}
          aria-label={wakeLock.active ? t.wakeLockOn : t.wakeLockOff}
          title={wakeLock.active ? t.wakeLockOn : t.wakeLockOff}
          onClick={() => void wakeLock.toggle()}
          className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none ${
            wakeLock.active
              ? "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
              : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          <SmartphoneIcon className="h-4 w-4 shrink-0" />
          <span>{wakeLock.active ? t.wakeLockOn : t.wakeLockOff}</span>
        </button>
      )}

      {push.testState === "sent" && (
        <p
          role="status"
          data-testid="lock-screen-test-status"
          className="w-full px-1 text-xs font-medium text-emerald-800 dark:text-emerald-300"
        >
          {t.testLockScreenSent}
        </p>
      )}

      {push.isIosBrowserNotStandalone && (
        <details
          data-testid="ios-pwa-hint"
          className="w-full text-xs text-slate-600 dark:text-slate-300"
        >
          <summary className="flex min-h-[44px] cursor-pointer items-center rounded-xl py-2.5 font-medium focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none">
            {t.iosHelpButton}
          </summary>
          <p className="pb-2">{t.iosHelpHint}</p>
        </details>
      )}

      {push.error && (
        <div
          role="status"
          data-testid="push-alerts-error"
          className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          {push.error}
        </div>
      )}
    </div>
  );
}
