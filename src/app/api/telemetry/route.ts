import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { ApiHttpError } from "@/lib/api/http";
import { enforceRateLimit } from "@/lib/api/rateLimit";
import {
  assertJsonContentType,
  readBoundedBodyText,
} from "@/lib/api/validation";
import {
  isOpsLoggingDisabled,
  MAX_TELEMETRY_PAYLOAD_BYTES,
  parseClientTelemetryPayload,
  recordClientTelemetrySummary,
  recordOpsEvent,
} from "@/lib/observability";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const startedAt = Date.now();

  if (isOpsLoggingDisabled()) {
    return new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const limited = await enforceRateLimit(request, {
    bucket: "client-telemetry",
    limit: 20,
    windowSeconds: 60,
  });
  if (limited) {
    return limited;
  }

  try {
    assertJsonContentType(request);
    const rawText = await readBoundedBodyText(
      request,
      MAX_TELEMETRY_PAYLOAD_BYTES,
      `${MAX_TELEMETRY_PAYLOAD_BYTES}B`,
    );
    if (rawText.trim().length === 0) {
      recordOpsEvent({
        event: "api.op",
        domain: "client",
        op: "client.telemetry",
        outcome: "error",
        status: 400,
        errorCategory: "VALIDATION",
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: "Invalid telemetry payload", code: "INVALID_INPUT" },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      recordOpsEvent({
        event: "api.op",
        domain: "client",
        op: "client.telemetry",
        outcome: "error",
        status: 400,
        errorCategory: "VALIDATION",
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: "Invalid telemetry JSON", code: "INVALID_INPUT" },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const validated = parseClientTelemetryPayload(parsedJson);
    if (!validated.ok) {
      // Never log raw rejected fields or payloads.
      recordOpsEvent({
        event: "api.op",
        domain: "client",
        op: "client.telemetry",
        outcome: "error",
        status: 400,
        errorCategory: "VALIDATION",
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: "Invalid telemetry fields", code: "INVALID_INPUT" },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    recordClientTelemetrySummary(validated.value);
    return new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof ApiHttpError) {
      recordOpsEvent({
        event: "api.op",
        domain: "client",
        op: "client.telemetry",
        outcome: "error",
        status: err.status,
        errorCategory: "VALIDATION",
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    // Fail safely without blocking client flows or leaking raw errors.
    return new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
