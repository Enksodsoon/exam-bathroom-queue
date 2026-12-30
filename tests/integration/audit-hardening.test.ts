import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateVAPIDKeys } from "web-push";

const { mockSendNotification, mockSetVapidDetails } = vi.hoisted(() => ({
  mockSendNotification: vi.fn(),
  mockSetVapidDetails: vi.fn(),
}));

vi.mock("web-push", async (importOriginal) => {
  const actual = await importOriginal<typeof import("web-push")>();
  return {
    ...actual,
    sendNotification: mockSendNotification,
    setVapidDetails: mockSetVapidDetails,
  };
});

import { POST as createSessionRoute } from "@/app/api/sessions/route";
import { GET as getSessionRoute } from "@/app/api/sessions/[id]/route";
import { PATCH as updateConfigRoute } from "@/app/api/sessions/[id]/config/route";
import { POST as entryActionRoute } from "@/app/api/sessions/[id]/entries/[entryId]/action/route";
import { POST as submitEntryRoute } from "@/app/api/sessions/[id]/entries/route";
import {
  PATCH as renameStaffRoute,
  POST as joinSessionRoute,
} from "@/app/api/sessions/[id]/join/route";
import { POST as pushSubscribeRoute } from "@/app/api/sessions/[id]/push-subscribe/route";
import { POST as undoRoute } from "@/app/api/sessions/[id]/undo/route";
import { POST as telemetryRoute } from "@/app/api/telemetry/route";
import type { SessionSnapshot } from "@/lib/domain";
import { sendTestPushNotification } from "@/lib/push/sendPush";
import {
  isSafePushEndpointUrl,
  isValidPushKeyMaterial,
} from "@/lib/push/validateEndpoint";
import { getSessionStore, resetSessionStoreForTests } from "@/lib/storage";

