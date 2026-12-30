import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  flushClientTelemetryNow,
  recordClientFailure,
  resetClientTelemetryForTest,
} from "@/lib/client/opsTelemetry";
import { DomainError } from "@/lib/domain";
import {
  classifyErrorCategory,
  classifyPushStatusCategory,
  flushOpsSummary,
  getOpsLoggerStatsForTest,
  MAX_AGGREGATE_BUCKETS,
  MAX_IMMEDIATE_LOGS_PER_WINDOW,
  MAX_LOG_LINE_BYTES,
  parseClientTelemetryPayload,
  recordClientTelemetrySummary,
  recordOpsEvent,
  resetOpsLoggerForTest,
  sanitizeReleaseSha,
  sanitizeReleaseVersion,
  setOpsLogSinkForTest,
} from "@/lib/observability";
import { StorageError } from "@/lib/storage";

const ENV_KEYS = ["EXAMQ_DISABLE_OPS_LOGS", "EXAMQ_OPS_LOG_LEVEL"] as const;

describe("operational logging", () => {
  const lines: Array<{ level: string; line: string }> = [];
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
    lines.length = 0;
    resetOpsLoggerForTest(1_000);
    setOpsLogSinkForTest((level, line) => lines.push({ level, line }));
  });

  afterEach(() => {
    setOpsLogSinkForTest(null);
    resetOpsLoggerForTest();
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it("aggregates successful operations and emits only a bounded summary", () => {
    for (let i = 0; i < 25; i += 1) {
      recordOpsEvent({
        event: "api.op",
        domain: "queue",
        op: "queue.submit",
        outcome: "ok",
        status: 201,
        durationMs: 10 + i,
        nowMs: 1_000 + i,
      });
    }
    expect(lines).toHaveLength(0);
    expect(flushOpsSummary(2_000)).toBe(true);
    expect(lines).toHaveLength(1);
    const rec = JSON.parse(lines[0].line);
    expect(rec.schema).toBe("examq.ops.v1");
    expect(rec.event).toBe("ops.summary");
    expect(rec.counts).toMatchObject({ ops: 25, errors: 0 });
    expect(rec.buckets[0]).toMatchObject({
      k: "queue.submit|ok|NONE",
      n: 25,
      maxMs: 34,
    });
    expect(rec.release).toHaveProperty("version");
    expect(rec.release).toHaveProperty("sha");
    expect(rec.release).toHaveProperty("env");
  });

  it("emits errors immediately with category, timing and release only", () => {
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "queue.enter",
      outcome: "error",
      role: "staff",
      status: 409,
      errorCategory: "BATHROOM_OCCUPIED",
      durationMs: 42,
      nowMs: 1_500,
    });
    expect(lines).toHaveLength(1);
    const rec = JSON.parse(lines[0].line);
    expect(rec).toMatchObject({
      op: "queue.enter",
      outcome: "error",
      role: "staff",
      status: 409,
      errorCategory: "BATHROOM_OCCUPIED",
      durationMs: 42,
    });
    expect(Object.keys(rec).sort()).toEqual(
      [
        "schema",
        "ts",
        "level",
        "event",
        "domain",
        "op",
        "outcome",
        "role",
        "status",
        "errorCategory",
        "durationMs",
        "release",
      ].sort(),
    );
  });

  it("caps immediate log volume and distinct bucket cardinality", () => {
    for (let i = 0; i < MAX_IMMEDIATE_LOGS_PER_WINDOW + 20; i += 1) {
      recordOpsEvent({
        event: "api.op",
        domain: "queue",
        op: "queue.enter",
        outcome: "error",
        errorCategory: "INVALID_STATE",
        nowMs: 1_000,
      });
    }
    expect(lines.length).toBe(MAX_IMMEDIATE_LOGS_PER_WINDOW);
    expect(getOpsLoggerStatsForTest().droppedImmediateLogs).toBe(20);
    expect(getOpsLoggerStatsForTest().bucketCount).toBeLessThanOrEqual(
      MAX_AGGREGATE_BUCKETS + 1,
    );
  });

  it("never emits a line larger than the byte cap", () => {
    const ops = [
      "session.create",
      "session.get",
      "session.join",
      "session.config",
      "session.clear",
      "queue.submit",
      "queue.enter",
      "queue.return",
      "queue.remove",
      "queue.reorder",
      "queue.undo",
      "alert.ack",
      "push.subscribe",
      "push.test",
      "storage.mutate",
      "storage.ping",
    ] as const;
    for (const op of ops) {
      for (const outcome of ["ok", "error", "degraded"] as const) {
        recordOpsEvent({
          event: "api.op",
          domain: "queue",
          op,
          outcome,
          errorCategory: outcome === "ok" ? "NONE" : "STORAGE_UNAVAILABLE",
          nowMs: 1_000,
        });
      }
    }
    lines.length = 0;
    flushOpsSummary(2_000);
    for (const { line } of lines) {
      expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(
        MAX_LOG_LINE_BYTES,
      );
      expect(() => JSON.parse(line)).not.toThrow();
    }
  });

  it("fails safely when the sink throws", () => {
    setOpsLogSinkForTest(() => {
      throw new Error("log backend down");
    });
    expect(() =>
      recordOpsEvent({
        event: "api.op",
        domain: "queue",
        op: "queue.submit",
        outcome: "error",
        errorCategory: "INTERNAL_ERROR",
      }),
    ).not.toThrow();
    expect(() => flushOpsSummary()).not.toThrow();
  });

  it("emits nothing when disabled, and honours the level filter", () => {
    process.env.EXAMQ_DISABLE_OPS_LOGS = "1";
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "queue.submit",
      outcome: "error",
      errorCategory: "INTERNAL_ERROR",
    });
    expect(lines).toHaveLength(0);
    expect(getOpsLoggerStatsForTest().totalOps).toBe(0);

    delete process.env.EXAMQ_DISABLE_OPS_LOGS;
    process.env.EXAMQ_OPS_LOG_LEVEL = "error";
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "queue.submit",
      outcome: "rate_limited",
      status: 429,
      errorCategory: "RATE_LIMITED",
    });
    expect(lines).toHaveLength(0);

    process.env.EXAMQ_OPS_LOG_LEVEL = "off";
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "queue.submit",
      outcome: "error",
      status: 500,
      errorCategory: "INTERNAL_ERROR",
    });
    expect(lines).toHaveLength(0);
  });

  it("clamps out-of-range numbers instead of trusting them", () => {
    recordOpsEvent({
      event: "push.delivery",
      domain: "notification",
      op: "push.next_alert",
      outcome: "degraded",
      errorCategory: "PUSH_HTTP_5XX",
      durationMs: Number.POSITIVE_INFINITY,
      status: 99999,
      counts: { attempted: 9_999_999, sent: -5, failed: Number.NaN },
    });
    const rec = JSON.parse(lines[0].line);
    expect(rec.status).toBeUndefined();
    expect(rec.counts.attempted).toBe(100_000);
    expect(rec.counts.sent).toBe(0);
    expect(rec.counts.failed).toBeUndefined();
    expect(rec.durationMs).toBe(0);
  });

  it("classifies domain, storage and push errors into fixed categories", () => {
    expect(
      classifyErrorCategory(new DomainError("BATHROOM_OCCUPIED", "x")),
    ).toBe("BATHROOM_OCCUPIED");
    expect(classifyErrorCategory(new DomainError("INVALID_INPUT", "x"))).toBe(
      "VALIDATION",
    );
    expect(classifyErrorCategory(new StorageError("CONFLICT", "x"))).toBe(
      "STORAGE_CONFLICT",
    );
    expect(classifyErrorCategory(new StorageError("CORRUPT_DATA", "x"))).toBe(
      "STORAGE_CORRUPT",
    );
    expect(classifyErrorCategory(new Error("session abc leaked"))).toBe(
      "INTERNAL_ERROR",
    );
    expect(classifyPushStatusCategory(410)).toBe("PUSH_EXPIRED");
    expect(classifyPushStatusCategory(403)).toBe("PUSH_HTTP_4XX");
    expect(classifyPushStatusCategory(503)).toBe("PUSH_HTTP_5XX");
    expect(classifyPushStatusCategory(undefined)).toBe("PUSH_NETWORK");
  });

  it("only accepts safe release metadata", () => {
    expect(sanitizeReleaseSha("D06EE81ABCDEF0123456789")).toBe("d06ee81");
    expect(sanitizeReleaseSha("not a sha; rm -rf")).toBe("local");
    expect(sanitizeReleaseSha(undefined)).toBe("local");
    expect(sanitizeReleaseVersion("0.3.0")).toBe("0.3.0");
    expect(sanitizeReleaseVersion(undefined)).toBe("0.3.0");
    expect(sanitizeReleaseVersion("0.3.0-<script>")).toBe("0.3.0");
  });

  describe("client telemetry schema", () => {
    it("accepts a minimal counter-only payload", () => {
      const parsed = parseClientTelemetryPayload({
        counts: { syncError: 3, pushDenied: 1 },
        role: "staff",
        maxSyncErrorMs: 4500.4,
        clientVersion: "0.2.0",
      });
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.value.totalEvents).toBe(4);
        expect(parsed.value.maxSyncErrorMs).toBe(4500);
      }
    });

    it("rejects identifiers, free text, URLs and unknown keys", () => {
      const bad: unknown[] = [
        null,
        [],
        "text",
        { counts: { syncError: 1 }, url: "https://x/s/abc?invite=zzz" },
        { counts: { syncError: 1 }, sessionId: "abc" },
        { counts: { syncError: 1 }, message: "student 123 failed" },
        { counts: { "student-123": 1 } },
        { counts: { syncError: "1" } },
        { counts: { syncError: -1 } },
        { counts: { syncError: 1.5 } },
        { counts: { syncError: 1_001 } },
        { counts: {} },
        { counts: { syncError: 0 } },
        { counts: { syncError: 1 }, role: "admin" },
        { counts: { syncError: 1 }, maxSyncErrorMs: -1 },
        { counts: { syncError: 1 }, clientVersion: "1.2.3<script>" },
      ];
      for (const payload of bad) {
        expect(parseClientTelemetryPayload(payload).ok).toBe(false);
      }
    });

    it("logs a client summary with counters only", () => {
      const parsed = parseClientTelemetryPayload({
        counts: { syncError: 2 },
        role: "controller",
        maxSyncErrorMs: 1200,
      });
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) return;
      recordClientTelemetrySummary(parsed.value, 1_100);
      expect(lines).toHaveLength(1);
      const rec = JSON.parse(lines[0].line);
      expect(rec).toMatchObject({
        event: "client.summary",
        role: "controller",
        counts: { syncError: 2 },
        durationMs: 1200,
      });
    });

    it("emits push.delivery failures at error level and expired-only prunes at info level", () => {
      recordOpsEvent({
        event: "push.delivery",
        domain: "notification",
        op: "push.next_alert",
        outcome: "degraded",
        errorCategory: "PUSH_HTTP_4XX",
        counts: { attempted: 2, sent: 1, expiredPruned: 0, failed: 1 },
        nowMs: 1_500,
      });
      recordOpsEvent({
        event: "push.delivery",
        domain: "notification",
        op: "push.next_alert",
        outcome: "ok",
        errorCategory: "PUSH_EXPIRED",
        counts: { attempted: 2, sent: 1, expiredPruned: 1, failed: 0 },
        nowMs: 1_600,
      });
      expect(lines).toHaveLength(2);
      expect(lines[0].level).toBe("error");
      expect(lines[1].level).toBe("info");
    });
  });

  describe("client opsTelemetry buffer and fail-safe recovery", () => {
    const origWindow = globalThis.window;
    const origFetch = globalThis.fetch;
    const origPublicDisable = process.env.NEXT_PUBLIC_DISABLE_OPS_LOGS;

    beforeEach(() => {
      delete process.env.NEXT_PUBLIC_DISABLE_OPS_LOGS;
      (globalThis as unknown as { window?: unknown }).window = {
        setTimeout: globalThis.setTimeout.bind(globalThis),
        clearTimeout: globalThis.clearTimeout.bind(globalThis),
      };
      resetClientTelemetryForTest();
    });

    afterEach(() => {
      resetClientTelemetryForTest();
      if (origWindow === undefined) {
        delete (globalThis as unknown as { window?: unknown }).window;
      } else {
        (globalThis as unknown as { window?: unknown }).window = origWindow;
      }
      globalThis.fetch = origFetch;
      if (origPublicDisable === undefined) {
        delete process.env.NEXT_PUBLIC_DISABLE_OPS_LOGS;
      } else {
        process.env.NEXT_PUBLIC_DISABLE_OPS_LOGS = origPublicDisable;
      }
    });

    it("batches counters, drains without retry loops on fetch outage, and recovers cleanly", async () => {
      const fetchMock = vi
        .fn()
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce(new Response(null, { status: 204 }));
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      recordClientFailure("syncError", { role: "staff", durationMs: 1200 });
      recordClientFailure("syncStale", { role: "staff", durationMs: 10_500 });
      flushClientTelemetryNow();

      // Immediate drain: second flush with no new failures sends nothing (no retry loop).
      flushClientTelemetryNow();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const firstInit = fetchMock.mock.calls[0][1] as { body: string };
      expect(JSON.parse(firstInit.body)).toMatchObject({
        counts: { syncError: 1, syncStale: 1 },
        role: "staff",
        maxSyncErrorMs: 10_500,
      });

      // Recovery: subsequent failure sends cleanly once network returns.
      recordClientFailure("pushDenied", { role: "controller" });
      flushClientTelemetryNow();
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const secondInit = fetchMock.mock.calls[1][1] as { body: string };
      expect(JSON.parse(secondInit.body)).toMatchObject({
        counts: { pushDenied: 1 },
        role: "controller",
      });
    });

    it("emits no client telemetry when NEXT_PUBLIC_DISABLE_OPS_LOGS=1", () => {
      process.env.NEXT_PUBLIC_DISABLE_OPS_LOGS = "1";
      const fetchMock = vi.fn();
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      recordClientFailure("syncError", { role: "staff", durationMs: 500 });
      flushClientTelemetryNow();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
