import type { NextRequest } from "next/server";
import {
  ApiHttpError,
  apiJson,
  handleApiError,
  requireControllerKeyHeader,
  verifyActorAuth,
  verifyControllerKey,
} from "@/lib/api/http";
import {
  parseSinceVersion,
  readJsonBody,
  validateRoomNameBody,
} from "@/lib/api/validation";
import {
  evaluateExamWindow,
  toSessionSnapshot,
  updateRoomName,
} from "@/lib/domain";
import { recordOpsEvent, type OpsRole } from "@/lib/observability";
import { getSessionStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const startedAt = Date.now();
  let role: OpsRole = "anonymous";
  try {
    const { id } = await context.params;
    const sinceVersion = parseSinceVersion(
      request.nextUrl.searchParams.get("sinceVersion"),
    );

    const store = getSessionStore();
    const session = await store.get(id);
    if (!session) {
      throw new ApiHttpError(404, "NOT_FOUND", `Session '${id}' not found`);
    }

    const actor = verifyActorAuth(request, session);
    role = actor.role;

    const nowMs = Date.now();
    if (sinceVersion !== null && sinceVersion === session.version) {
      const { windowStatus, effectiveNowMs } = evaluateExamWindow(
        session.examConfig,
        nowMs,
      );
      recordOpsEvent({
        event: "api.op",
        domain: "sync",
        op: "session.get",
        outcome: "unchanged",
        role,
        status: 200,
        durationMs: Date.now() - startedAt,
      });
      return apiJson(
        {
          unchanged: true,
          version: session.version,
          serverNowMs: nowMs,
          effectiveNowMs,
          windowStatus,
        },
        200,
      );
    }

    const snapshot = toSessionSnapshot(session, nowMs, { includeInvite: actor.role === "controller" });
    recordOpsEvent({
      event: "api.op",
      domain: "sync",
      op: "session.get",
      outcome: "ok",
      role,
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson(
      {
        unchanged: false,
        snapshot,
      },
      200,
    );
  } catch (err) {
    return handleApiError(err, {
      domain: "sync",
      op: "session.get",
      startedAt,
      role,
    });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const startedAt = Date.now();
  try {
    const { id } = await context.params;
    const providedKey = requireControllerKeyHeader(request);
    const body = await readJsonBody(request);
    const { roomName } = validateRoomNameBody(body);

    const store = getSessionStore();
    const { session } = await store.mutate(id, (current) => {
      verifyControllerKey(current.controllerKey, providedKey);
      const nextSession = updateRoomName(current, roomName, Date.now());
      return { session: nextSession, result: null };
    });

    const snapshot = toSessionSnapshot(session, Date.now(), {
      includeInvite: true,
    });
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "session.rename",
      outcome: "ok",
      role: "controller",
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson({ snapshot }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op: "session.rename",
      startedAt,
      role: "controller",
    });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const startedAt = Date.now();
  try {
    const { id } = await context.params;
    const providedKey = requireControllerKeyHeader(request);
    const store = getSessionStore();
    const session = await store.get(id);
    if (!session) {
      throw new ApiHttpError(404, "NOT_FOUND", `Session '${id}' not found`);
    }
    verifyControllerKey(session.controllerKey, providedKey);
    await store.delete(id);
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "session.delete",
      outcome: "ok",
      role: "controller",
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson({ ok: true }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op: "session.delete",
      startedAt,
      role: "controller",
    });
  }
}
