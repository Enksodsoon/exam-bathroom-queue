import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  GET as listSessionsRoute,
  POST as createSessionRoute,
} from "@/app/api/sessions/route";
import {
  DELETE as deleteSessionRoute,
  GET as getSessionRoute,
  PATCH as renameSessionRoute,
} from "@/app/api/sessions/[id]/route";
import { PATCH as configRoute } from "@/app/api/sessions/[id]/config/route";
import { POST as joinRoute } from "@/app/api/sessions/[id]/join/route";
import { POST as submitEntryRoute } from "@/app/api/sessions/[id]/entries/route";
import { PATCH as editEntryRoute } from "@/app/api/sessions/[id]/entries/[entryId]/route";
import { POST as entryActionRoute } from "@/app/api/sessions/[id]/entries/[entryId]/action/route";
import { POST as reorderRoute } from "@/app/api/sessions/[id]/reorder/route";
import { POST as undoRoute } from "@/app/api/sessions/[id]/undo/route";
import {
  resolveVapidSubject,
  sanitizeVapidEnvValue,
} from "@/lib/push/sendPush";
import { ROOM_CODE_ALPHABET } from "@/lib/domain";
import { resetSessionStoreForTests } from "@/lib/storage";
import { resetInMemoryRateLimitForTest } from "@/lib/api/rateLimit";

function makeReq(
  urlPath: string,
  options?: {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
  },
): NextRequest {
  const headers = new Headers(options?.headers);
  let body: string | undefined;
  if (options?.body !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(options.body);
  }
  return new NextRequest(`http://127.0.0.1:3000${urlPath}`, {
    method: options?.method ?? "GET",
    headers,
    body,
  });
}

