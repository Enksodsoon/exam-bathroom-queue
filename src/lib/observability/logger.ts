import { DomainError } from "@/lib/domain";
import { StorageError } from "@/lib/storage/types";
import { getReleaseInfo, type ReleaseInfo } from "./release";
import type { SanitizedClientTelemetry } from "./telemetrySchema";

export const OPS_LOG_SCHEMA = "examq.ops.v1" as const;
export const MAX_AGGREGATE_BUCKETS = 64;
export const SUMMARY_FLUSH_OPS = 100;
export const SUMMARY_FLUSH_INTERVAL_MS = 60_000;
export const MAX_IMMEDIATE_LOGS_PER_WINDOW = 60;
export const IMMEDIATE_LOG_WINDOW_MS = 60_000;
export const MAX_LOG_LINE_BYTES = 1_024;

export type OpsLogLevel = "info" | "warn" | "error";

export type OpsDomain =
  | "queue"
  | "sync"
  | "storage"
  | "notification"
  | "auth"
  | "health"
  | "client";

export type OpsOperation =
  | "session.create"
  | "session.list"
  | "session.get"
  | "session.rename"
  | "session.delete"
  | "session.export"
  | "session.join"
  | "session.staff_rename"
  | "session.config"
  | "session.clear"
  | "session.rotate_invite"
  | "queue.submit"
  | "queue.edit"
  | "queue.enter"
  | "queue.return"
  | "queue.remove"
  | "queue.reorder"
  | "queue.undo"
  | "alert.ack"
  | "push.subscribe"
  | "push.unsubscribe"
  | "push.test"
  | "push.next_alert"
  | "storage.create"
  | "storage.get"
  | "storage.list"
  | "storage.mutate"
  | "storage.delete"
  | "storage.ping"
  | "rate_limit.check"
  | "health.check"
  | "client.telemetry";

export type OpsOutcome =
  | "ok"
  | "unchanged"
  | "error"
  | "rate_limited"
  | "degraded"
  | "skipped";

export type OpsRole = "controller" | "staff" | "anonymous" | "system" | "home";

export type OpsStorageBackend = "upstash-redis" | "file" | "unknown";

export type OpsErrorCategory =
  | "NONE"
  | "VALIDATION"
  | "AUTH_MISSING"
  | "AUTH_INVALID"
  | "INVITE_INVALID"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "DUPLICATE_STUDENT"
  | "BATHROOM_OCCUPIED"
  | "OUTSIDE_TIME_WINDOW"
  | "INVALID_STATE"
  | "RATE_LIMITED"
  | "STORAGE_CONFLICT"
  | "STORAGE_MISCONFIGURED"
  | "STORAGE_CORRUPT"
  | "STORAGE_UNAVAILABLE"
  | "PUSH_UNCONFIGURED"
  | "PUSH_EXPIRED"
  | "PUSH_HTTP_4XX"
  | "PUSH_HTTP_5XX"
  | "PUSH_NETWORK"
  | "INTERNAL_ERROR";

export interface OpsCounts {
  readonly attempted?: number;
  readonly sent?: number;
  readonly expiredPruned?: number;
  readonly failed?: number;
  readonly ops?: number;
  readonly errors?: number;
  readonly retries?: number;
  readonly droppedLogs?: number;
}

export interface OpsLogRecord {
  readonly schema: typeof OPS_LOG_SCHEMA;
  readonly ts: string;
  readonly level: OpsLogLevel;
  readonly event: "api.op" | "storage.op" | "push.delivery" | "client.summary" | "ops.summary";
  readonly domain: OpsDomain;
  readonly op?: OpsOperation;
  readonly outcome?: OpsOutcome;
  readonly role?: OpsRole;
  readonly status?: number;
  readonly errorCategory?: OpsErrorCategory;
  readonly durationMs?: number;
  readonly retries?: number;
  readonly storage?: OpsStorageBackend;
  readonly counts?: Record<string, number>;
  readonly buckets?: ReadonlyArray<{
    readonly k: string;
    readonly n: number;
    readonly maxMs: number;
    readonly retries?: number;
  }>;
  readonly release: ReleaseInfo;
}

export type OpsLogSink = (level: OpsLogLevel, line: string) => void;

interface AggregateBucket {
  count: number;
  maxMs: number;
  retries: number;
}

interface AggregatorState {
  buckets: Map<string, AggregateBucket>;
  totalOps: number;
  totalErrors: number;
  droppedImmediateLogs: number;
  lastFlushMs: number;
  immediateWindowStartMs: number;
  immediateWindowCount: number;
}

const AGGREGATOR_SYMBOL = Symbol.for("examq.opsAggregator.v1");
const SINK_SYMBOL = Symbol.for("examq.opsLogSink.v1");

function getGlobalStore(): Record<symbol, unknown> {
  return globalThis as unknown as Record<symbol, unknown>;
}

