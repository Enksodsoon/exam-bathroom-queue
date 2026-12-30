export const CLIENT_TELEMETRY_METRICS = [
  "syncError",
  "syncStale",
  "syncAuthExpired",
  "syncNotFound",
  "queueActionError",
  "pushDenied",
  "pushUnsupported",
  "pushSubscribeError",
  "pushTestError",
  "swRegisterError",
  "wakeLockError",
  "qrCameraError",
  "audioAlertError",
] as const;

export type ClientTelemetryMetric = (typeof CLIENT_TELEMETRY_METRICS)[number];

export const CLIENT_TELEMETRY_ROLES = ["controller", "staff", "home"] as const;
export type ClientTelemetryRole = (typeof CLIENT_TELEMETRY_ROLES)[number];

export const MAX_TELEMETRY_PAYLOAD_BYTES = 512;
export const MAX_TELEMETRY_COUNTER_VALUE = 1_000;
export const MAX_TELEMETRY_DURATION_MS = 600_000;

const ALLOWED_METRIC_SET = new Set<string>(CLIENT_TELEMETRY_METRICS);
const ALLOWED_ROLE_SET = new Set<string>(CLIENT_TELEMETRY_ROLES);
const ALLOWED_TOP_LEVEL_KEYS = new Set<string>([
  "counts",
  "role",
  "maxSyncErrorMs",
  "clientVersion",
]);
const SAFE_VERSION_RE = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;

export interface SanitizedClientTelemetry {
  readonly counts: Partial<Record<ClientTelemetryMetric, number>>;
  readonly totalEvents: number;
  readonly role: ClientTelemetryRole;
  readonly maxSyncErrorMs?: number;
  readonly clientVersion?: string;
}

export type ParseClientTelemetryResult =
  | { ok: true; value: SanitizedClientTelemetry }
  | {
      ok: false;
      reason:
        | "INVALID_SHAPE"
        | "UNKNOWN_KEY"
        | "INVALID_ROLE"
        | "INVALID_COUNT"
        | "EMPTY_COUNTS"
        | "INVALID_DURATION"
        | "INVALID_VERSION";
    };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

export function parseClientTelemetryPayload(
  raw: unknown,
): ParseClientTelemetryResult {
  if (!isPlainObject(raw)) {
    return { ok: false, reason: "INVALID_SHAPE" };
  }

  for (const key of Object.keys(raw)) {
    if (!ALLOWED_TOP_LEVEL_KEYS.has(key)) {
      return { ok: false, reason: "UNKNOWN_KEY" };
    }
  }

  if (!isPlainObject(raw.counts)) {
    return { ok: false, reason: "INVALID_SHAPE" };
  }

  const sanitizedCounts: Partial<Record<ClientTelemetryMetric, number>> = {};
  let totalEvents = 0;

  for (const [metric, val] of Object.entries(raw.counts)) {
    if (!ALLOWED_METRIC_SET.has(metric)) {
      return { ok: false, reason: "UNKNOWN_KEY" };
    }
    if (
      typeof val !== "number" ||
      !Number.isInteger(val) ||
      val < 0 ||
      val > MAX_TELEMETRY_COUNTER_VALUE
    ) {
      return { ok: false, reason: "INVALID_COUNT" };
    }
    if (val > 0) {
      sanitizedCounts[metric as ClientTelemetryMetric] = val;
      totalEvents += val;
    }
  }

  if (totalEvents === 0) {
    return { ok: false, reason: "EMPTY_COUNTS" };
  }

  let role: ClientTelemetryRole = "home";
  if (raw.role !== undefined) {
    if (typeof raw.role !== "string" || !ALLOWED_ROLE_SET.has(raw.role)) {
      return { ok: false, reason: "INVALID_ROLE" };
    }
    role = raw.role as ClientTelemetryRole;
  }

  let maxSyncErrorMs: number | undefined;
  if (raw.maxSyncErrorMs !== undefined) {
    if (
      typeof raw.maxSyncErrorMs !== "number" ||
      !Number.isFinite(raw.maxSyncErrorMs) ||
      raw.maxSyncErrorMs < 0 ||
      raw.maxSyncErrorMs > MAX_TELEMETRY_DURATION_MS
    ) {
      return { ok: false, reason: "INVALID_DURATION" };
    }
    maxSyncErrorMs = Math.round(raw.maxSyncErrorMs);
  }

  let clientVersion: string | undefined;
  if (raw.clientVersion !== undefined) {
    if (
      typeof raw.clientVersion !== "string" ||
      !SAFE_VERSION_RE.test(raw.clientVersion)
    ) {
      return { ok: false, reason: "INVALID_VERSION" };
    }
    clientVersion = raw.clientVersion;
  }

  return {
    ok: true,
    value: {
      counts: sanitizedCounts,
      totalEvents,
      role,
      ...(maxSyncErrorMs !== undefined ? { maxSyncErrorMs } : {}),
      ...(clientVersion !== undefined ? { clientVersion } : {}),
    },
  };
}
