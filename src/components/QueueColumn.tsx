"use client";

import { useMemo, useState } from "react";
import type { EntryAction, QueueEntry, Sex, WindowStatus } from "@/lib/domain/types";
import { formatClockHm } from "@/lib/client/format";
import { useAppPreferences } from "./AppPreferencesProvider";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckReturnIcon,
  CloseIcon,
  DoorEnterIcon,
  FemaleIcon,
  MaleIcon,
  PencilIcon,
  WarningIcon,
} from "./Icons";

interface QueueColumnProps {
  sex: Sex;
  entries: QueueEntry[];
  mode: "controller" | "staff";
  windowStatus: WindowStatus;
  nextEntryId: string | null;
  syncStale?: boolean;
  entryError?: { entryId: string; text: string } | null;
  busyEntryId?: string | null;
  busyEntryIds?: ReadonlySet<string>;
  onEntryAction?: (
    entryId: string,
    action: EntryAction,
    options?: { override?: boolean },
  ) => void;
  onEditEntry?: (
    entryId: string,
    patch: { studentNumber: string; sex: Sex },
  ) => Promise<void> | void;
  onReorder?: (entryId: string, direction: "up" | "down") => void;
}

export function QueueColumn({
  sex,
  entries,
  mode,
  windowStatus,
  nextEntryId,
  syncStale = false,
  entryError = null,
  busyEntryId = null,
  busyEntryIds,
  onEntryAction,
  onEditEntry,
  onReorder,
}: QueueColumnProps) {
  const { t } = useAppPreferences();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmGoEntryId, setConfirmGoEntryId] = useState<string | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editStudentNumber, setEditStudentNumber] = useState("");
  const [editSex, setEditSex] = useState<Sex>(sex);
  const [savingEdit, setSavingEdit] = useState(false);

  const isEntryBusy = (entryId: string): boolean =>
    Boolean(busyEntryIds?.has(entryId)) || busyEntryId === entryId;
  const sexLabel = sex === "M" ? t.male : t.female;
  const regionLabel = sex === "M" ? t.maleQueueAria : t.femaleQueueAria;
  const isAllowed = windowStatus === "ALLOWED";
  const isMale = sex === "M";

  const returnedCountByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      if (entry.status === "returned") {
        const key = entry.studentNumber.trim().toLowerCase();
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return map;
  }, [entries]);

  const scoped = entries.filter((entry) => entry.sex === sex);
  const inBathroom =
    scoped.find((entry) => entry.status === "in_bathroom") ?? null;
  const queued = scoped.filter((entry) => entry.status === "queued");
  const history = scoped
    .filter(
      (entry) => entry.status === "returned" || entry.status === "removed",
    )
    .slice()
    .reverse();

  const isLongQueue = queued.length > 8;

  const startEdit = (entry: QueueEntry) => {
    setConfirmGoEntryId(null);
    setEditingEntryId(entry.id);
    setEditStudentNumber(entry.studentNumber);
    setEditSex(entry.sex);
  };

  const cancelEdit = () => {
    setEditingEntryId(null);
    setSavingEdit(false);
  };

  const saveEdit = async (entryId: string) => {
    const trimmed = editStudentNumber.trim();
    if (!trimmed || !onEditEntry || syncStale) return;
    setSavingEdit(true);
    try {
      await onEditEntry(entryId, { studentNumber: trimmed, sex: editSex });
      setEditingEntryId(null);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleGoClick = (entryId: string) => {
    if (!onEntryAction || inBathroom || syncStale) return;
    if (isAllowed) {
      setConfirmGoEntryId(null);
      onEntryAction(entryId, "enter");
    } else {
      setEditingEntryId(null);
      setConfirmGoEntryId((prev) => (prev === entryId ? null : entryId));
    }
  };

  const getVisitBadge = (studentNumber: string) => {
    const prior =
      returnedCountByStudent.get(studentNumber.trim().toLowerCase()) ?? 0;
    if (prior < 1) return null;
    return (
      <span
        data-testid="repeat-visit-badge"
        title={`${t.repeatVisitTooltip}: ${prior}`}
        className="rounded-full bg-[#E7E4DC] px-2 py-0.5 font-mono text-[10px] font-bold text-[#181817] tabular-nums dark:bg-[#34332E] dark:text-[#F5F4F0]"
      >
        ×{prior + 1}
      </span>
    );
  };

  return (
    <section
      id={`queue-column-${sex}`}
      aria-label={regionLabel}
      data-testid={`queue-column-${sex}`}
      data-sex={sex}
      className="@container scroll-mt-4 flex min-w-0 flex-col gap-3.5 rounded-[26px] border border-[#E7E4DC] bg-white p-4 shadow-[0_2px_14px_rgba(24,24,22,0.03)] sm:p-5 dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:shadow-none"
    >
      {/* Column Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
              isMale
                ? "bg-[#E5EFF7] text-[#153A5B] dark:bg-[#162330] dark:text-[#9AC9F2]"
                : "bg-[#F3E6F2] text-[#561D50] dark:bg-[#2A1B2A] dark:text-[#EBB5E5]"
            }`}
          >
            {isMale ? (
              <MaleIcon className="h-4 w-4" />
            ) : (
              <FemaleIcon className="h-4 w-4" />
            )}
          </span>
          <h2 className="truncate text-base font-bold tracking-tight text-[#181817] dark:text-[#F5F4F0]">
            {sexLabel}
          </h2>
        </div>
        <span className="inline-flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-full bg-[#F4F3EF] px-2.5 font-mono text-xs font-bold text-[#181817] tabular-nums dark:bg-[#242320] dark:text-[#F5F4F0]">
          {queued.length}
        </span>
      </div>

      {/* Live Occupancy Tile */}
      <div
        data-testid={`occupancy-${sex}`}
        data-occupancy={inBathroom ? "occupied" : "vacant"}
        aria-label={`${sexLabel} Bathroom Occupancy`}
        className={`rounded-[20px] border px-3.5 py-3 transition-colors ${
          inBathroom
            ? "border-[#F0D3A8] bg-[#FCEAD0]/90 dark:border-[#4F3820] dark:bg-[#2C2014]"
            : "border-[#C7E3BC] bg-[#E2F2DB]/75 dark:border-[#2B4B34] dark:bg-[#19291E]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                inBathroom
                  ? "bg-[#E8641A]"
                  : "bg-[#2D7A47] dark:bg-[#6AC483]"
              }`}
            />
            {inBathroom ? (
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-lg font-bold break-words [overflow-wrap:anywhere] text-[#181817] tabular-nums dark:text-[#F5F4F0]">
                    #{inBathroom.studentNumber}
                  </span>
                  {getVisitBadge(inBathroom.studentNumber)}
                </div>
                <p className="truncate text-[11px] font-medium text-[#5C3108] dark:text-[#E5C399]">
                  {inBathroom.submittedBy}
                  {inBathroom.enteredAt !== null
                    ? ` · ${formatClockHm(inBathroom.enteredAt)}`
                    : ""}
                </p>
              </div>
            ) : (
              <span className="text-xs font-bold text-[#174024] dark:text-[#A9DFB4]">
                {t.vacant}
              </span>
            )}
          </div>

          {inBathroom && onEntryAction && (
            <button
              type="button"
              data-testid={`return-entry-${inBathroom.id}`}
              disabled={isEntryBusy(inBathroom.id) || syncStale}
              onClick={() => onEntryAction(inBathroom.id, "return")}
              aria-label={`${t.markReturnedAria} #${inBathroom.studentNumber}`}
              title={
                syncStale
                  ? t.staleActionError
                  : `${t.markReturnedAria} #${inBathroom.studentNumber}`
              }
              className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#2D7A47] px-4 text-xs font-semibold text-white shadow-[0_2px_8px_rgba(45,122,71,0.2)] transition-[background-color,transform] duration-150 hover:bg-[#236338] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#3A9457] dark:hover:bg-[#44A663]"
            >
              <CheckReturnIcon className="h-4 w-4 shrink-0" />
              <span>{t.backBtn}</span>
            </button>
          )}
        </div>

        {inBathroom && entryError?.entryId === inBathroom.id && (
          <p
            role="alert"
            data-testid={`entry-error-${inBathroom.id}`}
            className="mt-2.5 rounded-xl border border-[#F2C3C3] bg-[#FCE7E7] px-3 py-1.5 text-xs font-medium text-[#7A1C1C] dark:border-[#4F2528] dark:bg-[#2E1719] dark:text-[#F8B4B4]"
          >
            {entryError.text}
          </p>
        )}
      </div>

      {/* Waiting FIFO Queue */}
      {queued.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-[#DFDCD2] bg-[#FAF9F6] px-3 py-6 text-center text-xs font-medium text-[#7C7971] dark:border-[#302F2B] dark:bg-[#201F1C] dark:text-[#8E8B82]">
          {t.emptyQueue}
        </div>
      ) : (
        <ol
          tabIndex={isLongQueue ? 0 : undefined}
          aria-label={isLongQueue ? `${regionLabel} (${queued.length})` : undefined}
          className={`space-y-2.5 ${
            isLongQueue
              ? "max-h-[460px] overflow-y-auto pr-1 focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none"
              : ""
          }`}
        >
          {queued.map((entry, idx) => {
            const isNext = nextEntryId === entry.id || idx === 0;
            const isBusy = isEntryBusy(entry.id);
            const isEditing = editingEntryId === entry.id;
            const isConfirmingGo = confirmGoEntryId === entry.id && !inBathroom;
            const rowError =
              entryError?.entryId === entry.id ? entryError.text : null;
            const goDisabled = isBusy || Boolean(inBathroom) || syncStale;

            return (
              <li
                key={entry.id}
                data-entry-id={entry.id}
                data-student-number={entry.studentNumber}
                className={`min-w-0 rounded-[18px] border px-3.5 py-3 transition-colors ${
                  isNext
                    ? "border-[#C7E3BC] bg-[#E2F2DB]/55 dark:border-[#2B4B34] dark:bg-[#19291E]/85"
                    : "border-transparent bg-[#F4F3EF] dark:border-[#2C2B27] dark:bg-[#242320]"
                }`}
              >
                {isEditing ? (
                  <form
                    data-testid={`edit-entry-form-${entry.id}`}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveEdit(entry.id);
                    }}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <input
                      type="text"
                      maxLength={32}
                      autoFocus
                      aria-label={t.studentNumberAria}
                      value={editStudentNumber}
                      onChange={(e) => setEditStudentNumber(e.target.value)}
                      className="h-11 min-w-[90px] flex-1 rounded-full border border-[#D4D0C6] bg-white px-3.5 font-mono text-sm font-semibold text-[#181817] focus:border-[#181817] focus:outline-none dark:border-[#3D3C36] dark:bg-[#1A1A18] dark:text-[#F5F4F0]"
                    />
                    <div className="inline-flex rounded-full border border-[#E7E4DC] bg-white p-0.5 dark:border-[#34332E] dark:bg-[#1A1A18]">
                      <button
                        type="button"
                        aria-pressed={editSex === "M"}
                        aria-label={t.male}
                        onClick={() => setEditSex("M")}
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                          editSex === "M"
                            ? "bg-[#153A5B] text-white"
                            : "text-[#66645E] hover:text-[#181817] dark:text-[#A3A097]"
                        }`}
                      >
                        <MaleIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-pressed={editSex === "F"}
                        aria-label={t.female}
                        onClick={() => setEditSex("F")}
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                          editSex === "F"
                            ? "bg-[#6E2566] text-white"
                            : "text-[#66645E] hover:text-[#181817] dark:text-[#A3A097]"
                        }`}
                      >
                        <FemaleIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={savingEdit || syncStale || !editStudentNumber.trim()}
                      aria-label={t.save}
                      title={t.save}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#2D7A47] text-white hover:bg-[#236338] disabled:opacity-40"
                    >
                      <CheckReturnIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      aria-label={t.cancel}
                      title={t.cancel}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E7E4DC] bg-white text-[#5E5C56] hover:bg-[#F4F3EF] dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#CBC8BF]"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-col gap-2.5 @[430px]:flex-row @[430px]:items-center @[430px]:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white font-mono text-[11px] font-bold text-[#66645E] tabular-nums dark:bg-[#1A1A18] dark:text-[#A3A097]">
                          {idx + 1}
                        </span>
                        <span className="font-mono text-sm font-bold break-words [overflow-wrap:anywhere] text-[#181817] tabular-nums dark:text-[#F5F4F0]">
                          #{entry.studentNumber}
                        </span>
                        {getVisitBadge(entry.studentNumber)}
                        {isNext && (
                          <span className="rounded-full bg-[#C94D0C] px-2 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
                            {t.nextUp}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 pl-7.5 truncate text-[11px] font-medium text-[#66645E] dark:text-[#A3A097]">
                        {entry.submittedBy} · {formatClockHm(entry.createdAt)}
                      </p>
                    </div>

                    {/* Action Row: Pill Go + Circular Edit/Reorder/Cancel */}
                    <div className="flex flex-wrap items-center gap-1.5 @[430px]:shrink-0 @[430px]:justify-end">
                      {onEntryAction && (
                        <button
                          type="button"
                          data-testid={`go-entry-${entry.id}`}
                          disabled={goDisabled}
                          onClick={() => handleGoClick(entry.id)}
                          aria-label={`${t.enterBathroomAria} #${entry.studentNumber}`}
                          title={
                            syncStale
                              ? t.staleActionError
                              : inBathroom
                                ? t.occupiedTooltip
                                : `${t.goBtn} #${entry.studentNumber}`
                          }
                          className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 ${
                            isNext
                              ? "bg-[#181817] px-4 text-xs font-semibold text-white hover:bg-[#30302E] dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
                              : "border border-[#E2DFD7] bg-white px-3.5 text-xs font-semibold text-[#181817] hover:bg-[#EAE7DF] dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#302F2B]"
                          }`}
                        >
                          <DoorEnterIcon className="h-4 w-4 shrink-0" />
                          <span className={isNext ? "inline" : "hidden sm:inline"}>
                            {t.goBtn}
                          </span>
                        </button>
                      )}

                      {onEditEntry && (
                        <button
                          type="button"
                          data-testid={`edit-entry-${entry.id}`}
                          disabled={isBusy || syncStale}
                          onClick={() => startEdit(entry)}
                          aria-label={`${t.editEntryAria} #${entry.studentNumber}`}
                          title={t.editEntryAria}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E2DFD7] bg-white text-[#4E4C46] transition-[background-color,color,transform] duration-150 hover:bg-[#EAE7DF] hover:text-[#181817] active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#CBC8BF] dark:hover:bg-[#302F2B]"
                        >
                          <PencilIcon className="h-3.5 w-3.5" />
                        </button>
                      )}

                      {mode === "controller" && onReorder && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy || syncStale || idx === 0}
                            onClick={() => onReorder(entry.id, "up")}
                            aria-label={`${t.moveUpAria} #${entry.studentNumber}`}
                            title={t.moveUpAria}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E2DFD7] bg-white text-[#4E4C46] transition-[background-color,transform] duration-150 hover:bg-[#EAE7DF] hover:text-[#181817] active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-30 dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#CBC8BF] dark:hover:bg-[#302F2B]"
                          >
                            <ArrowUpIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              isBusy || syncStale || idx === queued.length - 1
                            }
                            onClick={() => onReorder(entry.id, "down")}
                            aria-label={`${t.moveDownAria} #${entry.studentNumber}`}
                            title={t.moveDownAria}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E2DFD7] bg-white text-[#4E4C46] transition-[background-color,transform] duration-150 hover:bg-[#EAE7DF] hover:text-[#181817] active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-30 dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#CBC8BF] dark:hover:bg-[#302F2B]"
                          >
                            <ArrowDownIcon className="h-4 w-4" />
                          </button>
                        </>
                      )}

                      {onEntryAction && (
                        <>
                          <span
                            aria-hidden="true"
                            className="mx-0.5 hidden h-5 w-px bg-[#DFDCD2] @[320px]:inline-block dark:bg-[#34332E]"
                          />
                          <button
                            type="button"
                            data-testid={`cancel-entry-${entry.id}`}
                            disabled={isBusy || syncStale}
                            onClick={() => onEntryAction(entry.id, "remove")}
                            aria-label={`${t.cancelEntryAria} #${entry.studentNumber}`}
                            title={t.cancelEntryAria}
                            className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E2DFD7] bg-white text-[#66645E] transition-[background-color,color,transform] duration-150 hover:border-[#F2C3C3] hover:bg-[#FCE7E7] hover:text-[#991B1B] active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#B91C1C] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 @[430px]:ml-0 dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#A3A097] dark:hover:border-[#4F2528] dark:hover:bg-[#2E1719] dark:hover:text-[#F8B4B4]"
                          >
                            <CloseIcon className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {rowError && (
                  <p
                    role="alert"
                    data-testid={`entry-error-${entry.id}`}
                    className="mt-2.5 rounded-xl border border-[#F2C3C3] bg-[#FCE7E7] px-3 py-1.5 text-xs font-medium text-[#7A1C1C] dark:border-[#4F2528] dark:bg-[#2E1719] dark:text-[#F8B4B4]"
                  >
                    {rowError}
                  </p>
                )}

                {/* Confirm Go outside bathroom window */}
                {isConfirmingGo && onEntryAction && (
                  <div
                    role="alertdialog"
                    aria-label={t.confirmGoTitle}
                    data-testid={`confirm-go-prompt-${entry.id}`}
                    className="mt-2.5 flex flex-col gap-2.5 rounded-[16px] border border-[#F0D3A8] bg-[#FCEAD0] px-3.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between dark:border-[#4F3820] dark:bg-[#2C2014]"
                  >
                    <div className="flex min-w-0 items-center gap-2 text-[#5C3108] dark:text-[#F8C88A]">
                      <WarningIcon className="h-4 w-4 shrink-0 text-[#C94D0C] dark:text-[#F2823E]" />
                      <span className="font-semibold">
                        {t.confirmGoTitle} — {t.confirmGoBody}
                      </span>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmGoEntryId(null)}
                        className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-full border border-[#E7C696] bg-white px-4 text-xs font-semibold text-[#181817] hover:bg-[#F4F3EF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#4F3820] dark:bg-[#1A1A18] dark:text-[#F5F4F0]"
                      >
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        data-testid={`confirm-go-button-${entry.id}`}
                        disabled={goDisabled}
                        onClick={() => {
                          setConfirmGoEntryId(null);
                          onEntryAction(entry.id, "enter", { override: true });
                        }}
                        className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-full bg-[#C94D0C] px-4 text-xs font-semibold text-white hover:bg-[#B24209] focus-visible:ring-2 focus-visible:ring-[#181817] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {t.confirmGoBtn}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {/* Collapsible History */}
      {history.length > 0 && (
        <div className="border-t border-[#ECE9E2] pt-2.5 dark:border-[#2C2B27]">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            aria-expanded={historyOpen}
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#66645E] transition-colors hover:bg-[#F4F3EF] hover:text-[#181817] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:text-[#A3A097] dark:hover:bg-[#242320] dark:hover:text-[#F5F4F0]"
          >
            <span>
              {t.historyLabel} ({history.length})
            </span>
            <span aria-hidden="true" className="font-mono">
              {historyOpen ? "−" : "+"}
            </span>
          </button>
          {historyOpen && (
            <div
              tabIndex={history.length > 5 ? 0 : undefined}
              className="mt-2 max-h-44 space-y-1.5 overflow-y-auto pr-1 focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none"
            >
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-full bg-[#F4F3EF] px-3.5 py-2 text-xs text-[#5E5C56] dark:bg-[#242320] dark:text-[#CBC8BF]"
                >
                  <span className="truncate font-mono font-bold text-[#181817] tabular-nums dark:text-[#F5F4F0]">
                    #{entry.studentNumber}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      entry.status === "returned"
                        ? "bg-[#E2F2DB] text-[#174024] dark:bg-[#19291E] dark:text-[#A9DFB4]"
                        : "bg-[#E7E4DC] text-[#5E5C56] dark:bg-[#34332E] dark:text-[#CBC8BF]"
                    }`}
                  >
                    {entry.status === "returned"
                      ? t.returnedStatus
                      : t.removedStatus}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
