import { NextResponse, type NextRequest } from "next/server";
import {
  ApiHttpError,
  handleApiError,
  verifyActorAuth,
} from "@/lib/api/http";
import { enforceRateLimit } from "@/lib/api/rateLimit";
import { toSessionSnapshot } from "@/lib/domain";
import { buildBs06Xlsx, buildExportFilename } from "@/lib/export/bs06";
import { buildSessionCsv } from "@/lib/export/csv";
import type { Locale } from "@/lib/i18n/translations";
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
    const limited = await enforceRateLimit(request, {
      bucket: "export-session",
      limit: 30,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const { id } = await context.params;
    const rawFormat =
      request.nextUrl.searchParams.get("format")?.trim().toLowerCase() ??
      "xlsx";
    if (rawFormat !== "xlsx" && rawFormat !== "csv") {
      throw new ApiHttpError(
        400,
        "INVALID_INPUT",
        "Export format must be 'xlsx' or 'csv'",
      );
    }

    const rawLocale =
      request.nextUrl.searchParams.get("locale")?.trim().toLowerCase() ?? "th";
    const locale: Locale = rawLocale === "en" ? "en" : "th";

    const store = getSessionStore();
    const session = await store.get(id);
    if (!session) {
      throw new ApiHttpError(404, "NOT_FOUND", `Session '${id}' not found`);
    }

    // Enforce server-side authorization: both Controller and authenticated Staff members may export
    const actor = verifyActorAuth(request, session);
    role = actor.role;

    const nowMs = Date.now();
    // Always omit inviteCode & internal secrets from exported snapshot
    const snapshot = toSessionSnapshot(session, nowMs, {
      includeInvite: false,
    });
    const roomCode = snapshot.roomCode || snapshot.id;
    const filename = buildExportFilename(roomCode, nowMs, rawFormat);

    if (rawFormat === "csv") {
      const csv = buildSessionCsv(snapshot, locale);
      recordOpsEvent({
        event: "api.op",
        domain: "queue",
        op: "session.export",
        outcome: "ok",
        role,
        status: 200,
        durationMs: Date.now() - startedAt,
      });
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const xlsxBuffer = buildBs06Xlsx(snapshot);
    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "session.export",
      outcome: "ok",
      role,
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return new NextResponse(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(xlsxBuffer.byteLength),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op: "session.export",
      startedAt,
      role,
    });
  }
}