function getAggregatorState(nowMs: number): AggregatorState {
  const store = getGlobalStore();
  let state = store[AGGREGATOR_SYMBOL] as AggregatorState | undefined;
  if (!state) {
    state = {
      buckets: new Map(),
      totalOps: 0,
      totalErrors: 0,
      droppedImmediateLogs: 0,
      lastFlushMs: nowMs,
      immediateWindowStartMs: nowMs,
      immediateWindowCount: 0,
    };
    store[AGGREGATOR_SYMBOL] = state;
  }
  return state;
}

export function setOpsLogSinkForTest(sink: OpsLogSink | null): void {
  const store = getGlobalStore();
  if (sink === null) {
    delete store[SINK_SYMBOL];
  } else {
    store[SINK_SYMBOL] = sink;
  }
}

export function resetOpsLoggerForTest(nowMs = Date.now()): void {
  const store = getGlobalStore();
  store[AGGREGATOR_SYMBOL] = {
    buckets: new Map(),
    totalOps: 0,
    totalErrors: 0,
    droppedImmediateLogs: 0,
    lastFlushMs: nowMs,
    immediateWindowStartMs: nowMs,
    immediateWindowCount: 0,
  } satisfies AggregatorState;
}

export function getOpsLoggerStatsForTest(): {
  bucketCount: number;
  totalOps: number;
  totalErrors: number;
  droppedImmediateLogs: number;
} {
  const state = getAggregatorState(Date.now());
  return {
    bucketCount: state.buckets.size,
    totalOps: state.totalOps,
    totalErrors: state.totalErrors,
    droppedImmediateLogs: state.droppedImmediateLogs,
  };
}

export function isOpsLoggingDisabled(): boolean {
  if (process.env.EXAMQ_DISABLE_OPS_LOGS === "1") {
    return true;
  }
  const level = process.env.EXAMQ_OPS_LOG_LEVEL?.trim().toLowerCase();
  return level === "off";
}

function shouldEmitLevel(level: OpsLogLevel): boolean {
  if (isOpsLoggingDisabled()) {
    return false;
  }
  const configured = process.env.EXAMQ_OPS_LOG_LEVEL?.trim().toLowerCase();
  if (configured === "error") {
    return level === "error";
  }
  if (configured === "warn") {
    return level === "warn" || level === "error";
  }
  return true;
}

function clampInt(value: number | undefined, max: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }
  const rounded = Math.round(value);
  if (rounded < 0) return 0;
  if (rounded > max) return max;
  return rounded;
}

function emitLineSafely(level: OpsLogLevel, record: OpsLogRecord): void {
  if (!shouldEmitLevel(level)) {
    return;
  }

  try {
    let serialized = JSON.stringify(record);
    if (
      Buffer.byteLength(serialized, "utf8") > MAX_LOG_LINE_BYTES &&
      record.buckets &&
      record.buckets.length > 0
    ) {
      let trimmed = [...record.buckets];
      while (
        trimmed.length > 0 &&
        Buffer.byteLength(serialized, "utf8") > MAX_LOG_LINE_BYTES
      ) {
        trimmed = trimmed.slice(0, Math.floor(trimmed.length / 2));
        serialized = JSON.stringify({ ...record, buckets: trimmed });
      }
    }

    if (Buffer.byteLength(serialized, "utf8") > MAX_LOG_LINE_BYTES) {
      // Drop optional heavy fields rather than emitting an oversized line
      const minimal: OpsLogRecord = {
        schema: record.schema,
        ts: record.ts,
        level: record.level,
        event: record.event,
        domain: record.domain,
        ...(record.op ? { op: record.op } : {}),
        ...(record.outcome ? { outcome: record.outcome } : {}),
        ...(record.errorCategory ? { errorCategory: record.errorCategory } : {}),
        release: record.release,
      };
      serialized = JSON.stringify(minimal);
    }

    const customSink = getGlobalStore()[SINK_SYMBOL] as OpsLogSink | undefined;
    if (customSink) {
      customSink(level, serialized);
      return;
    }

    if (level === "error") {
      console.error(serialized);
    } else if (level === "warn") {
      console.warn(serialized);
    } else {
      console.info(serialized);
    }
  } catch {
    // Fail safely: operational logging must never break exam queue workflows.
  }
}

function consumeImmediateToken(state: AggregatorState, nowMs: number): boolean {
  if (nowMs - state.immediateWindowStartMs >= IMMEDIATE_LOG_WINDOW_MS) {
    state.immediateWindowStartMs = nowMs;
    state.immediateWindowCount = 0;
  }
  if (state.immediateWindowCount >= MAX_IMMEDIATE_LOGS_PER_WINDOW) {
    state.droppedImmediateLogs += 1;
    return false;
  }
  state.immediateWindowCount += 1;
  return true;
}

