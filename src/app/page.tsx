"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PublicRoomSummary, WindowStatus } from "@/lib/domain/types";
import {
  ApiClientError,
  createSession,
  deleteSession,
  listSessions,
} from "@/lib/client/api";
import {
  clearControllerKey,
  clearStaffIdentity,
  removeRecentSession,
  saveControllerKey,
  useRecentSessions,
} from "@/lib/client/storage";
import {
  describeWindowStatus,
  displayRoomTitle,
  formatRoomCode,
  formatTimeOnly,
} from "@/lib/client/format";
import { resolveExamJoinPath } from "@/lib/client/joinLink";
import { useAppPreferences } from "@/components/AppPreferencesProvider";
import { AuthorFooter } from "@/components/AuthorFooter";
import { ExamTimelineBar } from "@/components/ExamTimelineBar";
import { HomeQrScanner } from "@/components/HomeQrScanner";
import {
  ArrowRightIcon,
  CloseIcon,
  FemaleIcon,
  MaleIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
  UsersIcon,
  WarningIcon,
} from "@/components/Icons";
import { ThemeLangToggle } from "@/components/ThemeLangToggle";

const POLL_ROOMS_MS = 5_000;

function getCardStatusAccent(status: WindowStatus): {
  strip: string;
  dot: string;
  pill: string;
} {
  if (status === "ALLOWED") {
    return {
      strip: "bg-emerald-500 dark:bg-emerald-400",
      dot: "bg-emerald-500 dark:bg-emerald-400",
      pill: "border-emerald-200/90 bg-emerald-50/90 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300",
    };
  }
  if (
    status === "BEFORE_START" ||
    status === "FIRST_30_MIN" ||
    status === "LAST_20_MIN"
  ) {
    return {
      strip: "bg-amber-500 dark:bg-amber-400",
      dot: "bg-amber-500 dark:bg-amber-400",
      pill: "border-amber-200/90 bg-amber-50/90 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300",
    };
  }
  return {
    strip: "bg-zinc-300 dark:bg-zinc-600",
    dot: "bg-zinc-400 dark:bg-zinc-500",
    pill: "border-zinc-200 bg-zinc-100/90 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300",
  };
}

function formatLocalizedDate(ms: number, locale: "en" | "th"): string {
  try {
    return new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toDateString();
  }
}

