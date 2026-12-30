"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { SessionSnapshot } from "@/lib/domain/types";
import { ApiClientError, joinSession } from "@/lib/client/api";
import {
  saveRememberedProctorName,
  saveStaffIdentity,
  type StoredStaffIdentity,
} from "@/lib/client/storage";
import { formatRoomCode } from "@/lib/client/format";
import { useAppPreferences } from "./AppPreferencesProvider";
import { ArrowLeftIcon, ArrowRightIcon } from "./Icons";
import { ThemeLangToggle } from "./ThemeLangToggle";

interface StaffJoinFormProps {
  sessionId: string;
  initialLabel?: string;
  inviteCode?: string | null;
  notice?: string | null;
  onJoined: (
    identity: StoredStaffIdentity,
    snapshot: SessionSnapshot,
    persisted: boolean,
  ) => void;
}

const MAX_LABEL_LEN = 40;

export function StaffJoinForm({
  sessionId,
  initialLabel = "",
  inviteCode = null,
  notice = null,
  onJoined,
}: StaffJoinFormProps) {
  const { t } = useAppPreferences();
  const [label, setLabel] = useState(initialLabel);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    const trimmed = label.trim();
    if (!trimmed) {
      setError(t.enterNameError);
      return;
    }
    if (trimmed.length > MAX_LABEL_LEN) {
      setError(t.maxLabelCharsError);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      saveRememberedProctorName(trimmed);
      const res = await joinSession(sessionId, trimmed, inviteCode);
      const identity: StoredStaffIdentity = {
        staffId: res.staffId,
        label: res.label,
        ...(res.staffToken ? { staffToken: res.staffToken } : {}),
      };
      const persisted = saveStaffIdentity(sessionId, identity);
      onJoined(identity, res.snapshot, persisted);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t.failedJoinError);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-sm space-y-5 py-2">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{t.backToHomeLink}</span>
        </Link>
        <ThemeLangToggle />
      </div>

      <section
        data-testid="proctor-name-card"
        className="rounded-xl border border-zinc-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-zinc-800 dark:bg-[#161922]"
      >
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {t.proctorNameTitle}
          </h1>
          <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-zinc-700 tabular-nums dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
            {formatRoomCode(sessionId)}
          </span>
        </div>

        {notice && (
          <div
            role="alert"
            data-testid="staff-join-notice"
            className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-100"
          >
            {notice}
          </div>
        )}

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="mt-5 space-y-3"
          noValidate
        >
          <label htmlFor="staff-label-input" className="sr-only">
            {t.yourNameAria}
          </label>
          <input
            id="staff-label-input"
            name="label"
            type="text"
            autoComplete="name"
            autoFocus
            maxLength={MAX_LABEL_LEN + 5}
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              if (error) setError(null);
            }}
            placeholder={t.yourNamePlaceholder}
            className="h-11 w-full rounded-lg border border-zinc-200 bg-zinc-50/80 px-3.5 text-sm font-medium text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400"
          />

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            aria-label={t.joinSessionAria}
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-zinc-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            <span>{submitting ? t.joining : t.continueBtn}</span>
            <ArrowRightIcon className="h-4 w-4" />
          </button>
        </form>
      </section>
    </div>
  );
}
