import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { POST as telemetryRoute } from "@/app/api/telemetry/route";
import { POST as createSessionRoute } from "@/app/api/sessions/route";
import { GET as getSessionRoute } from "@/app/api/sessions/[id]/route";
import { POST as submitEntryRoute } from "@/app/api/sessions/[id]/entries/route";
import { POST as joinSessionRoute } from "@/app/api/sessions/[id]/join/route";
import { POST as pushSubscribeRoute } from "@/app/api/sessions/[id]/push-subscribe/route";
import {
  flushOpsSummary,
  resetOpsLoggerForTest,
  setOpsLogSinkForTest,
} from "@/lib/observability";
import { createSession } from "@/lib/domain";
import {
  resetSessionStoreForTests,
  UpstashRedisSessionStore,
  type RedisLike,
} from "@/lib/storage";

const ENV_KEYS = [
  "EXAMQ_DATA_DIR",
  "VERCEL",
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
  "EXAMQ_DISABLE_OPS_LOGS",
  "EXAMQ_OPS_LOG_LEVEL",
] as const;

const SYNTHETIC_IP = "203.0.113.77";
const SYNTHETIC_STUDENT = "SYN-STU-424242";
const SYNTHETIC_LABEL = "SYN-ROOM-LABEL-9";
const SYNTHETIC_ENDPOINT =
  "https://push.example.test/send/SYN-ENDPOINT-SECRET-0001";