export function classifyErrorCategory(err: unknown): OpsErrorCategory {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    const status =
      "status" in err && typeof (err as { status?: unknown }).status === "number"
        ? (err as { status: number }).status
        : undefined;

    if (err instanceof DomainError || typeof code === "string") {
      switch (code) {
        case "INVALID_INPUT":
          return "VALIDATION";
        case "UNAUTHORIZED":
          return status === 401 ? "AUTH_MISSING" : "AUTH_INVALID";
        case "INVITE_INVALID":
          return "INVITE_INVALID";
        case "FORBIDDEN":
        case "OVERRIDE_REQUIRED":
          return "FORBIDDEN";
        case "NOT_FOUND":
        case "SESSION_NOT_FOUND":
        case "INVALID_SESSION_ID":
          return "NOT_FOUND";
        case "DUPLICATE_STUDENT":
          return "DUPLICATE_STUDENT";
        case "BATHROOM_OCCUPIED":
          return "BATHROOM_OCCUPIED";
        case "OUTSIDE_TIME_WINDOW":
          return "OUTSIDE_TIME_WINDOW";
        case "INVALID_STATE":
        case "ALREADY_EXISTS":
          return "INVALID_STATE";
        case "RATE_LIMITED":
          return "RATE_LIMITED";
        case "CONFLICT":
          return "STORAGE_CONFLICT";
        case "STORAGE_MISCONFIGURED":
          return "STORAGE_MISCONFIGURED";
        case "CORRUPT_DATA":
          return "STORAGE_CORRUPT";
        default:
          break;
      }
    }
  }

  if (err instanceof StorageError) {
    switch (err.code) {
      case "CONFLICT":
        return "STORAGE_CONFLICT";
      case "STORAGE_MISCONFIGURED":
        return "STORAGE_MISCONFIGURED";
      case "CORRUPT_DATA":
        return "STORAGE_CORRUPT";
      case "NOT_FOUND":
      case "INVALID_SESSION_ID":
        return "NOT_FOUND";
      case "ALREADY_EXISTS":
        return "INVALID_STATE";
    }
  }

  return "INTERNAL_ERROR";
}

export function classifyPushStatusCategory(
  statusCode?: number,
): OpsErrorCategory {
  if (statusCode === 404 || statusCode === 410) {
    return "PUSH_EXPIRED";
  }
  if (typeof statusCode === "number" && statusCode >= 400 && statusCode < 500) {
    return "PUSH_HTTP_4XX";
  }
  if (typeof statusCode === "number" && statusCode >= 500 && statusCode < 600) {
    return "PUSH_HTTP_5XX";
  }
  return "PUSH_NETWORK";
}

function recordBucket(
  state: AggregatorState,
  key: string,
  durationMs: number,
  retries: number,
): void {
  const existing = state.buckets.get(key);
  if (existing) {
    existing.count += 1;
    if (durationMs > existing.maxMs) {
      existing.maxMs = durationMs;
    }
    existing.retries += retries;
    return;
  }

  const targetKey =
    state.buckets.size < MAX_AGGREGATE_BUCKETS ? key : "other|other|other";
  const fallback = state.buckets.get(targetKey);
  if (fallback) {
    fallback.count += 1;
    if (durationMs > fallback.maxMs) {
      fallback.maxMs = durationMs;
    }
    fallback.retries += retries;
  } else {
    state.buckets.set(targetKey, {
      count: 1,
      maxMs: durationMs,
      retries,
    });
  }
}

export function flushOpsSummary(nowMs = Date.now()): boolean {
  const state = getAggregatorState(nowMs);
  if (state.totalOps === 0 && state.droppedImmediateLogs === 0) {
    state.lastFlushMs = nowMs;
    return false;
  }

  const buckets = Array.from(state.buckets.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 16)
    .map(([k, v]) => ({
      k,
      n: v.count,
      maxMs: v.maxMs,
      ...(v.retries > 0 ? { retries: v.retries } : {}),
    }));

  const record: OpsLogRecord = {
    schema: OPS_LOG_SCHEMA,
    ts: new Date(nowMs).toISOString(),
    level: state.totalErrors > 0 ? "warn" : "info",
    event: "ops.summary",
    domain: "health",
    counts: {
      ops: state.totalOps,
      errors: state.totalErrors,
      ...(state.droppedImmediateLogs > 0
        ? { droppedLogs: state.droppedImmediateLogs }
        : {}),
    },
    buckets,
    release: getReleaseInfo(),
  };

  state.buckets.clear();
  state.totalOps = 0;
  state.totalErrors = 0;
  state.droppedImmediateLogs = 0;
  state.lastFlushMs = nowMs;

  emitLineSafely(record.level, record);
  return true;
}

