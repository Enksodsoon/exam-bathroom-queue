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
        className={`flex min-h-[56px] min-w-0 items-center justify-between gap-1.5 rounded-[20px] border px-2.5 py-2 transition-[border-color,background-color,transform] duration-150 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none sm:min-h-[60px] sm:gap-2.5 sm:px-3.5 sm:py-2.5 ${
          isMale
            ? "border-[#D2E3F2] bg-[#E5EFF7]/80 hover:bg-[#DCEAF5] dark:border-[#24394E] dark:bg-[#162330] dark:hover:bg-[#1B2B3B]"
            : "border-[#E6D0E5] bg-[#F3E6F2]/80 hover:bg-[#EDDCEE] dark:border-[#422A41] dark:bg-[#2A1B2A] dark:hover:bg-[#332133]"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1px_3px_rgba(24,24,22,0.06)] sm:h-9 sm:w-9 ${
              isMale
                ? "text-[#153A5B] dark:bg-[#203347] dark:text-[#9AC9F2]"
                : "text-[#561D50] dark:bg-[#3B263B] dark:text-[#EBB5E5]"
            }`}
          >
            {isMale ? (
              <MaleIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            ) : (
              <FemaleIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  inBathroom
                    ? "bg-[#E8641A]"
                    : "bg-[#2D7A47] dark:bg-[#6AC483]"
                }`}
              />
              <span className="truncate font-mono text-xs font-bold text-[#181817] tabular-nums sm:text-sm dark:text-[#F5F4F0]">
                {inBathroom ? `#${inBathroom.studentNumber}` : t.vacant}
              </span>
            </div>
            {nextEntry && (
              <p className="truncate font-mono text-[11px] font-medium text-[#56544E] tabular-nums dark:text-[#B5B2A9]">
                {t.nextUp} #{nextEntry.studentNumber}
              </p>
            )}
          </div>
        </div>

        <span className="inline-flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-full bg-white px-2 font-mono text-xs font-bold text-[#181817] tabular-nums shadow-[0_1px_2px_rgba(24,24,22,0.05)] sm:h-8 sm:min-w-[32px] sm:px-2.5 dark:bg-[#1A1A18] dark:text-[#F5F4F0]">
          {queued.length}
        </span>
      </a>
    );
  };

  return (
    <nav
      data-testid="dual-queue-summary"
      aria-label="Male and Female Live Summary"
      className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2"
    >
      {renderSlot("M")}
      {renderSlot("F")}
    </nav>
  );
}
