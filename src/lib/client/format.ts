import { getExamBlockMinutes } from "@/lib/domain/window";
import type { ExamConfig, WindowStatus } from "@/lib/domain/types";
import type { Locale } from "@/lib/i18n/translations";

export interface WindowStatusMeta {
  label: string;
  shortLabel: string;
  description: string;
  tone: "allowed" | "blocked" | "neutral";
}

export function formatRoomCode(code: string): string {
  const clean = code.replace(/[\s·-]+/g, "").toUpperCase();
  if (clean.length === 6) {
    return `${clean.slice(0, 3)} · ${clean.slice(3)}`;
  }
  return clean;
}

export function displayRoomTitle(
  roomName: string | undefined | null,
  roomCode: string,
  locale: Locale = "en",
): string {
  const trimmed = (roomName ?? "").trim();
  if (trimmed.length > 0) return trimmed;
  return locale === "th" ? `ห้อง ${roomCode}` : `Room ${roomCode}`;
}

export function describeWindowStatus(
  status: WindowStatus,
  config?: ExamConfig | null,
  locale: Locale = "en",
): WindowStatusMeta {
  const { first, last } = getExamBlockMinutes(config);
  const isTh = locale === "th";

  if (
    config &&
    first + last >= config.durationMinutes &&
    (status === "BEFORE_START" ||
      status === "FIRST_30_MIN" ||
      status === "LAST_20_MIN")
  ) {
    return {
      label: isTh ? "งดเข้าห้องน้ำตลอดสอบ" : "No-toilet exam",
      shortLabel: isTh ? "งดปกติ" : "Closed",
      description: isTh
        ? "ช่วงงดครอบคลุมทั้งการสอบ — ลงคิวรอได้"
        : "No open window — pre-register still works.",
      tone: "blocked",
    };
  }
  switch (status) {
    case "UNCONFIGURED":
      return {
        label: isTh ? "ยังไม่ตั้งเวลา" : "Not scheduled",
        shortLabel: isTh ? "รอตั้งเวลา" : "Setup",
        description: isTh ? "ยังไม่ได้ตั้งเวลาสอบ" : "Exam schedule not set.",
        tone: "neutral",
      };
    case "BEFORE_START":
      return {
        label: isTh ? "ก่อนเริ่มสอบ" : "Before start",
        shortLabel: isTh ? "ก่อนเริ่ม" : "Before start",
        description: isTh
          ? first === 0
            ? "เปิดให้เข้าเมื่อเริ่มสอบ"
            : `เปิดหลังเริ่มสอบ ${first} นาที`
          : first === 0
            ? "Opens at exam start."
            : `Opens ${first}m after start.`,
        tone: "blocked",
      };
    case "FIRST_30_MIN":
      return {
        label: isTh ? `งด ${first} นาทีแรก` : `No-toilet · First ${first}m`,
        shortLabel: isTh ? `งด ${first} น.` : `First ${first}m`,
        description: isTh
          ? `ยังไม่ถึงเวลาเข้าห้องน้ำ (${first} นาทีแรก)`
          : `Not bathroom time yet (first ${first}m).`,
        tone: "blocked",
      };
    case "ALLOWED":
      return {
        label: isTh ? "เปิดให้เข้าห้องน้ำ" : "Open",
        shortLabel: isTh ? "เปิด" : "Open",
        description: isTh ? "เข้าห้องน้ำได้ตามปกติ" : "Bathroom window open.",
        tone: "allowed",
      };
    case "LAST_20_MIN":
      return {
        label: isTh ? `งด ${last} นาทีท้าย` : `No-toilet · Last ${last}m`,
        shortLabel: isTh ? `ท้าย ${last} น.` : `Last ${last}m`,
        description: isTh
          ? `ช่วง ${last} นาทีสุดท้ายก่อนหมดเวลา`
          : `Final ${last}m before exam ends.`,
        tone: "blocked",
      };
    case "AFTER_END":
      return {
        label: isTh ? "หมดเวลาสอบ" : "Exam ended",
        shortLabel: isTh ? "หมดเวลา" : "Ended",
        description: isTh ? "หมดเวลาสอบแล้ว" : "Exam period has ended.",
        tone: "blocked",
      };
  }
}

export function formatTimeOnly(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function formatClockHm(ms: number): string {
  return new Date(ms).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function toDateInputValue(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function toTimeInputValue(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function combineDateAndTime(dateStr: string, timeStr: string): number | null {
  if (!dateStr.trim() || !timeStr.trim()) return null;
  const parsed = new Date(`${dateStr.trim()}T${timeStr.trim()}`).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

export function computeEndTimeValue(startMs: number, durationMinutes: number): string {
  const safeDuration = Number.isFinite(durationMinutes) && durationMinutes >= 1 ? durationMinutes : 1;
  return toTimeInputValue(startMs + safeDuration * 60_000);
}

export function computeDurationFromEndTime(startMs: number, endTimeStr: string): number | null {
  const match = endTimeStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const endHour = Number(match[1]);
  const endMin = Number(match[2]);
  if (endHour < 0 || endHour > 23 || endMin < 0 || endMin > 59) return null;
  const start = new Date(startMs);
  const startMinuteMs = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
    start.getHours(),
    start.getMinutes(),
    0,
    0,
  ).getTime();
  const candidate = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
    endHour,
    endMin,
    0,
    0,
  ).getTime();
  let diffMins = Math.round((candidate - startMinuteMs) / 60_000);
  if (diffMins <= 0) {
    diffMins += 24 * 60;
  }
  return Math.max(1, Math.min(1440, diffMins));
}

export function toDateTimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  const hours = pad2(d.getHours());
  const minutes = pad2(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function fromDateTimeLocalValue(value: string): number | null {
  if (!value.trim()) {
    return null;
  }
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

export function windowBadgeClasses(tone: WindowStatusMeta["tone"]): string {
  switch (tone) {
    case "allowed":
      return "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300";
    case "blocked":
      return "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300";
    case "neutral":
      return "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300";
  }
}