function makeReq(
  urlPath: string,
  options?: {
    method?: string;
    body?: unknown;
    rawBody?: string;
    headers?: Record<string, string>;
  },
): NextRequest {
  const headers = new Headers(options?.headers);
  let body: string | undefined;
  if (options?.rawBody !== undefined) {
    body = options.rawBody;
  } else if (options?.body !== undefined) {
    body = JSON.stringify(options.body);
    if (!headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
  }
  return new NextRequest(`http://localhost:3000${urlPath}`, {
    method: options?.method ?? "GET",
    headers,
    body,
  });
}

describe("Audit Hardening Regressions (EQ-02, EQ-03, EQ-17, Proctor Rename)", () => {
  let tempDir = "";
  let prevDataDir: string | undefined;
  let prevDisableRl: string | undefined;
  let prevVapidPub: string | undefined;
  let prevVapidPriv: string | undefined;
  let prevVapidSub: string | undefined;

  beforeEach(async () => {
    prevDataDir = process.env.EXAMQ_DATA_DIR;
    prevDisableRl = process.env.EXAMQ_DISABLE_RATE_LIMIT;
    prevVapidPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    prevVapidPriv = process.env.VAPID_PRIVATE_KEY;
    prevVapidSub = process.env.VAPID_SUBJECT;

    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "examq-audit-hard-"));
    process.env.EXAMQ_DATA_DIR = tempDir;
    process.env.EXAMQ_DISABLE_RATE_LIMIT = "1";

    const vapid = generateVAPIDKeys();
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = vapid.publicKey;
    process.env.VAPID_PRIVATE_KEY = vapid.privateKey;
    process.env.VAPID_SUBJECT = "https://exam-bathroom-queue.vercel.app";

    resetSessionStoreForTests();
    mockSendNotification.mockReset();
    mockSetVapidDetails.mockReset();
    mockSendNotification.mockResolvedValue({ statusCode: 201 });
  });

  afterEach(async () => {
    resetSessionStoreForTests();
    if (prevDataDir === undefined) delete process.env.EXAMQ_DATA_DIR;
    else process.env.EXAMQ_DATA_DIR = prevDataDir;
    if (prevDisableRl === undefined) delete process.env.EXAMQ_DISABLE_RATE_LIMIT;
    else process.env.EXAMQ_DISABLE_RATE_LIMIT = prevDisableRl;
    if (prevVapidPub === undefined) delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    else process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = prevVapidPub;
    if (prevVapidPriv === undefined) delete process.env.VAPID_PRIVATE_KEY;
    else process.env.VAPID_PRIVATE_KEY = prevVapidPriv;
    if (prevVapidSub === undefined) delete process.env.VAPID_SUBJECT;
    else process.env.VAPID_SUBJECT = prevVapidSub;
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
      tempDir = "";
    }
  });

  async function createConfiguredRoom() {
    const res = await createSessionRoute(
      makeReq("/api/sessions", { method: "POST", body: { roomName: "Audit Room" } }),
    );
    expect(res.status).toBe(201);
    const created = (await res.json()) as {
      sessionId: string;
      controllerKey: string;
    };
    const cfg = await updateConfigRoute(
      makeReq(`/api/sessions/${created.sessionId}/config`, {
        method: "PATCH",
        headers: { "x-controller-key": created.controllerKey },
        body: { startTimeMs: Date.now() - 40 * 60_000, durationMinutes: 120 },
      }),
      { params: Promise.resolve({ id: created.sessionId }) },
    );
    expect(cfg.status).toBe(200);
    return created;
  }

  it("EQ-02: rejects Object.prototype inherited-property staff tokens across all authenticated endpoints", async () => {
    const { sessionId } = await createConfiguredRoom();
    const inheritedTokens = [
      "toString",
      "constructor",
      "valueOf",
      "hasOwnProperty",
      "__proto__",
      "isPrototypeOf",
    ];

    for (const token of inheritedTokens) {
      const getRes = await getSessionRoute(
        makeReq(`/api/sessions/${sessionId}`, {
          headers: { "x-staff-token": token },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(getRes.status, `GET with ${token}`).toBe(401);

      const submitRes = await submitEntryRoute(
        makeReq(`/api/sessions/${sessionId}/entries`, {
          method: "POST",
          headers: { "x-staff-token": token },
          body: { sex: "M", studentNumber: "901" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(submitRes.status, `POST entries with ${token}`).toBe(401);

      const renameRes = await renameStaffRoute(
        makeReq(`/api/sessions/${sessionId}/join`, {
          method: "PATCH",
          headers: { "x-staff-token": token },
          body: { label: "Spoofed" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(renameRes.status, `PATCH join with ${token}`).toBe(401);
    }
  });

  it("EQ-03: blocks hostile/SSRF Web Push endpoints and invalid key material without outbound requests", async () => {
    const { sessionId, controllerKey } = await createConfiguredRoom();

    const hostileEndpoints = [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://localhost/push",
      "https://sub.localhost/push",
      "https://127.0.0.1/push",
      "https://169.254.169.254/latest/meta-data/",
      "https://10.0.0.1/internal",
      "https://192.168.1.5/internal",
      "https://[::1]/push",
      "https://2130706433/push",
      "https://0x7f000001/push",
      "https://internal-service.local/push",
      "https://metadata.google.internal/computeMetadata/v1/",
      "https://intranet/push",
      "https://user:pass@fcm.googleapis.com/fcm/send/abc",
      "https://fcm.googleapis.com:8443/fcm/send/abc",
    ];

    for (const endpoint of hostileEndpoints) {
      expect(isSafePushEndpointUrl(endpoint), `validator for ${endpoint}`).toBe(
        false,
      );
      const res = await pushSubscribeRoute(
        makeReq(`/api/sessions/${sessionId}/push-subscribe`, {
          method: "POST",
          headers: { "x-controller-key": controllerKey },
          body: { endpoint, keys: { p256dh: "validKey123", auth: "validAuth123" } },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(res.status, `route rejection for ${endpoint}`).toBe(400);
    }

    expect(isValidPushKeyMaterial("not valid spaces")).toBe(false);
    expect(isValidPushKeyMaterial("a".repeat(300))).toBe(false);
    expect(isSafePushEndpointUrl("https://fcm.googleapis.com/fcm/send/ok")).toBe(
      true,
    );

    // Defensive check in sendPush refuses hostile stored destination without calling web-push
    const testResult = await sendTestPushNotification(sessionId, {
      endpoint: "https://169.254.169.254/latest/meta-data/",
      keys: { p256dh: "p1", auth: "a1" },
      actorKey: "controller",
      updatedAt: Date.now(),
    });
    expect(testResult.sent).toBe(false);
    expect(mockSendNotification).not.toHaveBeenCalled();
  });

  it("EQ-17 & EQ-21: enforces 415 Unsupported Media Type and 413 Payload Too Large on JSON and telemetry routes", async () => {
    const { sessionId, controllerKey } = await createConfiguredRoom();

    const wrongCt = await createSessionRoute(
      makeReq("/api/sessions", {
        method: "POST",
        rawBody: '{"roomName":"Bad CT"}',
        headers: { "content-type": "text/plain" },
      }),
    );
    expect(wrongCt.status).toBe(415);

    const oversize = await submitEntryRoute(
      makeReq(`/api/sessions/${sessionId}/entries`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-controller-key": controllerKey,
        },
        rawBody: JSON.stringify({
          sex: "M",
          studentNumber: "101",
          pad: "x".repeat(20_000),
        }),
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(oversize.status).toBe(413);

    const telemetryWrongCt = await telemetryRoute(
      makeReq("/api/telemetry", {
        method: "POST",
        rawBody: '{"counts":{"syncError":1}}',
        headers: { "content-type": "text/plain" },
      }),
    );
    expect(telemetryWrongCt.status).toBe(415);

    const telemetryOversize = await telemetryRoute(
      makeReq("/api/telemetry", {
        method: "POST",
        rawBody: JSON.stringify({ pad: "y".repeat(5_000) }),
        headers: { "content-type": "application/json" },
      }),
    );
    expect(telemetryOversize.status).toBe(413);
  });

  it("In-place proctor rename (PATCH /join) preserves staffId, staffToken, staffCount, undo ownership, and push ownership", async () => {
    const { sessionId, controllerKey } = await createConfiguredRoom();

    const joined = await joinSessionRoute(
      makeReq(`/api/sessions/${sessionId}/join`, {
        method: "POST",
        body: { label: "Proctor A" },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(joined.status).toBe(200);
    const { staffId, staffToken } = (await joined.json()) as {
      staffId: string;
      staffToken: string;
    };

    // Subscribe push & submit an entry before rename
    const subRes = await pushSubscribeRoute(
      makeReq(`/api/sessions/${sessionId}/push-subscribe`, {
        method: "POST",
        headers: { "x-staff-token": staffToken },
        body: {
          endpoint: "https://fcm.googleapis.com/fcm/send/staff-rename-test",
          keys: { p256dh: "p256-rename", auth: "auth-rename" },
        },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(subRes.status).toBe(200);

    const addRes = await submitEntryRoute(
      makeReq(`/api/sessions/${sessionId}/entries`, {
        method: "POST",
        headers: { "x-staff-token": staffToken },
        body: { sex: "F", studentNumber: "205" },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(addRes.status).toBe(201);
    const added = (await addRes.json()) as { entry: { id: string } };

    // Perform an undoable action (enter) before renaming so we verify undo ownership survives rename
    const enterRes = await entryActionRoute(
      makeReq(`/api/sessions/${sessionId}/entries/${added.entry.id}/action`, {
        method: "POST",
        headers: { "x-staff-token": staffToken },
        body: { action: "enter" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: added.entry.id }) },
    );
    expect(enterRes.status).toBe(200);

    // Rename twice in-place
    const r1 = await renameStaffRoute(
      makeReq(`/api/sessions/${sessionId}/join`, {
        method: "PATCH",
        headers: { "x-staff-token": staffToken },
        body: { label: "Proctor A Renamed" },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(r1.status).toBe(200);
    const r1Body = (await r1.json()) as {
      staffId: string;
      label: string;
      snapshot: SessionSnapshot;
    };
    expect(r1Body.staffId).toBe(staffId);
    expect(r1Body.label).toBe("Proctor A Renamed");
    expect(r1Body.snapshot.staff).toHaveLength(1);
    expect(r1Body.snapshot.staff[0]?.label).toBe("Proctor A Renamed");

    const r2 = await renameStaffRoute(
      makeReq(`/api/sessions/${sessionId}/join`, {
        method: "PATCH",
        headers: { "x-staff-token": staffToken },
        body: { label: "Proctor A Final" },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(r2.status).toBe(200);
    const r2Body = (await r2.json()) as { snapshot: SessionSnapshot };
    expect(r2Body.snapshot.staff).toHaveLength(1);
    expect(r2Body.snapshot.staff[0]?.id).toBe(staffId);
    expect(r2Body.snapshot.staff[0]?.label).toBe("Proctor A Final");

    // Controller cannot call PATCH /join (403)
    const ctrlRename = await renameStaffRoute(
      makeReq(`/api/sessions/${sessionId}/join`, {
        method: "PATCH",
        headers: { "x-controller-key": controllerKey },
        body: { label: "Controller" },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(ctrlRename.status).toBe(403);

    // Same staffToken retains undo ownership and push subscription ownership
    const undoRes = await undoRoute(
      makeReq(`/api/sessions/${sessionId}/undo`, {
        method: "POST",
        headers: { "x-staff-token": staffToken },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(undoRes.status).toBe(200);

    const stored = await getSessionStore().get(sessionId);
    expect(stored?.staff).toHaveLength(1);
    expect(Object.keys(stored?.staffTokens ?? {})).toEqual([staffToken]);
    expect(stored?.pushSubscriptions?.[0]?.actorKey).toBe(`staff:${staffId}`);
  });
});
