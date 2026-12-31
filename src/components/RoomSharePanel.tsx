"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { useClientOrigin } from "@/lib/client/storage";
import { displayRoomTitle, formatRoomCode } from "@/lib/client/format";
import { useAppPreferences } from "./AppPreferencesProvider";
import {
  CheckReturnIcon,
  CloseIcon,
  CopyIcon,
  ExpandIcon,
  UsersIcon,
} from "./Icons";

interface RoomSharePanelProps {
  roomCode: string;
  roomName?: string;
  memberCount?: number;
  compact?: boolean;
}

const QR_MARGIN = 3;

function fallbackCopyText(text: string): boolean {
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.setAttribute("aria-hidden", "true");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  try {
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export function RoomSharePanel({
  roomCode,
  roomName,
  memberCount,
  compact = false,
}: RoomSharePanelProps) {
  const { locale, t } = useAppPreferences();
  const origin = useClientOrigin();
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement | null>(null);
  const openerBtnRef = useRef<HTMLButtonElement | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const normalizedCode = roomCode.toUpperCase();
  const formattedCode = formatRoomCode(normalizedCode);
  const title = displayRoomTitle(roomName, normalizedCode, locale);
  const relativeJoinPath = `/s/${encodeURIComponent(normalizedCode)}`;
  const qrPayload = origin ? `${origin}${relativeJoinPath}` : relativeJoinPath;

  const openEnlarged = useCallback((trigger: HTMLButtonElement | null) => {
    openerBtnRef.current = trigger;
    setEnlarged(true);
  }, []);

  const closeEnlarged = useCallback(() => {
    setEnlarged(false);
    requestAnimationFrame(() => openerBtnRef.current?.focus());
  }, []);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!enlarged) return;
    closeModalBtnRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeEnlarged();
        return;
      }
      if (event.key === "Tab") {
        const container = modalRef.current;
        if (!container) return;
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length <= 1) {
          event.preventDefault();
          (focusables[0] ?? closeModalBtnRef.current)?.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            !container.contains(document.activeElement)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !container.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [closeEnlarged, enlarged]);

  const qrSvg = useMemo(() => {
    const qr = QRCode.create(qrPayload, { errorCorrectionLevel: "M" });
    const size = qr.modules.size;
    const totalSize = size + QR_MARGIN * 2;
    const commands: string[] = [];
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        if (qr.modules.get(row, col)) {
          commands.push(`M${col + QR_MARGIN},${row + QR_MARGIN}h1v1h-1z`);
        }
      }
    }
    return {
      viewBox: `0 0 ${totalSize} ${totalSize}`,
      path: commands.join(""),
    };
  }, [qrPayload]);

  const handleCopyCode = async () => {
    setCopyError(false);
    let success = false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(normalizedCode);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success) {
      success = fallbackCopyText(normalizedCode);
    }

    if (success) {
      setCopied(true);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } else {
      setCopied(false);
      setCopyError(true);
    }
  };

  return (
    <div className="flex min-w-0 flex-col items-center gap-5 text-center">
      {/* High-Contrast QR Frame */}
      <button
        type="button"
        data-testid="enlarge-qr-button"
        onClick={(e) => openEnlarged(e.currentTarget)}
        aria-label={t.enlargeQr}
        title={t.enlargeQr}
        className={`group relative block aspect-square max-w-full rounded-[24px] border border-[#E7E4DC] bg-white p-3.5 shadow-[0_2px_12px_rgba(24,24,22,0.05)] transition-[border-color,transform] duration-150 hover:border-[#C9C4B8] active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#34332E] ${
          compact ? "w-[min(100%,224px)]" : "w-[min(100%,240px)]"
        }`}
      >
        <svg
          role="img"
          aria-label={`QR code for room ${normalizedCode}`}
          data-qr-url={qrPayload}
          viewBox={qrSvg.viewBox}
          className="h-full w-full"
          shapeRendering="crispEdges"
        >
          <rect width="100%" height="100%" fill="#ffffff" />
          <path d={qrSvg.path} fill="#181817" />
        </svg>
        <span className="absolute right-3 bottom-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E7E4DC] bg-white/95 text-[#5E5C56] shadow-2xs transition-colors group-hover:text-[#181817]">
          <ExpandIcon className="h-3.5 w-3.5" />
        </span>
      </button>

      {/* Big Readable 6-Char Code Pill + Copy CTA */}
      <div className="flex w-full min-w-0 flex-col items-center gap-2">
        <span className="text-[11px] font-semibold tracking-wider text-[#66645E] uppercase dark:text-[#A3A097]">
          {t.roomCodeLabel}
        </span>
        <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full bg-[#F4F3EF] py-1.5 pr-1.5 pl-5 dark:bg-[#242320]">
          <span
            data-testid="share-room-code"
            className="select-all font-mono text-2xl font-bold tracking-[0.14em] text-[#181817] tabular-nums sm:text-3xl dark:text-[#F5F4F0]"
          >
            {formattedCode}
          </span>
          <button
            type="button"
            data-testid="copy-room-code-button"
            onClick={() => void handleCopyCode()}
            aria-label={copied ? t.codeCopiedAria : t.copyCodeAria}
            title={copied ? t.copied : t.copyCode}
            className={`inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none ${
              copied
                ? "bg-[#2D7A47] text-white"
                : "bg-[#181817] text-white hover:bg-[#30302E] dark:bg-[#F5F4F0] dark:text-[#181817] dark:hover:bg-white"
            }`}
          >
            {copied ? (
              <CheckReturnIcon className="h-4 w-4" />
            ) : (
              <CopyIcon className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">{copied ? t.copied : t.copyCode}</span>
          </button>
        </div>

        {copyError && (
          <p
            role="alert"
            data-testid="copy-code-error"
            className="max-w-sm rounded-2xl border border-[#F0D3A8] bg-[#FCEAD0] px-3.5 py-2 text-xs font-medium text-[#5C3108] dark:border-[#4F3820] dark:bg-[#2C2014] dark:text-[#F8C88A]"
          >
            {t.copyCodeError}
          </p>
        )}
      </div>

      {memberCount !== undefined && (
        <div
          data-testid="share-member-count"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F3EF] px-3 py-1 text-xs font-semibold text-[#5E5C56] dark:bg-[#242320] dark:text-[#B5B2A9]"
        >
          <UsersIcon className="h-3.5 w-3.5" />
          <span className="font-mono tabular-nums">{memberCount}</span>
          <span>{t.joinedMembersCount}</span>
        </div>
      )}

      {enlarged && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          data-testid="qr-enlarge-modal"
          onClick={closeEnlarged}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111110]/80 p-3 backdrop-blur-xs sm:p-4"
        >
          <div
            ref={modalRef}
            onClick={(e) => e.stopPropagation()}
            className="examq-modal flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col items-center gap-3.5 overflow-y-auto rounded-[28px] border border-[#E7E4DC] bg-white p-5 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:gap-4 sm:p-6 dark:border-[#2C2B27] dark:bg-[#1A1A18]"
          >
            <div className="flex w-full min-w-0 items-center justify-between gap-2">
              <h3 className="truncate text-sm font-bold text-[#181817] dark:text-[#F5F4F0]">
                {title}
              </h3>
              <button
                ref={closeModalBtnRef}
                type="button"
                aria-label={t.closeQrModal}
                onClick={closeEnlarged}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E7E4DC] bg-[#F4F3EF] text-[#181817] transition-colors hover:bg-[#E7E4DC] focus-visible:ring-2 focus-visible:ring-[#E8641A] focus-visible:outline-none dark:border-[#34332E] dark:bg-[#242320] dark:text-[#F5F4F0]"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="flex w-full items-center justify-center">
              <div className="aspect-square w-[min(100%,320px,max(108px,calc(100dvh-12.5rem)))] rounded-[22px] border border-[#E7E4DC] bg-white p-3 sm:p-4">
                <svg
                  role="img"
                  aria-label={`Large QR code for room ${normalizedCode}`}
                  viewBox={qrSvg.viewBox}
                  className="block h-full w-full"
                  shapeRendering="crispEdges"
                >
                  <rect width="100%" height="100%" fill="#ffffff" />
                  <path d={qrSvg.path} fill="#181817" />
                </svg>
              </div>
            </div>
            <p className="select-all rounded-full bg-[#F4F3EF] px-5 py-1.5 font-mono text-xl font-bold tracking-[0.18em] text-[#181817] tabular-nums sm:text-2xl dark:bg-[#242320] dark:text-[#F5F4F0]">
              {formattedCode}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
