import type { NextRequest } from "next/server";
import { apiJson, handleApiError, verifyActorAuth } from "@/lib/api/http";
import { readJsonBody, validateEditEntryBody } from "@/lib/api/validation";
import { editEntry, toSessionSnapshot } from "@/lib/domain";
import { recordOpsEvent, type OpsRole } from "@/lib/observability";
import { scheduleNextStudentPushNotifications } from "@/lib/push/sendPush";
import { getSessionStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; entryId: string }> },
) {
  const startedAt = Date.now();
  let role: OpsRole = "anonymous";
  try {
    const { id, entryId } = await context.params;
    const body = await readJsonBody(request);
    const patchInput = validateEditEntryBody(body);

    const store = getSessionStore();
    const {
      session,
      result: { entry, prevAlertSeq, includeInvite },
    } = await store.mutate(id, (current) => {
      const actor = verifyActorAuth(request, current);
      role = actor.role;
      const actorKey =
        actor.role === "controller" ? "controller" : `staff:${actor.staffId}`;
      const next = editEntry(
        current,
        {
          entryId,
          ...patchInput,
          actorKey,
        },
        Date.now(),
      );
      return {
        session: next.session,
        result: {
          entry: next.entry,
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
      op: "queue.edit",
      outcome: "ok",
      role,
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson({ entry, snapshot }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op: "queue.edit",
      startedAt,
      role,
    });
  }
}