function makeRequest(
  urlPath: string,
  options?: {
    method?: string;
    body?: unknown;
    rawBody?: string;
    headers?: Record<string, string>;
  },
): NextRequest {
  const headers = new Headers({
    "x-forwarded-for": SYNTHETIC_IP,
    ...(options?.headers ?? {}),
  });
  let body: string | undefined;
  if (options?.rawBody !== undefined) {
    body = options.rawBody;
  } else if (options?.body !== undefined) {
    body = JSON.stringify(options.body);
  }
  if (body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  return new NextRequest(`http://localhost:3000${urlPath}`, {
    method: options?.method ?? "GET",
    headers,
    body,
  });
}

describe("operational logging privacy and resilience (synthetic data only)", () => {
  let tempDir = "";
  const saved: Record<string, string | undefined> = {};
  const lines: string[] = [];

  beforeEach(async () => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "examq-ops-int-"));
    process.env.EXAMQ_DATA_DIR = tempDir;
    resetSessionStoreForTests();
    lines.length = 0;
    resetOpsLoggerForTest();
    setOpsLogSinkForTest((_level, line) => lines.push(line));
  });

  afterEach(async () => {
    setOpsLogSinkForTest(null);
    resetOpsLoggerForTest();
    resetSessionStoreForTests();
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
      tempDir = "";
    }
  });

  async function runSyntheticWorkflow() {
    const createRes = await createSessionRoute(
      makeRequest("/api/sessions", { method: "POST", body: {} }),
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      sessionId: string;
      controllerKey: string;
      snapshot: { inviteCode: string };
    };
    const ctx = { params: Promise.resolve({ id: created.sessionId }) };

    const joinRes = await joinSessionRoute(
      makeRequest(`/api/sessions/${created.sessionId}/join`, {
        method: "POST",
        body: {
          label: SYNTHETIC_LABEL,
          inviteCode: created.snapshot.inviteCode,
        },
      }),
      ctx,
    );
    expect(joinRes.status).toBe(200);
    const joined = (await joinRes.json()) as {
      staffId: string;
      staffToken: string;
    };

    // Allowed or rejected by the window rule, both outcomes must log safely.
    await submitEntryRoute(
      makeRequest(`/api/sessions/${created.sessionId}/entries`, {
        method: "POST",
        headers: { "x-staff-token": joined.staffToken },
        body: {
          sex: "M",
          studentNumber: SYNTHETIC_STUDENT,
          staffId: joined.staffId,
        },
      }),
      ctx,
    );

    // Auth failures and bad ids exercise error categories.
    await getSessionRoute(
      makeRequest(`/api/sessions/${created.sessionId}`),
      ctx,
    );
    await getSessionRoute(
      makeRequest(`/api/sessions/${created.sessionId}`, {
        headers: { "x-controller-key": "wrong-synthetic-key-0000" },
      }),
      ctx,
    );

    await pushSubscribeRoute(
      makeRequest(`/api/sessions/${created.sessionId}/push-subscribe`, {
        method: "POST",
        headers: { "x-controller-key": created.controllerKey },
        body: {
          subscription: {
            endpoint: SYNTHETIC_ENDPOINT,
            keys: { p256dh: "SYN-P256DH-KEY", auth: "SYN-AUTH-KEY" },
          },
        },
      }),
      ctx,
    );

    await getHealth();
    flushOpsSummary();
    return { created, joined };
  }

  it("never writes identifiers, credentials, IPs, URLs, labels or push data", async () => {
    const { created, joined } = await runSyntheticWorkflow();

    expect(lines.length).toBeGreaterThan(0);
    const blob = lines.join("\n");
    const forbidden = [
      created.sessionId,
      created.controllerKey,
      created.snapshot.inviteCode,
      joined.staffId,
      joined.staffToken,
      SYNTHETIC_IP,
      SYNTHETIC_STUDENT,
      SYNTHETIC_LABEL,
      SYNTHETIC_ENDPOINT,
      "SYN-ENDPOINT-SECRET",
      "SYN-P256DH-KEY",
      "SYN-AUTH-KEY",
      "wrong-synthetic-key",
      "localhost",
      "http://",
      "https://",
      tempDir,
    ];
    for (const value of forbidden) {
      expect(blob, `log must not contain ${value.slice(0, 12)}...`).not.toContain(
        value,
      );
    }

    for (const line of lines) {
      const rec = JSON.parse(line) as Record<string, unknown>;
      expect(rec.schema).toBe("examq.ops.v1");
      expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(1_024);
      expect(rec.release).toMatchObject({
        version: expect.stringMatching(/^\d+\.\d+\.\d+$/),
        sha: expect.stringMatching(/^([a-f0-9]{7}|local)$/),
      });
    }
  });

  it("reports categories and timing for failures", async () => {
    await runSyntheticWorkflow();
    const records = lines.map((l) => JSON.parse(l) as Record<string, unknown>);
    const errors = records.filter(
      (r) => r.event === "api.op" && r.outcome === "error",
    );
    expect(errors.length).toBeGreaterThan(0);
    for (const rec of errors) {
      expect(typeof rec.errorCategory).toBe("string");
      expect(typeof rec.durationMs).toBe("number");
      expect(typeof rec.status).toBe("number");
    }
    const summary = records.find((r) => r.event === "ops.summary");
    expect(summary).toBeDefined();
    expect((summary?.counts as { ops: number }).ops).toBeGreaterThan(0);
  });

  it("exposes release attribution headers on /api/health without extra data", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    expect(res.headers.get("x-examq-version")).toMatch(/^\d+\.\d+\.\d+$/);
    expect(res.headers.get("x-examq-release")).toMatch(/^([a-f0-9]{7}|local)$/);
    await expect(res.json()).resolves.toEqual({ ok: true, storage: "file" });
  });

  it("keeps the queue working when the log sink fails", async () => {
    setOpsLogSinkForTest(() => {
      throw new Error("log backend unavailable");
    });
    const { created } = await runSyntheticWorkflow();
    const res = await getSessionRoute(
      makeRequest(`/api/sessions/${created.sessionId}`, {
        headers: { "x-controller-key": created.controllerKey },
      }),
      { params: Promise.resolve({ id: created.sessionId }) },
    );
    expect(res.status).toBe(200);
  });

  it("keeps the queue working with logging switched off and emits nothing", async () => {
    process.env.EXAMQ_DISABLE_OPS_LOGS = "1";
    const { created } = await runSyntheticWorkflow();
    expect(lines).toHaveLength(0);
    const res = await getSessionRoute(
      makeRequest(`/api/sessions/${created.sessionId}`, {
        headers: { "x-controller-key": created.controllerKey },
      }),
      { params: Promise.resolve({ id: created.sessionId }) },
    );
    expect(res.status).toBe(200);
  });

  describe("POST /api/telemetry", () => {
    it("accepts a counter-only payload and logs only counters", async () => {
      const res = await telemetryRoute(
        makeRequest("/api/telemetry", {
          method: "POST",
          body: {
            counts: { syncError: 2, pushDenied: 1 },
            role: "staff",
            maxSyncErrorMs: 3100,
            clientVersion: "0.2.0",
          },
        }),
      );
      expect(res.status).toBe(204);
      const blob = lines.join("\n");
      expect(blob).toContain("client.summary");
      expect(blob).not.toContain(SYNTHETIC_IP);
    });

    it("rejects identifiers, free text, URLs, oversize and malformed bodies without echoing them", async () => {
      const attempts: Array<{ body: string | object; expectedStatus: number }> = [
        { body: { counts: { syncError: 1 }, sessionId: "SYN-SESSION-LEAK" }, expectedStatus: 400 },
        {
          body: {
            counts: { syncError: 1 },
            url: "https://leak.example.test/s/abc?invite=SYN-INVITE-LEAK",
          },
          expectedStatus: 400,
        },
        { body: { counts: { syncError: 1 }, message: "SYN-FREE-TEXT-LEAK" }, expectedStatus: 400 },
        { body: { counts: { "SYN-METRIC-LEAK": 1 } }, expectedStatus: 400 },
        { body: "{not json SYN-RAW-LEAK", expectedStatus: 400 },
        { body: JSON.stringify({ counts: { syncError: 1 }, pad: "x".repeat(2_000) }), expectedStatus: 413 },
        { body: "", expectedStatus: 400 },
      ];
      for (const attempt of attempts) {
        const res = await telemetryRoute(
          makeRequest("/api/telemetry", {
            method: "POST",
            ...(typeof attempt.body === "string"
              ? { rawBody: attempt.body }
              : { body: attempt.body }),
          }),
        );
        expect(res.status).toBe(attempt.expectedStatus);
        const text = await res.text();
        expect(text).not.toContain("LEAK");
      }
      const blob = lines.join("\n");
      expect(blob).not.toContain("LEAK");
      expect(blob).not.toContain("leak.example");
    });

    it("returns 204 and logs nothing when disabled", async () => {
      process.env.EXAMQ_DISABLE_OPS_LOGS = "1";
      const res = await telemetryRoute(
        makeRequest("/api/telemetry", {
          method: "POST",
          body: { counts: { syncError: 1 } },
        }),
      );
      expect(res.status).toBe(204);
      expect(lines).toHaveLength(0);
    });
  });

  describe("storage CAS recovery and concurrent outage resilience", () => {
    it("logs Redis CAS retry recovery, conflict exhaustion, and ping failures without leaking keys or session IDs", async () => {
      const secretSessionId = "SYN-REDIS-SESS-9988";
      const secretPrefix = "examq:SYN-SECRET-PREFIX:";
      const initial = createSession(Date.now(), {
        id: secretSessionId,
        controllerKey: "SYN-CTRL-KEY-REDIS-0001",
      });
      let storedJson = JSON.stringify(initial);
      let evalCalls = 0;

      const mockRedis: RedisLike = {
        async get<TData = unknown>(key: string) {
          if (key.endsWith("__healthcheck__")) {
            throw new Error(`Redis down for ${secretPrefix} token=SYN-SECRET-TOKEN`);
          }
          return storedJson as TData;
        },
        async set() {
          return "OK";
        },
        async eval<TArgs extends unknown[], TData = unknown>(
          _script: string,
          _keys: string[],
          args: TArgs,
        ) {
          evalCalls += 1;
          if (evalCalls <= 2) {
            return 0 as TData; // transient CAS contention
          }
          storedJson = String(args[1]);
          return 1 as TData;
        },
      };

      const store = new UpstashRedisSessionStore({
        redis: mockRedis,
        keyPrefix: secretPrefix,
        maxRetries: 5,
      });

      // 1) Transient CAS retries recover and log retry count cleanly
      const mutated = await store.mutate(secretSessionId, (cur) => ({
        session: { ...cur, version: cur.version + 1 },
        result: "recovered",
      }));
      expect(mutated.result).toBe("recovered");
      expect(mutated.session.version).toBe(2);

      // 2) Ping failure logs STORAGE_UNAVAILABLE without leaking prefix/token
      await expect(store.ping()).rejects.toThrow();

      // 3) Exhausted CAS conflicts log STORAGE_CONFLICT
      const conflictStore = new UpstashRedisSessionStore({
        redis: {
          ...mockRedis,
          eval: (async () => 0) as RedisLike["eval"],
        },
        keyPrefix: secretPrefix,
        maxRetries: 2,
      });
      await expect(
        conflictStore.mutate(secretSessionId, (cur) => ({
          session: { ...cur, version: cur.version + 1 },
          result: null,
        })),
      ).rejects.toThrow();

      const records = lines.map((l) => JSON.parse(l) as Record<string, unknown>);
      expect(
        records.some(
          (r) =>
            r.event === "storage.op" &&
            r.op === "storage.mutate" &&
            r.outcome === "ok" &&
            r.retries === 2 &&
            r.storage === "upstash-redis",
        ),
      ).toBe(true);
      expect(
        records.some(
          (r) =>
            r.event === "storage.op" &&
            r.op === "storage.ping" &&
            r.errorCategory === "STORAGE_UNAVAILABLE",
        ),
      ).toBe(true);
      expect(
        records.some(
          (r) =>
            r.event === "storage.op" &&
            r.op === "storage.mutate" &&
            r.errorCategory === "STORAGE_CONFLICT",
        ),
      ).toBe(true);

      const blob = lines.join("\n");
      expect(blob).not.toContain(secretSessionId);
      expect(blob).not.toContain(secretPrefix);
      expect(blob).not.toContain("SYN-SECRET-TOKEN");
      expect(blob).not.toContain("SYN-CTRL-KEY-REDIS");
    });

    it("survives concurrent queue mutations during intermittent log sink failures and resumes cleanly", async () => {
      const createRes = await createSessionRoute(
        makeRequest("/api/sessions", { method: "POST", body: {} }),
      );
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()) as {
        sessionId: string;
        controllerKey: string;
      };
      const ctx = { params: Promise.resolve({ id: created.sessionId }) };

      let sinkCalls = 0;
      setOpsLogSinkForTest((_level, line) => {
        sinkCalls += 1;
        if (sinkCalls % 2 === 1) {
          throw new Error("intermittent log transport failure");
        }
        lines.push(line);
      });

      const submits = Array.from({ length: 8 }, (_, idx) =>
        submitEntryRoute(
          makeRequest(`/api/sessions/${created.sessionId}/entries`, {
            method: "POST",
            headers: { "x-controller-key": created.controllerKey },
            body: {
              sex: idx % 2 === 0 ? "M" : "F",
              studentNumber: `SYN-CONC-${idx + 1}`,
              override: true,
            },
          }),
          ctx,
        ),
      );
      const telemetryCalls = Array.from({ length: 4 }, () =>
        telemetryRoute(
          makeRequest("/api/telemetry", {
            method: "POST",
            body: { counts: { syncError: 1 }, role: "staff" },
          }),
        ),
      );

      const results = await Promise.all([...submits, ...telemetryCalls]);
      for (const res of results.slice(0, 8)) {
        expect(res.status).toBe(201);
      }
      for (const res of results.slice(8)) {
        expect(res.status).toBe(204);
      }

      // Restore healthy sink and confirm active session + summary resume cleanly
      setOpsLogSinkForTest((_level, line) => lines.push(line));
      const snapRes = await getSessionRoute(
        makeRequest(`/api/sessions/${created.sessionId}`, {
          headers: { "x-controller-key": created.controllerKey },
        }),
        ctx,
      );
      expect(snapRes.status).toBe(200);
      const snapBody = (await snapRes.json()) as {
        unchanged: boolean;
        snapshot: { entries: unknown[] };
      };
      expect(snapBody.snapshot.entries).toHaveLength(8);
      expect(flushOpsSummary()).toBe(true);

      const blob = lines.join("\n");
      expect(blob).not.toContain(created.sessionId);
      expect(blob).not.toContain(created.controllerKey);
      expect(blob).not.toContain("SYN-CONC-");
    });
  });
});
