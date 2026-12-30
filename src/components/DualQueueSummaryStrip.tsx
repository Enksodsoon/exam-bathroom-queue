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
      (nextBySex[sex] ? queued.find((e) => e.id === nextBySex[sex]) : null) ??
      queued[0] ??
      null;
    const isMale = sex === "M";

    return (
      <a
        key={sex}
        href={`#queue-column-${sex}`}
        data-testid={`dual-summary-${sex}`}
        className="flex min-h-[52px] min-w-0 items-center justify-between gap-2 rounded-xl border border-zinc-200/90 bg-white px-3 py-2 transition-[border-color,background-color] duration-150 hover:border-zinc-300 hover:bg-zinc-50/70 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:hover:border-zinc-700"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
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
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  inBathroom ? "bg-amber-500" : "bg-emerald-500"
                }`}
              />
              <span className="truncate font-mono text-xs font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
                {inBathroom ? `#${inBathroom.studentNumber}` : t.vacant}
              </span>
            </div>
            {nextEntry && (
              <p className="truncate font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                {t.nextUp} #{nextEntry.studentNumber}
              </p>
            )}
          </div>
        </div>

        <span className="shrink-0 rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-700 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
          {queued.length}
        </span>
      </a>
    );
  };

  return (
    <nav
      data-testid="dual-queue-summary"
      aria-label="Male and Female Live Summary"
      className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 min-[360px]:gap-2.5"
    >
      {renderSlot("M")}
      {renderSlot("F")}
    </nav>
  );
}
