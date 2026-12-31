"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { EntryAction, SessionSnapshot, Sex } from "@/lib/domain/types";
import {
  ApiClientError,
  acknowledgeAlert,
  applyEntryAction,
  deleteSession,
  downloadSessionExport,
  editEntry,
  postUndo,
  submitEntry,
} from "@/lib/client/api";
import {
  clearControllerKey,
  clearStaffIdentity,
  removeRecentSession,
  type StoredStaffIdentity,
} from "@/lib/client/storage";
import {
  describeWindowStatus,
  displayRoomTitle,
  formatRoomCode,
  formatTimeOnly,
  windowBadgeClasses,
} from "@/lib/client/format";
import type { UseNextStudentAlertResult } from "@/lib/client/useNextStudentAlert";
import { usePushNotifications } from "@/lib/client/usePushNotifications";
import { AlertBanner } from "./AlertBanner";
import { useAppPreferences } from "./AppPreferencesProvider";
import { DualQueueSummaryStrip } from "./DualQueueSummaryStrip";
import { ExamTimelineBar } from "./ExamTimelineBar";
import {
  ArrowLeftIcon,
  CheckReturnIcon,
  CloseIcon,
  DownloadIcon,
  FemaleIcon,
  MaleIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
  UndoIcon,
} from "./Icons";
import { IosInstallTip, NotificationMenu } from "./NotificationMenu";
import { QueueColumn } from "./QueueColumn";
import { ThemeLangToggle } from "./ThemeLangToggle";

interface StaffViewProps {
  sessionId: string;
  staffIdentity: StoredStaffIdentity;
  snapshot: SessionSnapshot | null;
  syncError: string | null;
  syncStale?: boolean;
  lastSyncedAtMs: number | null;
  lastSyncedAgeSeconds?: number | null;
  alert: UseNextStudentAlertResult;
  onMutationSnapshot: (snapshot: SessionSnapshot) => void;
  onRenameProctor: (newName: string) => Promise<void>;
}

const MAX_STUDENT_NUM_LEN = 32;

