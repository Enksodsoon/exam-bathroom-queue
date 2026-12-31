"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ApiClientError,
  joinSession,
  renameStaffSession,
} from "@/lib/client/api";
import {
  clearControllerKey,
  clearStaffIdentity,
  removeRecentSession,
  saveControllerKey,
  saveRememberedProctorName,
  saveStaffIdentity,
  useRememberedProctorName,
  useStoredControllerKey,
  useStoredStaffIdentity,
  type StoredStaffIdentity,
} from "@/lib/client/storage";
import { useNextStudentAlert } from "@/lib/client/useNextStudentAlert";
import { useSessionSync } from "@/lib/client/useSessionSync";
import { useAppPreferences } from "./AppPreferencesProvider";
import { AuthorFooter } from "./AuthorFooter";
import { ControllerDashboard } from "./ControllerDashboard";
import { ArrowLeftIcon } from "./Icons";
import { StaffJoinForm } from "./StaffJoinForm";
import { StaffView } from "./StaffView";
import { ThemeLangToggle } from "./ThemeLangToggle";

interface SessionWorkspaceProps {
  sessionId: string;
  initialKey: string | null;
  initialInviteCode?: string | null;
  initialNotFound?: boolean;
  initialKeyRejected?: boolean;
}

export function SessionWorkspace({
  sessionId,
  initialKey,
  initialInviteCode = null,
  initialNotFound = false,
  initialKeyRejected = false,
}: SessionWorkspaceProps) {
  const { t } = useAppPreferences();
  const storedControllerKey = useStoredControllerKey(sessionId);
  const storedStaffIdentity = useStoredStaffIdentity(sessionId);
  const rememberedProctorName = useRememberedProctorName();

  const trimmedInitialKey =
    !initialNotFound &&
    !initialKeyRejected &&
    initialKey &&
    initialKey.trim().length > 0
      ? initialKey.trim()
      : null;

  const [inMemoryStaffIdentity, setInMemoryStaffIdentity] =
    useState<StoredStaffIdentity | null>(null);
  const [storageWarningKind, setStorageWarningKind] = useState<
    "controller" | "staff" | null
  >(null);
  const [authNoticeKind, setAuthNoticeKind] = useState<
    "controller_invalid" | null
  >(initialKeyRejected ? "controller_invalid" : null);
  const [autoJoining, setAutoJoining] = useState(false);
  const [autoJoinNotFound, setAutoJoinNotFound] = useState(false);
  const [autoJoinFailed, setAutoJoinFailed] = useState(false);

  const autoJoinAttemptedRef = useRef<string | null>(null);
  const rejoinInFlightRef = useRef(false);

  const explicitStaffInvite = Boolean(initialInviteCode && !trimmedInitialKey);
  const controllerKey =
    initialKeyRejected || explicitStaffInvite
      ? null
      : (storedControllerKey ?? trimmedInitialKey);
  const staffIdentity = storedStaffIdentity ?? inMemoryStaffIdentity;

  useEffect(() => {
    if (initialNotFound) return;
    const cleanUrl = `/s/${encodeURIComponent(sessionId)}`;
    if (initialKeyRejected) {
      clearControllerKey(sessionId);
      if (
        typeof window !== "undefined" &&
        (window.location.pathname !== cleanUrl || window.location.search !== "")
      ) {
        window.history.replaceState(null, "", cleanUrl);
      }
      return;
    }
    if (!trimmedInitialKey) return;
    const persisted = saveControllerKey(sessionId, trimmedInitialKey);
    if (!persisted) {
      queueMicrotask(() => setStorageWarningKind("controller"));
    }
    if (
      persisted &&
      typeof window !== "undefined" &&
      (window.location.pathname !== cleanUrl || window.location.search !== "")
    ) {
      window.history.replaceState(null, "", cleanUrl);
    }
  }, [sessionId, trimmedInitialKey, initialNotFound, initialKeyRejected]);

  const isController = !initialNotFound && Boolean(controllerKey);
  const effectiveNotFound = initialNotFound || autoJoinNotFound;
  const canSync = !effectiveNotFound && (isController || Boolean(staffIdentity));

  const alert = useNextStudentAlert({
    enabled: canSync,
    sessionId,
  });
  const sync = useSessionSync(sessionId, {
    enabled: canSync,
    initialNotFound: effectiveNotFound,
    auth: {
      controllerKey,
      staffToken: staffIdentity?.staffToken ?? null,
    },
    onSnapshot: alert.handleSnapshot,
  });

  const { applyMutationSnapshot } = sync;

  useEffect(() => {
    if (
      effectiveNotFound ||
      isController ||
      staffIdentity ||
      !rememberedProctorName ||
      autoJoinFailed
    ) {
      return;
    }
    const attemptKey = `${sessionId}:${rememberedProctorName}`;
    if (autoJoinAttemptedRef.current === attemptKey) {
      return;
    }
    autoJoinAttemptedRef.current = attemptKey;

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setAutoJoining(true);
    });

    void joinSession(sessionId, rememberedProctorName, initialInviteCode)
      .then((res) => {
        if (cancelled) return;
        const identity: StoredStaffIdentity = {
          staffId: res.staffId,
          label: res.label,
          ...(res.staffToken ? { staffToken: res.staffToken } : {}),
        };
        const persisted = saveStaffIdentity(sessionId, identity);
        setInMemoryStaffIdentity(identity);
        if (!persisted) setStorageWarningKind("staff");
        applyMutationSnapshot(res.snapshot);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.status === 404) {
          setAutoJoinNotFound(true);
          removeRecentSession(sessionId);
        } else {
          setAutoJoinFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) setAutoJoining(false);
      });

    return () => {
      cancelled = true;
      if (autoJoinAttemptedRef.current === attemptKey) {
        autoJoinAttemptedRef.current = null;
      }
    };
  }, [
    effectiveNotFound,
    isController,
    staffIdentity,
    rememberedProctorName,
    autoJoinFailed,
    sessionId,
    initialInviteCode,
    applyMutationSnapshot,
  ]);

  useEffect(() => {
    if (effectiveNotFound || sync.notFound) {
      removeRecentSession(sessionId);
    }
  }, [effectiveNotFound, sync.notFound, sessionId]);

  useEffect(() => {
    if (!sync.authExpired) return;
    if (isController) {
      clearControllerKey(sessionId);
      removeRecentSession(sessionId);
      queueMicrotask(() => setAuthNoticeKind("controller_invalid"));
      return;
    }
    if (staffIdentity) {
      const rejoinName = rememberedProctorName ?? staffIdentity.label;
      if (rejoinName && !rejoinInFlightRef.current) {
        rejoinInFlightRef.current = true;
        void joinSession(sessionId, rejoinName, initialInviteCode)
          .then((res) => {
            const nextIdentity: StoredStaffIdentity = {
              staffId: res.staffId,
              label: res.label,
              ...(res.staffToken ? { staffToken: res.staffToken } : {}),
            };
            saveStaffIdentity(sessionId, nextIdentity);
            setInMemoryStaffIdentity(nextIdentity);
            applyMutationSnapshot(res.snapshot);
          })
          .catch(() => {
            clearStaffIdentity(sessionId);
            removeRecentSession(sessionId);
            setInMemoryStaffIdentity(null);
            setAutoJoinFailed(true);
          })
          .finally(() => {
            rejoinInFlightRef.current = false;
          });
        return;
      }
      clearStaffIdentity(sessionId);
      removeRecentSession(sessionId);
      queueMicrotask(() => {
        setInMemoryStaffIdentity(null);
      });
    }
  }, [
    sync.authExpired,
    applyMutationSnapshot,
    isController,
    staffIdentity,
    rememberedProctorName,
    sessionId,
    initialInviteCode,
  ]);

  const handleRenameProctor = useCallback(
    async (newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      if (staffIdentity?.staffToken) {
        const res = await renameStaffSession(
          sessionId,
          staffIdentity.staffToken,
          trimmed,
        );
        saveRememberedProctorName(trimmed);
        const nextIdentity: StoredStaffIdentity = {
          staffId: res.staffId,
          label: res.label,
          staffToken: staffIdentity.staffToken,
        };
        saveStaffIdentity(sessionId, nextIdentity);
        setInMemoryStaffIdentity(nextIdentity);
        applyMutationSnapshot(res.snapshot);
        return;
      }
      const res = await joinSession(sessionId, trimmed, initialInviteCode);
      saveRememberedProctorName(trimmed);
      const nextIdentity: StoredStaffIdentity = {
        staffId: res.staffId,
        label: res.label,
        ...(res.staffToken ? { staffToken: res.staffToken } : {}),
      };
      saveStaffIdentity(sessionId, nextIdentity);
      setInMemoryStaffIdentity(nextIdentity);
      applyMutationSnapshot(res.snapshot);
    },
    [sessionId, staffIdentity, initialInviteCode, applyMutationSnapshot],
  );

  const storageWarning =
    storageWarningKind === "controller"
      ? t.storageWarningController
      : storageWarningKind === "staff"
        ? t.storageWarningStaff
        : null;

  const authNotice =
    authNoticeKind === "controller_invalid"
      ? t.controllerKeyInvalidNotice
      : null;

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-3.5 py-4 sm:px-6 sm:py-5"
    >
      <div className="min-w-0 flex-1">
        {storageWarning && (
          <div
            role="status"
            className="mb-3 rounded-2xl border border-[#F0D3A8] bg-[#FCEAD0] px-4 py-2.5 text-xs font-medium text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
          >
            {storageWarning}
          </div>
        )}

        {effectiveNotFound || sync.notFound ? (
          <div className="mx-auto max-w-sm space-y-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <Link
                href="/"
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#E7E4DC] bg-white px-3.5 text-xs font-semibold text-[#181817] hover:bg-[#F4F3EF] dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
              >
                <ArrowLeftIcon className="h-4 w-4" />
                <span>{t.backToHomeLink}</span>
              </Link>
              <ThemeLangToggle />
            </div>
            <section className="rounded-[28px] border border-[#E7E4DC] bg-white p-6 text-center shadow-[0_2px_14px_rgba(24,24,22,0.04)] dark:border-[#2C2B27] dark:bg-[#1A1A18]">
              <h1 className="text-lg font-bold text-[#181817] dark:text-[#F5F4F0]">
                {t.sessionNotFoundTitle}
              </h1>
              <p className="mt-1.5 text-sm text-[#66645E] dark:text-[#A3A097]">
                {t.sessionNotFoundBody}
              </p>
              <div className="mt-5">
                <Link
                  href="/"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-[#181817] px-6 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#30302E] active:scale-[0.98] dark:bg-[#F5F4F0] dark:text-[#181817]"
                >
                  {t.backHome}
                </Link>
              </div>
            </section>
          </div>
        ) : isController && controllerKey ? (
          <ControllerDashboard
            sessionId={sessionId}
            controllerKey={controllerKey}
            snapshot={sync.snapshot}
            syncError={sync.syncError}
            syncStale={sync.syncStale}
            lastSyncedAtMs={sync.lastSyncedAtMs}
            lastSyncedAgeSeconds={sync.lastSyncedAgeSeconds}
            alert={alert}
            onMutationSnapshot={sync.applyMutationSnapshot}
          />
        ) : staffIdentity ? (
          <StaffView
            sessionId={sessionId}
            staffIdentity={staffIdentity}
            snapshot={sync.snapshot}
            syncError={sync.syncError}
            syncStale={sync.syncStale}
            lastSyncedAtMs={sync.lastSyncedAtMs}
            lastSyncedAgeSeconds={sync.lastSyncedAgeSeconds}
            alert={alert}
            onMutationSnapshot={sync.applyMutationSnapshot}
            onRenameProctor={handleRenameProctor}
          />
        ) : autoJoining && rememberedProctorName ? (
          <div className="mx-auto max-w-sm py-12">
            <div
              data-testid="auto-joining-status"
              className="rounded-[24px] border border-[#E7E4DC] bg-white p-6 text-center text-sm text-[#66645E] shadow-[0_2px_14px_rgba(24,24,22,0.04)] dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#B5B2A9]"
            >
              {t.autoJoiningAs}{" "}
              <strong className="font-bold text-[#181817] dark:text-[#F5F4F0]">
                {rememberedProctorName}
              </strong>
              …
            </div>
          </div>
        ) : (
          <StaffJoinForm
            sessionId={sessionId}
            initialLabel={rememberedProctorName ?? ""}
            inviteCode={initialInviteCode}
            notice={authNotice}
            onJoined={(identity, snapshot, persisted) => {
              setAuthNoticeKind(null);
              setAutoJoinFailed(false);
              setInMemoryStaffIdentity(identity);
              if (!persisted) setStorageWarningKind("staff");
              sync.applyMutationSnapshot(snapshot);
            }}
          />
        )}
      </div>
      <AuthorFooter />
    </main>
  );
}
