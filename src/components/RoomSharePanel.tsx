"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { useClientOrigin } from "@/lib/client/storage";
import { displayRoomTitle, formatRoomCode } from "@/lib/client/format";
import { useAppPreferences } from "./AppPreferencesProvider";
import { CheckReturnIcon, CloseIcon, CopyIcon, ExpandIcon, UsersIcon } from "./Icons";

interface RoomSharePanelProps {
  roomCode: string;
  roomName?: string;
  memberCount?: number;
  compact?: boolean;
}

const QR_MARGIN = 3;

export function RoomSharePanel({
  roomCode,
  roomName,
  memberCount,
  compact = false,
}: RoomSharePanelProps) {
  const { locale, t } = useAppPreferences();
  const origin = useClientOrigin();
  const [copied, setCopied] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement | null>(null);
  const openerBtnRef = useRef<HTMLButtonElement | null>(null);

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
          if (document.activeElement === first || !container.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !container.contains(document.activeElement)) {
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
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(normalizedCode);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
        return;
      }
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      {/* Large high-contrast QR Code */}
      <button
        type="button"
        data-testid="enlarge-qr-button"
        onClick={(e) => openEnlarged(e.currentTarget)}
        aria-label={t.enlargeQr}
        title={t.enlargeQr}
        className="group relative rounded-xl border border-zinc-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-[border-color,transform] duration-150 hover:border-zinc-300 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700"
      >
        <svg
          role="img"
          aria-label={`QR code for room ${normalizedCode}`}
          data-qr-url={qrPayload}
          viewBox={qrSvg.viewBox}
          className={compact ? "h-48 w-48 sm:h-56 sm:w-56" : "h-56 w-56 sm:h-64 sm:w-64"}
          shapeRendering="crispEdges"
        >
          <rect width="100%" height="100%" fill="#ffffff" />
          <path d={qrSvg.path} fill="#111318" />
        </svg>
        <span className="absolute right-2.5 bottom-2.5 inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200/90 bg-white/95 text-zinc-600 shadow-2xs transition-colors group-hover:text-zinc-950">
          <ExpandIcon className="h-3.5 w-3.5" />
        </span>
      </button>

      {/* Big readable 6-char room code + 1-tap Copy Code icon (NO raw URL) */}
      <div className="flex w-full flex-col items-center gap-2">
        <span className="text-[11px] font-medium tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
          {t.roomCodeLabel}
        </span>
        <div className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50/90 py-1.5 pr-1.5 pl-4 dark:border-zinc-700 dark:bg-zinc-900">
          <span
            data-testid="share-room-code"
            className="font-mono text-2xl font-bold tracking-[0.14em] text-zinc-950 tabular-nums sm:text-3xl dark:text-zinc-50"
          >
            {formattedCode}
          </span>
          <button
            type="button"
            data-testid="copy-room-code-button"
            onClick={() => void handleCopyCode()}
            aria-label={copied ? t.codeCopiedAria : t.copyCodeAria}
            title={copied ? t.copied : t.copyCode}
            className={`inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-xs"
        >
          <div
            ref={modalRef}
            onClick={(e) => e.stopPropagation()}
            className="examq-modal flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#161922]"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <h3 className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {title}
              </h3>
              <button
                ref={closeModalBtnRef}
                type="button"
                aria-label={t.closeQrModal}
                onClick={closeEnlarged}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <svg
                role="img"
                aria-label={`Large QR code for room ${normalizedCode}`}
                viewBox={qrSvg.viewBox}
                className="h-72 w-72 sm:h-80 sm:w-80"
                shapeRendering="crispEdges"
              >
                <rect width="100%" height="100%" fill="#ffffff" />
                <path d={qrSvg.path} fill="#111318" />
              </svg>
            </div>
            <p className="font-mono text-2xl font-bold tracking-[0.18em] text-zinc-950 tabular-nums dark:text-zinc-50">
              {formattedCode}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
