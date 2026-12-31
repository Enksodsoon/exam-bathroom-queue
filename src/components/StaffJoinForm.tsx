"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { SessionSnapshot } from "@/lib/domain/types";
import { ApiClientError, joinSession } from "@/lib/client/api";
import {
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
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#E7E4DC] bg-white px-3.5 text-xs font-semibold text-[#181817] transition-colors hover:bg-[#F4F3EF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{t.backToHomeLink}</span>
        </Link>
        <ThemeLangToggle />
      </div>

      <section
        data-testid="proctor-name-card"
        className="overflow-hidden rounded-[28px] border border-[#E7E4DC] bg-white shadow-[0_2px_16px_rgba(24,24,22,0.04)] dark:border-[#2C2B27] dark:bg-[#1A1A18]"
      >
        <div className="flex items-center justify-between gap-2 bg-[#E5EFF7]/75 px-6 py-4 dark:bg-[#162330]">
          <h1 className="text-lg font-bold tracking-tight text-[#181817] dark:text-[#F5F4F0]">
            {t.proctorNameTitle}
          </h1>
          <span className="rounded-full bg-white px-3 py-1 font-mono text-xs font-semibold tracking-wider text-[#181817] tabular-nums dark:bg-[#1A1A18] dark:text-[#F5F4F0]">
            {formatRoomCode(sessionId)}
          </span>
        </div>

        <div className="p-6">
          {notice && (
            <div
              role="alert"
              data-testid="staff-join-notice"
              className="mb-4 rounded-2xl border border-[#F0D3A8] bg-[#FCEAD0] px-3.5 py-2.5 text-xs font-medium text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
            >
              {notice}
            </div>
          )}

          <form
            onSubmit={(e) => {
              void handleSubmit(e);
            }}
            className="space-y-3.5"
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
              className="h-12 w-full rounded-full border border-transparent bg-[#F4F3EF] px-4 text-sm font-medium text-[#181817] placeholder:text-[#78756D] focus:border-[#181817] focus:bg-white focus:outline-none dark:bg-[#242320] dark:text-[#F5F4F0] dark:placeholder:text-[#8E8B82] dark:focus:border-[#F5F4F0] dark:focus:bg-[#1A1A18]"
            />

            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-[#F2C3C3] bg-[#FCE7E7] px-3.5 py-2.5 text-xs font-medium text-[#7A1C1C] dark:border-[#4F2528] dark:bg-[#2E1719] dark:text-[#F8B4B4]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              aria-label={t.joinSessionAria}
              disabled={submitting}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#181817] px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#30302E] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50 dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
            >
              <span>{submitting ? t.joining : t.continueBtn}</span>
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
