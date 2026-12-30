import type { NextRequest } from "next/server";
import {
  apiJson,
  handleApiError,
  verifyActorAuth,
} from "@/lib/api/http";
import { applyUndo, toSessionSnapshot } from "@/lib/domain";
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
    const store = getSessionStore();
    const { session, result: { prevAlertSeq, includeInvite } } = await store.mutate(
      id,
      (current) => {
        const actor = verifyActorAuth(request, current);
        role = actor.role;
        const actorKey =
          actor.role === "controller"
            ? "controller"
            : `staff:${actor.staffId}`;
        const nextSession = applyUndo(
          current,
          {
            actorKey,
            isController: actor.role === "controller",
          },
          Date.now(),
        );
        return { session: nextSession, result: { prevAlertSeq: current.alertSeq, includeInvite: actor.role === "controller" } };
      },
    );

    await scheduleNextStudentPushNotifications(session.id, session, prevAlertSeq);

    const snapshot = toSessionSnapshot(session, Date.now(), { includeInvite });
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "queue.undo",
      outcome: "ok",
      role,
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson({ snapshot }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op: "queue.undo",
      startedAt,
      role,
    });
  }
}
