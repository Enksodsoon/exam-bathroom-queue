import type { NextRequest } from "next/server";
import {
  ApiHttpError,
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
import { sendNextStudentPushNotifications } from "@/lib/push/sendPush";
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
    const { session, result: { prevAlertSeq, includeInvite } } = await store.mutate(
      id,
      (current) => {
        const actor = verifyActorAuth(request, current);
        role = actor.role;
        if (actor.role === "staff") {
          if (actionInput.action === "remove" || actionInput.override) {
            throw new ApiHttpError(
              403,
              "FORBIDDEN",
              "Only the exam controller can remove or override queue entries",
            );
          }
        }
        const actorKey =
          actor.role === "controller"
            ? "controller"
            : `staff:${actor.staffId}`;
        const nowMs = Date.now();
        const next = applyEntryAction(
          current,
          {
            entryId,
            action: actionInput.action,
            override: actionInput.override,
            actorKey,
            enforceFifo: actor.role === "staff",
          },
          nowMs,
        );
        return { session: next.session, result: { prevAlertSeq: current.alertSeq, includeInvite: actor.role === "controller" } };
      },
    );

    await sendNextStudentPushNotifications(id, session, prevAlertSeq);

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
