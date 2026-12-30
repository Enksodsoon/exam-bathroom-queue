"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PublicRoomSummary } from "@/lib/domain/types";
import { ApiClientError, createSession, listSessions } from "@/lib/client/api";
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
} from "@/lib/client/format";
import { resolveExamJoinPath } from "@/lib/client/joinLink";
import { useAppPreferences } from "@/components/AppPreferencesProvider";
import { AuthorFooter } from "@/components/AuthorFooter";
import { HomeQrScanner } from "@/components/HomeQrScanner";
import {
  ArrowRightIcon,
  CloseIcon,
  FemaleIcon,
  MaleIcon,
  PlusIcon,
  RefreshIcon,
  UsersIcon,
} from "@/components/Icons";
import { ThemeLangToggle } from "@/components/ThemeLangToggle";

const POLL_ROOMS_MS = 5_000;

export default function HomePage() {
  const router = useRouter();
  const { locale, t } = useAppPreferences();
  const recentSessions = useRecentSessions();

  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [codeInput, setCodeInput] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const roleByRoomId = new Map<string, "controller" | "staff">();
  for (const item of recentSessions) {
    const upper = item.sessionId.toUpperCase();
    if (!roleByRoomId.has(upper) || item.role === "controller") {
      roleByRoomId.set(upper, item.role);
    }
  }

  const loadRooms = useCallback(async () => {
    try {
      const res = await listSessions();
      setRooms(res.rooms);
      setRoomsLoaded(true);
    } catch {
      setRoomsLoaded(true);
    }
  }, []);

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadRooms();
    } finally {
      setRefreshing(false);
    }
  }, [loadRooms]);

  useEffect(() => {
    let active = true;
    const poll = () => {
      void listSessions()
        .then((res) => {
          if (!active) return;
          setRooms(res.rooms);
          setRoomsLoaded(true);
        })
        .catch(() => {
          if (!active) return;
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
  }, []);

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

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col justify-between overflow-x-hidden px-4 py-4 sm:px-6 sm:py-6"
    >
      <div className="space-y-5">
        {/* Single-line Top Utility Bar */}
        <header className="flex items-center justify-between gap-2">
          <div className="inline-flex h-11 items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
            <h1 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {t.appName}
            </h1>
          </div>
          <ThemeLangToggle />
        </header>

        {/* Compact Primary Action Strip: 6-char Code + QR + New Room */}
        <section
          aria-label={t.homeTitle}
          className="rounded-xl border border-zinc-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-3.5 dark:border-zinc-800 dark:bg-[#161922]"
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
                className="h-11 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-zinc-50/80 px-3.5 font-mono text-sm font-semibold tracking-wider text-zinc-950 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400"
              />
              <HomeQrScanner onJoin={(path) => router.push(path)} iconOnly />
              <button
                type="submit"
                aria-label={t.joinSessionAria}
                title={t.joinButton}
                className="inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 text-xs font-semibold text-zinc-900 transition-[background-color,transform] duration-150 hover:bg-zinc-100 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                <span className="hidden xs:inline sm:inline">{t.joinButton}</span>
                <ArrowRightIcon className="h-4 w-4 shrink-0" />
              </button>
            </form>

            <span
              aria-hidden="true"
              className="hidden h-7 w-px bg-zinc-200 sm:block dark:bg-zinc-800"
            />

            <button
              type="button"
              data-testid="create-room-button"
              disabled={creating}
              onClick={() => void handleCreateSession()}
              aria-label={t.createExamAria}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-zinc-950 px-4 text-xs font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <PlusIcon className="h-4 w-4 shrink-0" />
              <span>{creating ? t.starting : t.newRoomBtn}</span>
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
        </section>

        {/* Live Open Rooms Directory */}
        <section
          aria-label={t.openRoomsTitle}
          data-testid="open-rooms-section"
          className="space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                {t.openRoomsTitle}
              </h2>
              <span className="rounded-md bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-700 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
                {rooms.length}
              </span>
            </div>

            <button
              type="button"
              data-testid="refresh-rooms-button"
              onClick={() => void handleManualRefresh()}
              aria-label={t.refreshRoomsAria}
              title={t.refreshRoomsAria}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-500 transition-[background-color,color,transform] duration-150 hover:bg-zinc-200/60 hover:text-zinc-900 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <RefreshIcon className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>

          {!roomsLoaded ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-xl border border-zinc-200/80 bg-white/70 dark:border-zinc-800 dark:bg-[#161922]/70"
                />
              ))}
            </div>
          ) : rooms.length === 0 ? (
            <div
              data-testid="empty-open-rooms"
              className="rounded-xl border border-dashed border-zinc-200 bg-white/60 px-4 py-10 text-center text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-[#161922]/40 dark:text-zinc-400"
            >
              {t.noOpenRooms}
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#161922]">
              {rooms.map((room) => {
                const code = room.roomCode.toUpperCase();
                const savedRole = roleByRoomId.get(code) ?? null;
                const isHost = savedRole === "controller";
                const windowMeta = describeWindowStatus(
                  room.windowStatus,
                  room.examConfig,
                  locale,
                );
                const statusDot =
                  windowMeta.tone === "allowed"
                    ? "bg-emerald-500"
                    : windowMeta.tone === "blocked"
                      ? "bg-amber-500"
                      : "bg-zinc-400";

                return (
                  <li
                    key={room.id}
                    data-testid={`open-room-${code}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-zinc-50/70 sm:px-4 dark:hover:bg-zinc-800/35"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          title={windowMeta.label}
                          className={`h-2 w-2 shrink-0 rounded-full ${statusDot}`}
                        />
                        <span className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                          {displayRoomTitle(room.roomName, code, locale)}
                        </span>
                        <span className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-zinc-700 tabular-nums dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200">
                          {formatRoomCode(code)}
                        </span>
                        {isHost && (
                          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            {t.controllerBadge}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-medium text-zinc-600 dark:text-zinc-300">
                          {windowMeta.shortLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <MaleIcon className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400" />
                          <span>{room.queuedCount.M}</span>
                          {room.inBathroom.M && (
                            <span className="rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
                              1 {t.inUseShort}
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <FemaleIcon className="h-3.5 w-3.5 text-rose-700 dark:text-rose-400" />
                          <span>{room.queuedCount.F}</span>
                          {room.inBathroom.F && (
                            <span className="rounded bg-amber-100 px-1 text-[10px] font-semibold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
                              1 {t.inUseShort}
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <UsersIcon className="h-3.5 w-3.5" />
                          <span>{room.staffCount}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Link
                        href={`/s/${encodeURIComponent(code)}`}
                        data-testid={`join-room-${code}`}
                        className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-[background-color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                          isHost
                            ? "bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                            : "border border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                        }`}
                      >
                        <span>{isHost ? t.openRoomBtn : t.joinButton}</span>
                        <ArrowRightIcon className="h-3.5 w-3.5" />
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
                          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-zinc-400 transition-[background-color,color,transform] duration-150 hover:bg-zinc-100 hover:text-zinc-800 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                        >
                          <CloseIcon className="h-4 w-4" />
                        </button>
                      )}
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
