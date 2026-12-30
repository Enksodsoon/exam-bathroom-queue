import type { NextRequest } from "next/server";
import { apiJson, handleApiError } from "@/lib/api/http";
import { enforceRateLimit } from "@/lib/api/rateLimit";
import { readJsonBody, validateJoinBody } from "@/lib/api/validation";
import { joinStaff, toSessionSnapshot } from "@/lib/domain";
import { recordOpsEvent } from "@/lib/observability";
import { getSessionStore } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const startedAt = Date.now();
  try {
    const limited = await enforceRateLimit(request, {
      bucket: "join-session",
      limit: 60,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const { id } = await context.params;
    const body = await readJsonBody(request);
    const input = validateJoinBody(body);

    const store = getSessionStore();
    const { session, result } = await store.mutate(id, (current) => {
      // Open-room join: anyone with the 6-char room code or open-rooms list may join freely.
      const nowMs = Date.now();
      const next = joinStaff(current, input, nowMs);
      return {
        session: next.session,
        result: { staff: next.staff, staffToken: next.staffToken },
      };
    });

    const snapshot = toSessionSnapshot(session, Date.now());
    recordOpsEvent({
      event: "api.op",
      domain: "auth",
      op: "session.join",
      outcome: "ok",
      role: "staff",
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return apiJson(
      {
        staffId: result.staff.id,
        label: result.staff.label,
        staffToken: result.staffToken,
        snapshot,
      },
      200,
    );
  } catch (err) {
    return handleApiError(err, {
      domain: "auth",
      op: "session.join",
      startedAt,
      role: "staff",
    });
  }
}
