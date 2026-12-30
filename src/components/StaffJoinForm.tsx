"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { SessionSnapshot } from "@/lib/domain/types";
import { ApiClientError, joinSession } from "@/lib/client/api";
import {
  saveStaffIdentity,
  type StoredStaffIdentity,
} from "@/lib/client/storage";
import { useAppPreferences } from "./AppPreferencesProvider";
import { ArrowRightIcon, UserBadgeIcon } from "./Icons";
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
    if (submittingRef.current) {
      return;
    }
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
      const res = await joinSession(sessionId, trimmed, inviteCode);
      const identity: StoredStaffIdentity = {
        staffId: res.staffId,
        label: res.label,
        ...(res.staffToken ? { staffToken: res.staffToken } : {}),
      };
      const persisted = saveStaffIdentity(sessionId, identity);
      onJoined(identity, res.snapshot, persisted);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError(t.failedJoinError);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs transition-[background-color] duration-150 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          <span>{t.appName}</span>
        </Link>
        <ThemeLangToggle />
      </div>

      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/12 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
            <UserBadgeIcon className="h-6 w-6" />
          </div>
          <span className="max-w-[140px] truncate rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {sessionId}
          </span>
        </div>

        <div className="mt-5 space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t.staffCheckIn}
          </h1>
        </div>

        {notice && (
          <div
            role="alert"
            data-testid="staff-join-notice"
            className="mt-4 min-w-0 max-w-full rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium break-words [overflow-wrap:anywhere] text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100"
          >
            {notice}
          </div>
        )}

        {!notice && !inviteCode && (
          <div
            role="status"
            data-testid="missing-invite-notice"
            className="mt-4 min-w-0 max-w-full rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium break-words [overflow-wrap:anywhere] text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100"
          >
            {t.missingInviteNotice}
          </div>
        )}

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="mt-6 space-y-3"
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
            maxLength={MAX_LABEL_LEN + 5}
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              if (error) {
                setError(null);
              }
            }}
            placeholder={t.yourNamePlaceholder}
            className="min-h-[48px] w-full rounded-full border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:border-slate-900 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-slate-400 dark:focus:bg-slate-800"
          />

          {error && (
            <div
              role="alert"
              className="min-w-0 max-w-full rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium break-words [overflow-wrap:anywhere] text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            aria-label={t.joinSessionAria}
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-slate-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            <span>{submitting ? t.joining : t.joinButton}</span>
            <ArrowRightIcon className="h-4 w-4" />
          </button>

          {(notice || !inviteCode) && (
            <Link
              href="/"
              data-testid="staff-join-home-link"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition-[background-color] duration-150 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {t.scanNewQrLink}
            </Link>
          )}
        </form>
      </section>
    </div>
  );
}
