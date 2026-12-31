"use client";

import { getExamBlockMinutes, MS_PER_MINUTE } from "@/lib/domain/window";
import type { ExamConfig, WindowStatus } from "@/lib/domain/types";
import { formatClockHm } from "@/lib/client/format";

interface ExamTimelineBarProps {
  examConfig: ExamConfig | null;
  effectiveNowMs: number;
  windowStatus: WindowStatus;
  compact?: boolean;
  showTicks?: boolean;
  showNeedle?: boolean;
}

export function ExamTimelineBar({
  examConfig,
  effectiveNowMs,
  windowStatus,
  compact = false,
  showTicks = false,
  showNeedle,
}: ExamTimelineBarProps) {
  if (!examConfig) {
    return (
      <div
        aria-label="Exam timeline not configured"
        className={`flex items-center overflow-hidden rounded-full bg-[#EAE7DF] dark:bg-[#2B2A26] ${
          compact ? "h-2 w-20 sm:w-28" : "h-3 w-full"
        }`}
      >
        <div className="h-full w-full bg-[#DFDCD2] dark:bg-[#383631]" />
      </div>
    );
  }

  const { first, last } = getExamBlockMinutes(examConfig);
  const totalMs = Math.max(1, examConfig.durationMinutes * MS_PER_MINUTE);
  const startLockPct = Math.min(100, (first * MS_PER_MINUTE * 100) / totalMs);
  const endLockPct = Math.min(
    100 - startLockPct,
    (last * MS_PER_MINUTE * 100) / totalMs,
  );
  const openPct = Math.max(0, 100 - startLockPct - endLockPct);

  const elapsedMs = effectiveNowMs - examConfig.startTimeMs;
  const progressPct = Math.max(0, Math.min(100, (elapsedMs / totalMs) * 100));

  const endMs = examConfig.startTimeMs + totalMs;
  const allowStartMs = examConfig.startTimeMs + first * MS_PER_MINUTE;
  const allowEndMs = endMs - last * MS_PER_MINUTE;

  const needleColor =
    windowStatus === "ALLOWED"
      ? "bg-[#181817] dark:bg-[#F5F4F0]"
      : "bg-[#E8641A] dark:bg-[#F2823E]";

  return (
    <div className={compact ? "inline-flex items-center" : "w-full space-y-1.5"}>
      <div
        data-testid="exam-timeline-bar"
        data-start-pct={Math.round(startLockPct)}
        data-open-pct={Math.round(openPct)}
        data-end-pct={Math.round(endLockPct)}
        aria-label={`Exam timeline: first ${first}m blocked, last ${last}m blocked`}
        className={`relative flex items-center overflow-hidden rounded-full bg-[#EAE7DF] dark:bg-[#2B2A26] ${
          compact ? "h-2 w-20 sm:w-28" : "h-3 w-full"
        }`}
      >
        <div
          style={{ width: `${startLockPct}%` }}
          className="h-full bg-[#F2B76B] dark:bg-[#C68634]"
          title={`First ${first}m no-toilet`}
        />
        <div
          style={{ width: `${openPct}%` }}
          className="h-full bg-[#77B977] dark:bg-[#4F9E64]"
          title="Open bathroom window"
        />
        <div
          style={{ width: `${endLockPct}%` }}
          className="h-full bg-[#E8836B] dark:bg-[#C95C46]"
          title={`Last ${last}m no-toilet`}
        />
        {(showNeedle ?? !showTicks) && (
          <span
            style={{ left: `calc(${progressPct}% - 2.5px)` }}
            className={`absolute top-0 bottom-0 w-1.5 rounded-full ring-2 ring-white dark:ring-[#1A1A18] ${needleColor}`}
          />
        )}
      </div>

      {showTicks && (
        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#66645E] tabular-nums dark:text-[#A3A097]">
          <span>{formatClockHm(examConfig.startTimeMs)}</span>
          {openPct > 0 ? (
            <span className="font-semibold text-[#174024] dark:text-[#A9DFB4]">
              {formatClockHm(allowStartMs)} – {formatClockHm(allowEndMs)}
            </span>
          ) : (
            <span className="font-semibold text-[#9A420C] dark:text-[#F8C88A]">
              0m
            </span>
          )}
          <span>{formatClockHm(endMs)}</span>
        </div>
      )}
    </div>
  );
}
