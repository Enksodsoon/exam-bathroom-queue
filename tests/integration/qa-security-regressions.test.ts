import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as createSessionRoute } from "@/app/api/sessions/route";
import { GET as getSessionRoute } from "@/app/api/sessions/[id]/route";
import { POST as ackAlertRoute } from "@/app/api/sessions/[id]/ack/route";
import { PATCH as updateConfigRoute } from "@/app/api/sessions/[id]/config/route";
import { POST as submitEntryRoute } from "@/app/api/sessions/[id]/entries/route";
import { POST as entryActionRoute } from "@/app/api/sessions/[id]/entries/[entryId]/action/route";
import { POST as joinSessionRoute } from "@/app/api/sessions/[id]/join/route";
import {
  DELETE as pushUnsubscribeRoute,
  POST as pushSubscribeRoute,
} from "@/app/api/sessions/[id]/push-subscribe/route";
import { POST as undoRoute } from "@/app/api/sessions/[id]/undo/route";
import type { SessionSnapshot } from "@/lib/domain";
import { getSessionStore, resetSessionStoreForTests } from "@/lib/storage";

function makeRequest(
  urlPath: string,
  options?: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  },
): NextRequest {
  const headers = new Headers(options?.headers);
  let body: string | undefined;
  if (options?.body !== undefined) {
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

describe("QA Security, Permissions, Undo & FIFO Regressions", () => {
  let tempDir = "";
  let prevDataDir: string | undefined;
  let prevDisableRl: string | undefined;

  beforeEach(async () => {
    prevDataDir = process.env.EXAMQ_DATA_DIR;
    prevDisableRl = process.env.EXAMQ_DISABLE_RATE_LIMIT;
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "examq-qa-reg-"));
    process.env.EXAMQ_DATA_DIR = tempDir;
    process.env.EXAMQ_DISABLE_RATE_LIMIT = "1";
    resetSessionStoreForTests();
  });

  afterEach(async () => {
    resetSessionStoreForTests();
    if (prevDataDir === undefined) delete process.env.EXAMQ_DATA_DIR;
    else process.env.EXAMQ_DATA_DIR = prevDataDir;
    if (prevDisableRl === undefined) delete process.env.EXAMQ_DISABLE_RATE_LIMIT;
    else process.env.EXAMQ_DISABLE_RATE_LIMIT = prevDisableRl;
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
      tempDir = "";
    }
  });

  async function setupAllowedRoom() {
    const createRes = await createSessionRoute(
      makeRequest("/api/sessions", { method: "POST", body: {} }),
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      sessionId: string;
      controllerKey: string;
      snapshot: SessionSnapshot;
    };
    const inviteCode = created.snapshot.inviteCode!;
    const cfgRes = await updateConfigRoute(
      makeRequest(`/api/sessions/${created.sessionId}/config`, {
        method: "PATCH",
        headers: { "x-controller-key": created.controllerKey },
        body: { startTimeMs: Date.now() - 45 * 60_000, durationMinutes: 120 },
      }),
      { params: Promise.resolve({ id: created.sessionId }) },
    );
    expect(cfgRes.status).toBe(200);
    return {
      sessionId: created.sessionId,
      controllerKey: created.controllerKey,
      inviteCode,
    };
  }

  async function joinStaffMember(
    sessionId: string,
    inviteCode: string,
    label: string,
  ) {
    const res = await joinSessionRoute(
      makeRequest(`/api/sessions/${sessionId}/join`, {
        method: "POST",
        body: { label, inviteCode },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(res.status).toBe(200);
    return (await res.json()) as {
      staffId: string;
      label: string;
      staffToken: string;
      snapshot: SessionSnapshot;
    };
  }

  it("QA-DEFECT-01: redacts inviteCode and inviteVersion across all staff snapshot routes while preserving them for controller", async () => {
    const { sessionId, controllerKey, inviteCode } = await setupAllowedRoom();
    const staff = await joinStaffMember(sessionId, inviteCode, "SYN-Privacy");

    expect(staff.snapshot.inviteCode).toBeUndefined();
    expect(staff.snapshot.inviteVersion).toBeUndefined();

    const staffGet = await getSessionRoute(
      makeRequest(`/api/sessions/${sessionId}`, {
        headers: { "x-staff-token": staff.staffToken },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(staffGet.status).toBe(200);
    const staffGetBody = (await staffGet.json()) as {
      snapshot: SessionSnapshot;
    };
    expect(staffGetBody.snapshot.inviteCode).toBeUndefined();
    expect(staffGetBody.snapshot.inviteVersion).toBeUndefined();

    const ctrlGet = await getSessionRoute(
      makeRequest(`/api/sessions/${sessionId}`, {
        headers: { "x-controller-key": controllerKey },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(ctrlGet.status).toBe(200);
    const ctrlGetBody = (await ctrlGet.json()) as {
      snapshot: SessionSnapshot;
    };
    expect(ctrlGetBody.snapshot.inviteCode).toBe(inviteCode);

    const subRes = await submitEntryRoute(
      makeRequest(`/api/sessions/${sessionId}/entries`, {
        method: "POST",
        headers: { "x-staff-token": staff.staffToken },
        body: { sex: "M", studentNumber: "SYN-INV-1" },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    const subBody = (await subRes.json()) as {
      entry: { id: string };
      snapshot: SessionSnapshot;
    };
    expect(subBody.snapshot.inviteCode).toBeUndefined();

    const ackRes = await ackAlertRoute(
      makeRequest(`/api/sessions/${sessionId}/ack`, {
        method: "POST",
        headers: { "x-staff-token": staff.staffToken },
        body: { seq: subBody.snapshot.lastNextAlert!.seq },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    const ackBody = (await ackRes.json()) as { snapshot: SessionSnapshot };
    expect(ackBody.snapshot.inviteCode).toBeUndefined();

    const actRes = await entryActionRoute(
      makeRequest(`/api/sessions/${sessionId}/entries/${subBody.entry.id}/action`, {
        method: "POST",
        headers: { "x-staff-token": staff.staffToken },
        body: { action: "enter" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: subBody.entry.id }) },
    );
    const actBody = (await actRes.json()) as { snapshot: SessionSnapshot };
    expect(actBody.snapshot.inviteCode).toBeUndefined();

    const undoRes = await undoRoute(
      makeRequest(`/api/sessions/${sessionId}/undo`, {
        method: "POST",
        headers: { "x-staff-token": staff.staffToken },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    const undoBody = (await undoRes.json()) as { snapshot: SessionSnapshot };
    expect(undoBody.snapshot.inviteCode).toBeUndefined();
  });

  it("QA-DEFECT-02: prevents cross-actor overwrite (POST) and deletion (DELETE) of push subscriptions", async () => {
    const { sessionId, controllerKey, inviteCode } = await setupAllowedRoom();
    const staff = await joinStaffMember(sessionId, inviteCode, "SYN-Push");
    const ctrlEndpoint = "https://push.synthetic.invalid/sub/ctrl-owned";

    const reg = await pushSubscribeRoute(
      makeRequest(`/api/sessions/${sessionId}/push-subscribe`, {
        method: "POST",
        headers: { "x-controller-key": controllerKey },
        body: {
          endpoint: ctrlEndpoint,
          keys: { p256dh: "ctrl-p256", auth: "ctrl-auth" },
        },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(reg.status).toBe(200);

    // Staff cannot overwrite controller's endpoint
    const hijackPost = await pushSubscribeRoute(
      makeRequest(`/api/sessions/${sessionId}/push-subscribe`, {
        method: "POST",
        headers: { "x-staff-token": staff.staffToken },
        body: {
          endpoint: ctrlEndpoint,
          keys: { p256dh: "staff-p256", auth: "staff-auth" },
        },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(hijackPost.status).toBe(403);
    await expect(hijackPost.json()).resolves.toMatchObject({
      code: "FORBIDDEN",
    });

    // Staff cannot delete controller's endpoint
    const hijackDel = await pushUnsubscribeRoute(
      makeRequest(`/api/sessions/${sessionId}/push-subscribe`, {
        method: "DELETE",
        headers: { "x-staff-token": staff.staffToken },
        body: { endpoint: ctrlEndpoint },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(hijackDel.status).toBe(403);
    await expect(hijackDel.json()).resolves.toMatchObject({
      code: "FORBIDDEN",
    });

    // Controller record remains intact and owned by controller
    const stored = await getSessionStore().get(sessionId);
    expect(stored?.pushSubscriptions).toHaveLength(1);
    expect(stored?.pushSubscriptions?.[0]).toMatchObject({
      endpoint: ctrlEndpoint,
      actorKey: "controller",
      keys: { p256dh: "ctrl-p256", auth: "ctrl-auth" },
    });

    // Owner can update and delete their own subscription
    const ownerUpdate = await pushSubscribeRoute(
      makeRequest(`/api/sessions/${sessionId}/push-subscribe`, {
        method: "POST",
        headers: { "x-controller-key": controllerKey },
        body: {
          endpoint: ctrlEndpoint,
          keys: { p256dh: "ctrl-p256-v2", auth: "ctrl-auth-v2" },
        },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(ownerUpdate.status).toBe(200);

    const ownerDel = await pushUnsubscribeRoute(
      makeRequest(`/api/sessions/${sessionId}/push-subscribe`, {
        method: "DELETE",
        headers: { "x-controller-key": controllerKey },
        body: { endpoint: ctrlEndpoint },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(ownerDel.status).toBe(200);
    const storedAfter = await getSessionStore().get(sessionId);
    expect(storedAfter?.pushSubscriptions).toHaveLength(0);
  });

  it("QA-DEFECT-03: isolates devices joining with matching labels so Device B cannot undo Device A's action", async () => {
    const { sessionId, inviteCode } = await setupAllowedRoom();
    const deviceA = await joinStaffMember(sessionId, inviteCode, "Hall A");
    const deviceB = await joinStaffMember(sessionId, inviteCode, "hall a");

    expect(deviceA.staffId).not.toBe(deviceB.staffId);
    expect(deviceA.staffToken).not.toBe(deviceB.staffToken);

    const sub = await submitEntryRoute(
      makeRequest(`/api/sessions/${sessionId}/entries`, {
        method: "POST",
        headers: { "x-staff-token": deviceA.staffToken },
        body: { sex: "M", studentNumber: "SYN-ISO-1" },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    const subBody = (await sub.json()) as { entry: { id: string } };

    const ent = await entryActionRoute(
      makeRequest(`/api/sessions/${sessionId}/entries/${subBody.entry.id}/action`, {
        method: "POST",
        headers: { "x-staff-token": deviceA.staffToken },
        body: { action: "enter" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: subBody.entry.id }) },
    );
    expect(ent.status).toBe(200);

    // Device B cannot undo Device A's action
    const undoB = await undoRoute(
      makeRequest(`/api/sessions/${sessionId}/undo`, {
        method: "POST",
        headers: { "x-staff-token": deviceB.staffToken },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(undoB.status).toBe(404);

    // Device A can still undo its own action
    const undoA = await undoRoute(
      makeRequest(`/api/sessions/${sessionId}/undo`, {
        method: "POST",
        headers: { "x-staff-token": deviceA.staffToken },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(undoA.status).toBe(200);
  });

  it("QA-DEFECT-04: skips superseded stale undo entries and hides them from snapshot undoStack", async () => {
    const { sessionId, inviteCode } = await setupAllowedRoom();
    const staffA = await joinStaffMember(sessionId, inviteCode, "SYN-UndoA");
    const staffB = await joinStaffMember(sessionId, inviteCode, "SYN-UndoB");

    const ef = (await (
      await submitEntryRoute(
        makeRequest(`/api/sessions/${sessionId}/entries`, {
          method: "POST",
          headers: { "x-staff-token": staffA.staffToken },
          body: { sex: "F", studentNumber: "SYN-STALE-F1" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      )
    ).json()) as { entry: { id: string } };

    const em = (await (
      await submitEntryRoute(
        makeRequest(`/api/sessions/${sessionId}/entries`, {
          method: "POST",
          headers: { "x-staff-token": staffA.staffToken },
          body: { sex: "M", studentNumber: "SYN-STALE-M1" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      )
    ).json()) as { entry: { id: string } };

    // Staff A enters F1, then enters M1
    await entryActionRoute(
      makeRequest(`/api/sessions/${sessionId}/entries/${ef.entry.id}/action`, {
        method: "POST",
        headers: { "x-staff-token": staffA.staffToken },
        body: { action: "enter" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: ef.entry.id }) },
    );
    await entryActionRoute(
      makeRequest(`/api/sessions/${sessionId}/entries/${em.entry.id}/action`, {
        method: "POST",
        headers: { "x-staff-token": staffA.staffToken },
        body: { action: "enter" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: em.entry.id }) },
    );

    // Staff B returns M1 -> Staff A's M1 enter is superseded
    const retM = await entryActionRoute(
      makeRequest(`/api/sessions/${sessionId}/entries/${em.entry.id}/action`, {
        method: "POST",
        headers: { "x-staff-token": staffB.staffToken },
        body: { action: "return" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: em.entry.id }) },
    );
    const retBody = (await retM.json()) as { snapshot: SessionSnapshot };

    // Stale M1 enter record must not be exposed as undoable in snapshot
    const staffAUndos = (retBody.snapshot.undoStack ?? []).filter(
      (u) => u.actorKey === `staff:${staffA.staffId}`,
    );
    expect(staffAUndos.map((u) => u.studentNumber)).toEqual(["SYN-STALE-F1"]);

    // Staff A undoes their still-valid F1 enter instead of wedging on 409
    const undoA = await undoRoute(
      makeRequest(`/api/sessions/${sessionId}/undo`, {
        method: "POST",
        headers: { "x-staff-token": staffA.staffToken },
      }),
      { params: Promise.resolve({ id: sessionId }) },
    );
    expect(undoA.status).toBe(200);
    const undoBody = (await undoA.json()) as { snapshot: SessionSnapshot };
    expect(
      undoBody.snapshot.entries.find((e) => e.id === ef.entry.id)?.status,
    ).toBe("queued");
    expect(
      undoBody.snapshot.entries.find((e) => e.id === em.entry.id)?.status,
    ).toBe("returned");
  });

  it("QA-DEFECT-05: blocks roaming staff from entering a non-head queued student while allowing head-of-queue and controller actions", async () => {
    const { sessionId, controllerKey, inviteCode } = await setupAllowedRoom();
    const staff = await joinStaffMember(sessionId, inviteCode, "SYN-Fifo");

    const first = (await (
      await submitEntryRoute(
        makeRequest(`/api/sessions/${sessionId}/entries`, {
          method: "POST",
          headers: { "x-staff-token": staff.staffToken },
          body: { sex: "M", studentNumber: "SYN-FIFO-1" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      )
    ).json()) as { entry: { id: string } };

    const second = (await (
      await submitEntryRoute(
        makeRequest(`/api/sessions/${sessionId}/entries`, {
          method: "POST",
          headers: { "x-staff-token": staff.staffToken },
          body: { sex: "M", studentNumber: "SYN-FIFO-2" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      )
    ).json()) as { entry: { id: string } };

    // Roaming staff attempting to skip #1 and enter #2 -> 409 INVALID_STATE
    const skipRes = await entryActionRoute(
      makeRequest(`/api/sessions/${sessionId}/entries/${second.entry.id}/action`, {
        method: "POST",
        headers: { "x-staff-token": staff.staffToken },
        body: { action: "enter" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: second.entry.id }) },
    );
    expect(skipRes.status).toBe(409);
    await expect(skipRes.json()).resolves.toMatchObject({
      code: "INVALID_STATE",
      details: { nextEntryId: first.entry.id },
    });

    // Roaming staff entering head-of-queue #1 succeeds
    const headRes = await entryActionRoute(
      makeRequest(`/api/sessions/${sessionId}/entries/${first.entry.id}/action`, {
        method: "POST",
        headers: { "x-staff-token": staff.staffToken },
        body: { action: "enter" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: first.entry.id }) },
    );
    expect(headRes.status).toBe(200);

    // Controller still retains flexibility to enter non-head if needed (after #1 returns and #3 is queued)
    await entryActionRoute(
      makeRequest(`/api/sessions/${sessionId}/entries/${first.entry.id}/action`, {
        method: "POST",
        headers: { "x-controller-key": controllerKey },
        body: { action: "return" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: first.entry.id }) },
    );
    const third = (await (
      await submitEntryRoute(
        makeRequest(`/api/sessions/${sessionId}/entries`, {
          method: "POST",
          headers: { "x-controller-key": controllerKey },
          body: { sex: "M", studentNumber: "SYN-FIFO-3" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      )
    ).json()) as { entry: { id: string } };

    const ctrlEnterThird = await entryActionRoute(
      makeRequest(`/api/sessions/${sessionId}/entries/${third.entry.id}/action`, {
        method: "POST",
        headers: { "x-controller-key": controllerKey },
        body: { action: "enter" },
      }),
      { params: Promise.resolve({ id: sessionId, entryId: third.entry.id }) },
    );
    expect(ctrlEnterThird.status).toBe(200);
  });
});
