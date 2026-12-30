import type { NextRequest } from "next/server";
import {
  apiJson,
  handleApiError,
  requireControllerKeyHeader,
  verifyControllerKey,
} from "@/lib/api/http";
import {
  readJsonBody,
  validateConfigBody,
  validateOptionalRoomName,
} from "@/lib/api/validation";
import {
  toSessionSnapshot,
  updateExamConfig,
  updateRoomName,
} from "@/lib/domain";
import { recordOpsEvent } from "@/lib/observability";
import { getSessionStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const startedAt = Date.now();
  try {
    const { id } = await context.params;
    const providedKey = requireControllerKeyHeader(request);
    const body = await readJsonBody(request);
    const configInput = validateConfigBody(body);
    const roomName = validateOptionalRoomName(body);

    const store = getSessionStore();
    const { session } = await store.mutate(id, (current) => {
      verifyControllerKey(current.controllerKey, providedKey);
      const nowMs = Date.now();
      const updated = updateExamConfig(current, configInput, nowMs);
      const nextSession =
        roomName !== undefined
          ? { ...updateRoomName(updated, roomName, nowMs), version: current.version + 1 }
          : updated;
      return { session: nextSession, result: null };
    });

    const snapshot = toSessionSnapshot(session, Date.now(), { includeInvite: true });
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "session.config",
      outcome: "ok",
      role: "controller",
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson({ snapshot }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op: "session.config",
      startedAt,
      role: "controller",
    });
  }
}
