"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { TRANSLATIONS, type Locale } from "@/lib/i18n/translations";
import { recordClientFailure } from "./opsTelemetry";

type PushErrorCode =
  | "pushUnsupported"
  | "pushNotConfigured"
  | "pushJoinFirst"
  | "pushDeniedError"
  | "pushDismissedError"
  | "pushIncompleteSubscription"
  | "pushEnableFailed"
  | "pushDisableFailed"
  | "pushTestNotReady"
  | "pushTestAllowFirst"
  | "pushTestNotSubscribed"
  | "pushTestFailed";

type PushErrorState =
  | { code: PushErrorCode }
  | { raw: string }
  | null;

class PushCodeError extends Error {
  readonly code: PushErrorCode;
  constructor(code: PushErrorCode) {
    super(TRANSLATIONS.en[code]);
    this.code = code;
  }
}

export interface PushAuth {
  controllerKey?: string | null;
  staffToken?: string | null;
}

export type PushPermissionState =
  | NotificationPermission
  | "unsupported";

export type PushTestState = "idle" | "sending" | "sent" | "error";

export type PushPilotStatus =
  | "unavailable"
  | "not_enabled"
  | "test_needed"
  | "test_sent";

export interface UsePushNotificationsResult {
  supported: boolean;
  vapidConfigured: boolean;
  permission: PushPermissionState;
  isSubscribed: boolean;
  isBusy: boolean;
  isIosBrowserNotStandalone: boolean;
  testState: PushTestState;
  pilotStatus: PushPilotStatus;
  error: string | null;
  enablePush: () => Promise<boolean>;
  autoEnablePush: () => Promise<boolean>;
  disablePush: () => Promise<void>;
  togglePush: () => Promise<void>;
  testLockScreenAlert: () => Promise<boolean>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = globalThis.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function doesSubscriptionMatchVapidKey(
  sub: PushSubscription,
  vapidPublicKey: string,
): boolean {
  if (!vapidPublicKey) {
    return false;
  }
  const rawKey: unknown = sub.options?.applicationServerKey;
  if (!rawKey) {
    return false;
  }
  const existingBytes =
    rawKey instanceof ArrayBuffer
      ? new Uint8Array(rawKey)
      : ArrayBuffer.isView(rawKey)
        ? new Uint8Array(rawKey.buffer, rawKey.byteOffset, rawKey.byteLength)
        : null;
  if (!existingBytes) {
    return false;
  }
  const expectedBytes = urlBase64ToUint8Array(vapidPublicKey);
  if (existingBytes.length !== expectedBytes.length) {
    return false;
  }
  for (let i = 0; i < expectedBytes.length; i += 1) {
    if (existingBytes[i] !== expectedBytes[i]) {
      return false;
    }
  }
  return true;
}

function detectIosBrowserNotStandalone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIosDevice) {
    return false;
  }
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    (navigator as { standalone?: boolean }).standalone === true;
  return !isStandalone;
}

function buildAuthHeaders(auth: PushAuth): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (auth.controllerKey) {
    headers["X-Controller-Key"] = auth.controllerKey;
  } else if (auth.staffToken) {
    headers["X-Staff-Token"] = auth.staffToken;
  }
  return headers;
}

async function syncSubscriptionToServer(
  sessionId: string,
  auth: PushAuth,
  sub: PushSubscription,
): Promise<void> {
  const json = sub.toJSON();
  const endpoint = json.endpoint ?? sub.endpoint;
  const p256dh = json.keys?.p256dh;
  const authKey = json.keys?.auth;
  if (!endpoint || !p256dh || !authKey) {
    throw new PushCodeError("pushIncompleteSubscription");
  }

  const res = await fetch(
    `/api/sessions/${encodeURIComponent(sessionId)}/push-subscribe`,
    {
      method: "POST",
      headers: buildAuthHeaders(auth),
      body: JSON.stringify({
        endpoint,
        keys: { p256dh, auth: authKey },
      }),
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `Push subscribe failed (${res.status})`);
  }
}

const emptySubscribe = () => () => {};

function getPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function getBrowserNotificationPermission(): PushPermissionState {
  if (typeof Notification === "undefined") {
    return "unsupported";
  }
  return Notification.permission;
}

