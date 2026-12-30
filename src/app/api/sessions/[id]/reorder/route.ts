import type { NextRequest } from "next/server";
import {
  ApiHttpError,
  apiJson,
  handleApiError,
  verifyActorAuth,
} from "@/lib/api/http";
import { readJsonBody, validateReorderBody } from "@/lib/api/validation";
import { reorderQueuedEntry, toSessionSnapshot } from "@/lib/domain";
import { recordOpsEvent, type OpsRole } from "@/lib/observability";
import { scheduleNextStudentPushNotifications } from "@/lib/push/sendPush";
import { getSessionStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const startedAt = Date.now();
  let role: OpsRole = "anonymous";
  try {
    const { id } = await context.params;
    const hasCtrl = Boolean(request.headers.get("x-controller-key")?.trim());
    const hasStaff = Boolean(request.headers.get("x-staff-token")?.trim());
    if (!hasCtrl && !hasStaff) {
      throw new ApiHttpError(
        401,
        "UNAUTHORIZED",
        "Missing x-controller-key header",
      );
    }
    const body = await readJsonBody(request);
    const reorderInput = validateReorderBody(body);

    const store = getSessionStore();
    const { session, result: prevAlertSeq } = await store.mutate(
      id,
      (current) => {
        const actor = verifyActorAuth(request, current);
        role = actor.role;
        if (actor.role !== "controller") {
          throw new ApiHttpError(
            403,
            "FORBIDDEN",
            "Only the room controller can reorder queue entries",
          );
        }
        const nowMs = Date.now();
        const nextSession = reorderQueuedEntry(current, reorderInput, nowMs);
        return { session: nextSession, result: current.alertSeq };
      },
    );

    await scheduleNextStudentPushNotifications(session.id, session, prevAlertSeq);

    const snapshot = toSessionSnapshot(session, Date.now(), { includeInvite: true });
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "queue.reorder",
      outcome: "ok",
      role,
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson({ snapshot }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op: "queue.reorder",
      startedAt,
      role,
    });
  }
}
