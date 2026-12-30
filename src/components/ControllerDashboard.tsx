"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { EntryAction, SessionSnapshot, Sex } from "@/lib/domain/types";
import {
  ApiClientError,
  acknowledgeAlert,
  applyEntryAction,
  clearSession,
  deleteSession,
  downloadSessionExport,
  editEntry,
  postUndo,
  reorderEntry,
  submitEntry,
  updateConfig,
  updateRoomName,
} from "@/lib/client/api";
import { clearControllerKey, removeRecentSession } from "@/lib/client/storage";
import {
  createSerialMutationQueue,
  type EnqueueMutation,
} from "@/lib/client/mutationQueue";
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
import {
  ExamScheduleFields,
  type ExamScheduleSavePayload,
} from "./ExamScheduleFields";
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
  QrIcon,
  ResetIcon,
  SlidersIcon,
  TrashIcon,
  UndoIcon,
  UsersIcon,
} from "./Icons";
import { IosInstallTip, NotificationMenu } from "./NotificationMenu";
import { QueueColumn } from "./QueueColumn";
import { RoomSetupWizard } from "./RoomSetupWizard";
import { RoomSharePanel } from "./RoomSharePanel";
import { ThemeLangToggle } from "./ThemeLangToggle";

interface ControllerDashboardProps {
  sessionId: string;
  controllerKey: string;
  snapshot: SessionSnapshot | null;
  syncError: string | null;
  syncStale?: boolean;
  lastSyncedAtMs: number | null;
  lastSyncedAgeSeconds?: number | null;
  alert: UseNextStudentAlertResult;
  onMutationSnapshot: (snapshot: SessionSnapshot) => void;
}

type ActiveModal = "schedule" | "share" | "members" | null;

