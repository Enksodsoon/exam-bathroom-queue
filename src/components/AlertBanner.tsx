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
          className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[#C7E3BC] bg-[#E2F2DB] px-4 py-3 text-[#174024] shadow-[0_2px_12px_rgba(23,64,36,0.08)] dark:border-[#2B4B34] dark:bg-[#19291E] dark:text-[#E5F7E8]"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1px_3px_rgba(24,24,22,0.08)] ${
                activeAlert.sex === "M"
                  ? "text-[#153A5B] dark:bg-[#203347] dark:text-[#9AC9F2]"
                  : "text-[#561D50] dark:bg-[#3B263B] dark:text-[#EBB5E5]"
              }`}
            >
              {activeAlert.sex === "M" ? (
                <MaleIcon className="h-4 w-4" />
              ) : (
                <FemaleIcon className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#C94D0C] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
                  {t.nextUp}
                </span>
                <span className="font-mono text-base font-bold break-words [overflow-wrap:anywhere] text-[#181817] tabular-nums dark:text-[#F5F4F0]">
                  #{activeAlert.studentNumber}
                </span>
              </div>
              {activeAlert.acknowledgedBy && (
                <p
                  data-testid="alert-covered-by"
                  className="mt-0.5 text-xs font-medium text-[#174024] dark:text-[#A9DFB4]"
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
                className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#181817] px-4 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#30302E] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:bg-[#F5F4F0] dark:text-[#181817]"
              >
                <CheckReturnIcon className="h-4 w-4" />
                <span>{t.acknowledge}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t.dismissAlertAria}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#BBDCAE] bg-white text-[#174024] transition-colors hover:bg-[#F4F3EF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2B4B34] dark:bg-[#1A1A18] dark:text-[#E5F7E8] dark:hover:bg-[#242320]"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
