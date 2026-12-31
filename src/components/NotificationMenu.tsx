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
        className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none ${
          alert.muted
            ? "border-[#F0D3A8] bg-[#FCEAD0] text-[#5C3108] hover:bg-[#F7DCBA] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
            : "border-[#181817] bg-[#181817] text-white shadow-[0_2px_8px_rgba(24,24,22,0.16)] hover:bg-[#30302E] dark:border-[#F5F4F0] dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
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
            className={`absolute top-2 right-2 h-2 w-2 rounded-full ring-2 ring-[#181817] dark:ring-[#F5F4F0] ${
              push.isSubscribed ? "bg-[#7ED487]" : "bg-[#E8641A]"
            }`}
          />
        )}
      </button>

      {open && (
        <>
          <div
            aria-hidden="true"
            onClick={() => {
              setOpen(false);
              triggerRef.current?.focus();
            }}
            className="fixed inset-0 z-40 bg-[#111110]/45 backdrop-blur-[1px] sm:hidden"
          />

          <div
            role="dialog"
            aria-label={t.notificationsAria}
            data-testid="notification-popover"
            className="examq-popover fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto max-h-[min(80dvh,calc(100dvh-1.5rem))] max-w-md overflow-y-auto rounded-[24px] border border-[#E7E4DC] bg-white p-4 shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:bottom-auto sm:z-40 sm:mx-0 sm:mt-2 sm:max-h-[min(75dvh,calc(100dvh-5.5rem),460px)] sm:w-80 sm:max-w-[calc(100vw-2rem)] sm:overflow-y-auto sm:p-4 sm:shadow-[0_12px_36px_rgba(24,24,22,0.12)] dark:border-[#2C2B27] dark:bg-[#1A1A18]"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#181817] dark:text-[#F5F4F0]">
                {t.notificationsAria}
              </span>
              <button
                type="button"
                data-testid="notification-close-button"
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                aria-label={t.close}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F3EF] text-[#5E5C56] transition-colors hover:bg-[#E7E4DC] hover:text-[#181817] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:bg-[#242320] dark:text-[#CBC8BF] dark:hover:bg-[#302F2B]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              {/* Banner + Vibration toggle */}
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F4F3EF] px-3 py-1.5 dark:bg-[#242320]">
                <span className="min-w-0 text-xs font-semibold text-[#181817] dark:text-[#F5F4F0]">
                  {t.alertsLabel}
                </span>
                <button
                  type="button"
                  data-testid="toggle-mute-button"
                  role="switch"
                  aria-checked={!alert.muted}
                  aria-label={alert.muted ? t.unmuteAlerts : t.muteAlerts}
                  onClick={alert.toggleMute}
                  className={`inline-flex h-11 min-w-[74px] shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none ${
                    alert.muted
                      ? "bg-[#FCEAD0] text-[#5C3108] dark:bg-[#2C2014] dark:text-[#F8C88A]"
                      : "bg-[#2D7A47] text-white dark:bg-[#3A9457]"
                  }`}
                >
                  {alert.muted ? t.alertsMuted : t.alertsOn}
                </button>
              </div>

              {/* Optional Sound Chime toggle */}
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F4F3EF] px-3 py-1.5 dark:bg-[#242320]">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#181817] dark:text-[#F5F4F0]">
                  {alert.soundEnabled ? (
                    <VolumeOnIcon className="h-3.5 w-3.5 shrink-0 text-[#2D7A47] dark:text-[#6AC483]" />
                  ) : (
                    <VolumeOffIcon className="h-3.5 w-3.5 shrink-0 text-[#7C7971]" />
                  )}
                  <span className="truncate">{t.soundChimeLabel}</span>
                </span>
                <button
                  type="button"
                  data-testid="toggle-sound-button"
                  role="switch"
                  aria-checked={alert.soundEnabled}
                  onClick={alert.toggleSound}
                  className={`inline-flex h-11 min-w-[74px] shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none ${
                    alert.soundEnabled
                      ? "bg-[#181817] text-white dark:bg-[#F5F4F0] dark:text-[#181817]"
                      : "border border-[#E2DFD7] bg-white text-[#4E4C46] hover:bg-[#EAE7DF] dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#CBC8BF]"
                  }`}
                >
                  {alert.soundEnabled ? t.soundChimeOn : t.soundChimeOff}
                </button>
              </div>

              {/* Background Push toggle + Test Push */}
              {canPush && (
                <div className="space-y-2 border-t border-[#ECE9E2] pt-2.5 dark:border-[#2C2B27]">
                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F4F3EF] px-3 py-1.5 dark:bg-[#242320]">
                    <span className="min-w-0 text-xs font-semibold text-[#181817] dark:text-[#F5F4F0]">
                      {t.backgroundPushLabel}
                    </span>
                    <button
                      type="button"
                      data-testid="push-alerts-button"
                      role="switch"
                      aria-checked={push.isSubscribed}
                      disabled={
                        push.isBusy || pushDenied || push.isIosBrowserNotStandalone
                      }
                      onClick={() => void push.togglePush()}
                      className={`inline-flex h-11 min-w-[74px] shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:opacity-50 ${
                        push.isSubscribed
                          ? "bg-[#2D7A47] text-white dark:bg-[#3A9457]"
                          : pushDenied
                            ? "bg-[#FCE7E7] text-[#7A1C1C] dark:bg-[#2E1719] dark:text-[#F8B4B4]"
                            : "border border-[#E2DFD7] bg-white text-[#4E4C46] hover:bg-[#EAE7DF] dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#CBC8BF]"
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
                    <button
                      type="button"
                      data-testid="test-lock-screen-button"
                      disabled={push.testState === "sending"}
                      onClick={() => void push.testLockScreenAlert()}
                      className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-[#181817] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#30302E] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:opacity-50 dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
                    >
                      <BellIcon className="h-4 w-4" />
                      <span>{t.testLockScreen}</span>
                    </button>
                  )}

                  {push.testState === "sent" && (
                    <p
                      role="status"
                      data-testid="lock-screen-test-status"
                      className="px-2 text-[11px] font-semibold text-[#174024] dark:text-[#A9DFB4]"
                    >
                      {t.testLockScreenSent}
                    </p>
                  )}
                </div>
              )}

              {push.isIosBrowserNotStandalone && (
                <p
                  data-testid="ios-pwa-hint"
                  className="rounded-2xl border border-[#F0D3A8] bg-[#FCEAD0] px-3 py-2 text-[11px] leading-snug text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
                >
                  {t.iosHelpHint}
                </p>
              )}

              {push.error && (
                <p
                  role="status"
                  data-testid="push-alerts-error"
                  className="rounded-2xl border border-[#F0D3A8] bg-[#FCEAD0] px-3 py-2 text-[11px] text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
                >
                  {push.error}
                </p>
              )}
            </div>
          </div>
        </>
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
      className="flex items-center justify-between gap-2 rounded-2xl border border-[#F0D3A8] bg-[#FCEAD0] px-3.5 py-2 text-xs text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
    >
      <span className="min-w-0 flex-1 leading-snug font-medium">{t.iosTipShort}</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={t.dismissTipAria}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#5C3108] hover:bg-[#F5D9AE] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:text-[#F8C88A] dark:hover:bg-[#3F2D1B]"
      >
        <CloseIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
