"use client";

import Link from "next/link";
import type { SessionSnapshot } from "@/lib/domain/types";
import { displayRoomTitle, formatRoomCode } from "@/lib/client/format";
import { useAppPreferences } from "./AppPreferencesProvider";
import {
  ExamScheduleFields,
  type ExamScheduleSavePayload,
} from "./ExamScheduleFields";
import { ArrowLeftIcon, ArrowRightIcon } from "./Icons";
import { RoomSharePanel } from "./RoomSharePanel";
import { ThemeLangToggle } from "./ThemeLangToggle";

interface RoomSetupWizardProps {
  step: 1 | 2;
  snapshot: SessionSnapshot;
  saving: boolean;
  errorMessage: string | null;
  onSaveStep1: (payload: ExamScheduleSavePayload) => Promise<void>;
  onBackToStep1: () => void;
  onStartMonitoring: () => void;
}

export function RoomSetupWizard({
  step,
  snapshot,
  saving,
  errorMessage,
  onSaveStep1,
  onBackToStep1,
  onStartMonitoring,
}: RoomSetupWizardProps) {
  const { locale, t } = useAppPreferences();
  const code = (snapshot.roomCode || snapshot.id).toUpperCase();
  const roomTitle = displayRoomTitle(snapshot.roomName, code, locale);

  return (
    <div className="mx-auto w-full max-w-xl space-y-5 py-1">
      {/* Slim Wizard Top Bar */}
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

      {/* Minimal 2-Step Progress Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md font-mono text-[11px] ${
              step === 1
                ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "bg-emerald-600 text-white"
            }`}
          >
            1
          </span>
          <span
            className={
              step === 1
                ? "text-zinc-950 dark:text-zinc-50"
                : "text-zinc-500 dark:text-zinc-400"
            }
          >
            {t.wizardStep1}
          </span>
          <span aria-hidden="true" className="mx-1 h-px w-5 bg-zinc-300 dark:bg-zinc-700" />
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md font-mono text-[11px] ${
              step === 2
                ? "bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "border border-zinc-300 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
            }`}
          >
            2
          </span>
          <span
            className={
              step === 2
                ? "text-zinc-950 dark:text-zinc-50"
                : "text-zinc-500 dark:text-zinc-400"
            }
          >
            {t.wizardStep2}
          </span>
        </div>

        <span className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 font-mono text-xs font-semibold tracking-wider text-zinc-700 tabular-nums dark:border-zinc-700 dark:bg-[#161922] dark:text-zinc-200">
          {formatRoomCode(code)}
        </span>
      </div>

      {step === 1 ? (
        <section
          data-testid="setup-wizard-step-1"
          aria-label={t.wizardSetupHeading}
          className="rounded-xl border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6 dark:border-zinc-800 dark:bg-[#161922]"
        >
          <h1 className="mb-5 text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {t.wizardSetupHeading}
          </h1>

          <ExamScheduleFields
            initialConfig={snapshot.examConfig}
            initialRoomName={snapshot.roomName}
            serverNowMs={snapshot.serverNowMs}
            saving={saving}
            submitLabel={t.wizardContinueBtn}
            statusMessage={errorMessage ? { tone: "error", text: errorMessage } : null}
            onSubmit={onSaveStep1}
            showRoomNameField
          />
        </section>
      ) : (
        <section
          data-testid="setup-wizard-step-2"
          aria-label={t.wizardShareHeading}
          className="rounded-xl border border-zinc-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-6 dark:border-zinc-800 dark:bg-[#161922]"
        >
          <div className="mb-5 text-center">
            <h1 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {t.wizardShareHeading}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {roomTitle}
            </p>
          </div>

          <RoomSharePanel
            roomCode={code}
            roomName={snapshot.roomName}
            memberCount={snapshot.staff.length}
          />

          <div className="mt-6 flex flex-col-reverse gap-2.5 min-[380px]:flex-row min-[380px]:items-center">
            <button
              type="button"
              onClick={onBackToStep1}
              className="inline-flex h-11 min-w-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none min-[380px]:w-auto dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <ArrowLeftIcon className="h-4 w-4 shrink-0" />
              <span>{t.back}</span>
            </button>
            <button
              type="button"
              data-testid="start-monitoring-button"
              onClick={onStartMonitoring}
              className="inline-flex h-11 min-h-[44px] min-w-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-emerald-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none min-[380px]:w-auto min-[380px]:flex-1 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <span>{t.wizardStartMonitoringBtn}</span>
              <ArrowRightIcon className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
