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

function MetricRing({
  ratio,
  accent,
}: {
  ratio: number;
  accent: "ink" | "sage" | "orange" | "mist";
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const r = 10;
  const c = 2 * Math.PI * r;
  const dash = clamped > 0 ? Math.max(c * 0.14, c * clamped) : 0;
  const strokeClass =
    accent === "orange"
      ? "stroke-[#E8641A] dark:stroke-[#F2823E]"
      : accent === "sage"
        ? "stroke-[#2D7A47] dark:stroke-[#6AC483]"
        : accent === "mist"
          ? "stroke-[#2B6BA8] dark:stroke-[#7BB4E8]"
          : "stroke-[#181817] dark:stroke-[#F5F4F0]";

  return (
    <svg
      viewBox="0 0 26 26"
      aria-hidden="true"
      className="h-6 w-6 shrink-0 -rotate-90"
    >
      <circle
        cx="13"
        cy="13"
        r={r}
        fill="none"
        strokeWidth="2.8"
        className="stroke-[#DFDCD4] dark:stroke-[#383630]"
      />
      {dash > 0 && (
        <circle
          cx="13"
          cy="13"
          r={r}
          fill="none"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          className={strokeClass}
        />
      )}
    </svg>
  );
}

function getCardStatusAccent(status: WindowStatus): {
  dot: string;
  pill: string;
} {
  if (status === "ALLOWED") {
    return {
      dot: "bg-[#2D7A47] dark:bg-[#6AC483]",
      pill: "border-[#C7E3BC] bg-[#E2F2DB] text-[#174024] dark:border-[#2B4B34] dark:bg-[#19291E] dark:text-[#A9DFB4]",
    };
  }
  if (
    status === "BEFORE_START" ||
    status === "FIRST_30_MIN" ||
    status === "LAST_20_MIN"
  ) {
    return {
      dot: "bg-[#E8641A] dark:bg-[#F2823E]",
      pill: "border-[#F0D3A8] bg-[#FCEAD0] text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]",
    };
  }
  return {
    dot: "bg-[#8A877F] dark:bg-[#8E8B82]",
    pill: "border-[#E0DDD4] bg-[#F4F3EF] text-[#4E4C46] dark:border-[#34332E] dark:bg-[#242320] dark:text-[#CBC8BF]",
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
  const totalLanes = Math.max(1, telemetry.activeRooms * 2);

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col justify-between px-3.5 py-4 sm:px-6 sm:py-6"
    >
      <div className="min-w-0 space-y-6">
        {/* Two-Tone Editorial Header + Circular Controls */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex min-h-[44px] min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#181817] text-white shadow-[0_2px_8px_rgba(24,24,22,0.12)] dark:bg-[#F5F4F0] dark:text-[#181817]"
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  roomsError ? "bg-[#E8641A]" : "bg-[#7ED487] dark:bg-[#2D7A47]"
                }`}
              />
            </span>
            <div className="min-w-0 leading-tight">
              <h1 className="truncate text-lg font-bold tracking-tight text-[#181817] sm:text-xl dark:text-[#F5F4F0]">
                {t.appName}
              </h1>
              <p className="truncate text-xs font-medium text-[#7C7971] dark:text-[#9D9A91]">
                {t.bathroomQueue}
              </p>
            </div>
          </div>
          <ThemeLangToggle />
        </header>

        {/* Elevated White Main Sheet: Hall Pulse + Metric Tiles + Pill Command Dock */}
        <section
          aria-label={t.hallClockLabel}
          data-testid="hall-pulse-hero"
          className="rounded-[28px] border border-[#E7E4DC] bg-white p-4 shadow-[0_2px_16px_rgba(24,24,22,0.04)] sm:p-6 dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:shadow-none"
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            {/* Clean Minimalist Live Clock */}
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F3EF] px-3 py-1 text-[11px] font-semibold text-[#5E5C56] dark:bg-[#242320] dark:text-[#B5B2A9]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      roomsError
                        ? "bg-[#E8641A]"
                        : roomsLoaded
                          ? "bg-[#2D7A47] dark:bg-[#6AC483]"
                          : "bg-[#9E9B93]"
                    }`}
                  />
                  <span>{t.hallClockLabel}</span>
                </span>
                {roomsLoaded && !roomsError && (
                  <span className="rounded-full bg-[#E2F2DB] px-2.5 py-1 text-[11px] font-semibold text-[#174024] dark:bg-[#19291E] dark:text-[#A9DFB4]">
                    {t.liveSync}
                  </span>
                )}
                {roomsError && (
                  <span className="rounded-full bg-[#C94D0C] px-2.5 py-1 text-[11px] font-semibold text-white">
                    {t.staleBadge}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                <time
                  data-testid="hall-live-clock"
                  className="font-mono text-3xl font-light tracking-tight text-[#181817] tabular-nums sm:text-5xl dark:text-[#F5F4F0]"
                >
                  {displayClock}
                </time>
                <span
                  data-testid="hall-live-date"
                  className="text-xs font-medium text-[#66645E] sm:text-sm dark:text-[#A3A097]"
                >
                  {displayDate}
                </span>
              </div>
            </div>

            {/* 2x2 / 4-Up Smart-Utility Metric Tiles with Minimal Radial Rings */}
            <div
              data-testid="hall-telemetry-grid"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-auto lg:min-w-[440px]"
            >
              <div
                className={`flex min-w-0 flex-col justify-between gap-2.5 rounded-[20px] p-3.5 transition-colors ${
                  telemetry.activeRooms > 0
                    ? "bg-[#E2F2DB]/75 dark:bg-[#19291E]"
                    : "bg-[#F4F3EF] dark:bg-[#242320]"
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-[#4E4C46] dark:text-[#C5C2B8]">
                    {t.activeRoomsMetric}
                  </p>
                  <MetricRing
                    ratio={telemetry.activeRooms > 0 ? Math.min(1, telemetry.activeRooms / 6) : 0}
                    accent="sage"
                  />
                </div>
                <span className="font-mono text-2xl font-semibold tracking-tight text-[#181817] tabular-nums dark:text-[#F5F4F0]">
                  {hasTelemetry ? telemetry.activeRooms : "—"}
                </span>
              </div>

              <div className="flex min-w-0 flex-col justify-between gap-2.5 rounded-[20px] bg-[#F4F3EF] p-3.5 dark:bg-[#242320]">
                <div className="flex items-start justify-between gap-1.5">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-[#4E4C46] dark:text-[#C5C2B8]">
                    {t.proctorsOnDutyMetric}
                  </p>
                  <MetricRing
                    ratio={telemetry.proctors > 0 ? Math.min(1, telemetry.proctors / 12) : 0}
                    accent="ink"
                  />
                </div>
                <span className="font-mono text-2xl font-semibold tracking-tight text-[#181817] tabular-nums dark:text-[#F5F4F0]">
                  {hasTelemetry ? telemetry.proctors : "—"}
                </span>
              </div>

              <div
                className={`flex min-w-0 flex-col justify-between gap-2.5 rounded-[20px] p-3.5 transition-colors ${
                  telemetry.occupiedLanes > 0
                    ? "bg-[#FCEAD0]/85 dark:bg-[#2C2014]"
                    : "bg-[#F4F3EF] dark:bg-[#242320]"
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-[#4E4C46] dark:text-[#C5C2B8]">
                    {t.lanesActiveMetric}
                  </p>
                  <MetricRing
                    ratio={telemetry.occupiedLanes / totalLanes}
                    accent="orange"
                  />
                </div>
                <span className="font-mono text-2xl font-semibold tracking-tight text-[#181817] tabular-nums dark:text-[#F5F4F0]">
                  {hasTelemetry ? telemetry.occupiedLanes : "—"}
                </span>
              </div>

              <div
                className={`flex min-w-0 flex-col justify-between gap-2.5 rounded-[20px] p-3.5 transition-colors ${
                  telemetry.waiting > 0
                    ? "bg-[#E5EFF7]/85 dark:bg-[#162330]"
                    : "bg-[#F4F3EF] dark:bg-[#242320]"
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-[#4E4C46] dark:text-[#C5C2B8]">
                    {t.waitingQueueMetric}
                  </p>
                  <MetricRing
                    ratio={telemetry.waiting > 0 ? Math.min(1, telemetry.waiting / 10) : 0}
                    accent="mist"
                  />
                </div>
                <span className="font-mono text-2xl font-semibold tracking-tight text-[#181817] tabular-nums dark:text-[#F5F4F0]">
                  {hasTelemetry ? telemetry.waiting : "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Pill Search/Code Input + Circular Action Buttons + Solid Pill New Room CTA */}
          <div
            aria-label={t.commandDockLabel}
            className="mt-5 border-t border-[#ECE9E2] pt-4 dark:border-[#2C2B27]"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <form
                onSubmit={handleJoinByCode}
                className="flex min-w-0 flex-1 items-center gap-2"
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
                    setCodeInput(val.includes("/") ? val : val.toUpperCase());
                    if (joinError) setJoinError(null);
                  }}
                  placeholder={t.roomCodePlaceholder}
                  className="h-12 min-w-0 flex-1 rounded-full border border-transparent bg-[#F4F3EF] px-4 font-mono text-sm font-semibold tracking-wider text-[#181817] placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[#78756D] transition-[background-color,border-color] duration-150 focus:border-[#181817] focus:bg-white focus:outline-none dark:bg-[#242320] dark:text-[#F5F4F0] dark:placeholder:text-[#8E8B82] dark:focus:border-[#F5F4F0] dark:focus:bg-[#1A1A18]"
                />
                <HomeQrScanner onJoin={(path) => router.push(path)} iconOnly />
                <button
                  type="submit"
                  aria-label={t.joinSessionAria}
                  title={t.joinButton}
                  className="inline-flex h-12 min-w-[48px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#181817] px-4 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#30302E] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:ring-offset-2 focus-visible:outline-none dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
                >
                  <span className="hidden min-[380px]:inline">{t.joinButton}</span>
                  <ArrowRightIcon className="h-4 w-4 shrink-0" />
                </button>
              </form>

              <span
                aria-hidden="true"
                className="hidden h-7 w-px shrink-0 bg-[#E7E4DC] sm:block dark:bg-[#2C2B27]"
              />

              <button
                type="button"
                data-testid="create-room-button"
                disabled={creating}
                onClick={() => void handleCreateSession()}
                aria-label={t.createExamAria}
                className="inline-flex h-12 min-w-[48px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#181817] px-5 text-xs font-semibold text-white shadow-[0_2px_10px_rgba(24,24,22,0.12)] transition-[background-color,transform] duration-150 hover:bg-[#30302E] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50 dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
              >
                <PlusIcon className="h-4 w-4 shrink-0" />
                <span>{creating ? t.starting : t.newExamRoomBtn}</span>
              </button>
            </div>

            {(joinError || createError) && (
              <div
                role="alert"
                className="mt-3 rounded-2xl border border-[#F2C3C3] bg-[#FCE7E7] px-4 py-2.5 text-xs font-medium text-[#7A1C1C] dark:border-[#4F2528] dark:bg-[#2E1719] dark:text-[#F8B4B4]"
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
          className="min-w-0 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight text-[#181817] dark:text-[#F5F4F0]">
                  {t.openRoomsTitle}
                </h2>
                <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#181817] px-2 font-mono text-[11px] font-semibold text-white tabular-nums dark:bg-[#F5F4F0] dark:text-[#181817]">
                  {rooms.length}
                </span>
              </div>
              {lastFetchedAtMs !== null && (
                <span
                  data-testid="rooms-freshness"
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] tabular-nums ${
                    roomsError
                      ? "bg-[#FCEAD0] font-semibold text-[#5C3108] dark:bg-[#2C2014] dark:text-[#F8C88A]"
                      : "text-[#66645E] dark:text-[#A3A097]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      roomsError ? "bg-[#E8641A]" : "bg-[#2D7A47] dark:bg-[#6AC483]"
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
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E7E4DC] bg-white text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-[background-color,color,transform] duration-150 hover:bg-[#F4F3EF] active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
            >
              <RefreshIcon className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Explicit Error & Retry Banner */}
          {roomsError && (
            <div
              role="alert"
              data-testid="rooms-error-banner"
              className="flex flex-col gap-3 rounded-[22px] border border-[#F0D3A8] bg-[#FCEAD0] p-4 text-[#5C3108] sm:flex-row sm:items-center sm:justify-between dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <WarningIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#C94D0C] dark:text-[#F2823E]" />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-semibold sm:text-sm">
                    {t.roomsErrorTitle}
                  </p>
                  <p className="text-xs leading-relaxed opacity-90">
                    {t.roomsErrorBody}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="rooms-retry-button"
                disabled={refreshing}
                onClick={() => void handleManualRefresh()}
                className="inline-flex h-11 min-w-[92px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#C94D0C] px-4 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#B24209] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#181817] focus-visible:outline-none disabled:opacity-50"
              >
                <RefreshIcon className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                <span>{t.retryBtn}</span>
              </button>
            </div>
          )}

          {!roomsLoaded ? (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-52 animate-pulse rounded-[24px] border border-[#E7E4DC] bg-white/75 dark:border-[#2C2B27] dark:bg-[#1A1A18]/75"
                />
              ))}
            </div>
          ) : rooms.length === 0 ? (
            !roomsError && (
              <div
                data-testid="empty-open-rooms"
                className="rounded-[26px] border border-[#E7E4DC] bg-white p-5 shadow-[0_2px_14px_rgba(24,24,22,0.04)] sm:p-6 dark:border-[#2C2B27] dark:bg-[#1A1A18]"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <p className="text-base font-bold text-[#181817] dark:text-[#F5F4F0]">
                      {t.noOpenRooms}
                    </p>
                    <p className="max-w-xl text-xs leading-relaxed text-[#66645E] dark:text-[#A3A097]">
                      {t.commandDockLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="empty-create-room-button"
                    disabled={creating}
                    onClick={() => void handleCreateSession()}
                    className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#181817] px-5 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#30302E] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none disabled:opacity-50 dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
                  >
                    <PlusIcon className="h-4 w-4 shrink-0" />
                    <span>{creating ? t.starting : t.createFirstRoomBtn}</span>
                  </button>
                </div>

                {/* Soft Pastel 3-Step Flow Cards */}
                <ol className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    {
                      step: "01",
                      title: t.emptyStep1Title,
                      desc: t.emptyStep1Desc,
                      tint: "bg-[#E2F2DB]/75 dark:bg-[#19291E]",
                    },
                    {
                      step: "02",
                      title: t.emptyStep2Title,
                      desc: t.emptyStep2Desc,
                      tint: "bg-[#FCEAD0]/80 dark:bg-[#2C2014]",
                    },
                    {
                      step: "03",
                      title: t.emptyStep3Title,
                      desc: t.emptyStep3Desc,
                      tint: "bg-[#E5EFF7]/80 dark:bg-[#162330]",
                    },
                  ].map((item) => (
                    <li
                      key={item.step}
                      className={`min-w-0 rounded-[20px] p-4 ${item.tint}`}
                    >
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#181817] font-mono text-[11px] font-bold text-white tabular-nums dark:bg-[#F5F4F0] dark:text-[#181817]">
                        {item.step}
                      </span>
                      <p className="mt-3 text-xs font-bold text-[#181817] dark:text-[#F5F4F0]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#4E4C46] dark:text-[#C5C2B8]">
                        {item.desc}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            )
          ) : (
            <ul className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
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
                    className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-[#E7E4DC] bg-white p-4 shadow-[0_2px_12px_rgba(24,24,22,0.03)] transition-[border-color,box-shadow] duration-150 hover:border-[#D4D0C6] hover:shadow-[0_6px_20px_rgba(24,24,22,0.06)] sm:p-5 dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:shadow-none dark:hover:border-[#3D3C36]"
                  >
                    <div className="flex flex-1 flex-col justify-between gap-4">
                      {/* Header: Title + Code Pill + Host Pill */}
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span
                              title={windowMeta.label}
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${accent.dot}`}
                            />
                            <h3 className="truncate text-base font-bold tracking-tight text-[#181817] dark:text-[#F5F4F0]">
                              {displayRoomTitle(room.roomName, code, locale)}
                            </h3>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {isHost && (
                              <span className="rounded-full bg-[#181817] px-2.5 py-0.5 text-[11px] font-semibold text-white dark:bg-[#F5F4F0] dark:text-[#181817]">
                                {t.controllerBadge}
                              </span>
                            )}
                            <span className="rounded-full bg-[#F4F3EF] px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-[#181817] tabular-nums dark:bg-[#242320] dark:text-[#E5E3DC]">
                              {formatRoomCode(code)}
                            </span>
                          </div>
                        </div>

                        {/* Status Pill + Proctor Count */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${accent.pill}`}
                          >
                            {windowMeta.label}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F3EF] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#5E5C56] tabular-nums dark:bg-[#242320] dark:text-[#B5B2A9]">
                            <UsersIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>{room.staffCount}</span>
                            <span className="font-sans font-medium">
                              {t.proctorsCountLabel}
                            </span>
                          </span>
                        </div>
                      </div>

                      {/* Mini Exam Timeline Bar */}
                      <div>
                        {room.examConfig ? (
                          <ExamTimelineBar
                            examConfig={room.examConfig}
                            effectiveNowMs={effectiveRoomNowMs}
                            windowStatus={room.windowStatus}
                            showTicks
                            showNeedle
                          />
                        ) : (
                          <div className="flex items-center justify-between gap-2 rounded-full bg-[#F4F3EF] px-3 py-1.5 text-[11px] font-medium text-[#66645E] dark:bg-[#242320] dark:text-[#A3A097]">
                            <span>{t.notScheduledShort}</span>
                            <span className="h-1.5 w-16 rounded-full bg-[#DFDCD4] dark:bg-[#383630]" />
                          </div>
                        )}
                      </div>

                      {/* Dual Pastel M / F Lane Status Cards */}
                      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                        <div className="flex min-w-0 items-center justify-between gap-2 rounded-[16px] bg-[#E5EFF7]/75 px-3 py-2.5 dark:bg-[#162330]">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#153A5B] shadow-[0_1px_2px_rgba(24,24,22,0.06)] dark:bg-[#203347] dark:text-[#9AC9F2]">
                              <MaleIcon className="h-3.5 w-3.5" />
                            </span>
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${
                                  room.inBathroom.M
                                    ? "bg-[#E8641A]"
                                    : "bg-[#2D7A47] dark:bg-[#6AC483]"
                                }`}
                              />
                              <span className="truncate text-xs font-semibold text-[#153A5B] dark:text-[#D5E9FA]">
                                {room.inBathroom.M ? t.inUseShort : t.vacant}
                              </span>
                            </div>
                          </div>
                          <span
                            title={`${room.queuedCount.M} ${t.waitingShort}`}
                            className="inline-flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-full bg-white px-2 font-mono text-[11px] font-bold text-[#181817] tabular-nums dark:bg-[#101A24] dark:text-[#F5F4F0]"
                          >
                            {room.queuedCount.M}
                          </span>
                        </div>

                        <div className="flex min-w-0 items-center justify-between gap-2 rounded-[16px] bg-[#F3E6F2]/80 px-3 py-2.5 dark:bg-[#2A1B2A]">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#561D50] shadow-[0_1px_2px_rgba(24,24,22,0.06)] dark:bg-[#3B263B] dark:text-[#EBB5E5]">
                              <FemaleIcon className="h-3.5 w-3.5" />
                            </span>
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${
                                  room.inBathroom.F
                                    ? "bg-[#E8641A]"
                                    : "bg-[#2D7A47] dark:bg-[#6AC483]"
                                }`}
                              />
                              <span className="truncate text-xs font-semibold text-[#561D50] dark:text-[#F7D7F4]">
                                {room.inBathroom.F ? t.inUseShort : t.vacant}
                              </span>
                            </div>
                          </div>
                          <span
                            title={`${room.queuedCount.F} ${t.waitingShort}`}
                            className="inline-flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-full bg-white px-2 font-mono text-[11px] font-bold text-[#181817] tabular-nums dark:bg-[#1E131E] dark:text-[#F5F4F0]"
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
                            className={`inline-flex h-11 min-w-[44px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-[background-color,transform] duration-150 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none ${
                              isHost
                                ? "bg-[#181817] text-white hover:bg-[#30302E] dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
                                : "bg-[#F4F3EF] text-[#181817] hover:bg-[#E7E4DC] dark:bg-[#242320] dark:text-[#F5F4F0] dark:hover:bg-[#302F2B]"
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
                              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E7E4DC] bg-white text-[#66645E] transition-[background-color,color,transform] duration-150 hover:bg-[#F4F3EF] hover:text-[#181817] active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2C2B27] dark:bg-[#242320] dark:text-[#A3A097] dark:hover:bg-[#302F2B] dark:hover:text-[#F5F4F0]"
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
                            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-[background-color,color,transform] duration-150 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-[#C94D0C] focus-visible:outline-none ${
                              deletingRoomCode === code
                                ? "border-[#B91C1C] bg-[#B91C1C] text-white"
                                : "border-[#F2C3C3] bg-[#FCE7E7]/60 text-[#991B1B] hover:bg-[#FCE7E7] dark:border-[#4F2528] dark:bg-[#2E1719] dark:text-[#F8B4B4] dark:hover:bg-[#3E1E21]"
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
                            className="space-y-2.5 rounded-[18px] border border-[#F2C3C3] bg-[#FCE7E7]/85 p-3 dark:border-[#4F2528] dark:bg-[#2E1719]"
                          >
                            <label
                              htmlFor={`delete-code-${code}`}
                              className="block text-[11px] font-medium text-[#7A1C1C] dark:text-[#F8B4B4]"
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
                                className="h-11 min-w-[100px] flex-1 rounded-full border border-[#E8A5A5] bg-white px-3.5 font-mono text-xs font-semibold tracking-wider text-[#181817] placeholder:text-[#8A877F] focus:border-[#991B1B] focus:outline-none dark:border-[#6B2D32] dark:bg-[#1A1A18] dark:text-[#F5F4F0]"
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
                                className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-full bg-[#B91C1C] px-4 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-45"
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
                                className="inline-flex h-11 min-w-[44px] items-center justify-center rounded-full border border-[#E7E4DC] bg-white px-3 text-xs font-semibold text-[#181817] hover:bg-[#F4F3EF] dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#F5F4F0]"
                              >
                                {t.cancel}
                              </button>
                            </div>
                            {deleteError && (
                              <p
                                role="alert"
                                className="text-[11px] font-medium text-[#7A1C1C] dark:text-[#F8B4B4]"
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