export function ControllerDashboard({
  sessionId,
  controllerKey,
  snapshot,
  syncError,
  syncStale = false,
  lastSyncedAtMs,
  lastSyncedAgeSeconds = null,
  alert,
  onMutationSnapshot,
}: ControllerDashboardProps) {
  const { locale, t } = useAppPreferences();
  const router = useRouter();
  const push = usePushNotifications(sessionId, { controllerKey }, locale);

  // Separate 2-step onboarding wizard state (null = monitoring screen)
  const [wizardStep, setWizardStep] = useState<1 | 2 | null>(null);
  const [wizardError, setWizardError] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const savingConfigRef = useRef(false);

  // Inline room rename in monitoring header
  const [editingRoomName, setEditingRoomName] = useState(false);
  const [roomNameDraft, setRoomNameDraft] = useState("");
  const [savingRoomName, setSavingRoomName] = useState(false);

  // Monitoring modals/popovers
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [scheduleStatus, setScheduleStatus] = useState<{
    tone: "error" | "success";
    text: string;
  } | null>(null);
  const scheduleBtnRef = useRef<HTMLButtonElement | null>(null);
  const shareBtnRef = useRef<HTMLButtonElement | null>(null);
  const membersBtnRef = useRef<HTMLButtonElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const modalCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const lastModalRef = useRef<ActiveModal>(null);

  // Quick-add student state (pre-register anytime!)
  const [addSex, setAddSex] = useState<Sex>("M");
  const [addStudentNumber, setAddStudentNumber] = useState("");
  const [submittingStudent, setSubmittingStudent] = useState(false);
  const submittingStudentRef = useRef(false);
  const [studentMessageState, setStudentMessageState] = useState<{
    clearedSeq: number;
    tone: "error" | "success" | "notice";
    text: string;
  } | null>(null);

  const [busyEntryIds, setBusyEntryIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const busyEntryIdsRef = useRef(new Set<string>());
  const [queueErrorState, setQueueErrorState] = useState<{
    clearedSeq: number;
    text: string;
  } | null>(null);
  const [entryErrorState, setEntryErrorState] = useState<{
    clearedSeq: number;
    entryId: string;
    text: string;
  } | null>(null);

  const [confirmingClear, setConfirmingClear] = useState(false);
  const [clearingSession, setClearingSession] = useState(false);
  const clearingSessionRef = useRef(false);
  const clearCooldownUntilRef = useRef<number>(0);
  const [confirmingEndRoom, setConfirmingEndRoom] = useState(false);
  const [endingRoom, setEndingRoom] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<"xlsx" | "csv" | null>(
    null,
  );
  const [exportError, setExportError] = useState<string | null>(null);
  const [clearMessage, setClearMessage] = useState<{
    tone: "error" | "success";
    text: string;
  } | null>(null);

  const mutationQueueRef = useRef<EnqueueMutation | null>(null);
  const latestClearedSeqRef = useRef<number>(snapshot?.clearedSeq ?? 0);

  useEffect(() => {
    if (snapshot) {
      latestClearedSeqRef.current = snapshot.clearedSeq;
    }
  }, [snapshot]);

  const enqueueMutation: EnqueueMutation = (task) => {
    if (!mutationQueueRef.current) {
      mutationQueueRef.current = createSerialMutationQueue();
    }
    return mutationQueueRef.current(task);
  };

  const closeModal = useCallback(() => {
    const prev = lastModalRef.current;
    setActiveModal(null);
    setScheduleStatus(null);
    lastModalRef.current = null;
    queueMicrotask(() => {
      if (prev === "schedule") scheduleBtnRef.current?.focus();
      else if (prev === "share") shareBtnRef.current?.focus();
      else if (prev === "members") membersBtnRef.current?.focus();
    });
  }, []);

  const openModal = (modal: Exclude<ActiveModal, null>) => {
    if (activeModal === modal) {
      closeModal();
      return;
    }
    lastModalRef.current = modal;
    setScheduleStatus(null);
    setActiveModal(modal);
  };

  useEffect(() => {
    if (!activeModal) return;
    modalCloseBtnRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      // Let inner Enlarge QR modal handle Escape & Tab focus trapping first
      if (document.querySelector('[data-testid="qr-enlarge-modal"]')) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key === "Tab") {
        const container = modalRef.current;
        if (!container) return;
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        });
        if (focusables.length <= 1) {
          event.preventDefault();
          (focusables[0] ?? modalCloseBtnRef.current)?.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || !container.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !container.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [activeModal, closeModal]);

  if (!snapshot) {
    return (
      <div className="mx-auto max-w-sm py-12">
        <div className="rounded-xl border border-zinc-200/90 bg-white p-6 text-center text-sm text-zinc-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-300">
          <p className="text-xs font-medium">{t.connectingLabel}</p>
          {syncError && (
            <div
              role="alert"
              data-testid="initial-sync-error"
              className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
            >
              {t.reconnecting}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Show separate 2-step onboarding wizard for newly created rooms (examConfig === null)
  // OR while Controller is on Step 2 (Share) right after saving Step 1
  const effectiveWizardStep: 1 | 2 | null =
    wizardStep !== null ? wizardStep : snapshot.examConfig === null ? 1 : null;

  const handleSaveSchedule = async (
    payload: ExamScheduleSavePayload,
    advanceWizard: boolean,
  ) => {
    if (savingConfigRef.current) return;
    savingConfigRef.current = true;
    setSavingConfig(true);
    setWizardError(null);
    setScheduleStatus(null);
    void push.autoEnablePush();

    try {
      await enqueueMutation(async () => {
        const res = await updateConfig(sessionId, controllerKey, payload.config, {
          roomName: payload.roomName,
        });
        onMutationSnapshot(res.snapshot);
        if (advanceWizard) {
          setWizardStep(2);
        } else {
          setScheduleStatus({ tone: "success", text: t.timerSaved });
        }
      });
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Failed to save schedule.";
      if (advanceWizard) {
        setWizardError(msg);
      } else {
        setScheduleStatus({ tone: "error", text: msg });
      }
    } finally {
      savingConfigRef.current = false;
      setSavingConfig(false);
    }
  };

  if (effectiveWizardStep !== null) {
    return (
      <RoomSetupWizard
        step={effectiveWizardStep}
        snapshot={snapshot}
        saving={savingConfig}
        errorMessage={wizardError}
        onSaveStep1={(payload) => handleSaveSchedule(payload, true)}
        onBackToStep1={() => setWizardStep(1)}
        onStartMonitoring={() => {
          void push.autoEnablePush();
          setWizardStep(null);
        }}
      />
    );
  }

  const currentClearedSeq = snapshot.clearedSeq;
  const studentMessage =
    studentMessageState && studentMessageState.clearedSeq === currentClearedSeq
      ? studentMessageState
      : null;
  const queueError =
    queueErrorState && queueErrorState.clearedSeq === currentClearedSeq
      ? queueErrorState.text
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

  const handleSaveRoomName = async (e: FormEvent) => {
    e.preventDefault();
    if (savingRoomName) return;
    setSavingRoomName(true);
    try {
      await enqueueMutation(async () => {
        const res = await updateRoomName(
          sessionId,
          controllerKey,
          roomNameDraft.trim(),
        );
        onMutationSnapshot(res.snapshot);
      });
      setEditingRoomName(false);
    } catch (err) {
      setQueueErrorState({
        clearedSeq: latestClearedSeqRef.current,
        text: err instanceof ApiClientError ? err.message : "Rename failed.",
      });
    } finally {
      setSavingRoomName(false);
    }
  };

  const handleAddStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingStudentRef.current) return;
    const trimmed = addStudentNumber.trim();
    if (!trimmed) {
      setStudentMessageState({
        clearedSeq: currentClearedSeq,
        tone: "error",
        text: t.enterStudentError,
      });
      return;
    }

    const sexToSubmit = addSex;
    submittingStudentRef.current = true;
    setSubmittingStudent(true);
    setStudentMessageState(null);
    setQueueErrorState(null);
    void push.autoEnablePush();

    try {
      await enqueueMutation(async () => {
        const res = await submitEntry(
          sessionId,
          {
            sex: sexToSubmit,
            studentNumber: trimmed,
            submittedBy: t.controller,
          },
          controllerKey,
        );
        onMutationSnapshot(res.snapshot);
        setAddStudentNumber("");
        if (res.outsideWindow || res.snapshot.windowStatus !== "ALLOWED") {
          setStudentMessageState({
            clearedSeq: res.snapshot.clearedSeq,
            tone: "notice",
            text: `#${res.entry.studentNumber} · ${t.preRegisteredNotice}`,
          });
        } else {
          setStudentMessageState({
            clearedSeq: res.snapshot.clearedSeq,
            tone: "success",
            text: `${sexToSubmit === "M" ? "♂" : "♀"} #${res.entry.studentNumber} ${t.addedStatus}`,
          });
        }
      });
    } catch (err) {
      setStudentMessageState({
        clearedSeq: latestClearedSeqRef.current,
        tone: "error",
        text: err instanceof ApiClientError ? err.message : t.failedSubmitError,
      });
    } finally {
      submittingStudentRef.current = false;
      setSubmittingStudent(false);
    }
  };

  const handleEntryAction = async (
    entryId: string,
    action: EntryAction,
    options?: { override?: boolean },
  ) => {
    if (busyEntryIdsRef.current.has(entryId) || syncStale) return;
    busyEntryIdsRef.current.add(entryId);
    setBusyEntryIds(new Set(busyEntryIdsRef.current));
    setQueueErrorState(null);
    setEntryErrorState(null);
    void push.autoEnablePush();
    try {
      await enqueueMutation(async () => {
        const res = await applyEntryAction(
          sessionId,
          controllerKey,
          entryId,
          action,
          options,
        );
        onMutationSnapshot(res.snapshot);
      });
    } catch (err) {
      const msg = formatEntryError(err);
      setEntryErrorState({
        clearedSeq: latestClearedSeqRef.current,
        entryId,
        text: msg,
      });
      setQueueErrorState({
        clearedSeq: latestClearedSeqRef.current,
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
    if (syncStale) return;
    setQueueErrorState(null);
    setEntryErrorState(null);
    try {
      await enqueueMutation(async () => {
        const res = await editEntry(sessionId, controllerKey, entryId, patch);
        onMutationSnapshot(res.snapshot);
      });
    } catch (err) {
      const msg = formatEntryError(err);
      setEntryErrorState({
        clearedSeq: latestClearedSeqRef.current,
        entryId,
        text: msg,
      });
      setQueueErrorState({
        clearedSeq: latestClearedSeqRef.current,
        text: msg,
      });
    }
  };

  const handleUndo = async () => {
    setQueueErrorState(null);
    setEntryErrorState(null);
    try {
      await enqueueMutation(async () => {
        const res = await postUndo(sessionId, { controllerKey });
        onMutationSnapshot(res.snapshot);
      });
    } catch (err) {
      setQueueErrorState({
        clearedSeq: latestClearedSeqRef.current,
        text: err instanceof ApiClientError ? err.message : "Failed to undo.",
      });
    }
  };

  const handleReorder = async (entryId: string, direction: "up" | "down") => {
    if (busyEntryIdsRef.current.has(entryId) || syncStale) return;
    busyEntryIdsRef.current.add(entryId);
    setBusyEntryIds(new Set(busyEntryIdsRef.current));
    setQueueErrorState(null);
    setEntryErrorState(null);
    try {
      await enqueueMutation(async () => {
        const res = await reorderEntry(sessionId, controllerKey, {
          entryId,
          direction,
        });
        onMutationSnapshot(res.snapshot);
      });
    } catch (err) {
      const msg = formatEntryError(err);
      setEntryErrorState({
        clearedSeq: latestClearedSeqRef.current,
        entryId,
        text: msg,
      });
      setQueueErrorState({
        clearedSeq: latestClearedSeqRef.current,
        text: msg,
      });
    } finally {
      busyEntryIdsRef.current.delete(entryId);
      setBusyEntryIds(new Set(busyEntryIdsRef.current));
    }
  };

  const handleClearSession = async (force = false) => {
    if (clearingSessionRef.current) return;
    clearingSessionRef.current = true;
    setClearingSession(true);
    setClearMessage(null);
    setQueueErrorState(null);
    try {
      await enqueueMutation(async () => {
        const res = await clearSession(sessionId, controllerKey, { force });
        onMutationSnapshot(res.snapshot);
        clearCooldownUntilRef.current = Date.now() + 700;
        setConfirmingClear(false);
        setClearMessage({ tone: "success", text: t.sessionClearedStatus });
      });
    } catch (err) {
      setClearMessage({
        tone: "error",
        text: err instanceof ApiClientError ? err.message : "Failed to clear.",
      });
    } finally {
      clearingSessionRef.current = false;
      setClearingSession(false);
    }
  };

  const handleExport = async (format: "xlsx" | "csv") => {
    if (exportingFormat) return;
    setExportingFormat(format);
    setExportError(null);
    try {
      await downloadSessionExport(
        sessionId,
        { controllerKey },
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

  const handleEndRoom = async () => {
    if (endingRoom) return;
    setEndingRoom(true);
    setQueueErrorState(null);
    try {
      await enqueueMutation(async () => {
        await deleteSession(sessionId, controllerKey);
      });
      clearControllerKey(sessionId);
      removeRecentSession(sessionId);
      router.push("/");
    } catch (err) {
      setEndingRoom(false);
      setConfirmingEndRoom(false);
      setQueueErrorState({
        clearedSeq: latestClearedSeqRef.current,
        text: err instanceof ApiClientError ? err.message : "Failed to end room.",
      });
    }
  };

  const activeInBathroom = snapshot.entries.filter(
    (entry) => entry.status === "in_bathroom",
  );

  return (
    <div className="min-w-0 space-y-3">
      {/* Operational Header: Explicit two-row layout on < lg, single-row on desktop */}
      <header className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <Link
            href="/"
            aria-label={t.homeAria}
            title={t.homeAria}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200/90 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ArrowLeftIcon className="h-4 w-4" />
          </Link>

          {editingRoomName ? (
            <form
              data-testid="edit-room-name-form"
              onSubmit={(e) => void handleSaveRoomName(e)}
              className="flex min-w-0 flex-1 items-center gap-1"
            >
              <input
                type="text"
                autoFocus
                maxLength={60}
                aria-label={t.roomNameLabel}
                value={roomNameDraft}
                onChange={(e) => setRoomNameDraft(e.target.value)}
                placeholder={t.roomNamePlaceholder}
                className="h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-semibold text-zinc-950 focus:border-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-[#161922] dark:text-zinc-50"
              />
              <button
                type="submit"
                disabled={savingRoomName}
                aria-label={t.save}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
              >
                <CheckReturnIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingRoomName(false)}
                aria-label={t.cancel}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-[#161922] dark:text-zinc-300"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <h1
                data-testid="room-title-heading"
                className="min-w-0 truncate text-sm font-semibold tracking-tight text-zinc-950 sm:text-base dark:text-zinc-50"
              >
                {roomTitle}
              </h1>
              <button
                type="button"
                data-testid="edit-room-name-button"
                onClick={() => {
                  setRoomNameDraft(snapshot.roomName);
                  setEditingRoomName(true);
                }}
                aria-label={t.editRoomNameAria}
                title={t.editRoomNameAria}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <PencilIcon className="h-3.5 w-3.5" />
              </button>
              <span
                data-testid="header-room-code"
                className="ml-auto shrink-0 rounded-md border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-zinc-700 tabular-nums lg:ml-0 dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-300"
              >
                {formatRoomCode(code)}
              </span>
            </div>
          )}
        </div>

        {/* Compact Icon-First Toolbar (wraps cleanly without colliding with room title) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 lg:shrink-0 lg:justify-end">
          <div className="flex flex-wrap items-center gap-1">
            <button
              ref={scheduleBtnRef}
              type="button"
              data-testid="schedule-modal-button"
              onClick={() => openModal("schedule")}
              aria-expanded={activeModal === "schedule"}
              aria-label={t.scheduleAria}
              title={t.scheduleAria}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200/90 bg-white text-zinc-700 transition-[background-color,color,transform] duration-150 hover:bg-zinc-50 hover:text-zinc-950 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <SlidersIcon className="h-4 w-4" />
            </button>

            <button
              ref={shareBtnRef}
              type="button"
              data-testid="share-modal-button"
              onClick={() => openModal("share")}
              aria-expanded={activeModal === "share"}
              aria-label={t.qrAria}
              title={t.qrAria}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200/90 bg-white text-zinc-700 transition-[background-color,color,transform] duration-150 hover:bg-zinc-50 hover:text-zinc-950 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <QrIcon className="h-4 w-4" />
            </button>

            <button
              ref={membersBtnRef}
              type="button"
              data-testid="members-modal-button"
              onClick={() => openModal("members")}
              aria-expanded={activeModal === "members"}
              aria-label={`${t.membersAria} (${snapshot.staff.length})`}
              title={t.membersPopoverTitle}
              className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-lg border border-zinc-200/90 bg-white px-2.5 text-xs font-semibold text-zinc-700 transition-[background-color,color,transform] duration-150 hover:bg-zinc-50 hover:text-zinc-950 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <UsersIcon className="h-4 w-4 shrink-0" />
              <span className="font-mono tabular-nums">{snapshot.staff.length}</span>
            </button>

            <button
              type="button"
              data-testid="undo-button"
              disabled={!snapshot.undoStack || snapshot.undoStack.length === 0}
              onClick={() => void handleUndo()}
              aria-label={t.undoAria}
              title={t.undoAria}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200/90 bg-white text-zinc-700 transition-[background-color,color,transform] duration-150 hover:bg-zinc-50 hover:text-zinc-950 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35 dark:border-zinc-800 dark:bg-[#161922] dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <UndoIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            <NotificationMenu alert={alert} push={push} />
            <ThemeLangToggle />
          </div>
        </div>
      </header>

      {/* Slim Window Status + Timeline + Clock Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200/90 bg-white px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-zinc-800 dark:bg-[#161922]">
        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="window-status-badge"
            data-window-status={snapshot.windowStatus}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${windowBadgeClasses(
              windowMeta.tone,
            )}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isAllowed ? "bg-emerald-500" : "bg-amber-500"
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
          <span className="font-mono text-xs font-medium text-zinc-600 tabular-nums dark:text-zinc-400">
            {formatTimeOnly(snapshot.effectiveNowMs)}
          </span>
          {syncStale ? (
            <span
              data-testid="sync-stale-badge"
              className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
              {t.reconnectingShort}
              {lastSyncedAgeSeconds !== null ? ` · ${lastSyncedAgeSeconds}s` : ""}
            </span>
          ) : (
            lastSyncedAtMs !== null && (
              <span
                title={t.liveSync}
                className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400"
              />
            )
          )}
        </div>
        <span role="status" className="sr-only">
          {syncStale ? t.reconnectingNotice : ""}
        </span>
      </div>

      {/* Compact Dismissible iOS Tip (ONLY on iOS Safari non-standalone) */}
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
          void acknowledgeAlert(sessionId, seq, { controllerKey })
            .then((res) => onMutationSnapshot(res.snapshot))
            .catch(() => {});
        }}
      />

      {/* Quick-Add Bar (Pre-Register Anytime) */}
      <section
        aria-label={t.submitStudentAria}
        className="rounded-xl border border-zinc-200/90 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-zinc-800 dark:bg-[#161922]"
      >
        <form
          onSubmit={(e) => void handleAddStudent(e)}
          className="flex flex-wrap items-center gap-2"
          noValidate
        >
          <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-700 dark:bg-zinc-900">
            <button
              type="button"
              aria-pressed={addSex === "M"}
              aria-label={t.male}
              onClick={() => setAddSex("M")}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none ${
                addSex === "M"
                  ? "bg-sky-600 text-white"
                  : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-300"
              }`}
            >
              <MaleIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.male}</span>
            </button>
            <button
              type="button"
              aria-pressed={addSex === "F"}
              aria-label={t.female}
              onClick={() => setAddSex("F")}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none ${
                addSex === "F"
                  ? "bg-rose-600 text-white"
                  : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-300"
              }`}
            >
              <FemaleIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.female}</span>
            </button>
          </div>

          <label htmlFor="controller-student-number" className="sr-only">
            {t.studentNumberAria}
          </label>
          <input
            id="controller-student-number"
            name="controllerStudentNumber"
            type="text"
            maxLength={32}
            value={addStudentNumber}
            onChange={(e) => {
              setAddStudentNumber(e.target.value);
              if (studentMessage) setStudentMessageState(null);
            }}
            placeholder={t.studentNumberPlaceholder}
            className="h-11 min-w-[110px] flex-1 rounded-lg border border-zinc-200 bg-zinc-50/80 px-3.5 font-mono text-sm font-semibold text-zinc-950 placeholder:font-sans placeholder:font-normal placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400"
          />

          <button
            type="submit"
            disabled={submittingStudent}
            aria-label={t.submitStudentBtnAria}
            className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg bg-zinc-950 px-4 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            <PlusIcon className="h-4 w-4 shrink-0" />
            <span>{submittingStudent ? "…" : t.submitButton}</span>
          </button>
        </form>

        {studentMessage && (
          <div
            role={studentMessage.tone === "error" ? "alert" : "status"}
            data-testid="controller-add-message"
            className={`mt-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              studentMessage.tone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
                : studentMessage.tone === "notice"
                  ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200"
            }`}
          >
            {studentMessage.text}
          </div>
        )}
      </section>

      {queueError && (
        <div
          role="alert"
          data-testid="controller-queue-error"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {queueError}
        </div>
      )}

      {/* Compact Dual M/F Summary */}
      <DualQueueSummaryStrip
        entries={snapshot.entries}
        nextBySex={snapshot.nextBySex}
      />

      {/* Live Male & Female Queues */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <QueueColumn
          sex="M"
          entries={snapshot.entries}
          mode="controller"
          windowStatus={snapshot.windowStatus}
          nextEntryId={snapshot.nextBySex.M}
          syncStale={syncStale}
          entryError={entryError}
          busyEntryIds={busyEntryIds}
          onEntryAction={(entryId, action, opts) => {
            void handleEntryAction(entryId, action, opts);
          }}
          onEditEntry={handleEditEntry}
          onReorder={(entryId, direction) => {
            void handleReorder(entryId, direction);
          }}
        />
        <QueueColumn
          sex="F"
          entries={snapshot.entries}
          mode="controller"
          windowStatus={snapshot.windowStatus}
          nextEntryId={snapshot.nextBySex.F}
          syncStale={syncStale}
          entryError={entryError}
          busyEntryIds={busyEntryIds}
          onEntryAction={(entryId, action, opts) => {
            void handleEntryAction(entryId, action, opts);
          }}
          onEditEntry={handleEditEntry}
          onReorder={(entryId, direction) => {
            void handleReorder(entryId, direction);
          }}
        />
      </div>

      {/* Separated Room Management Footer (Zero layout shift on confirm) */}
      <section
        aria-label={t.roomToolsTitle}
        data-testid="room-management-section"
        className="rounded-xl border border-zinc-200/90 bg-white p-3.5 dark:border-zinc-800 dark:bg-[#161922]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {t.autoExpireNote}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="export-xlsx-button"
              disabled={exportingFormat !== null}
              onClick={() => void handleExport("xlsx")}
              aria-label={t.exportExcelAria}
              title={t.exportExcelAria}
              className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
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
              className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <DownloadIcon className="h-4 w-4 shrink-0" />
              <span>
                {exportingFormat === "csv" ? t.exporting : t.exportCsv}
              </span>
            </button>

            <button
              type="button"
              data-testid="clear-queue-button"
              aria-expanded={confirmingClear}
              onClick={() => {
                if (Date.now() < clearCooldownUntilRef.current) return;
                setConfirmingClear((prev) => !prev);
                setConfirmingEndRoom(false);
                setClearMessage(null);
              }}
              aria-label={t.clearSessionAria}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none ${
                confirmingClear
                  ? "border-rose-700 bg-rose-700 text-white"
                  : "border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-900/70 dark:bg-zinc-900 dark:text-rose-400 dark:hover:bg-rose-950/50"
              }`}
            >
              <ResetIcon className="h-4 w-4 shrink-0" />
              <span>{t.clearQueueLabel}</span>
            </button>

            <button
              type="button"
              data-testid="end-room-button"
              aria-expanded={confirmingEndRoom}
              onClick={() => {
                setConfirmingEndRoom((prev) => !prev);
                setConfirmingClear(false);
              }}
              aria-label={t.endRoomBtn}
              className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none ${
                confirmingEndRoom
                  ? "border-rose-700 bg-rose-700 text-white"
                  : "border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-900/70 dark:bg-zinc-900 dark:text-rose-400 dark:hover:bg-rose-950/50"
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
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {exportError}
          </div>
        )}

        {confirmingClear && (
          <div
            data-testid="confirm-clear-bar"
            className="mt-3 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 dark:border-rose-800/70 dark:bg-rose-950/50"
          >
            {activeInBathroom.length > 0 && (
              <span className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                {t.outPrefix}{" "}
                {activeInBathroom.map((e) => `#${e.studentNumber}`).join(", ")}
              </span>
            )}
            <button
              type="button"
              disabled={clearingSession}
              onClick={() => void handleClearSession(activeInBathroom.length > 0)}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
            >
              {clearingSession
                ? "…"
                : activeInBathroom.length > 0
                  ? t.forceClear
                  : t.confirmClear}
            </button>
            <button
              type="button"
              disabled={clearingSession}
              onClick={() => setConfirmingClear(false)}
              className="inline-flex h-11 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {t.cancel}
            </button>
          </div>
        )}

        {confirmingEndRoom && (
          <div
            data-testid="confirm-end-room-bar"
            className="mt-3 flex flex-wrap items-center justify-end gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 dark:border-rose-800/70 dark:bg-rose-950/50"
          >
            <button
              type="button"
              data-testid="confirm-end-room-button"
              disabled={endingRoom}
              onClick={() => void handleEndRoom()}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
            >
              {endingRoom ? "…" : t.confirmEndRoom}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingEndRoom(false)}
              className="inline-flex h-11 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {t.cancel}
            </button>
          </div>
        )}

        {clearMessage && (
          <div
            role={clearMessage.tone === "error" ? "alert" : "status"}
            className={`mt-2.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              clearMessage.tone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200"
            }`}
          >
            {clearMessage.text}
          </div>
        )}
      </section>

      {/* Modals: Schedule / Share QR+Code / Members */}
      {activeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            activeModal === "schedule"
              ? t.scheduleModalTitle
              : activeModal === "share"
                ? t.shareRoomTitle
                : t.membersPopoverTitle
          }
          data-testid={`${activeModal}-modal`}
          onClick={closeModal}
          className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/60 p-3 backdrop-blur-xs sm:p-4"
        >
          <div
            ref={modalRef}
            onClick={(e) => e.stopPropagation()}
            className="examq-modal max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-zinc-200 bg-white p-4 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-5 dark:border-zinc-800 dark:bg-[#161922]"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {activeModal === "schedule"
                  ? t.scheduleModalTitle
                  : activeModal === "share"
                    ? t.shareRoomTitle
                    : `${t.membersPopoverTitle} (${snapshot.staff.length})`}
              </h2>
              <button
                ref={modalCloseBtnRef}
                type="button"
                onClick={closeModal}
                aria-label={t.close}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            {activeModal === "schedule" && (
              <ExamScheduleFields
                initialConfig={snapshot.examConfig}
                initialRoomName={snapshot.roomName}
                serverNowMs={snapshot.serverNowMs}
                saving={savingConfig}
                submitLabel={t.saveExamConfig}
                statusMessage={scheduleStatus}
                onSubmit={(payload) => handleSaveSchedule(payload, false)}
                showRoomNameField
              />
            )}

            {activeModal === "share" && (
              <RoomSharePanel
                roomCode={code}
                roomName={snapshot.roomName}
                memberCount={snapshot.staff.length}
                compact
              />
            )}

            {activeModal === "members" && (
              <div data-staff-list="true">
                {snapshot.staff.length === 0 ? (
                  <p className="py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {t.noStaffJoined}
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200/80 dark:divide-zinc-800 dark:border-zinc-800">
                    {snapshot.staff.map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                      >
                        <span className="flex items-center gap-2 font-medium text-zinc-900 dark:text-zinc-100">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          <span className="truncate">{member.label}</span>
                        </span>
                        <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                          {formatTimeOnly(member.joinedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