export interface RecordOpsEventInput {
  readonly event: "api.op" | "storage.op" | "push.delivery";
  readonly domain: OpsDomain;
  readonly op: OpsOperation;
  readonly outcome: OpsOutcome;
  readonly role?: OpsRole;
  readonly status?: number;
  readonly errorCategory?: OpsErrorCategory;
  readonly durationMs?: number;
  readonly retries?: number;
  readonly storage?: OpsStorageBackend;
  readonly counts?: OpsCounts;
  readonly emitImmediate?: boolean;
  readonly nowMs?: number;
}

export function recordOpsEvent(input: RecordOpsEventInput): void {
  if (isOpsLoggingDisabled()) {
    return;
  }

  try {
    const nowMs = input.nowMs ?? Date.now();
    const durationMs = clampInt(input.durationMs, 600_000) ?? 0;
    const retries = clampInt(input.retries, 100) ?? 0;
    const errorCategory = input.errorCategory ?? "NONE";
    const isError =
      input.outcome === "error" ||
      input.outcome === "degraded" ||
      input.outcome === "rate_limited";

    const state = getAggregatorState(nowMs);
    state.totalOps += 1;
    if (isError) {
      state.totalErrors += 1;
    }

    const bucketKey = `${input.op}|${input.outcome}|${errorCategory}`;
    recordBucket(state, bucketKey, durationMs, retries);

    const shouldEmitImmediate =
      input.emitImmediate === true ||
      isError ||
      retries > 0 ||
      (input.event === "push.delivery" &&
        ((input.counts?.failed ?? 0) > 0 ||
          (input.counts?.expiredPruned ?? 0) > 0));

    if (shouldEmitImmediate && consumeImmediateToken(state, nowMs)) {
      const sanitizedCounts: Record<string, number> = {};
      if (input.counts) {
        for (const [k, v] of Object.entries(input.counts)) {
          const safe = clampInt(v, 100_000);
          if (safe !== undefined) {
            sanitizedCounts[k] = safe;
          }
        }
      }

      const level: OpsLogLevel =
        (input.outcome === "error" &&
          (input.status === undefined || input.status >= 500)) ||
        (input.event === "push.delivery" && (sanitizedCounts.failed ?? 0) > 0)
          ? "error"
          : isError || retries > 0 || (sanitizedCounts.failed ?? 0) > 0
            ? "warn"
            : "info";

      const record: OpsLogRecord = {
        schema: OPS_LOG_SCHEMA,
        ts: new Date(nowMs).toISOString(),
        level,
        event: input.event,
        domain: input.domain,
        op: input.op,
        outcome: input.outcome,
        ...(input.role ? { role: input.role } : {}),
        ...(typeof input.status === "number" &&
        Number.isInteger(input.status) &&
        input.status >= 100 &&
        input.status <= 599
          ? { status: input.status }
          : {}),
        ...(errorCategory !== "NONE" ? { errorCategory } : {}),
        durationMs,
        ...(retries > 0 ? { retries } : {}),
        ...(input.storage ? { storage: input.storage } : {}),
        ...(Object.keys(sanitizedCounts).length > 0
          ? { counts: sanitizedCounts }
          : {}),
        release: getReleaseInfo(),
      };

      emitLineSafely(level, record);
    }

    if (
      state.totalOps >= SUMMARY_FLUSH_OPS ||
      nowMs - state.lastFlushMs >= SUMMARY_FLUSH_INTERVAL_MS
    ) {
      flushOpsSummary(nowMs);
    }
  } catch {
    // Fail safely: never propagate observability errors.
  }
}

export function recordClientTelemetrySummary(
  telemetry: SanitizedClientTelemetry,
  nowMs = Date.now(),
): void {
  if (isOpsLoggingDisabled()) {
    return;
  }

  try {
    const state = getAggregatorState(nowMs);
    state.totalOps += 1;
    state.totalErrors += telemetry.totalEvents;
    recordBucket(state, "client.telemetry|degraded|NONE", telemetry.maxSyncErrorMs ?? 0, 0);

    if (!consumeImmediateToken(state, nowMs)) {
      return;
    }

    const counts: Record<string, number> = {};
    for (const [k, v] of Object.entries(telemetry.counts)) {
      if (typeof v === "number" && v > 0) {
        counts[k] = v;
      }
    }

    const record: OpsLogRecord = {
      schema: OPS_LOG_SCHEMA,
      ts: new Date(nowMs).toISOString(),
      level: "warn",
      event: "client.summary",
      domain: "client",
      op: "client.telemetry",
      outcome: "degraded",
      role: telemetry.role,
      ...(telemetry.maxSyncErrorMs !== undefined
        ? { durationMs: telemetry.maxSyncErrorMs }
        : {}),
      counts,
      release: getReleaseInfo(),
    };

    emitLineSafely("warn", record);
  } catch {
    // Fail safely
  }
}
