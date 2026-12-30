"use client";

import type { AlertInfo } from "@/lib/domain/types";
import { useAppPreferences } from "./AppPreferencesProvider";
import { CheckReturnIcon, CloseIcon, FemaleIcon, MaleIcon } from "./Icons";

interface AlertBannerProps {
  activeAlert: AlertInfo | null;
  muted: boolean;
  audioAlertCount: number;
  vibrateAlertCount: number;
  lastAlertSeq: number;
  onDismiss: () => void;
  onAcknowledge?: (seq: number) => void;
}

export function AlertBanner({
  activeAlert,
  muted,
  audioAlertCount,
  vibrateAlertCount,
  lastAlertSeq,
  onDismiss,
  onAcknowledge,
}: AlertBannerProps) {
  const { t } = useAppPreferences();

  return (
    <div
      data-testid="alert-telemetry"
      data-audio-alert-count={audioAlertCount}
      data-vibrate-alert-count={vibrateAlertCount}
      data-last-alert-seq={lastAlertSeq}
      data-alerts-muted={String(muted)}
      className={activeAlert ? "" : "m-0 p-0"}
    >
      {activeAlert && (
        <div
          role="alert"
          aria-live="assertive"
          data-testid="next-student-alert"
          className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-emerald-300 border-l-4 border-l-emerald-600 bg-emerald-50/95 px-3.5 py-2.5 text-emerald-950 shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:border-emerald-800 dark:border-l-emerald-400 dark:bg-emerald-950/75 dark:text-emerald-50"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                activeAlert.sex === "M"
                  ? "bg-sky-500/15 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                  : "bg-rose-500/15 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
              }`}
            >
              {activeAlert.sex === "M" ? (
                <MaleIcon className="h-4 w-4" />
              ) : (
                <FemaleIcon className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-[11px] font-semibold tracking-wider text-emerald-800 uppercase dark:text-emerald-300">
                  {t.nextUp}
                </span>
                <span className="font-mono text-base font-bold break-words [overflow-wrap:anywhere] tabular-nums">
                  #{activeAlert.studentNumber}
                </span>
              </div>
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

          <div className="flex shrink-0 items-center gap-1.5">
            {onAcknowledge && !activeAlert.acknowledgedBy && (
              <button
                type="button"
                data-testid="alert-acknowledge-button"
                onClick={() => onAcknowledge(activeAlert.seq)}
                className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-emerald-800 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
              >
                <CheckReturnIcon className="h-4 w-4" />
                <span>{t.acknowledge}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t.dismissAlertAria}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-emerald-200 bg-white text-emerald-900 transition-colors hover:bg-emerald-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-100 dark:hover:bg-emerald-800"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
