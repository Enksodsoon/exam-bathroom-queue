"use client";

import type { AlertInfo } from "@/lib/domain/types";
import { useAppPreferences } from "./AppPreferencesProvider";
import { BellIcon, BellOffIcon, CheckReturnIcon, CloseIcon } from "./Icons";

interface AlertBannerProps {
  activeAlert: AlertInfo | null;
  muted: boolean;
  audioAlertCount: number;
  vibrateAlertCount: number;
  lastAlertSeq: number;
  onToggleMute: () => void;
  onDismiss: () => void;
  onAcknowledge?: (seq: number) => void;
  hideMuteControl?: boolean;
}

export function AlertBanner({
  activeAlert,
  muted,
  audioAlertCount,
  vibrateAlertCount,
  lastAlertSeq,
  onToggleMute,
  onDismiss,
  onAcknowledge,
  hideMuteControl = false,
}: AlertBannerProps) {
  const { t } = useAppPreferences();
  return (
    <div
      data-testid="alert-telemetry"
      data-audio-alert-count={audioAlertCount}
      data-vibrate-alert-count={vibrateAlertCount}
      data-last-alert-seq={lastAlertSeq}
      data-alerts-muted={String(muted)}
      className={activeAlert || !hideMuteControl ? "space-y-3" : "m-0 p-0"}
    >
      {!hideMuteControl && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-slate-200/90 bg-white px-4 py-1.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${
                muted ? "bg-amber-400" : "bg-emerald-500"
              }`}
            />
            <span>{muted ? t.muteAlerts : t.liveInThisTab}</span>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? t.unmuteAlerts : t.muteAlerts}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none ${
              muted
                ? "bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-950/70 dark:text-amber-200"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
            }`}
          >
            {muted ? (
              <BellOffIcon className="h-3.5 w-3.5" />
            ) : (
              <BellIcon className="h-3.5 w-3.5" />
            )}
            <span>{muted ? t.unmuteAlerts : t.muteAlerts}</span>
          </button>
        </div>
      )}

      {activeAlert && (
        <div
          role="alert"
          aria-live="assertive"
          data-testid="next-student-alert"
          className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-emerald-400/80 bg-emerald-50 px-4 py-3 text-emerald-950 shadow-sm dark:border-emerald-600/80 dark:bg-emerald-950/80 dark:text-emerald-100"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${
                activeAlert.sex === "M"
                  ? "bg-sky-500/15 text-sky-800 dark:bg-sky-500/25 dark:text-sky-200"
                  : "bg-rose-500/15 text-rose-800 dark:bg-rose-500/25 dark:text-rose-200"
              }`}
            >
              {activeAlert.sex === "M" ? "♂" : "♀"}
            </span>
            <div className="min-w-0 max-w-full">
              <p className="text-[11px] font-semibold tracking-wider text-emerald-800 uppercase dark:text-emerald-300">
                {t.nextUp} · {activeAlert.sex === "M" ? t.male : t.female}
              </p>
              <p className="min-w-0 max-w-full font-mono text-lg font-bold break-words [overflow-wrap:anywhere] tabular-nums">
                #{activeAlert.studentNumber}
              </p>
              {activeAlert.acknowledgedBy && (
                <p
                  data-testid="alert-covered-by"
                  className="text-xs font-medium text-emerald-800 dark:text-emerald-200"
                >
                  {t.coveredBy} {activeAlert.acknowledgedBy.label}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {onAcknowledge && !activeAlert.acknowledgedBy && (
              <button
                type="button"
                data-testid="alert-acknowledge-button"
                onClick={() => onAcknowledge(activeAlert.seq)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-emerald-700 px-4 text-xs font-semibold text-white shadow-2xs transition-[background-color,transform] duration-150 hover:bg-emerald-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <CheckReturnIcon className="h-3.5 w-3.5" />
                <span>{t.acknowledge}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t.dismissAlertAria}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-emerald-900 shadow-2xs transition-[background-color,transform] duration-150 hover:bg-emerald-100 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:bg-emerald-900 dark:text-emerald-100 dark:hover:bg-emerald-800"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