describe("v0.3 Open Rooms, 6-Char Room Code, Edit/Cancel, Pre-Registration, Repeat Visits & VAPID Fix", () => {
  let tempDir: string;
  const origDataDir = process.env.EXAMQ_DATA_DIR;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "examq-v03-test-"));
    process.env.EXAMQ_DATA_DIR = tempDir;
    resetSessionStoreForTests();
    resetInMemoryRateLimitForTest();
  });

  afterEach(async () => {
    resetSessionStoreForTests();
    if (origDataDir === undefined) {
      delete process.env.EXAMQ_DATA_DIR;
    } else {
      process.env.EXAMQ_DATA_DIR = origDataDir;
    }
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("generates permanent 6-char unambiguous room codes, lists open rooms without leaking PII/secrets, supports case-insensitive lookup and editable room names", async () => {
    const createRes = await createSessionRoute(
      makeReq("/api/sessions", {
        method: "POST",
        body: { roomName: "Hall 302 · Anatomy" },
      }),
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      sessionId: string;
      roomCode: string;
      roomName: string;
      controllerKey: string;
      snapshot: { roomCode: string; roomName: string };
    };
    expect(created.sessionId).toHaveLength(6);
    expect(created.roomCode).toBe(created.sessionId);
    expect(created.roomName).toBe("Hall 302 · Anatomy");
    for (const ch of created.roomCode) {
      expect(ROOM_CODE_ALPHABET.includes(ch)).toBe(true);
    }

    // Rename room via PATCH /api/sessions/[id] (case-insensitive code!)
    const lowerCode = created.roomCode.toLowerCase();
    const renameRes = await renameSessionRoute(
      makeReq(`/api/sessions/${lowerCode}`, {
        method: "PATCH",
        headers: { "x-controller-key": created.controllerKey },
        body: { roomName: "Hall 302 · Pathology Final" },
      }),
      { params: Promise.resolve({ id: lowerCode }) },
    );
    expect(renameRes.status).toBe(200);
    const renamed = (await renameRes.json()) as {
      snapshot: { roomName: string; roomCode: string };
    };
    expect(renamed.snapshot.roomName).toBe("Hall 302 · Pathology Final");

    // Staff joins freely using lowercase code without inviteCode
    const joinRes = await joinRoute(
      makeReq(`/api/sessions/${lowerCode}/join`, {
        method: "POST",
        body: { label: "SYN-Proctor-1" },
      }),
      { params: Promise.resolve({ id: lowerCode }) },
    );
    expect(joinRes.status).toBe(200);
    const joined = (await joinRes.json()) as { staffToken: string };

    // Submit a student so we verify list endpoint does NOT leak student numbers or staff names
    await submitEntryRoute(
      makeReq(`/api/sessions/${created.roomCode}/entries`, {
        method: "POST",
        headers: { "x-staff-token": joined.staffToken },
        body: { sex: "M", studentNumber: "SYN-SECRET-999" },
      }),
      { params: Promise.resolve({ id: created.roomCode }) },
    );

    // GET /api/sessions lists open rooms safely
    const listRes = await listSessionsRoute(makeReq("/api/sessions"));
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      rooms: Array<{
        id: string;
        roomCode: string;
        roomName: string;
        staffCount: number;
        queuedCount: { M: number; F: number };
        inBathroom: { M: boolean; F: boolean };
      }>;
    };
    expect(listBody.rooms).toHaveLength(1);
    expect(listBody.rooms[0]).toMatchObject({
      id: created.roomCode,
      roomCode: created.roomCode,
      roomName: "Hall 302 · Pathology Final",
      staffCount: 1,
      queuedCount: { M: 1, F: 0 },
      inBathroom: { M: false, F: false },
    });
    const serialized = JSON.stringify(listBody);
    expect(serialized).not.toContain("SYN-SECRET-999");
    expect(serialized).not.toContain("SYN-Proctor-1");
    expect(serialized).not.toContain(created.controllerKey);
    expect(serialized).not.toContain(joined.staffToken);

    // Deleting room removes it from open rooms list
    const delRes = await deleteSessionRoute(
      makeReq(`/api/sessions/${created.roomCode}`, {
        method: "DELETE",
        headers: { "x-controller-key": created.controllerKey },
      }),
      { params: Promise.resolve({ id: created.roomCode }) },
    );
    expect(delRes.status).toBe(200);
    const listAfter = (await (await listSessionsRoute(makeReq("/api/sessions"))).json()) as {
      rooms: unknown[];
    };
    expect(listAfter.rooms).toHaveLength(0);
  });

  it("allows pre-registration during no-toilet time, confirmed Go/Back/Edit/Cancel by any member, unlimited repeat visits, and keeps Reorder controller-only", async () => {
    const created = (await (
      await createSessionRoute(makeReq("/api/sessions", { method: "POST", body: {} }))
    ).json()) as { sessionId: string; controllerKey: string };
    const id = created.sessionId;
    const ctrlHeaders = { "x-controller-key": created.controllerKey };

    // Set exam to FIRST_30_MIN (no-toilet period) + roomName together via PATCH /config
    const now = Date.now();
    const cfgRes = await configRoute(
      makeReq(`/api/sessions/${id}/config`, {
        method: "PATCH",
        headers: ctrlHeaders,
        body: {
          startTimeMs: now - 5 * 60_000,
          durationMinutes: 120,
          firstBlockMinutes: 30,
          lastBlockMinutes: 20,
          roomName: "Exam Hall B",
        },
      }),
      { params: Promise.resolve({ id }) },
    );
    expect(cfgRes.status).toBe(200);
    const cfgBody = (await cfgRes.json()) as {
      snapshot: { windowStatus: string; roomName: string };
    };
    expect(cfgBody.snapshot.windowStatus).toBe("FIRST_30_MIN");
    expect(cfgBody.snapshot.roomName).toBe("Exam Hall B");

    // Staff joins freely
    const joined = (await (
      await joinRoute(
        makeReq(`/api/sessions/${id}/join`, {
          method: "POST",
          body: { label: "SYN-Member-A" },
        }),
        { params: Promise.resolve({ id }) },
      )
    ).json()) as { staffToken: string };
    const staffHeaders = { "x-staff-token": joined.staffToken };

    // Staff pre-registers two students during no-toilet period -> 201 with outsideWindow=true
    const sub1Res = await submitEntryRoute(
      makeReq(`/api/sessions/${id}/entries`, {
        method: "POST",
        headers: staffHeaders,
        body: { sex: "M", studentNumber: "SYN-101" },
      }),
      { params: Promise.resolve({ id }) },
    );
    expect(sub1Res.status).toBe(201);
    const sub1 = (await sub1Res.json()) as {
      entry: { id: string; studentNumber: string; sex: string };
      outsideWindow: boolean;
      windowStatus: string;
    };
    expect(sub1.outsideWindow).toBe(true);
    expect(sub1.windowStatus).toBe("FIRST_30_MIN");

    const sub2 = (await (
      await submitEntryRoute(
        makeReq(`/api/sessions/${id}/entries`, {
          method: "POST",
          headers: staffHeaders,
          body: { sex: "M", studentNumber: "SYN-102" },
        }),
        { params: Promise.resolve({ id }) },
      )
    ).json()) as { entry: { id: string } };

    // Staff edits student number AND sex via PATCH /entries/[entryId]
    const editRes = await editEntryRoute(
      makeReq(`/api/sessions/${id}/entries/${sub1.entry.id}`, {
        method: "PATCH",
        headers: staffHeaders,
        body: { studentNumber: "SYN-101A", sex: "F" },
      }),
      { params: Promise.resolve({ id, entryId: sub1.entry.id }) },
    );
    expect(editRes.status).toBe(200);
    const edited = (await editRes.json()) as {
      entry: { studentNumber: string; sex: string };
    };
    expect(edited.entry).toMatchObject({
      studentNumber: "SYN-101A",
      sex: "F",
    });

    // Staff can undo their own edit
    const undoEditRes = await undoRoute(
      makeReq(`/api/sessions/${id}/undo`, {
        method: "POST",
        headers: staffHeaders,
        body: {},
      }),
      { params: Promise.resolve({ id }) },
    );
    expect(undoEditRes.status).toBe(200);
    const afterUndo = (await undoEditRes.json()) as {
      snapshot: { entries: Array<{ id: string; studentNumber: string; sex: string }> };
    };
    expect(
      afterUndo.snapshot.entries.find((e) => e.id === sub1.entry.id),
    ).toMatchObject({ studentNumber: "SYN-101", sex: "M" });

    // Unauthenticated reorder -> 401
    const reorderAnon = await reorderRoute(
      makeReq(`/api/sessions/${id}/reorder`, {
        method: "POST",
        body: { entryId: sub2.entry.id, direction: "up" },
      }),
      { params: Promise.resolve({ id }) },
    );
    expect(reorderAnon.status).toBe(401);

    // Staff cannot reorder (controller-only -> 403 FORBIDDEN)
    const reorderByStaff = await reorderRoute(
      makeReq(`/api/sessions/${id}/reorder`, {
        method: "POST",
        headers: staffHeaders,
        body: { entryId: sub2.entry.id, direction: "up" },
      }),
      { params: Promise.resolve({ id }) },
    );
    expect(reorderByStaff.status).toBe(403);

    // Controller CAN reorder
    const reorderByCtrl = await reorderRoute(
      makeReq(`/api/sessions/${id}/reorder`, {
        method: "POST",
        headers: ctrlHeaders,
        body: { entryId: sub2.entry.id, direction: "up" },
      }),
      { params: Promise.resolve({ id }) },
    );
    expect(reorderByCtrl.status).toBe(200);

    // Staff Go without override during no-toilet time -> 403 OUTSIDE_TIME_WINDOW (triggers confirmation prompt)
    const unconfirmedGo = await entryActionRoute(
      makeReq(`/api/sessions/${id}/entries/${sub1.entry.id}/action`, {
        method: "POST",
        headers: staffHeaders,
        body: { action: "enter" },
      }),
      { params: Promise.resolve({ id, entryId: sub1.entry.id }) },
    );
    expect(unconfirmedGo.status).toBe(403);

    // Staff Go WITH confirmation (override: true) succeeds even during no-toilet time!
    const confirmedGo = await entryActionRoute(
      makeReq(`/api/sessions/${id}/entries/${sub1.entry.id}/action`, {
        method: "POST",
        headers: staffHeaders,
        body: { action: "enter", override: true },
      }),
      { params: Promise.resolve({ id, entryId: sub1.entry.id }) },
    );
    expect(confirmedGo.status).toBe(200);

    // Staff marks Back (return)
    const backRes = await entryActionRoute(
      makeReq(`/api/sessions/${id}/entries/${sub1.entry.id}/action`, {
        method: "POST",
        headers: staffHeaders,
        body: { action: "return" },
      }),
      { params: Promise.resolve({ id, entryId: sub1.entry.id }) },
    );
    expect(backRes.status).toBe(200);

    // Unlimited visits: same student SYN-101 can go a 2nd and 3rd time!
    for (let visit = 2; visit <= 3; visit += 1) {
      const again = (await (
        await submitEntryRoute(
          makeReq(`/api/sessions/${id}/entries`, {
            method: "POST",
            headers: staffHeaders,
            body: { sex: "M", studentNumber: "SYN-101" },
          }),
          { params: Promise.resolve({ id }) },
        )
      ).json()) as { entry: { id: string } };
      const goAgain = await entryActionRoute(
        makeReq(`/api/sessions/${id}/entries/${again.entry.id}/action`, {
          method: "POST",
          headers: staffHeaders,
          body: { action: "enter", override: true },
        }),
        { params: Promise.resolve({ id, entryId: again.entry.id }) },
      );
      expect(goAgain.status).toBe(200);
      const backAgain = await entryActionRoute(
        makeReq(`/api/sessions/${id}/entries/${again.entry.id}/action`, {
          method: "POST",
          headers: staffHeaders,
          body: { action: "return" },
        }),
        { params: Promise.resolve({ id, entryId: again.entry.id }) },
      );
      expect(backAgain.status).toBe(200);
    }

    // Staff cancels (removes) queued student sub2
    const cancelRes = await entryActionRoute(
      makeReq(`/api/sessions/${id}/entries/${sub2.entry.id}/action`, {
        method: "POST",
        headers: staffHeaders,
        body: { action: "remove" },
      }),
      { params: Promise.resolve({ id, entryId: sub2.entry.id }) },
    );
    expect(cancelRes.status).toBe(200);

    // Verify 3 returned trips for SYN-101 in snapshot
    const finalSnap = (await (
      await getSessionRoute(
        makeReq(`/api/sessions/${id}`, { headers: staffHeaders }),
        { params: Promise.resolve({ id }) },
      )
    ).json()) as {
      snapshot: { entries: Array<{ studentNumber: string; status: string }> };
    };
    const returned101 = finalSnap.snapshot.entries.filter(
      (e) => e.studentNumber === "SYN-101" && e.status === "returned",
    );
    expect(returned101).toHaveLength(3);
  });

  it("normalizes invalid/local VAPID_SUBJECT and quoted keys so Web Push does not fail with PUSH_HTTP_4XX", () => {
    expect(resolveVapidSubject("mailto:admin@examq.local")).toMatch(
      /^https:\/\//,
    );
    expect(resolveVapidSubject("mailto:test@localhost")).toMatch(/^https:\/\//);
    expect(resolveVapidSubject("")).toMatch(/^https:\/\//);
    expect(resolveVapidSubject("mailto:ops@school.edu")).toBe(
      "mailto:ops@school.edu",
    );
    expect(resolveVapidSubject("https://examq.example.org")).toBe(
      "https://examq.example.org",
    );
    expect(sanitizeVapidEnvValue(' "abc123\\n" ')).toBe("abc123");
  });
});