export function StaffView({
  sessionId,
  staffIdentity,
  snapshot,
  syncError,
  syncStale = false,
  lastSyncedAtMs,
  lastSyncedAgeSeconds = null,
  alert,
  onMutationSnapshot,
  onRenameProctor,
}: StaffViewProps) {
  const { locale, t } = useAppPreferences();
  const router = useRouter();
  const [sex, setSex] = useState<Sex>("M");
  const [studentNumber, setStudentNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [busyEntryIds, setBusyEntryIds] = useState<Set<string>>(() => new Set());
  const busyEntryIdsRef = useRef<Set<string>>(new Set());

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(staffIdentity.label);
  const [savingName, setSavingName] = useState(false);

  const [exportingFormat, setExportingFormat] = useState<"xlsx" | "csv" | null>(
    null,
  );
  const [exportError, setExportError] = useState<string | null>(null);
  const [confirmingDeleteRoom, setConfirmingDeleteRoom] = useState(false);
  const [deleteCodeInput, setDeleteCodeInput] = useState("");
  const [deletingRoom, setDeletingRoom] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [submitMessageState, setSubmitMessageState] = useState<{
    clearedSeq: number;
    tone: "error" | "success" | "notice";
    text: string;
  } | null>(null);
  const [entryErrorState, setEntryErrorState] = useState<{
    clearedSeq: number;
    entryId: string;
    text: string;
  } | null>(null);

  const push = usePushNotifications(
    sessionId,
    { staffToken: staffIdentity.staffToken },
    locale,
  );

  if (!snapshot) {
    return (
      <div className="mx-auto max-w-sm py-12">
        <div className="rounded-[24px] border border-[#E7E4DC] bg-white p-6 text-center text-sm text-[#66645E] shadow-[0_2px_14px_rgba(24,24,22,0.04)] dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#B5B2A9]">
          <p className="text-xs font-medium">{t.loading}…</p>
          {syncError && (
            <div
              role="alert"
              data-testid="initial-sync-error"
              className="mt-3 rounded-2xl border border-[#F0D3A8] bg-[#FCEAD0] px-3 py-2 text-xs text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
            >
              {t.reconnecting}
            </div>
          )}
        </div>
      </div>
    );
  }

  const currentClearedSeq = snapshot.clearedSeq;
  const submitMessage =
    submitMessageState && submitMessageState.clearedSeq === currentClearedSeq
      ? submitMessageState
      : null;
  const entryError =
    entryErrorState && entryErrorState.clearedSeq === currentClearedSeq
      ? { entryId: entryErrorState.entryId, text: entryErrorState.text }
      : null;

  const formatEntryError = (err: unknown): string => {
    if (err instanceof ApiClientError) {
      if (err.code === "BATHROOM_OCCUPIED") return t.occupiedError;
      if (err.code === "TIMEOUT") return t.staleActionError;
      return err.message;
    }
    return t.actionFailedError;
  };

  const code = (snapshot.roomCode || snapshot.id).toUpperCase();
  const roomTitle = displayRoomTitle(snapshot.roomName, code, locale);
  const windowMeta = describeWindowStatus(
    snapshot.windowStatus,
    snapshot.examConfig,
    locale,
  );
  const isAllowed = snapshot.windowStatus === "ALLOWED";

  const handleExport = async (format: "xlsx" | "csv") => {
    if (exportingFormat || !staffIdentity.staffToken) return;
    setExportingFormat(format);
    setExportError(null);
    try {
      await downloadSessionExport(
        sessionId,
        { staffToken: staffIdentity.staffToken },
        { format, locale },
      );
    } catch (err) {
      setExportError(
        err instanceof ApiClientError ? err.message : t.exportFailedError,
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDeleteRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (deletingRoom) return;
    const normalizedInput = deleteCodeInput.replace(/[\s·-]+/g, "").toUpperCase();
    if (normalizedInput !== code) {
      setDeleteError(t.deleteRoomMismatch);
      return;
    }
    setDeletingRoom(true);
    setDeleteError(null);
    try {
      await deleteSession(sessionId, {
        confirmRoomCode: normalizedInput,
        staffToken: staffIdentity.staffToken,
      });
      clearControllerKey(sessionId);
      clearStaffIdentity(sessionId);
      removeRecentSession(sessionId);
      router.push("/");
    } catch (err) {
      setDeleteError(
        err instanceof ApiClientError ? err.message : t.deleteRoomFailed,
      );
      setDeletingRoom(false);
    }
  };

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed || savingName) return;
    setSavingName(true);
    try {
      await onRenameProctor(trimmed);
      setEditingName(false);
    } catch (err) {
      setSubmitMessageState({
        clearedSeq: currentClearedSeq,
        tone: "error",
        text: err instanceof ApiClientError ? err.message : t.failedJoinError,
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || syncStale) return;
    const trimmed = studentNumber.trim();
    if (!trimmed) {
      setSubmitMessageState({
        clearedSeq: currentClearedSeq,
        tone: "error",
        text: t.enterStudentError,
      });
      return;
    }
    if (trimmed.length > MAX_STUDENT_NUM_LEN) {
      setSubmitMessageState({
        clearedSeq: currentClearedSeq,
        tone: "error",
        text: t.maxCharsError,
      });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitMessageState(null);
    void push.autoEnablePush();

    try {
      const res = await submitEntry(
        sessionId,
        {
          sex,
          studentNumber: trimmed,
          staffId: staffIdentity.staffId,
          submittedBy: staffIdentity.label,
        },
        staffIdentity.staffToken
          ? { staffToken: staffIdentity.staffToken }
          : undefined,
      );
      onMutationSnapshot(res.snapshot);
      setStudentNumber("");
      if (res.outsideWindow || res.snapshot.windowStatus !== "ALLOWED") {
        setSubmitMessageState({
          clearedSeq: res.snapshot.clearedSeq,
          tone: "notice",
          text: `#${res.entry.studentNumber} · ${t.preRegisteredNotice}`,
        });
      } else {
        setSubmitMessageState({
          clearedSeq: res.snapshot.clearedSeq,
          tone: "success",
          text: `${sex === "M" ? "♂" : "♀"} #${res.entry.studentNumber} ${t.addedStatus}`,
        });
      }
    } catch (err) {
      setSubmitMessageState({
        clearedSeq: currentClearedSeq,
        tone: "error",
        text: err instanceof ApiClientError ? err.message : t.failedSubmitError,
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleEntryAction = async (
    entryId: string,
    action: EntryAction,
    options?: { override?: boolean },
  ) => {
    if (
      !staffIdentity.staffToken ||
      busyEntryIdsRef.current.has(entryId) ||
      syncStale
    ) {
      return;
    }
    busyEntryIdsRef.current.add(entryId);
    setBusyEntryIds(new Set(busyEntryIdsRef.current));
    setSubmitMessageState(null);
    setEntryErrorState(null);
    void push.autoEnablePush();
    try {
      const res = await applyEntryAction(
        sessionId,
        { staffToken: staffIdentity.staffToken },
        entryId,
        action,
        options,
      );
      onMutationSnapshot(res.snapshot);
    } catch (err) {
      const msg = formatEntryError(err);
      setEntryErrorState({
        clearedSeq: snapshot.clearedSeq,
        entryId,
        text: msg,
      });
      setSubmitMessageState({
        clearedSeq: snapshot.clearedSeq,
        tone: "error",
        text: msg,
      });
    } finally {
      busyEntryIdsRef.current.delete(entryId);
      setBusyEntryIds(new Set(busyEntryIdsRef.current));
    }
  };

  const handleEditEntry = async (
    entryId: string,
    patch: { studentNumber: string; sex: Sex },
  ) => {
    if (!staffIdentity.staffToken || syncStale) return;
    setSubmitMessageState(null);
    setEntryErrorState(null);
    void push.autoEnablePush();
    try {
      const res = await editEntry(
        sessionId,
        { staffToken: staffIdentity.staffToken },
        entryId,
        patch,
      );
      onMutationSnapshot(res.snapshot);
    } catch (err) {
      const msg = formatEntryError(err);
      setEntryErrorState({
        clearedSeq: snapshot.clearedSeq,
        entryId,
        text: msg,
      });
      setSubmitMessageState({
        clearedSeq: snapshot.clearedSeq,
        tone: "error",
        text: msg,
      });
    }
  };

  const staffActorKey = `staff:${staffIdentity.staffId}`;
  const hasStaffUndo = Boolean(
    snapshot.undoStack?.some((u) => u.actorKey === staffActorKey),
  );

  const handleUndo = async () => {
    if (!staffIdentity.staffToken) return;
    setSubmitMessageState(null);
    try {
      const res = await postUndo(sessionId, {
        staffToken: staffIdentity.staffToken,
      });
      onMutationSnapshot(res.snapshot);
    } catch (err) {
      setSubmitMessageState({
        clearedSeq: snapshot.clearedSeq,
        tone: "error",
        text: err instanceof ApiClientError ? err.message : "Failed to undo.",
      });
    }
  };

  return (
    <div className="min-w-0 space-y-3.5">
      {/* Staff Header */}
      <header className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Link
            href="/"
            aria-label={t.homeAria}
            title={t.homeAria}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E7E4DC] bg-white text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-colors hover:bg-[#F4F3EF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
          >
            <ArrowLeftIcon className="h-4 w-4" />
          </Link>
          <h1
            data-testid="room-title-heading"
            className="min-w-0 flex-1 truncate text-base font-bold tracking-tight text-[#181817] sm:text-lg dark:text-[#F5F4F0]"
          >
            {roomTitle}
          </h1>
          <span
            data-testid="header-room-code"
            className="shrink-0 rounded-full border border-[#E7E4DC] bg-white px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#181817] tabular-nums dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#E5E3DC]"
          >
            {formatRoomCode(code)}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 md:shrink-0 md:justify-end">
          <div className="flex min-w-0 items-center gap-1.5">
            {hasStaffUndo && (
              <button
                type="button"
                data-testid="undo-button"
                onClick={() => void handleUndo()}
                aria-label={t.undoAria}
                title={t.undoAria}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E7E4DC] bg-white text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-[background-color,transform] duration-150 hover:bg-[#F4F3EF] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
              >
                <UndoIcon className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              data-testid="edit-proctor-name-button"
              onClick={() => {
                setNameDraft(staffIdentity.label);
                setEditingName((prev) => !prev);
              }}
              aria-expanded={editingName}
              aria-label={t.editNameAria}
              title={`${t.editNameAria} (${staffIdentity.label})`}
              className="inline-flex h-11 max-w-[145px] items-center gap-1.5 rounded-full border border-[#E7E4DC] bg-white px-3.5 text-xs font-semibold text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-colors hover:bg-[#F4F3EF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none sm:max-w-[185px] dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
            >
              <span className="truncate">{staffIdentity.label}</span>
              <PencilIcon className="h-3.5 w-3.5 shrink-0 text-[#66645E] dark:text-[#A3A097]" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <NotificationMenu alert={alert} push={push} />
            <ThemeLangToggle />
          </div>
        </div>
      </header>

      {/* Inline Edit Proctor Name Bar */}
      {editingName && (
        <form
          data-testid="edit-proctor-name-form"
          onSubmit={(e) => void handleRenameSubmit(e)}
          className="flex items-center gap-2 rounded-[22px] border border-[#E7E4DC] bg-white p-2.5 shadow-[0_2px_10px_rgba(24,24,22,0.04)] dark:border-[#2C2B27] dark:bg-[#1A1A18]"
        >
          <label htmlFor="edit-proctor-name-input" className="sr-only">
            {t.editNameTitle}
          </label>
          <input
            id="edit-proctor-name-input"
            type="text"
            autoFocus
            maxLength={40}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder={t.yourNamePlaceholder}
            className="h-11 min-w-0 flex-1 rounded-full border border-transparent bg-[#F4F3EF] px-4 text-sm font-medium text-[#181817] focus:border-[#181817] focus:bg-white focus:outline-none dark:bg-[#242320] dark:text-[#F5F4F0]"
          />
          <button
            type="submit"
            disabled={savingName || !nameDraft.trim()}
            aria-label={t.save}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2D7A47] text-white hover:bg-[#236338] disabled:opacity-40"
          >
            <CheckReturnIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setEditingName(false)}
            aria-label={t.cancel}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E7E4DC] bg-white text-[#5E5C56] hover:bg-[#F4F3EF] dark:border-[#2C2B27] dark:bg-[#242320] dark:text-[#CBC8BF]"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </form>
      )}

      {/* Slim Window Status + Timeline + Clock Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[22px] border border-[#E7E4DC] bg-white px-4 py-2.5 shadow-[0_1px_8px_rgba(24,24,22,0.03)] dark:border-[#2C2B27] dark:bg-[#1A1A18]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            data-testid="window-status-badge"
            data-window-status={snapshot.windowStatus}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${windowBadgeClasses(
              windowMeta.tone,
            )}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isAllowed ? "bg-[#2D7A47] dark:bg-[#6AC483]" : "bg-[#E8641A]"
              }`}
            />
            <span>{windowMeta.label}</span>
          </span>

          <ExamTimelineBar
            examConfig={snapshot.examConfig}
            effectiveNowMs={snapshot.effectiveNowMs}
            windowStatus={snapshot.windowStatus}
            compact
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[#4E4C46] tabular-nums dark:text-[#B5B2A9]">
            {formatTimeOnly(snapshot.effectiveNowMs)}
          </span>
          {syncStale ? (
            <span
              data-testid="sync-stale-badge"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C94D0C] px-2.5 py-0.5 text-[11px] font-semibold text-white"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              {t.reconnectingShort}
              {lastSyncedAgeSeconds !== null ? ` · ${lastSyncedAgeSeconds}s` : ""}
            </span>
          ) : (
            lastSyncedAtMs !== null && (
              <span
                title={t.liveSync}
                className="h-2.5 w-2.5 rounded-full bg-[#2D7A47] dark:bg-[#6AC483]"
              />
            )
          )}
        </div>
        <span role="status" className="sr-only">
          {syncStale ? t.reconnectingNotice : ""}
        </span>
      </div>

      {/* Compact Dismissible iOS Tip */}
      <IosInstallTip push={push} />

      {/* Next-Up Spotlight */}
      <AlertBanner
        activeAlert={syncStale ? null : alert.activeAlert}
        muted={alert.muted}
        audioAlertCount={alert.audioAlertCount}
        vibrateAlertCount={alert.vibrateAlertCount}
        lastAlertSeq={alert.lastAlertSeq}
        onDismiss={alert.dismissAlert}
        onAcknowledge={(seq) => {
          void acknowledgeAlert(sessionId, seq, {
            staffToken: staffIdentity.staffToken,
          })
            .then((res) => onMutationSnapshot(res.snapshot))
            .catch(() => {});
        }}
      />

      {/* Quick-Add Bar */}
      <section
        aria-label={t.submitStudentAria}
        className="rounded-[24px] border border-[#E7E4DC] bg-white p-3 shadow-[0_1px_10px_rgba(24,24,22,0.03)] dark:border-[#2C2B27] dark:bg-[#1A1A18]"
      >
        {syncStale && (
          <p
            data-testid="staff-reconnect-help"
            role="status"
            className="mb-2.5 rounded-2xl border border-[#F0D3A8] bg-[#FCEAD0] px-3.5 py-2 text-xs text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
          >
            <strong>{t.reconnectingStaffTitle}</strong> {t.reconnectingStaffBody}
          </p>
        )}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-wrap items-center gap-2"
          noValidate
        >
          <div className="inline-flex rounded-full bg-[#F4F3EF] p-1 dark:bg-[#242320]">
            <button
              type="button"
              aria-pressed={sex === "M"}
              aria-label={t.male}
              onClick={() => setSex("M")}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none ${
                sex === "M"
                  ? "bg-[#153A5B] text-white shadow-2xs dark:bg-[#2B6BA8]"
                  : "text-[#5E5C56] hover:text-[#181817] dark:text-[#A3A097]"
              }`}
            >
              <MaleIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.male}</span>
            </button>
            <button
              type="button"
              aria-pressed={sex === "F"}
              aria-label={t.female}
              onClick={() => setSex("F")}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none ${
                sex === "F"
                  ? "bg-[#6E2566] text-white shadow-2xs dark:bg-[#9C3A92]"
                  : "text-[#5E5C56] hover:text-[#181817] dark:text-[#A3A097]"
              }`}
            >
              <FemaleIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.female}</span>
            </button>
          </div>

          <label htmlFor="staff-student-number" className="sr-only">
            {t.studentNumberAria}
          </label>
          <input
            id="staff-student-number"
            name="studentNumber"
            type="text"
            inputMode="text"
            maxLength={MAX_STUDENT_NUM_LEN}
            value={studentNumber}
            onChange={(e) => {
              setStudentNumber(e.target.value);
              if (submitMessage) setSubmitMessageState(null);
            }}
            placeholder={t.studentNumberPlaceholder}
            className="h-12 min-w-[110px] flex-1 rounded-full border border-transparent bg-[#F4F3EF] px-4 font-mono text-sm font-semibold text-[#181817] placeholder:font-sans placeholder:font-normal placeholder:text-[#78756D] focus:border-[#181817] focus:bg-white focus:outline-none dark:bg-[#242320] dark:text-[#F5F4F0] dark:placeholder:text-[#8E8B82] dark:focus:border-[#F5F4F0] dark:focus:bg-[#1A1A18]"
          />

          <button
            type="submit"
            disabled={submitting || syncStale}
            aria-label={t.submitStudentBtnAria}
            className="inline-flex h-12 min-w-[48px] items-center justify-center gap-1.5 rounded-full bg-[#181817] px-5 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#30302E] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:opacity-50 dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
          >
            <PlusIcon className="h-4 w-4 shrink-0" />
            <span>{submitting ? "…" : t.submitButton}</span>
          </button>
        </form>

        {submitMessage && (
          <div
            role={submitMessage.tone === "error" ? "alert" : "status"}
            data-testid={
              submitMessage.tone === "error"
                ? "staff-submit-error"
                : submitMessage.tone === "notice"
                  ? "staff-preregister-notice"
                  : "staff-submit-success"
            }
            className={`mt-2.5 rounded-2xl border px-3.5 py-2 text-xs font-medium ${
              submitMessage.tone === "error"
                ? "border-[#F2C3C3] bg-[#FCE7E7] text-[#7A1C1C] dark:border-[#4F2528] dark:bg-[#2E1719] dark:text-[#F8B4B4]"
                : submitMessage.tone === "notice"
                  ? "border-[#F0D3A8] bg-[#FCEAD0] text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
                  : "border-[#C7E3BC] bg-[#E2F2DB] text-[#174024] dark:border-[#2B4B34] dark:bg-[#19291E] dark:text-[#A9DFB4]"
            }`}
          >
            {submitMessage.text}
          </div>
        )}
      </section>

      {/* Dual Queue Summary */}
      <DualQueueSummaryStrip
        entries={snapshot.entries}
        nextBySex={snapshot.nextBySex}
      />

      {/* Live Queues */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <QueueColumn
          sex="M"
          entries={snapshot.entries}
          mode="staff"
          windowStatus={snapshot.windowStatus}
          nextEntryId={snapshot.nextBySex.M}
          syncStale={syncStale}
          entryError={entryError}
          busyEntryIds={busyEntryIds}
          onEntryAction={
            staffIdentity.staffToken
              ? (entryId, action, opts) => {
                  void handleEntryAction(entryId, action, opts);
                }
              : undefined
          }
          onEditEntry={staffIdentity.staffToken ? handleEditEntry : undefined}
        />
        <QueueColumn
          sex="F"
          entries={snapshot.entries}
          mode="staff"
          windowStatus={snapshot.windowStatus}
          nextEntryId={snapshot.nextBySex.F}
          syncStale={syncStale}
          entryError={entryError}
          busyEntryIds={busyEntryIds}
          onEntryAction={
            staffIdentity.staffToken
              ? (entryId, action, opts) => {
                  void handleEntryAction(entryId, action, opts);
                }
              : undefined
          }
          onEditEntry={staffIdentity.staffToken ? handleEditEntry : undefined}
        />
      </div>

      {/* Staff Room Tools: Export บส. 06 Excel / CSV & Room-Code Confirmed Delete */}
      <section
        aria-label={t.roomToolsTitle}
        data-testid="room-management-section"
        className="rounded-[24px] border border-[#E7E4DC] bg-white p-4 dark:border-[#2C2B27] dark:bg-[#1A1A18]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#66645E] dark:text-[#A3A097]">
            {t.autoExpireNote}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {staffIdentity.staffToken && (
              <>
                <button
                  type="button"
                  data-testid="export-xlsx-button"
                  disabled={exportingFormat !== null}
                  onClick={() => void handleExport("xlsx")}
                  aria-label={t.exportExcelAria}
                  title={t.exportExcelAria}
                  className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full bg-[#2D7A47] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#236338] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:opacity-50 dark:bg-[#3A9457] dark:hover:bg-[#44A663]"
                >
                  <DownloadIcon className="h-4 w-4 shrink-0" />
                  <span>
                    {exportingFormat === "xlsx" ? t.exporting : t.exportExcel}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="export-csv-button"
                  disabled={exportingFormat !== null}
                  onClick={() => void handleExport("csv")}
                  aria-label={t.exportCsvAria}
                  title={t.exportCsvAria}
                  className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full bg-[#F4F3EF] px-4 text-xs font-semibold text-[#181817] transition-colors hover:bg-[#E7E4DC] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:opacity-50 dark:bg-[#242320] dark:text-[#F5F4F0] dark:hover:bg-[#302F2B]"
                >
                  <DownloadIcon className="h-4 w-4 shrink-0" />
                  <span>
                    {exportingFormat === "csv" ? t.exporting : t.exportCsv}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              data-testid="staff-delete-room-button"
              aria-expanded={confirmingDeleteRoom}
              onClick={() => {
                setConfirmingDeleteRoom((prev) => !prev);
                setDeleteCodeInput("");
                setDeleteError(null);
              }}
              aria-label={t.deleteRoomAria}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#B91C1C] focus-visible:outline-none ${
                confirmingDeleteRoom
                  ? "border-[#B91C1C] bg-[#B91C1C] text-white"
                  : "border-[#F2C3C3] bg-[#FCE7E7]/60 text-[#991B1B] hover:bg-[#FCE7E7] dark:border-[#4F2528] dark:bg-[#2E1719] dark:text-[#F8B4B4] dark:hover:bg-[#3E1E21]"
              }`}
            >
              <TrashIcon className="h-4 w-4 shrink-0" />
              <span>{t.endRoomBtn}</span>
            </button>
          </div>
        </div>

        {exportError && (
          <div
            role="alert"
            data-testid="export-error-banner"
            className="mt-3 rounded-2xl border border-[#F2C3C3] bg-[#FCE7E7] px-3.5 py-2.5 text-xs font-medium text-[#7A1C1C] dark:border-[#4F2528] dark:bg-[#2E1719] dark:text-[#F8B4B4]"
          >
            {exportError}
          </div>
        )}

        {confirmingDeleteRoom && (
          <form
            data-testid="confirm-staff-delete-bar"
            onSubmit={(e) => void handleDeleteRoom(e)}
            className="mt-3 space-y-2.5 rounded-[18px] border border-[#F2C3C3] bg-[#FCE7E7]/85 p-3.5 dark:border-[#4F2528] dark:bg-[#2E1719]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A1C1C] dark:text-[#F8B4B4]">
              <label
                htmlFor="staff-delete-code-input"
                className="font-medium"
              >
                {t.deleteRoomPrompt}:{" "}
                <strong className="font-mono tracking-wider">{code}</strong>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="staff-delete-code-input"
                data-testid="staff-delete-code-input"
                type="text"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                maxLength={12}
                value={deleteCodeInput}
                onChange={(e) => {
                  setDeleteCodeInput(e.target.value.toUpperCase());
                  if (deleteError) setDeleteError(null);
                }}
                placeholder={code}
                className="h-11 min-w-[120px] flex-1 rounded-full border border-[#E8A5A5] bg-white px-4 font-mono text-sm font-semibold tracking-wider text-[#181817] placeholder:text-[#8A877F] focus:border-[#991B1B] focus:outline-none dark:border-[#6B2D32] dark:bg-[#1A1A18] dark:text-[#F5F4F0]"
              />
              <button
                type="submit"
                data-testid="confirm-staff-delete-room-button"
                disabled={
                  deletingRoom ||
                  deleteCodeInput.replace(/[\s·-]+/g, "").toUpperCase() !== code
                }
                className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-full bg-[#B91C1C] px-4 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-45"
              >
                {deletingRoom ? t.deletingRoom : t.confirmEndRoom}
              </button>
              <button
                type="button"
                disabled={deletingRoom}
                onClick={() => {
                  setConfirmingDeleteRoom(false);
                  setDeleteCodeInput("");
                  setDeleteError(null);
                }}
                className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-full border border-[#E7E4DC] bg-white px-4 text-xs font-semibold text-[#181817] hover:bg-[#F4F3EF] dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#F5F4F0]"
              >
                {t.cancel}
              </button>
            </div>
            {deleteError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#7A1C1C] dark:text-[#F8B4B4]"
              >
                {deleteError}
              </p>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
