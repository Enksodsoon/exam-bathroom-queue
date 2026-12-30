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

  // Count prior completed ("returned") trips per normalized student number across the session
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
        className="rounded bg-zinc-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 tabular-nums dark:bg-zinc-700 dark:text-zinc-200"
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
      className="@container scroll-mt-4 flex min-w-0 flex-col gap-3 rounded-xl border border-zinc-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-4 dark:border-zinc-800 dark:bg-[#161922]"
    >
      {/* Column Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              sex === "M"
                ? "bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300"
                : "bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
            }`}
          >
            {sex === "M" ? (
              <MaleIcon className="h-4 w-4" />
            ) : (
              <FemaleIcon className="h-4 w-4" />
            )}
          </span>
          <h2 className="truncate text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {sexLabel}
          </h2>
        </div>
        <span className="shrink-0 rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-700 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
          {queued.length}
        </span>
      </div>

      {/* Live Occupancy Slot */}
      <div
        data-testid={`occupancy-${sex}`}
        data-occupancy={inBathroom ? "occupied" : "vacant"}
        aria-label={`${sexLabel} Bathroom Occupancy`}
        className={`rounded-lg border px-3 py-2.5 transition-colors ${
          inBathroom
            ? "border-amber-300/90 bg-amber-50/75 dark:border-amber-700/60 dark:bg-amber-950/35"
            : "border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/25"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                inBathroom
                  ? "bg-amber-500"
                  : "bg-emerald-600 dark:bg-emerald-400"
              }`}
            />
            {inBathroom ? (
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-base font-bold break-words [overflow-wrap:anywhere] text-zinc-950 tabular-nums dark:text-zinc-50">
                    #{inBathroom.studentNumber}
                  </span>
                  {getVisitBadge(inBathroom.studentNumber)}
                </div>
                <p className="truncate text-[11px] text-zinc-600 dark:text-zinc-400">
                  {inBathroom.submittedBy}
                  {inBathroom.enteredAt !== null
                    ? ` · ${formatClockHm(inBathroom.enteredAt)}`
                    : ""}
                </p>
              </div>
            ) : (
              <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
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
              className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-emerald-800 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 dark:bg-emerald-600 dark:hover:bg-emerald-500"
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
            className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {entryError.text}
          </p>
        )}
      </div>

      {/* Waiting FIFO Queue */}
      {queued.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-200 px-3 py-5 text-center text-xs font-medium text-zinc-400 dark:border-zinc-800 dark:text-zinc-500">
          {t.emptyQueue}
        </div>
      ) : (
        <ol
          tabIndex={isLongQueue ? 0 : undefined}
          aria-label={isLongQueue ? `${regionLabel} (${queued.length})` : undefined}
          className={`space-y-2 ${
            isLongQueue
              ? "max-h-[440px] overflow-y-auto pr-1 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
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
                className={`min-w-0 rounded-lg border px-3 py-2.5 transition-colors ${
                  isNext
                    ? "border-emerald-300/90 bg-emerald-50/45 dark:border-emerald-800/80 dark:bg-emerald-950/30"
                    : "border-zinc-200/80 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-900/45"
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
                      className="h-11 min-w-[90px] flex-1 rounded-lg border border-zinc-300 bg-white px-2.5 font-mono text-sm font-semibold text-zinc-950 focus:border-zinc-900 focus:outline-none dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-50"
                    />
                    <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-900">
                      <button
                        type="button"
                        aria-pressed={editSex === "M"}
                        aria-label={t.male}
                        onClick={() => setEditSex("M")}
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-md transition-colors ${
                          editSex === "M"
                            ? "bg-sky-600 text-white"
                            : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
                        }`}
                      >
                        <MaleIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-pressed={editSex === "F"}
                        aria-label={t.female}
                        onClick={() => setEditSex("F")}
                        className={`inline-flex h-11 w-11 items-center justify-center rounded-md transition-colors ${
                          editSex === "F"
                            ? "bg-rose-600 text-white"
                            : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400"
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
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40"
                    >
                      <CheckReturnIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      aria-label={t.cancel}
                      title={t.cancel}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-col gap-2.5 @[430px]:flex-row @[430px]:items-center @[430px]:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-medium text-zinc-400 tabular-nums dark:text-zinc-500">
                          {idx + 1}
                        </span>
                        <span className="font-mono text-sm font-bold break-words [overflow-wrap:anywhere] text-zinc-950 tabular-nums dark:text-zinc-50">
                          #{entry.studentNumber}
                        </span>
                        {getVisitBadge(entry.studentNumber)}
                        {isNext && (
                          <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase dark:bg-emerald-600">
                            {t.nextUp}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {entry.submittedBy} · {formatClockHm(entry.createdAt)}
                      </p>
                    </div>

                    {/* Action Row: Primary Go separated from Edit/Reorder and destructive Cancel */}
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
                          className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 ${
                            isNext
                              ? "bg-zinc-950 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                              : "border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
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
                          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-[background-color,color,transform] duration-150 hover:bg-zinc-100 hover:text-zinc-950 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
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
                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-[background-color,transform] duration-150 hover:bg-zinc-100 hover:text-zinc-950 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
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
                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-[background-color,transform] duration-150 hover:bg-zinc-100 hover:text-zinc-950 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-30 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                          >
                            <ArrowDownIcon className="h-4 w-4" />
                          </button>
                        </>
                      )}

                      {onEntryAction && (
                        <>
                          <span
                            aria-hidden="true"
                            className="mx-0.5 hidden h-5 w-px bg-zinc-200 @[320px]:inline-block dark:bg-zinc-700"
                          />
                          <button
                            type="button"
                            data-testid={`cancel-entry-${entry.id}`}
                            disabled={isBusy || syncStale}
                            onClick={() => onEntryAction(entry.id, "remove")}
                            aria-label={`${t.cancelEntryAria} #${entry.studentNumber}`}
                            title={t.cancelEntryAria}
                            className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 transition-[background-color,color,transform] duration-150 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 @[430px]:ml-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:border-rose-800 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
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
                    className="mt-2 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
                  >
                    {rowError}
                  </p>
                )}

                {/* Confirm Go outside bathroom window (for ANY user: member or controller) */}
                {isConfirmingGo && onEntryAction && (
                  <div
                    role="alertdialog"
                    aria-label={t.confirmGoTitle}
                    data-testid={`confirm-go-prompt-${entry.id}`}
                    className="mt-2.5 flex flex-col gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between dark:border-amber-700/80 dark:bg-amber-950/60"
                  >
                    <div className="flex min-w-0 items-center gap-2 text-amber-950 dark:text-amber-100">
                      <WarningIcon className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span className="font-medium">
                        {t.confirmGoTitle} — {t.confirmGoBody}
                      </span>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmGoEntryId(null)}
                        className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-lg border border-amber-300 bg-white px-3.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none dark:border-amber-800 dark:bg-zinc-900 dark:text-zinc-200"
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
                        className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-lg bg-amber-700 px-4 text-xs font-semibold text-white hover:bg-amber-800 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 dark:bg-amber-600 dark:hover:bg-amber-500"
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
        <div className="border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            aria-expanded={historyOpen}
            className="inline-flex h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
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
              className="mt-1.5 max-h-44 space-y-1 overflow-y-auto pr-1 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
            >
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-300"
                >
                  <span className="truncate font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                    #{entry.studentNumber}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      entry.status === "returned"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                        : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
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
