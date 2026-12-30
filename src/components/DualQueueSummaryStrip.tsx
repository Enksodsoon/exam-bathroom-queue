"use client";

import type { NextBySex, QueueEntry, Sex } from "@/lib/domain/types";
import { useAppPreferences } from "./AppPreferencesProvider";
import { FemaleIcon, MaleIcon } from "./Icons";

interface DualQueueSummaryStripProps {
  entries: QueueEntry[];
  nextBySex: NextBySex;
}

export function DualQueueSummaryStrip({
  entries,
  nextBySex,
}: DualQueueSummaryStripProps) {
  const { t } = useAppPreferences();

  const renderSlot = (sex: Sex) => {
    const scoped = entries.filter((e) => e.sex === sex);
    const inBathroom = scoped.find((e) => e.status === "in_bathroom") ?? null;
    const queued = scoped.filter((e) => e.status === "queued");
    const nextEntry =
      (nextBySex[sex]
        ? queued.find((e) => e.id === nextBySex[sex])
        : null) ?? queued[0] ?? null;
    const isMale = sex === "M";

    return (
      <a
        key={sex}
        href={`#queue-column-${sex}`}
        data-testid={`dual-summary-${sex}`}
        className={`group flex min-h-[60px] min-w-0 flex-col justify-between gap-2 rounded-2xl border bg-white px-3 py-2.5 shadow-2xs transition-[border-color,background-color,transform] duration-150 active:scale-[0.99] focus-visible:ring-2 focus-visible:outline-none dark:bg-slate-900 ${
          isMale
            ? "border-slate-200/90 hover:border-sky-300 focus-visible:ring-sky-500 dark:border-slate-800 dark:hover:border-sky-700"
            : "border-slate-200/90 hover:border-rose-300 focus-visible:ring-rose-500 dark:border-slate-800 dark:hover:border-rose-700"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                isMale
                  ? "bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300"
                  : "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
              }`}
            >
              {isMale ? (
                <MaleIcon className="h-3.5 w-3.5" />
              ) : (
                <FemaleIcon className="h-3.5 w-3.5" />
              )}
            </span>
            <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {isMale ? t.male : t.female}
            </span>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
            {queued.length} {t.waitingShort}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {inBathroom ? (
            <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-950 dark:bg-amber-950/70 dark:text-amber-200">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
              <span className="truncate">#{inBathroom.studentNumber}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
              {t.vacant}
            </span>
          )}

          {nextEntry && (
            <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              <span className="truncate">
                {t.nextUp}: #{nextEntry.studentNumber}
              </span>
            </span>
          )}
        </div>
      </a>
    );
  };

  return (
    <nav
      data-testid="dual-queue-summary"
      aria-label="Male and Female Live Summary"
      className="grid grid-cols-2 gap-2.5"
    >
      {renderSlot("M")}
      {renderSlot("F")}
    </nav>
  );
}
