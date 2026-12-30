"use client";

import { useEffect, useRef, useState } from "react";
import type { UseNextStudentAlertResult } from "@/lib/client/useNextStudentAlert";
import type { UsePushNotificationsResult } from "@/lib/client/usePushNotifications";
import { useAppPreferences } from "./AppPreferencesProvider";
import {
  BellIcon,
  BellOffIcon,
  CloseIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from "./Icons";

interface NotificationMenuProps {
  alert: UseNextStudentAlertResult;
  push: UsePushNotificationsResult;
}

export function NotificationMenu({ alert, push }: NotificationMenuProps) {
  const { t } = useAppPreferences();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const canPush = push.supported && push.vapidConfigured;
  const pushDenied = push.permission === "denied";

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        data-testid="notification-bell-button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={alert.muted ? t.unmuteAlerts : t.notificationsAria}
        title={alert.muted ? t.alertsMuted : t.notificationsAria}
        onClick={() => {
          void push.autoEnablePush();
          setOpen((prev) => !prev);
        }}
        className={`relative inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
          alert.muted
            ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
            : open
              ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
              : "border-zinc-200/90 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-200 dark:hover:bg-zinc-800"
        }`}
      >
        {alert.muted ? (
          <BellOffIcon className="h-4 w-4" />
        ) : (
          <BellIcon className="h-4 w-4" />
        )}
        {!alert.muted && (
          <span
            aria-hidden="true"
            className={`absolute top-2 right-2 h-1.5 w-1.5 rounded-full ${
              push.isSubscribed
                ? "bg-emerald-500"
                : "bg-emerald-500/75"
            }`}
          />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.notificationsAria}
          data-testid="notification-popover"
          className="examq-popover absolute right-0 z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-zinc-200 bg-white p-3.5 shadow-lg dark:border-zinc-800 dark:bg-[#161922]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {t.notificationsAria}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t.close}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <CloseIcon className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            {/* Banner + Vibration toggle (Auto-ON) */}
            <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t.alertsLabel}
              </span>
              <button
                type="button"
                data-testid="toggle-mute-button"
                role="switch"
                aria-checked={!alert.muted}
                aria-label={alert.muted ? t.unmuteAlerts : t.muteAlerts}
                onClick={alert.toggleMute}
                className={`inline-flex h-9 min-w-[68px] items-center justify-center rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                  alert.muted
                    ? "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
                    : "bg-emerald-700 text-white dark:bg-emerald-600"
                }`}
              >
                {alert.muted ? t.alertsMuted : t.alertsOn}
              </button>
            </div>

            {/* Optional Sound Chime toggle (Quiet by default) */}
            <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {alert.soundEnabled ? (
                  <VolumeOnIcon className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <VolumeOffIcon className="h-3.5 w-3.5 text-zinc-400" />
                )}
                <span>{t.soundChimeLabel}</span>
              </span>
              <button
                type="button"
                data-testid="toggle-sound-button"
                role="switch"
                aria-checked={alert.soundEnabled}
                onClick={alert.toggleSound}
                className={`inline-flex h-9 min-w-[68px] items-center justify-center rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                  alert.soundEnabled
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                    : "border border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                {alert.soundEnabled ? t.soundChimeOn : t.soundChimeOff}
              </button>
            </div>

            {/* Background Push toggle + Test Push */}
            {canPush && (
              <div className="border-t border-zinc-100 pt-2 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {t.backgroundPushLabel}
                  </span>
                  <button
                    type="button"
                    data-testid="push-alerts-button"
                    role="switch"
                    aria-checked={push.isSubscribed}
                    disabled={push.isBusy || pushDenied || push.isIosBrowserNotStandalone}
                    onClick={() => void push.togglePush()}
                    className={`inline-flex h-9 min-w-[68px] items-center justify-center rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:opacity-50 ${
                      push.isSubscribed
                        ? "bg-emerald-700 text-white dark:bg-emerald-600"
                        : pushDenied
                          ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
                          : "border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    }`}
                  >
                    {pushDenied
                      ? t.pushBlocked
                      : push.isSubscribed
                        ? t.pushOn
                        : t.pushOff}
                  </button>
                </div>

                {push.isSubscribed && (
                  <div className="px-2 pt-1">
                    <button
                      type="button"
                      data-testid="test-lock-screen-button"
                      disabled={push.testState === "sending"}
                      onClick={() => void push.testLockScreenAlert()}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                    >
                      <BellIcon className="h-3.5 w-3.5" />
                      <span>{t.testLockScreen}</span>
                    </button>
                  </div>
                )}

                {push.testState === "sent" && (
                  <p
                    role="status"
                    data-testid="lock-screen-test-status"
                    className="mt-1.5 px-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                  >
                    {t.testLockScreenSent}
                  </p>
                )}
              </div>
            )}

            {push.isIosBrowserNotStandalone && (
              <p
                data-testid="ios-pwa-hint"
                className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-snug text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
              >
                {t.iosHelpHint}
              </p>
            )}

            {push.error && (
              <p
                role="status"
                data-testid="push-alerts-error"
                className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
              >
                {push.error}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function IosInstallTip({ push }: { push: UsePushNotificationsResult }) {
  const { t } = useAppPreferences();
  const [dismissed, setDismissed] = useState(false);

  if (!push.isIosBrowserNotStandalone || dismissed) {
    return null;
  }

  return (
    <div
      data-testid="ios-install-tip"
      role="status"
      className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/90 bg-amber-50/90 px-3 py-1.5 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <span className="min-w-0 flex-1 leading-snug">{t.iosTipShort}</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={t.dismissTipAria}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-amber-800 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/60"
      >
        <CloseIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
