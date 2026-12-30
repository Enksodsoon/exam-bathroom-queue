"use client";

import { useState, type FormEvent } from "react";
import {
  FIRST_BLOCK_MINUTES,
  LAST_BLOCK_MINUTES,
  MAX_BLOCK_MINUTES,
  evaluateExamWindow,
  getExamBlockMinutes,
  isValidExamBlockMinutes,
} from "@/lib/domain/window";
import type { ExamConfig } from "@/lib/domain/types";
import {
  combineDateAndTime,
  computeDurationFromEndTime,
  computeEndTimeValue,
  toDateInputValue,
  toTimeInputValue,
} from "@/lib/client/format";
import { useAppPreferences } from "./AppPreferencesProvider";
import { ExamTimelineBar } from "./ExamTimelineBar";
import { ClockIcon } from "./Icons";

export interface ExamScheduleSavePayload {
  config: ExamConfig;
  roomName: string;
}

interface ExamScheduleFieldsProps {
  initialConfig: ExamConfig | null;
  initialRoomName: string;
  serverNowMs: number;
  saving: boolean;
  submitLabel: string;
  statusMessage?: { tone: "error" | "success"; text: string } | null;
  onSubmit: (payload: ExamScheduleSavePayload) => Promise<void> | void;
  showRoomNameField?: boolean;
}

interface ScheduleDraft {
  roomName: string;
  dateStr: string;
  startTimeStr: string;
  exactStartMs: number | null;
  durationMinutes: number;
  durationInput: string;
  endTimeStr: string;
  firstBlockMinutes: number;
  firstBlockInput: string;
  lastBlockMinutes: number;
  lastBlockInput: string;
  offsetMinutes: string;
}

function buildInitialDraft(
  config: ExamConfig | null,
  roomName: string,
  serverNowMs: number,
): ScheduleDraft {
  const startMs = config ? config.startTimeMs : serverNowMs;
  const duration = config ? config.durationMinutes : 120;
  const blocks = getExamBlockMinutes(config);
  return {
    roomName,
    dateStr: toDateInputValue(startMs),
    startTimeStr: toTimeInputValue(startMs),
    exactStartMs: config ? config.startTimeMs : serverNowMs,
    durationMinutes: duration,
    durationInput: String(duration),
    endTimeStr: computeEndTimeValue(startMs, duration),
    firstBlockMinutes: blocks.first,
    firstBlockInput: String(blocks.first),
    lastBlockMinutes: blocks.last,
    lastBlockInput: String(blocks.last),
    offsetMinutes: String(Math.round((config?.clockOffsetMs ?? 0) / 60_000)),
  };
}

