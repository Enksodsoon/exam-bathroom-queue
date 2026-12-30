import type { NextRequest } from "next/server";
import {
  apiJson,
  handleApiError,
  requireControllerKeyHeader,
  verifyControllerKey,
} from "@/lib/api/http";
import { readJsonBody } from "@/lib/api/validation";
import { rotateInvite, toSessionSnapshot } from "@/lib/domain";
import { recordOpsEvent } from "@/lib/observability";
import { getSessionStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const startedAt = Date.now();
  try {
    const { id } = await context.params;
    const providedKey = requireControllerKeyHeader(request);
    await readJsonBody(request, { allowEmpty: true });

    const store = getSessionStore();
    const { session } = await store.mutate(id, (current) => {
      verifyControllerKey(current.controllerKey, providedKey);
      const nowMs = Date.now();
      const nextSession = rotateInvite(current, nowMs);
      return { session: nextSession, result: null };
    });

    const snapshot = toSessionSnapshot(session, Date.now(), { includeInvite: true });
    recordOpsEvent({
      event: "api.op",
      domain: "auth",
      op: "session.rotate_invite",
      outcome: "ok",
      role: "controller",
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson({ snapshot }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "auth",
      op: "session.rotate_invite",
      startedAt,
      role: "controller",
    });
  }
}
