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
        className={`flex items-center overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-800 ${
          compact ? "h-1.5 w-20 sm:w-28" : "h-2.5 w-full"
        }`}
      >
        <div className="h-full w-full bg-zinc-300/70 dark:bg-zinc-700/60" />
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
      ? "bg-emerald-600 dark:bg-emerald-400"
      : windowStatus === "BEFORE_START" || windowStatus === "FIRST_30_MIN"
        ? "bg-amber-600 dark:bg-amber-400"
        : "bg-rose-600 dark:bg-rose-400";

  return (
    <div className={compact ? "inline-flex items-center" : "w-full space-y-1.5"}>
      <div
        data-testid="exam-timeline-bar"
        data-start-pct={Math.round(startLockPct)}
        data-open-pct={Math.round(openPct)}
        data-end-pct={Math.round(endLockPct)}
        aria-label={`Exam timeline: first ${first}m blocked, last ${last}m blocked`}
        className={`relative flex items-center overflow-hidden rounded-full bg-zinc-200/80 dark:bg-zinc-800 ${
          compact ? "h-1.5 w-20 sm:w-28" : "h-3 w-full"
        }`}
      >
        <div
          style={{ width: `${startLockPct}%` }}
          className="h-full bg-amber-400/85 dark:bg-amber-500/70"
          title={`First ${first}m no-toilet`}
        />
        <div
          style={{ width: `${openPct}%` }}
          className="h-full bg-emerald-500/85 dark:bg-emerald-400/80"
          title="Open bathroom window"
        />
        <div
          style={{ width: `${endLockPct}%` }}
          className="h-full bg-rose-400/85 dark:bg-rose-500/70"
          title={`Last ${last}m no-toilet`}
        />
        {(showNeedle ?? !showTicks) && (
          <span
            style={{ left: `calc(${progressPct}% - 2px)` }}
            className={`absolute top-0 bottom-0 w-1 rounded-full ring-2 ring-white dark:ring-[#161922] ${needleColor}`}
          />
        )}
      </div>

      {showTicks && (
        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
          <span>{formatClockHm(examConfig.startTimeMs)}</span>
          {openPct > 0 ? (
            <span className="font-medium text-emerald-700 dark:text-emerald-400">
              {formatClockHm(allowStartMs)} – {formatClockHm(allowEndMs)}
            </span>
          ) : (
            <span className="font-medium text-amber-700 dark:text-amber-400">
              0m
            </span>
          )}
          <span>{formatClockHm(endMs)}</span>
        </div>
      )}
    </div>
  );
}
