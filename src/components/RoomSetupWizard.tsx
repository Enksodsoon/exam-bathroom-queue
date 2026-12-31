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
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#E7E4DC] bg-white px-3.5 text-xs font-semibold text-[#181817] shadow-[0_1px_3px_rgba(24,24,22,0.04)] transition-colors hover:bg-[#F4F3EF] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0] dark:hover:bg-[#242320]"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{t.backToHomeLink}</span>
        </Link>
        <ThemeLangToggle />
      </div>

      {/* Minimal 2-Step Capsule Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-mono text-[11px] ${
              step === 1
                ? "bg-[#181817] text-white dark:bg-[#F5F4F0] dark:text-[#181817]"
                : "bg-[#2D7A47] text-white"
            }`}
          >
            1
          </span>
          <span
            className={
              step === 1
                ? "text-[#181817] dark:text-[#F5F4F0]"
                : "text-[#66645E] dark:text-[#A3A097]"
            }
          >
            {t.wizardStep1}
          </span>
          <span aria-hidden="true" className="mx-1 h-0.5 w-6 rounded-full bg-[#DAD6CC] dark:bg-[#383630]" />
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-mono text-[11px] ${
              step === 2
                ? "bg-[#181817] text-white dark:bg-[#F5F4F0] dark:text-[#181817]"
                : "border border-[#D4D0C6] bg-white text-[#66645E] dark:border-[#34332E] dark:bg-[#1A1A18] dark:text-[#A3A097]"
            }`}
          >
            2
          </span>
          <span
            className={
              step === 2
                ? "text-[#181817] dark:text-[#F5F4F0]"
                : "text-[#66645E] dark:text-[#A3A097]"
            }
          >
            {t.wizardStep2}
          </span>
        </div>

        <span className="rounded-full border border-[#E7E4DC] bg-white px-3 py-1 font-mono text-xs font-semibold tracking-wider text-[#181817] tabular-nums dark:border-[#2C2B27] dark:bg-[#1A1A18] dark:text-[#F5F4F0]">
          {formatRoomCode(code)}
        </span>
      </div>

      {step === 1 ? (
        <section
          data-testid="setup-wizard-step-1"
          aria-label={t.wizardSetupHeading}
          className="overflow-hidden rounded-[28px] border border-[#E7E4DC] bg-white shadow-[0_2px_16px_rgba(24,24,22,0.04)] dark:border-[#2C2B27] dark:bg-[#1A1A18]"
        >
          <div className="bg-[#E2F2DB]/65 px-5 py-4 sm:px-6 dark:bg-[#19291E]">
            <h1 className="text-lg font-bold tracking-tight text-[#181817] dark:text-[#F5F4F0]">
              {t.wizardSetupHeading}
            </h1>
          </div>

          <div className="p-5 sm:p-6">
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
          </div>
        </section>
      ) : (
        <section
          data-testid="setup-wizard-step-2"
          aria-label={t.wizardShareHeading}
          className="overflow-hidden rounded-[28px] border border-[#E7E4DC] bg-white shadow-[0_2px_16px_rgba(24,24,22,0.04)] dark:border-[#2C2B27] dark:bg-[#1A1A18]"
        >
          <div className="bg-[#E2F2DB]/65 px-5 py-4 text-center sm:px-6 dark:bg-[#19291E]">
            <h1 className="text-lg font-bold tracking-tight text-[#181817] dark:text-[#F5F4F0]">
              {t.wizardShareHeading}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-[#4E4C46] dark:text-[#B5B2A9]">
              {roomTitle}
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <RoomSharePanel
              roomCode={code}
              roomName={snapshot.roomName}
              memberCount={snapshot.staff.length}
            />

            <div className="mt-6 flex flex-col-reverse gap-2.5 min-[380px]:flex-row min-[380px]:items-center">
              <button
                type="button"
                onClick={onBackToStep1}
                className="inline-flex h-12 min-w-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#E7E4DC] bg-[#F4F3EF] px-5 text-xs font-semibold text-[#181817] transition-colors hover:bg-[#E7E4DC] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none min-[380px]:w-auto dark:border-[#34332E] dark:bg-[#242320] dark:text-[#F5F4F0] dark:hover:bg-[#302F2B]"
              >
                <ArrowLeftIcon className="h-4 w-4 shrink-0" />
                <span>{t.back}</span>
              </button>
              <button
                type="button"
                data-testid="start-monitoring-button"
                onClick={onStartMonitoring}
                className="inline-flex h-12 min-h-[44px] min-w-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#181817] px-6 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-[#30302E] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:ring-offset-2 focus-visible:outline-none min-[380px]:w-auto min-[380px]:flex-1 dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
              >
                <span>{t.wizardStartMonitoringBtn}</span>
                <ArrowRightIcon className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