export function usePushNotifications(
  sessionId: string,
  auth: PushAuth,
  locale: Locale = "en",
): UsePushNotificationsResult {
  const t = TRANSLATIONS[locale];
  const vapidPublicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\r|\\n|\r|\n/g, "")
    .trim();
  const vapidConfigured = vapidPublicKey.length > 0;

  const supported = useSyncExternalStore(
    emptySubscribe,
    getPushSupported,
    () => false,
  );
  const isIosBrowserNotStandalone = useSyncExternalStore(
    emptySubscribe,
    detectIosBrowserNotStandalone,
    () => false,
  );
  const detectedPermission = useSyncExternalStore<PushPermissionState>(
    emptySubscribe,
    getBrowserNotificationPermission,
    () => "unsupported",
  );
  const [permissionOverride, setPermissionOverride] =
    useState<PushPermissionState | null>(null);
  const permission = permissionOverride ?? detectedPermission;

  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [testState, setTestState] = useState<PushTestState>("idle");
  const [errorState, setErrorState] = useState<PushErrorState>(null);
  const error =
    errorState === null
      ? null
      : "code" in errorState
        ? t[errorState.code]
        : errorState.raw;

  const hasAuth = Boolean(auth.controllerKey || auth.staffToken);
  const autoAttemptedRef = useRef(false);
  const telemetryRole = auth.controllerKey
    ? "controller"
    : auth.staffToken
      ? "staff"
      : "home";

  useEffect(() => {
    autoAttemptedRef.current = false;
  }, [sessionId]);

  useEffect(() => {
    if (!supported) {
      return;
    }

    let cancelled = false;

    async function init() {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
        });
        let existing = await reg.pushManager.getSubscription();
        if (cancelled) return;
        if (
          existing &&
          vapidConfigured &&
          !doesSubscriptionMatchVapidKey(existing, vapidPublicKey)
        ) {
          await existing.unsubscribe().catch(() => {});
          existing = null;
        }

        // If notification permission is already granted, automatically subscribe
        // and sync for this room without requiring the user to press the bell button.
        if (
          !existing &&
          vapidConfigured &&
          hasAuth &&
          Notification.permission === "granted" &&
          !isIosBrowserNotStandalone
        ) {
          try {
            const readyReg = await navigator.serviceWorker.ready;
            existing = await readyReg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
            });
          } catch {
            existing = null;
          }
        }

        if (cancelled) return;
        if (!existing) {
          setIsSubscribed(false);
          return;
        }
        const active = Boolean(
          vapidConfigured &&
            Notification.permission === "granted" &&
            doesSubscriptionMatchVapidKey(existing, vapidPublicKey),
        );
        if (!active || !hasAuth) {
          setIsSubscribed(false);
          return;
        }

        try {
          await syncSubscriptionToServer(sessionId, auth, existing);
          if (!cancelled) {
            setIsSubscribed(true);
          }
        } catch {
          if (!cancelled) {
            setIsSubscribed(false);
          }
        }
      } catch {
        // Ignore SW init errors on unsupported contexts (e.g. non-HTTPS non-localhost)
        recordClientFailure("swRegisterError", { role: telemetryRole });
      }
    }

    void init();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    supported,
    sessionId,
    auth.controllerKey,
    auth.staffToken,
    hasAuth,
    vapidConfigured,
    vapidPublicKey,
    isIosBrowserNotStandalone,
  ]);

  const enablePush = useCallback(async (): Promise<boolean> => {
    setErrorState(null);
    if (!supported) {
      recordClientFailure("pushUnsupported", { role: telemetryRole });
      setErrorState({ code: "pushUnsupported" });
      return false;
    }
    if (!vapidConfigured) {
      recordClientFailure("pushUnsupported", { role: telemetryRole });
      setErrorState({ code: "pushNotConfigured" });
      return false;
    }
    if (!hasAuth) {
      setErrorState({ code: "pushJoinFirst" });
      return false;
    }

    setIsBusy(true);
    try {
      const nextPermission =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      setPermissionOverride(nextPermission);

      if (nextPermission !== "granted") {
        recordClientFailure("pushDenied", { role: telemetryRole });
        setIsSubscribed(false);
        setErrorState({
          code:
            nextPermission === "denied"
              ? "pushDeniedError"
              : "pushDismissedError",
        });
        return false;
      }

      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (sub && !doesSubscriptionMatchVapidKey(sub, vapidPublicKey)) {
        await sub.unsubscribe().catch(() => {});
        sub = null;
      }
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      await syncSubscriptionToServer(sessionId, auth, sub);
      setIsSubscribed(true);
      return true;
    } catch (err) {
      recordClientFailure("pushSubscribeError", { role: telemetryRole });
      setIsSubscribed(false);
      if (err instanceof PushCodeError) {
        setErrorState({ code: err.code });
      } else if (err instanceof Error && err.message) {
        setErrorState({ raw: err.message });
      } else {
        setErrorState({ code: "pushEnableFailed" });
      }
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [
    auth,
    hasAuth,
    sessionId,
    supported,
    telemetryRole,
    vapidConfigured,
    vapidPublicKey,
  ]);

  const autoEnablePush = useCallback(async (): Promise<boolean> => {
    if (
      autoAttemptedRef.current ||
      !supported ||
      !vapidConfigured ||
      !hasAuth ||
      isSubscribed ||
      isBusy ||
      isIosBrowserNotStandalone ||
      permission === "denied"
    ) {
      return isSubscribed;
    }
    autoAttemptedRef.current = true;
    return enablePush();
  }, [
    enablePush,
    hasAuth,
    isBusy,
    isIosBrowserNotStandalone,
    isSubscribed,
    permission,
    supported,
    vapidConfigured,
  ]);

  // Automatically enable notifications on the first user interaction in the room
  // so users never have to hunt for a separate bell button.
  useEffect(() => {
    if (
      !supported ||
      !vapidConfigured ||
      !hasAuth ||
      isSubscribed ||
      isIosBrowserNotStandalone ||
      permission !== "default" ||
      autoAttemptedRef.current
    ) {
      return;
    }
    const onFirstGesture = () => {
      void autoEnablePush();
    };
    window.addEventListener("pointerdown", onFirstGesture, {
      once: true,
      passive: true,
    });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
    };
  }, [
    autoEnablePush,
    hasAuth,
    isIosBrowserNotStandalone,
    isSubscribed,
    permission,
    supported,
    vapidConfigured,
  ]);

  const disablePush = useCallback(async (): Promise<void> => {
    setErrorState(null);
    if (!supported) return;
    setIsBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        if (hasAuth) {
          const res = await fetch(
            `/api/sessions/${encodeURIComponent(sessionId)}/push-subscribe`,
            {
              method: "DELETE",
              headers: buildAuthHeaders(auth),
              body: JSON.stringify({ endpoint: sub.endpoint }),
              cache: "no-store",
            },
          );
          if (!res.ok) {
            throw new PushCodeError("pushDisableFailed");
          }
        }
        await sub.unsubscribe();
      }
      setIsSubscribed(false);
    } catch (err) {
      recordClientFailure("pushSubscribeError", { role: telemetryRole });
      if (err instanceof PushCodeError) {
        setErrorState({ code: err.code });
      } else if (err instanceof Error && err.message) {
        setErrorState({ raw: err.message });
      } else {
        setErrorState({ code: "pushDisableFailed" });
      }
    } finally {
      setIsBusy(false);
    }
  }, [auth, hasAuth, sessionId, supported, telemetryRole]);

  const togglePush = useCallback(async (): Promise<void> => {
    if (isSubscribed) {
      await disablePush();
    } else {
      await enablePush();
    }
  }, [disablePush, enablePush, isSubscribed]);

  const testLockScreenAlert = useCallback(async (): Promise<boolean> => {
    setErrorState(null);
    if (!supported || !hasAuth || !vapidConfigured) {
      setTestState("error");
      setErrorState({ code: "pushTestNotReady" });
      return false;
    }
    if (Notification.permission !== "granted") {
      setTestState("error");
      setErrorState({ code: "pushTestAllowFirst" });
      return false;
    }

    setTestState("sending");
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub) {
        throw new PushCodeError("pushTestNotSubscribed");
      }
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(sessionId)}/push-test`,
        {
          method: "POST",
          headers: buildAuthHeaders(auth),
          body: JSON.stringify({ endpoint: sub.endpoint }),
          cache: "no-store",
        },
      );
      const payload = (await res.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!res.ok) {
        if (payload?.error) {
          throw new Error(payload.error);
        }
        throw new PushCodeError("pushTestFailed");
      }
      setTestState("sent");
      return true;
    } catch (err) {
      recordClientFailure("pushTestError", { role: telemetryRole });
      setTestState("error");
      if (err instanceof PushCodeError) {
        setErrorState({ code: err.code });
      } else if (err instanceof Error && err.message) {
        setErrorState({ raw: err.message });
      } else {
        setErrorState({ code: "pushTestFailed" });
      }
      return false;
    }
  }, [auth, hasAuth, sessionId, supported, telemetryRole, vapidConfigured]);

  const pilotStatus: PushPilotStatus =
    !supported || !vapidConfigured || permission === "denied"
      ? "unavailable"
      : !isSubscribed
        ? "not_enabled"
        : testState === "sent"
          ? "test_sent"
          : "test_needed";

  return {
    supported,
    vapidConfigured,
    permission,
    isSubscribed,
    isBusy,
    isIosBrowserNotStandalone,
    testState,
    pilotStatus,
    error,
    enablePush,
    autoEnablePush,
    disablePush,
    togglePush,
    testLockScreenAlert,
  };
}
