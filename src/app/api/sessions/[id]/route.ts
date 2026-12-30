import type { NextRequest } from "next/server";
import {
  ApiHttpError,
  apiJson,
  handleApiError,
  isControllerKeyValid,
  requireControllerKeyHeader,
  verifyActorAuth,
  verifyControllerKey,
} from "@/lib/api/http";
import { enforceRateLimit } from "@/lib/api/rateLimit";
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
  let role: OpsRole = "anonymous";
  try {
    const limited = await enforceRateLimit(request, {
      bucket: "delete-session",
      limit: 20,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const { id } = await context.params;
    const providedKey = request.headers.get("x-controller-key")?.trim() ?? "";
    const confirmCodeHeader =
      request.headers.get("x-confirm-room-code")?.trim() ?? "";
    const staffToken = request.headers.get("x-staff-token")?.trim() ?? "";

    // Require either x-controller-key OR x-confirm-room-code so stray unconfirmed DELETE calls are rejected
    if (providedKey.length === 0 && confirmCodeHeader.length === 0) {
      throw new ApiHttpError(
        401,
        "UNAUTHORIZED",
        "Provide x-controller-key or confirm the 6-character room code via x-confirm-room-code to delete this room",
      );
    }

    const store = getSessionStore();
    const session = await store.get(id);
    if (!session) {
      throw new ApiHttpError(404, "NOT_FOUND", `Session '${id}' not found`);
    }

    if (providedKey.length > 0) {
      role = "controller";
      if (!isControllerKeyValid(session.controllerKey, providedKey)) {
        throw new ApiHttpError(403, "UNAUTHORIZED", "Invalid controller key");
      }
    } else {
      // Allow anyone (staff or Home visitor) to delete an orphaned/lost-controller room
      // once they explicitly confirm the room's 6-character code.
      const expectedCode = (session.roomCode || session.id).trim().toUpperCase();
      const providedCode = confirmCodeHeader.replace(/[\s·-]+/g, "").toUpperCase();
      if (providedCode !== expectedCode) {
        throw new ApiHttpError(
          403,
          "FORBIDDEN",
          "Room code confirmation does not match this room",
        );
      }
      if (
        staffToken.length > 0 &&
        session.staffTokens &&
        Object.prototype.hasOwnProperty.call(session.staffTokens, staffToken)
      ) {
        role = "staff";
      } else {
        role = "anonymous";
      }
    }

    await store.delete(id);
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "session.delete",
      outcome: "ok",
      role,
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson({ ok: true }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op: "session.delete",
      startedAt,
      role,
    });
  }
}
