import type { NextRequest } from "next/server";
import {
  apiJson,
  handleApiError,
  verifyActorAuth,
} from "@/lib/api/http";
import { readJsonBody, validateEntryActionBody } from "@/lib/api/validation";
import { applyEntryAction, toSessionSnapshot } from "@/lib/domain";
import {
  recordOpsEvent,
  type OpsOperation,
  type OpsRole,
} from "@/lib/observability";
import { scheduleNextStudentPushNotifications } from "@/lib/push/sendPush";
import { getSessionStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; entryId: string }> },
) {
  const startedAt = Date.now();
  let role: OpsRole = "anonymous";
  let op: OpsOperation = "queue.enter";
  try {
    const { id, entryId } = await context.params;
    const body = await readJsonBody(request);
    const actionInput = validateEntryActionBody(body);
    op =
      actionInput.action === "return"
        ? "queue.return"
        : actionInput.action === "remove"
          ? "queue.remove"
          : "queue.enter";

    const store = getSessionStore();
    const {
      session,
      result: { prevAlertSeq, includeInvite },
    } = await store.mutate(id, (current) => {
      const actor = verifyActorAuth(request, current);
      role = actor.role;
      // Both members and controller can control Go (enter, incl. confirmed override), Back (return), and Cancel (remove).
      // Only controller can reorder queue entries (/reorder).
      const actorKey =
        actor.role === "controller" ? "controller" : `staff:${actor.staffId}`;
      const nowMs = Date.now();
      const next = applyEntryAction(
        current,
        {
          entryId,
          action: actionInput.action,
          override: actionInput.override,
          actorKey,
          enforceFifo: false,
        },
        nowMs,
      );
      return {
        session: next.session,
        result: {
          prevAlertSeq: current.alertSeq,
          includeInvite: actor.role === "controller",
        },
      };
    });

    await scheduleNextStudentPushNotifications(session.id, session, prevAlertSeq);

    const snapshot = toSessionSnapshot(session, Date.now(), { includeInvite });
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op,
      outcome: "ok",
      role,
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson({ snapshot }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op,
      startedAt,
      role,
    });
  }
}
