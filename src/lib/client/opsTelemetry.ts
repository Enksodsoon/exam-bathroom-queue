"use client";

import { APP_VERSION, sanitizeReleaseVersion } from "@/lib/observability/release";
import {
  MAX_TELEMETRY_COUNTER_VALUE,
  MAX_TELEMETRY_DURATION_MS,
  type ClientTelemetryMetric,
  type ClientTelemetryRole,
} from "@/lib/observability/telemetrySchema";

const FLUSH_INTERVAL_MS = 30_000;

interface TelemetryBuffer {
  counts: Partial<Record<ClientTelemetryMetric, number>>;
  total: number;
  role: ClientTelemetryRole;
  maxSyncErrorMs: number;
  timerId: number | null;
  visibilityBound: boolean;
}

const buffer: TelemetryBuffer = {
  counts: {},
  total: 0,
  role: "home",
  maxSyncErrorMs: 0,
  timerId: null,
  visibilityBound: false,
};

function isClientTelemetryDisabled(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  return process.env.NEXT_PUBLIC_DISABLE_OPS_LOGS === "1";
}

function handleVisibilityChange(): void {
  if (
    typeof document !== "undefined" &&
    document.visibilityState === "hidden" &&
    buffer.total > 0
  ) {
    flushClientTelemetryNow();
  }
}

function ensureVisibilityListener(): void {
  if (buffer.visibilityBound || typeof document === "undefined") {
    return;
  }
  try {
    document.addEventListener("visibilitychange", handleVisibilityChange);
    buffer.visibilityBound = true;
  } catch {
    // Ignore in restricted environments
  }
}

export function flushClientTelemetryNow(): void {
  if (isClientTelemetryDisabled() || buffer.total <= 0) {
    return;
  }

  if (buffer.timerId !== null && typeof window !== "undefined") {
    window.clearTimeout(buffer.timerId);
    buffer.timerId = null;
  }

  const payload: {
    counts: Partial<Record<ClientTelemetryMetric, number>>;
    role: ClientTelemetryRole;
    maxSyncErrorMs?: number;
    clientVersion: string;
  } = {
    counts: { ...buffer.counts },
    role: buffer.role,
    clientVersion: sanitizeReleaseVersion(
      process.env.NEXT_PUBLIC_APP_VERSION ?? APP_VERSION,
    ),
  };
  if (buffer.maxSyncErrorMs > 0) {
    payload.maxSyncErrorMs = buffer.maxSyncErrorMs;
  }

  // Drain immediately before sending so a failed beacon never causes retry loops or leaks.
  buffer.counts = {};
  buffer.total = 0;
  buffer.maxSyncErrorMs = 0;

  try {
    if (typeof fetch !== "function") {
      return;
    }
    void fetch("/api/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
      cache: "no-store",
    }).catch(() => {
      // Fail safely if telemetry endpoint or network is unavailable.
    });
  } catch {
    // Fail safely
  }
}

export function recordClientFailure(
  metric: ClientTelemetryMetric,
  options?: {
    role?: ClientTelemetryRole;
    durationMs?: number;
  },
): void {
  if (isClientTelemetryDisabled()) {
    return;
  }

  try {
    const prev = buffer.counts[metric] ?? 0;
    if (prev < MAX_TELEMETRY_COUNTER_VALUE) {
      buffer.counts[metric] = prev + 1;
      buffer.total += 1;
    }

    if (options?.role) {
      buffer.role = options.role;
    }

    if (
      typeof options?.durationMs === "number" &&
      Number.isFinite(options.durationMs) &&
      options.durationMs > 0
    ) {
      const clamped = Math.min(
        MAX_TELEMETRY_DURATION_MS,
        Math.round(options.durationMs),
      );
      if (clamped > buffer.maxSyncErrorMs) {
        buffer.maxSyncErrorMs = clamped;
      }
    }

    ensureVisibilityListener();

    if (buffer.timerId === null && typeof window !== "undefined") {
      buffer.timerId = window.setTimeout(() => {
        buffer.timerId = null;
        flushClientTelemetryNow();
      }, FLUSH_INTERVAL_MS);
    }
  } catch {
    // Fail safely
  }
}

export function resetClientTelemetryForTest(): void {
  if (buffer.timerId !== null && typeof window !== "undefined") {
    window.clearTimeout(buffer.timerId);
    buffer.timerId = null;
  }
  buffer.counts = {};
  buffer.total = 0;
  buffer.role = "home";
  buffer.maxSyncErrorMs = 0;
}