export function ExamScheduleFields({
  initialConfig,
  initialRoomName,
  serverNowMs,
  saving,
  submitLabel,
  statusMessage = null,
  onSubmit,
  showRoomNameField = true,
}: ExamScheduleFieldsProps) {
  const { t } = useAppPreferences();
  const [draft, setDraft] = useState<ScheduleDraft>(() =>
    buildInitialDraft(initialConfig, initialRoomName, serverNowMs),
  );
  const [confirmNoWindow, setConfirmNoWindow] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const showTestClock = process.env.NEXT_PUBLIC_EXAMQ_TEST_CLOCK === "1";

  const resolvedStartMs =
    draft.exactStartMs ?? combineDateAndTime(draft.dateStr, draft.startTimeStr);

  const parsedDuration = Number(draft.durationInput);
  const validDuration =
    Number.isInteger(parsedDuration) && parsedDuration >= 1 && parsedDuration <= 1440
      ? parsedDuration
      : draft.durationMinutes;

  const parsedFirst = Number(draft.firstBlockInput);
  const parsedLast = Number(draft.lastBlockInput);
  const firstValid =
    draft.firstBlockInput !== "" && isValidExamBlockMinutes(parsedFirst);
  const lastValid =
    draft.lastBlockInput !== "" && isValidExamBlockMinutes(parsedLast);

  const previewConfig: ExamConfig = {
    startTimeMs: resolvedStartMs ?? serverNowMs,
    durationMinutes: Math.max(1, validDuration),
    firstBlockMinutes: firstValid ? parsedFirst : 0,
    lastBlockMinutes: lastValid ? parsedLast : 0,
    clockOffsetMs: Math.round((Number(draft.offsetMinutes || "0") || 0) * 60_000),
  };

  const previewEval = evaluateExamWindow(previewConfig, serverNowMs);
  const openMinutes =
    firstValid && lastValid
      ? Math.max(0, validDuration - parsedFirst - parsedLast)
      : null;
  const showShortWarning = openMinutes === 0;
  const sliderMaxBand = Math.max(30, Math.min(180, validDuration));

  const setStartDateOrTime = (nextDate: string, nextTime: string, exactMs: number | null) => {
    const startMs = exactMs ?? combineDateAndTime(nextDate, nextTime);
    setLocalError(null);
    setDraft((prev) => ({
      ...prev,
      dateStr: nextDate,
      startTimeStr: nextTime,
      exactStartMs: exactMs,
      endTimeStr:
        startMs !== null
          ? computeEndTimeValue(startMs, prev.durationMinutes)
          : prev.endTimeStr,
    }));
  };

  const setDuration = (nextDuration: number, raw?: string) => {
    const clamped = Math.max(1, Math.min(1440, Math.round(nextDuration)));
    setConfirmNoWindow(false);
    setLocalError(null);
    setDraft((prev) => {
      const baseStart =
        prev.exactStartMs ?? combineDateAndTime(prev.dateStr, prev.startTimeStr);
      return {
        ...prev,
        durationMinutes: clamped,
        durationInput: raw ?? String(clamped),
        endTimeStr:
          baseStart !== null
            ? computeEndTimeValue(baseStart, clamped)
            : prev.endTimeStr,
      };
    });
  };

  const setEndTime = (nextEndTime: string) => {
    setConfirmNoWindow(false);
    setLocalError(null);
    setDraft((prev) => {
      const baseStart =
        prev.exactStartMs ?? combineDateAndTime(prev.dateStr, prev.startTimeStr);
      const nextDur =
        baseStart !== null
          ? computeDurationFromEndTime(baseStart, nextEndTime)
          : null;
      return {
        ...prev,
        endTimeStr: nextEndTime,
        ...(nextDur !== null
          ? { durationMinutes: nextDur, durationInput: String(nextDur) }
          : {}),
      };
    });
  };

  const setFirstBand = (val: number, raw?: string) => {
    const clamped = Math.max(0, Math.min(MAX_BLOCK_MINUTES, Math.round(val)));
    setConfirmNoWindow(false);
    setLocalError(null);
    setDraft((prev) => ({
      ...prev,
      firstBlockMinutes: clamped,
      firstBlockInput: raw ?? String(clamped),
    }));
  };

  const setLastBand = (val: number, raw?: string) => {
    const clamped = Math.max(0, Math.min(MAX_BLOCK_MINUTES, Math.round(val)));
    setConfirmNoWindow(false);
    setLocalError(null);
    setDraft((prev) => ({
      ...prev,
      lastBlockMinutes: clamped,
      lastBlockInput: raw ?? String(clamped),
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (resolvedStartMs === null) {
      setLocalError(t.invalidStartTimeError);
      return;
    }
    if (!Number.isInteger(parsedDuration) || parsedDuration < 1) {
      setLocalError(t.invalidDurationError);
      return;
    }
    if (!firstValid || !lastValid) {
      setLocalError(t.invalidBlockMinutesError);
      return;
    }
    if (showShortWarning && !confirmNoWindow) {
      setLocalError(t.confirmNoWindowError);
      return;
    }
    const offsetMins = Number(draft.offsetMinutes || "0");
    if (!Number.isFinite(offsetMins)) {
      setLocalError(t.invalidOffsetError);
      return;
    }
    setLocalError(null);
    void onSubmit({
      roomName: draft.roomName.trim(),
      config: {
        startTimeMs: resolvedStartMs,
        durationMinutes: parsedDuration,
        firstBlockMinutes: parsedFirst,
        lastBlockMinutes: parsedLast,
        ...(offsetMins !== 0 ? { clockOffsetMs: Math.round(offsetMins * 60_000) } : {}),
      },
    });
  };

  const activeError = localError ?? (statusMessage?.tone === "error" ? statusMessage.text : null);

  return (
    <form onSubmit={handleSubmit} className="@container min-w-0 space-y-5" noValidate>
      {showRoomNameField && (
        <div className="min-w-0 space-y-1.5">
          <label
            htmlFor="exam-room-name"
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            {t.roomNameLabel}
          </label>
          <input
            id="exam-room-name"
            name="roomName"
            type="text"
            maxLength={60}
            value={draft.roomName}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, roomName: e.target.value }))
            }
            placeholder={t.roomNamePlaceholder}
            className="h-11 w-full min-w-0 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3.5 text-sm font-medium text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400"
          />
        </div>
      )}

      {/* Date + Start Time + End Time (container-aware responsive columns, zero native input clipping) */}
      <div className="grid grid-cols-1 gap-3 @[420px]:grid-cols-2 @[540px]:grid-cols-3">
        <div className="min-w-0 space-y-1.5 @[420px]:col-span-2 @[540px]:col-span-1">
          <label
            htmlFor="exam-date"
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            {t.examDateLabel}
          </label>
          <input
            id="exam-date"
            name="examDate"
            type="date"
            value={draft.dateStr}
            onChange={(e) =>
              setStartDateOrTime(e.target.value, draft.startTimeStr, null)
            }
            className="h-11 w-full min-w-0 max-w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 font-mono text-sm text-zinc-950 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-50 dark:focus:border-zinc-400"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <label
            htmlFor="exam-start-time"
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            {t.startTimeLabel}
          </label>
          <div className="flex min-w-0 items-center gap-1.5">
            <input
              id="exam-start-time"
              name="startTime"
              type="time"
              value={draft.startTimeStr}
              onChange={(e) =>
                setStartDateOrTime(draft.dateStr, e.target.value, null)
              }
              className="h-11 min-w-0 max-w-full flex-1 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 font-mono text-sm text-zinc-950 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-50 dark:focus:border-zinc-400"
            />
            <button
              type="button"
              data-testid="set-start-now-button"
              aria-label={t.setStartNowAria}
              title={t.setStartNowAria}
              onClick={() => {
                const nowMs = Date.now();
                setStartDateOrTime(
                  toDateInputValue(nowMs),
                  toTimeInputValue(nowMs),
                  nowMs,
                );
              }}
              className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-lg border border-emerald-200/90 bg-emerald-50/80 px-2.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            >
              <ClockIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{t.setStartNow}</span>
            </button>
          </div>
        </div>

        <div className="min-w-0 space-y-1.5">
          <label
            htmlFor="exam-end-time"
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            {t.endTimeLabel}
          </label>
          <input
            id="exam-end-time"
            name="endTime"
            type="time"
            value={draft.endTimeStr}
            onChange={(e) => setEndTime(e.target.value)}
            className="h-11 w-full min-w-0 max-w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 font-mono text-sm text-zinc-950 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-50 dark:focus:border-zinc-400"
          />
        </div>
      </div>

      {/* Synced Duration slider + 44px quick presets + numeric input */}
      <div className="min-w-0 space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="exam-duration-minutes"
            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            {t.durationMinLabel}
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id="exam-duration-minutes"
              name="durationMinutes"
              type="number"
              min={1}
              max={1440}
              step={1}
              value={draft.durationInput}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val >= 1) {
                  setDuration(val, e.target.value);
                } else {
                  setDraft((prev) => ({ ...prev, durationInput: e.target.value }));
                }
              }}
              className="h-11 w-20 rounded-lg border border-zinc-200 bg-white px-2.5 text-right font-mono text-sm font-semibold text-zinc-950 focus:border-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            />
            <span className="font-mono text-xs text-zinc-500">m</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 min-[320px]:grid-cols-4">
          {[60, 90, 120, 180].map((mins) => (
            <button
              key={mins}
              type="button"
              data-testid={`duration-preset-${mins}`}
              onClick={() => setDuration(mins)}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center rounded-lg border px-2 font-mono text-xs font-semibold transition-[background-color,border-color,color] duration-150 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                validDuration === mins
                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              }`}
            >
              {mins}m
            </button>
          ))}
        </div>

        <input
          type="range"
          aria-label={t.durationMinLabel}
          data-testid="duration-slider"
          min={30}
          max={300}
          step={5}
          value={Math.min(300, Math.max(30, validDuration))}
          onChange={(e) => setDuration(Number(e.target.value))}
          className="examq-slider w-full"
        />
      </div>

      {/* Live Timeline + No-Toilet Sliders */}
      <div className="min-w-0 space-y-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            {t.openWindowSummary}:{" "}
            <strong className="font-mono font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
              {openMinutes !== null ? `${openMinutes}m` : "—"}
            </strong>
          </span>
          <button
            type="button"
            data-testid="reset-blocks-button"
            onClick={() => {
              setFirstBand(FIRST_BLOCK_MINUTES);
              setLastBand(LAST_BLOCK_MINUTES);
            }}
            className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
          >
            {t.resetBlocksBtn}
          </button>
        </div>

        <ExamTimelineBar
          examConfig={previewConfig}
          effectiveNowMs={previewEval.effectiveNowMs}
          windowStatus={previewEval.windowStatus}
          showTicks
        />

        <div className="grid grid-cols-1 gap-4 pt-1 @[420px]:grid-cols-2">
          {/* No-Toilet Start Band */}
          <div className="min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="exam-first-block"
                className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                <span className="truncate">{t.noToiletStartLabel}</span>
              </label>
              <div className="flex shrink-0 items-center gap-1">
                <input
                  id="exam-first-block"
                  type="number"
                  min={0}
                  max={MAX_BLOCK_MINUTES}
                  step={1}
                  value={draft.firstBlockInput}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (e.target.value !== "" && Number.isFinite(val)) {
                      setFirstBand(val, e.target.value);
                    } else {
                      setDraft((prev) => ({ ...prev, firstBlockInput: e.target.value }));
                    }
                  }}
                  className="h-11 w-20 rounded-lg border border-zinc-200 bg-white px-2.5 text-right font-mono text-sm font-semibold text-zinc-950 focus:border-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                />
                <span className="font-mono text-xs text-zinc-500">m</span>
              </div>
            </div>
            <input
              type="range"
              aria-label={t.noToiletStartLabel}
              data-testid="first-block-slider"
              min={0}
              max={sliderMaxBand}
              step={5}
              value={Math.min(sliderMaxBand, firstValid ? parsedFirst : 0)}
              onChange={(e) => setFirstBand(Number(e.target.value))}
              className="examq-slider w-full"
            />
          </div>

          {/* No-Toilet End Band */}
          <div className="min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="exam-last-block"
                className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                <span className="truncate">{t.noToiletEndLabel}</span>
              </label>
              <div className="flex shrink-0 items-center gap-1">
                <input
                  id="exam-last-block"
                  type="number"
                  min={0}
                  max={MAX_BLOCK_MINUTES}
                  step={1}
                  value={draft.lastBlockInput}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (e.target.value !== "" && Number.isFinite(val)) {
                      setLastBand(val, e.target.value);
                    } else {
                      setDraft((prev) => ({ ...prev, lastBlockInput: e.target.value }));
                    }
                  }}
                  className="h-11 w-20 rounded-lg border border-zinc-200 bg-white px-2.5 text-right font-mono text-sm font-semibold text-zinc-950 focus:border-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                />
                <span className="font-mono text-xs text-zinc-500">m</span>
              </div>
            </div>
            <input
              type="range"
              aria-label={t.noToiletEndLabel}
              data-testid="last-block-slider"
              min={0}
              max={sliderMaxBand}
              step={5}
              value={Math.min(sliderMaxBand, lastValid ? parsedLast : 0)}
              onChange={(e) => setLastBand(Number(e.target.value))}
              className="examq-slider w-full"
            />
          </div>
        </div>
      </div>

      {showTestClock && (
        <div className="space-y-1.5">
          <label
            htmlFor="exam-clock-offset"
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            {t.offsetMinLabel}
          </label>
          <input
            id="exam-clock-offset"
            name="clockOffsetMinutes"
            type="number"
            step={1}
            value={draft.offsetMinutes}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, offsetMinutes: e.target.value }))
            }
            className="h-11 w-32 rounded-lg border border-zinc-200 bg-zinc-50 px-3 font-mono text-sm text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
          />
        </div>
      )}

      {showShortWarning && (
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
          <input
            type="checkbox"
            checked={confirmNoWindow}
            onChange={(e) => setConfirmNoWindow(e.target.checked)}
            className="h-4 w-4 shrink-0 rounded border-amber-400"
          />
          <span>{t.confirmOverrideOnlyLabel}</span>
        </label>
      )}

      {activeError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {activeError}
        </div>
      )}

      {statusMessage?.tone === "success" && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          {statusMessage.text}
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        aria-label={submitLabel}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
      >
        <span>{saving ? t.savingConfig : submitLabel}</span>
      </button>
    </form>
  );
}