export default function HomePage() {
  const router = useRouter();
  const { locale, t } = useAppPreferences();
  const recentSessions = useRecentSessions();

  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [roomsError, setRoomsError] = useState(false);
  const [lastFetchedAtMs, setLastFetchedAtMs] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Real-time exam hall clock (client-mounted to avoid SSR hydration mismatch)
  const [nowMs, setNowMs] = useState<number | null>(null);
  const serverOffsetRef = useRef<number>(0);

  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [codeInput, setCodeInput] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const [deletingRoomCode, setDeletingRoomCode] = useState<string | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const roleByRoomId = useMemo(() => {
    const map = new Map<string, "controller" | "staff">();
    for (const item of recentSessions) {
      const upper = item.sessionId.toUpperCase();
      if (!map.has(upper) || item.role === "controller") {
        map.set(upper, item.role);
      }
    }
    return map;
  }, [recentSessions]);

  const telemetry = useMemo(() => {
    let proctors = 0;
    let occupiedLanes = 0;
    let waiting = 0;
    for (const room of rooms) {
      proctors += room.staffCount;
      occupiedLanes += (room.inBathroom.M ? 1 : 0) + (room.inBathroom.F ? 1 : 0);
      waiting += room.queuedCount.M + room.queuedCount.F;
    }
    return {
      activeRooms: rooms.length,
      proctors,
      occupiedLanes,
      waiting,
    };
  }, [rooms]);

  const fetchRooms = useCallback(async (signal?: AbortSignal) => {
    const res = await listSessions(signal);
    const localNow = Date.now();
    if (typeof res.serverNowMs === "number" && Number.isFinite(res.serverNowMs)) {
      serverOffsetRef.current = res.serverNowMs - localNow;
    }
    setRooms(res.rooms);
    setRoomsError(false);
    setLastFetchedAtMs(localNow);
    setRoomsLoaded(true);
  }, []);

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchRooms();
    } catch {
      setRoomsError(true);
      setRoomsLoaded(true);
    } finally {
      setRefreshing(false);
    }
  }, [fetchRooms]);

  useEffect(() => {
    const tick = () => setNowMs(Date.now() + serverOffsetRef.current);
    tick();
    const id = window.setInterval(tick, 1_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    const poll = () => {
      void fetchRooms().catch(() => {
        if (!active) return;
        setRoomsError(true);
        setRoomsLoaded(true);
      });
    };
    poll();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        poll();
      }
    }, POLL_ROOMS_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") {
        poll();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [fetchRooms]);

  const handleCreateSession = async () => {
    if (creatingRef.current) return;
    creatingRef.current = true;
    setCreating(true);
    setCreateError(null);
    try {
      const res = await createSession();
      saveControllerKey(res.sessionId, res.controllerKey);
      router.push(res.controllerUrl);
    } catch (err) {
      creatingRef.current = false;
      setCreateError(err instanceof ApiClientError ? err.message : t.unableToStart);
      setCreating(false);
    }
  };

  const handleJoinByCode = (e: FormEvent) => {
    e.preventDefault();
    const destination = resolveExamJoinPath(codeInput, window.location.origin, false);
    if (!destination) {
      setJoinError(t.roomCodeError);
      return;
    }
    setJoinError(null);
    router.push(destination);
  };

  const handleConfirmDeleteRoom = async (roomId: string, code: string) => {
    if (deletePending) return;
    const normalized = deleteConfirmInput.replace(/[\s·-]+/g, "").toUpperCase();
    if (normalized !== code) {
      setDeleteError(t.deleteRoomMismatch);
      return;
    }
    setDeletePending(true);
    setDeleteError(null);
    try {
      await deleteSession(roomId, { confirmRoomCode: normalized });
      clearControllerKey(roomId);
      clearStaffIdentity(roomId);
      removeRecentSession(roomId);
      setRooms((prev) => prev.filter((item) => item.id !== roomId));
      setDeletingRoomCode(null);
      setDeleteConfirmInput("");
      void fetchRooms().catch(() => {});
    } catch (err) {
      setDeleteError(
        err instanceof ApiClientError ? err.message : t.deleteRoomFailed,
      );
    } finally {
      setDeletePending(false);
    }
  };

  const displayClock = nowMs !== null ? formatTimeOnly(nowMs) : "--:--:--";
  const displayDate = nowMs !== null ? formatLocalizedDate(nowMs, locale) : "\u00A0";
  const hasTelemetry = roomsLoaded && (!roomsError || lastFetchedAtMs !== null);

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col justify-between px-3.5 py-4 sm:px-6 sm:py-6"
    >
      <div className="min-w-0 space-y-5">
        {/* Top Utility Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex min-h-[44px] min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200/90 bg-white shadow-2xs dark:border-zinc-800 dark:bg-[#161922]"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  roomsError
                    ? "bg-amber-500"
                    : "bg-emerald-600 dark:bg-emerald-400"
                }`}
              />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                {t.appName}
              </h1>
              <p className="hidden text-[11px] font-medium text-zinc-500 sm:block dark:text-zinc-400">
                {t.bathroomQueue}
              </p>
            </div>
          </div>
          <ThemeLangToggle />
        </header>

        {/* Tactical Live Hall Pulse Hero */}
        <section
          aria-label={t.hallClockLabel}
          data-testid="hall-pulse-hero"
          className="rounded-2xl border border-zinc-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:p-5 dark:border-zinc-800 dark:bg-[#161922]"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
            {/* Live Exam Hall Clock */}
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200/80 bg-zinc-50 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-zinc-600 uppercase dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-300">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      roomsError
                        ? "bg-amber-500"
                        : roomsLoaded
                          ? "bg-emerald-500"
                          : "bg-zinc-400"
                    }`}
                  />
                  <span>{t.hallClockLabel}</span>
                </span>
                {roomsLoaded && !roomsError && (
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {t.liveSync}
                  </span>
                )}
                {roomsError && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
                    {t.staleBadge}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <time
                  data-testid="hall-live-clock"
                  className="font-mono text-3xl font-bold tracking-tight text-zinc-950 tabular-nums sm:text-4xl dark:text-zinc-50"
                >
                  {displayClock}
                </time>
                <span
                  data-testid="hall-live-date"
                  className="text-xs font-medium text-zinc-500 sm:text-sm dark:text-zinc-400"
                >
                  {displayDate}
                </span>
              </div>
            </div>

            {/* Live Aggregated Telemetry Pills */}
            <div
              data-testid="hall-telemetry-grid"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-auto lg:min-w-[420px]"
            >
              <div className="min-w-0 rounded-xl border border-zinc-200/80 bg-zinc-50/75 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/55">
                <p className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {t.activeRoomsMetric}
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      telemetry.activeRooms > 0
                        ? "bg-emerald-500"
                        : "bg-zinc-300 dark:bg-zinc-600"
                    }`}
                  />
                  <span className="font-mono text-lg font-bold text-zinc-950 tabular-nums sm:text-xl dark:text-zinc-50">
                    {hasTelemetry ? telemetry.activeRooms : "—"}
                  </span>
                </div>
              </div>

              <div className="min-w-0 rounded-xl border border-zinc-200/80 bg-zinc-50/75 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/55">
                <p className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {t.proctorsOnDutyMetric}
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <UsersIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
                  <span className="font-mono text-lg font-bold text-zinc-950 tabular-nums sm:text-xl dark:text-zinc-50">
                    {hasTelemetry ? telemetry.proctors : "—"}
                  </span>
                </div>
              </div>

              <div className="min-w-0 rounded-xl border border-zinc-200/80 bg-zinc-50/75 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/55">
                <p className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {t.lanesActiveMetric}
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      telemetry.occupiedLanes > 0
                        ? "bg-amber-500"
                        : "bg-emerald-500/75"
                    }`}
                  />
                  <span className="font-mono text-lg font-bold text-zinc-950 tabular-nums sm:text-xl dark:text-zinc-50">
                    {hasTelemetry ? telemetry.occupiedLanes : "—"}
                  </span>
                </div>
              </div>

              <div className="min-w-0 rounded-xl border border-zinc-200/80 bg-zinc-50/75 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/55">
                <p className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {t.waitingQueueMetric}
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      telemetry.waiting > 0
                        ? "bg-sky-500"
                        : "bg-zinc-300 dark:bg-zinc-600"
                    }`}
                  />
                  <span className="font-mono text-lg font-bold text-zinc-950 tabular-nums sm:text-xl dark:text-zinc-50">
                    {hasTelemetry ? telemetry.waiting : "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Integrated Command Dock: 6-Char Code + 1-Tap QR + Join + New Exam Room */}
          <div
            aria-label={t.commandDockLabel}
            className="mt-4 border-t border-zinc-200/80 pt-4 dark:border-zinc-800"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <form
                onSubmit={handleJoinByCode}
                className="flex min-w-0 flex-1 items-center gap-1.5"
                noValidate
              >
                <label htmlFor="join-session-input" className="sr-only">
                  {t.roomCodeAria}
                </label>
                <input
                  id="join-session-input"
                  name="roomCode"
                  type="text"
                  inputMode="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={120}
                  value={codeInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    // Auto-uppercase short room codes while preserving pasted URLs
                    setCodeInput(val.includes("/") ? val : val.toUpperCase());
                    if (joinError) setJoinError(null);
                  }}
                  placeholder={t.roomCodePlaceholder}
                  className="h-11 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-zinc-50/90 px-3.5 font-mono text-sm font-semibold tracking-wider text-zinc-950 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900/75 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400"
                />
                <HomeQrScanner onJoin={(path) => router.push(path)} iconOnly />
                <button
                  type="submit"
                  aria-label={t.joinSessionAria}
                  title={t.joinButton}
                  className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-900 transition-[background-color,transform] duration-150 hover:bg-zinc-100 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none min-[380px]:px-3.5 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  <span className="hidden min-[380px]:inline">{t.joinButton}</span>
                  <ArrowRightIcon className="h-4 w-4 shrink-0" />
                </button>
              </form>

              <span
                aria-hidden="true"
                className="hidden h-7 w-px shrink-0 bg-zinc-200 sm:block dark:bg-zinc-800"
              />

              <button
                type="button"
                data-testid="create-room-button"
                disabled={creating}
                onClick={() => void handleCreateSession()}
                aria-label={t.createExamAria}
                className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 text-xs font-semibold text-white shadow-2xs transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <PlusIcon className="h-4 w-4 shrink-0" />
                <span>{creating ? t.starting : t.newExamRoomBtn}</span>
              </button>
            </div>

            {(joinError || createError) && (
              <div
                role="alert"
                className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
              >
                {joinError ?? createError}
              </div>
            )}
          </div>
        </section>

        {/* Live Open Rooms Directory */}
        <section
          aria-label={t.openRoomsTitle}
          data-testid="open-rooms-section"
          className="min-w-0 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                  {t.openRoomsTitle}
                </h2>
                <span className="rounded-md bg-zinc-200/75 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-700 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
                  {rooms.length}
                </span>
              </div>
              {lastFetchedAtMs !== null && (
                <span
                  data-testid="rooms-freshness"
                  className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                    roomsError
                      ? "bg-amber-100 font-semibold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      roomsError ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                  />
                  <span>
                    {roomsError ? `${t.staleBadge} · ` : `${t.updatedAtPrefix} `}
                    {formatTimeOnly(lastFetchedAtMs)}
                  </span>
                </span>
              )}
            </div>

            <button
              type="button"
              data-testid="refresh-rooms-button"
              onClick={() => void handleManualRefresh()}
              aria-label={t.refreshRoomsAria}
              title={t.refreshRoomsAria}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-transparent text-zinc-500 transition-[background-color,color,transform] duration-150 hover:border-zinc-200/80 hover:bg-white hover:text-zinc-900 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-400 dark:hover:border-zinc-800 dark:hover:bg-[#161922] dark:hover:text-zinc-100"
            >
              <RefreshIcon className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Explicit Error & Retry Banner (never disguised as "No open rooms") */}
          {roomsError && (
            <div
              role="alert"
              data-testid="rooms-error-banner"
              className="flex flex-col gap-3 rounded-xl border border-amber-300/90 bg-amber-50/90 p-3.5 text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/80 dark:bg-amber-950/45 dark:text-amber-100"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <WarningIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold sm:text-sm">
                    {t.roomsErrorTitle}
                  </p>
                  <p className="text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                    {t.roomsErrorBody}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="rooms-retry-button"
                disabled={refreshing}
                onClick={() => void handleManualRefresh()}
                className="inline-flex h-11 min-w-[88px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-4 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-amber-800 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none disabled:opacity-50 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400"
              >
                <RefreshIcon className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                <span>{t.retryBtn}</span>
              </button>
            </div>
          )}

          {!roomsLoaded ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-xl border border-zinc-200/80 bg-white/70 dark:border-zinc-800 dark:bg-[#161922]/70"
                />
              ))}
            </div>
          ) : rooms.length === 0 ? (
            !roomsError && (
              <div
                data-testid="empty-open-rooms"
                className="rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6 dark:border-zinc-800 dark:bg-[#161922]"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                      {t.noOpenRooms}
                    </p>
                    <p className="max-w-xl text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                      {t.commandDockLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="empty-create-room-button"
                    disabled={creating}
                    onClick={() => void handleCreateSession()}
                    className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-emerald-800 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    <PlusIcon className="h-4 w-4 shrink-0" />
                    <span>{creating ? t.starting : t.createFirstRoomBtn}</span>
                  </button>
                </div>

                {/* 3-Step Exam-Day Flow Preview */}
                <ol className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      step: "01",
                      title: t.emptyStep1Title,
                      desc: t.emptyStep1Desc,
                    },
                    {
                      step: "02",
                      title: t.emptyStep2Title,
                      desc: t.emptyStep2Desc,
                    },
                    {
                      step: "03",
                      title: t.emptyStep3Title,
                      desc: t.emptyStep3Desc,
                    },
                  ].map((item) => (
                    <li
                      key={item.step}
                      className="min-w-0 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/50"
                    >
                      <span className="inline-flex h-6 items-center rounded-md border border-zinc-200 bg-white px-1.5 font-mono text-[11px] font-bold text-zinc-700 tabular-nums dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                        {item.step}
                      </span>
                      <p className="mt-2 text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {item.desc}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            )
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {rooms.map((room) => {
                const code = room.roomCode.toUpperCase();
                const savedRole = roleByRoomId.get(code) ?? null;
                const isHost = savedRole === "controller";
                const windowMeta = describeWindowStatus(
                  room.windowStatus,
                  room.examConfig,
                  locale,
                );
                const accent = getCardStatusAccent(room.windowStatus);
                const effectiveRoomNowMs =
                  (nowMs ?? room.createdAt) + (room.examConfig?.clockOffsetMs ?? 0);

                return (
                  <li
                    key={room.id}
                    data-testid={`open-room-${code}`}
                    className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-zinc-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[border-color,box-shadow] duration-150 hover:border-zinc-300 hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)] dark:border-zinc-800 dark:bg-[#161922] dark:hover:border-zinc-700"
                  >
                    {/* Crisp Top Status Accent Strip */}
                    <div aria-hidden="true" className={`h-1 w-full ${accent.strip}`} />

                    <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                      {/* Header: Title + Code Pill + Host Badge */}
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span
                              title={windowMeta.label}
                              className={`h-2 w-2 shrink-0 rounded-full ${accent.dot}`}
                            />
                            <h3 className="truncate text-sm font-semibold text-zinc-950 sm:text-[15px] dark:text-zinc-50">
                              {displayRoomTitle(room.roomName, code, locale)}
                            </h3>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {isHost && (
                              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                {t.controllerBadge}
                              </span>
                            )}
                            <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-zinc-700 tabular-nums dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200">
                              {formatRoomCode(code)}
                            </span>
                          </div>
                        </div>

                        {/* Status Pill + Proctor Count */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${accent.pill}`}
                          >
                            {windowMeta.label}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                            <UsersIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>{room.staffCount}</span>
                            <span className="font-sans text-[11px]">
                              {t.proctorsCountLabel}
                            </span>
                          </span>
                        </div>
                      </div>

                      {/* Mini Exam Timeline Bar */}
                      <div className="space-y-1">
                        {room.examConfig ? (
                          <ExamTimelineBar
                            examConfig={room.examConfig}
                            effectiveNowMs={effectiveRoomNowMs}
                            windowStatus={room.windowStatus}
                            showTicks
                            showNeedle
                          />
                        ) : (
                          <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-zinc-200/90 bg-zinc-50/60 px-2.5 py-1.5 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
                            <span>{t.notScheduledShort}</span>
                            <span className="h-1.5 w-16 rounded-full bg-zinc-200 dark:bg-zinc-800" />
                          </div>
                        )}
                      </div>

                      {/* Dual M / F Lane Status Badges */}
                      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                        <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-zinc-200/80 bg-zinc-50/75 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900/55">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <MaleIcon className="h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-400" />
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                room.inBathroom.M
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                              }`}
                            />
                            <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">
                              {room.inBathroom.M ? t.inUseShort : t.vacant}
                            </span>
                          </div>
                          <span
                            title={`${room.queuedCount.M} ${t.waitingShort}`}
                            className="shrink-0 rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-700 tabular-nums ring-1 ring-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700"
                          >
                            {room.queuedCount.M}
                          </span>
                        </div>

                        <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-zinc-200/80 bg-zinc-50/75 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900/55">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <FemaleIcon className="h-3.5 w-3.5 shrink-0 text-rose-700 dark:text-rose-400" />
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                room.inBathroom.F
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                              }`}
                            />
                            <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">
                              {room.inBathroom.F ? t.inUseShort : t.vacant}
                            </span>
                          </div>
                          <span
                            title={`${room.queuedCount.F} ${t.waitingShort}`}
                            className="shrink-0 rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-700 tabular-nums ring-1 ring-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700"
                          >
                            {room.queuedCount.F}
                          </span>
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="space-y-2 pt-0.5">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/s/${encodeURIComponent(code)}`}
                            data-testid={`join-room-${code}`}
                            className={`inline-flex h-11 min-w-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                              isHost
                                ? "bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                                : "border border-zinc-200 bg-zinc-50 text-zinc-900 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                            }`}
                          >
                            <span>{isHost ? t.openRoomBtn : t.joinButton}</span>
                            <ArrowRightIcon className="h-3.5 w-3.5 shrink-0" />
                          </Link>
                          {savedRole && (
                            <button
                              type="button"
                              data-testid={`forget-room-${code}`}
                              onClick={() => {
                                clearControllerKey(room.id);
                                clearStaffIdentity(room.id);
                                removeRecentSession(room.id);
                              }}
                              aria-label={t.dismissRecentAria}
                              title={t.dismissRecentAria}
                              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200/90 bg-white text-zinc-500 transition-[background-color,color,transform] duration-150 hover:bg-zinc-100 hover:text-zinc-900 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                            >
                              <CloseIcon className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            data-testid={`delete-room-${code}`}
                            aria-expanded={deletingRoomCode === code}
                            onClick={() => {
                              if (deletingRoomCode === code) {
                                setDeletingRoomCode(null);
                                setDeleteConfirmInput("");
                                setDeleteError(null);
                              } else {
                                setDeletingRoomCode(code);
                                setDeleteConfirmInput("");
                                setDeleteError(null);
                              }
                            }}
                            aria-label={`${t.deleteRoomAria} ${code}`}
                            title={t.deleteRoomAria}
                            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-[background-color,color,transform] duration-150 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none ${
                              deletingRoomCode === code
                                ? "border-rose-700 bg-rose-700 text-white"
                                : "border-rose-200/90 bg-white text-rose-600 hover:bg-rose-50 hover:text-rose-800 dark:border-rose-900/70 dark:bg-zinc-900 dark:text-rose-400 dark:hover:bg-rose-950/50"
                            }`}
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>

                        {deletingRoomCode === code && (
                          <form
                            data-testid={`delete-room-confirm-panel-${code}`}
                            onSubmit={(e) => {
                              e.preventDefault();
                              void handleConfirmDeleteRoom(room.id, code);
                            }}
                            className="space-y-2 rounded-lg border border-rose-200 bg-rose-50/90 p-2.5 dark:border-rose-800/70 dark:bg-rose-950/45"
                          >
                            <label
                              htmlFor={`delete-code-${code}`}
                              className="block text-[11px] font-medium text-rose-900 dark:text-rose-200"
                            >
                              {t.deleteRoomPrompt}:{" "}
                              <strong className="font-mono tracking-wider">
                                {code}
                              </strong>
                            </label>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                id={`delete-code-${code}`}
                                data-testid={`delete-room-code-input-${code}`}
                                type="text"
                                autoCapitalize="characters"
                                autoComplete="off"
                                spellCheck={false}
                                maxLength={12}
                                value={deleteConfirmInput}
                                onChange={(e) => {
                                  setDeleteConfirmInput(
                                    e.target.value.toUpperCase(),
                                  );
                                  if (deleteError) setDeleteError(null);
                                }}
                                placeholder={code}
                                className="h-11 min-w-[100px] flex-1 rounded-lg border border-rose-300 bg-white px-2.5 font-mono text-xs font-semibold tracking-wider text-zinc-950 placeholder:text-zinc-400 focus:border-rose-600 focus:outline-none dark:border-rose-800 dark:bg-zinc-900 dark:text-zinc-50"
                              />
                              <button
                                type="submit"
                                data-testid={`confirm-delete-room-${code}`}
                                disabled={
                                  deletePending ||
                                  deleteConfirmInput
                                    .replace(/[\s·-]+/g, "")
                                    .toUpperCase() !== code
                                }
                                className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                              >
                                {deletePending
                                  ? t.deletingRoom
                                  : t.confirmEndRoom}
                              </button>
                              <button
                                type="button"
                                disabled={deletePending}
                                onClick={() => {
                                  setDeletingRoomCode(null);
                                  setDeleteConfirmInput("");
                                  setDeleteError(null);
                                }}
                                className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                              >
                                {t.cancel}
                              </button>
                            </div>
                            {deleteError && (
                              <p
                                role="alert"
                                className="text-[11px] font-medium text-rose-800 dark:text-rose-200"
                              >
                                {deleteError}
                              </p>
                            )}
                          </form>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <AuthorFooter />
    </main>
  );
}
