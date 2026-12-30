"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { resolveExamJoinPath } from "@/lib/client/joinLink";
import { useAppPreferences } from "./AppPreferencesProvider";
import { CloseIcon, QrIcon } from "./Icons";

interface HomeQrScannerProps {
  onJoin: (path: string) => void;
  iconOnly?: boolean;
}

export function HomeQrScanner({ onJoin, iconOnly = false }: HomeQrScannerProps) {
  const { t } = useAppPreferences();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);
  const launch = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const frame = useRef(0);
  const attempt = useRef(0);

  const stop = useCallback(() => {
    attempt.current += 1;
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  const close = useCallback(() => {
    stop();
    setOpen(false);
    setReady(false);
    requestAnimationFrame(() => launch.current?.focus());
  }, [stop]);

  useEffect(() => () => stop(), [stop]);
  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const handleVisibility = () => {
      if (document.hidden) close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key === "Tab") {
        const container = dialogRef.current;
        if (!container) return;
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length <= 1) {
          event.preventDefault();
          (focusables[0] ?? closeButton.current)?.focus();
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
    document.addEventListener("visibilitychange", handleVisibility);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [close, open]);

  async function start() {
    stop();
    const current = attempt.current;
    setOpen(true);
    setReady(false);
    setMessage(t.qrScannerStarting);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage(t.qrScannerNoCamera);
      return;
    }

    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      if (current !== attempt.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      const { default: decode } = await import("jsqr");
      if (current !== attempt.current) return;
      const v = video.current;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!v || !ctx) throw new Error("Camera preview could not start");
      v.srcObject = media;
      await v.play();
      if (current !== attempt.current) return;
      setReady(true);
      setMessage(t.qrScannerHint);
      let last = 0;

      const tick = (now: number) => {
        if (current !== attempt.current) return;
        if (now - last > 150 && v.readyState >= 2 && v.videoWidth && v.videoHeight) {
          last = now;
          const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
          canvas.width = Math.max(1, Math.round(v.videoWidth * scale));
          canvas.height = Math.max(1, Math.round(v.videoHeight * scale));
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
          const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = decode(image.data, image.width, image.height, { inversionAttempts: "dontInvert" });
          if (code?.data) {
            const path = resolveExamJoinPath(code.data, window.location.origin, false);
            if (path) {
              stop();
              setOpen(false);
              setReady(false);
              onJoin(path);
              return;
            }
            setMessage(t.qrScannerNotExamQ);
          }
        }
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    } catch (error) {
      if (current !== attempt.current) return;
      stop();
      setReady(false);
      setMessage(
        error instanceof Error && error.name === "NotAllowedError"
          ? t.qrScannerBlocked
          : t.qrScannerNoCamera,
      );
    }
  }

  return (
    <>
      <button
        ref={launch}
        type="button"
        data-testid="home-qr-scan-button"
        aria-expanded={open}
        aria-controls={open ? "home-qr-scanner" : undefined}
        aria-label={t.scanQrCode}
        title={t.scanQrCode}
        onClick={() => (open ? close() : void start())}
        className={
          iconOnly
            ? "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-[background-color,border-color,color,transform] duration-150 hover:bg-zinc-50 hover:text-zinc-950 active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            : "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-800 transition-[background-color,transform] duration-150 hover:bg-zinc-50 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        }
      >
        <QrIcon className="h-4 w-4 shrink-0" />
        {!iconOnly && <span>{t.scanQrCode}</span>}
      </button>

      {open && (
        <div
          id="home-qr-scanner"
          role="dialog"
          aria-modal="true"
          aria-label={t.scannerModalTitle}
          data-testid="qr-scanner-modal"
          onClick={close}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-3 backdrop-blur-xs sm:p-4"
        >
          <section
            ref={dialogRef}
            onClick={(e) => e.stopPropagation()}
            className="examq-modal flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-4 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-5 dark:border-zinc-800 dark:bg-[#161922]"
          >
            <div className="flex min-w-0 items-center justify-between gap-2">
              <h2 className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {t.scannerModalTitle}
              </h2>
              <button
                ref={closeButton}
                type="button"
                onClick={close}
                aria-label={t.closeQrScanner}
                title={t.closeQrScanner}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mx-auto aspect-square max-h-[min(52dvh,300px)] w-full max-w-[min(100%,300px,52dvh)] overflow-hidden rounded-lg bg-zinc-950">
              <video
                ref={video}
                muted
                playsInline
                autoPlay
                aria-label={t.cameraPreviewAria}
                className={`h-full w-full object-cover ${ready ? "" : "opacity-80"}`}
              />
            </div>

            <p role="status" className="text-center text-xs font-medium text-zinc-600 dark:text-zinc-300">
              {message}
            </p>
          </section>
        </div>
      )}
    </>
  );
}
