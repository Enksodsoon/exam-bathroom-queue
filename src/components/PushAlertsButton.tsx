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
      className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition focus:ring-2 focus:ring-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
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
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      <span
        data-testid="push-pilot-status"
        title={statusText}
        aria-label={statusText}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${statusTone}`}
      >
        {push.pilotStatus === "test_sent" || push.isSubscribed ? (
          <BellIcon className="h-4 w-4" />
        ) : (
          <BellOffIcon className="h-4 w-4" />
        )}
      </span>

      {push.isSubscribed && (
        <button
          type="button"
          data-testid="test-lock-screen-button"
          aria-label={t.testLockScreen}
          title={t.testLockScreen}
          disabled={push.testState === "sending"}
          onClick={() => void push.testLockScreenAlert()}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-sky-800 hover:bg-sky-50 focus-visible:outline-2 disabled:opacity-50 dark:text-sky-300 dark:hover:bg-sky-950/40"
        >
          <BellIcon className="h-4 w-4" />
        </button>
      )}

      {wakeLock.supported && (
        <button
          type="button"
          data-testid="wake-lock-toggle"
          aria-pressed={wakeLock.active}
          aria-label={wakeLock.active ? t.wakeLockOn : t.wakeLockOff}
          title={wakeLock.active ? t.wakeLockOn : t.wakeLockOff}
          onClick={() => void wakeLock.toggle()}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
            wakeLock.active
              ? "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          }`}
        >
          <SmartphoneIcon className="h-4 w-4" />
        </button>
      )}

      {push.testState === "sent" && (
        <span role="status" data-testid="lock-screen-test-status" className="sr-only">
          {t.testLockScreenSent}
        </span>
      )}

      {push.isIosBrowserNotStandalone && (
        <details data-testid="ios-pwa-hint" className="w-full text-xs text-slate-600 dark:text-slate-400">
          <summary className="min-h-[40px] cursor-pointer py-2 font-medium">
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
