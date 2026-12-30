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
      {/* Fluid High-Contrast QR Code (fits 320px & desktop cleanly) */}
      <button
        type="button"
        data-testid="enlarge-qr-button"
        onClick={(e) => openEnlarged(e.currentTarget)}
        aria-label={t.enlargeQr}
        title={t.enlargeQr}
        className={`group relative block aspect-square max-w-full rounded-xl border border-zinc-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-[border-color,transform] duration-150 hover:border-zinc-300 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 ${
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
          <path d={qrSvg.path} fill="#111318" />
        </svg>
        <span className="absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200/90 bg-white/95 text-zinc-600 shadow-2xs transition-colors group-hover:text-zinc-950">
          <ExpandIcon className="h-3.5 w-3.5" />
        </span>
      </button>

      {/* Big readable selectable 6-char room code + 1-tap Copy Code */}
      <div className="flex w-full min-w-0 flex-col items-center gap-2">
        <span className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
          {t.roomCodeLabel}
        </span>
        <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50/90 py-1.5 pr-1.5 pl-4 dark:border-zinc-700 dark:bg-zinc-900">
          <span
            data-testid="share-room-code"
            className="select-all font-mono text-2xl font-bold tracking-[0.14em] text-zinc-950 tabular-nums sm:text-3xl dark:text-zinc-50"
          >
            {formattedCode}
          </span>
          <button
            type="button"
            data-testid="copy-room-code-button"
            onClick={() => void handleCopyCode()}
            aria-label={copied ? t.codeCopiedAria : t.copyCodeAria}
            title={copied ? t.copied : t.copyCode}
            className={`inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
              copied
                ? "bg-emerald-700 text-white"
                : "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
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
            className="max-w-sm rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
          >
            {t.copyCodeError}
          </p>
        )}
      </div>

      {memberCount !== undefined && (
        <div
          data-testid="share-member-count"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-3 backdrop-blur-xs sm:p-4"
        >
          <div
            ref={modalRef}
            onClick={(e) => e.stopPropagation()}
            className="examq-modal flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col items-center gap-3 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-4 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:gap-4 sm:p-6 dark:border-zinc-800 dark:bg-[#161922]"
          >
            <div className="flex w-full min-w-0 items-center justify-between gap-2">
              <h3 className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {title}
              </h3>
              <button
                ref={closeModalBtnRef}
                type="button"
                aria-label={t.closeQrModal}
                onClick={closeEnlarged}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="flex w-full items-center justify-center">
              <div className="aspect-square w-[min(100%,320px,max(108px,calc(100dvh-12.5rem)))] rounded-xl border border-zinc-200 bg-white p-2.5 sm:p-3.5">
                <svg
                  role="img"
                  aria-label={`Large QR code for room ${normalizedCode}`}
                  viewBox={qrSvg.viewBox}
                  className="block h-full w-full"
                  shapeRendering="crispEdges"
                >
                  <rect width="100%" height="100%" fill="#ffffff" />
                  <path d={qrSvg.path} fill="#111318" />
                </svg>
              </div>
            </div>
            <p className="select-all font-mono text-xl font-bold tracking-[0.18em] text-zinc-950 tabular-nums sm:text-2xl dark:text-zinc-50">
              {formattedCode}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
