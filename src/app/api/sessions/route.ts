import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { apiJson, handleApiError } from "@/lib/api/http";
import { enforceRateLimit } from "@/lib/api/rateLimit";
import { readJsonBody, validateOptionalRoomName } from "@/lib/api/validation";
import {
  createSession,
  generateRoomCode,
  toPublicRoomSummary,
  toSessionSnapshot,
} from "@/lib/domain";
import { recordOpsEvent } from "@/lib/observability";
import { getSessionStore, StorageError } from "@/lib/storage";

export const dynamic = "force-dynamic";

const MAX_CODE_COLLISION_ATTEMPTS = 8;

export async function GET(request: NextRequest) {
  const startedAt = Date.now();
  try {
    const limited = await enforceRateLimit(request, {
      bucket: "list-sessions",
      limit: 120,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const store = getSessionStore();
    const sessions = await store.list();
    const nowMs = Date.now();
    const rooms = sessions.map((session) => toPublicRoomSummary(session, nowMs));

    recordOpsEvent({
      event: "api.op",
      domain: "sync",
      op: "session.list",
      outcome: "ok",
      role: "home",
      status: 200,
      durationMs: Date.now() - startedAt,
    });

    return apiJson({ rooms, serverNowMs: nowMs }, 200);
  } catch (err) {
    return handleApiError(err, {
      domain: "sync",
      op: "session.list",
      startedAt,
      role: "home",
    });
  }
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  try {
    const limited = await enforceRateLimit(request, {
      bucket: "create-session",
      limit: 30,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const body = await readJsonBody(request, { allowEmpty: true });
    const roomName = validateOptionalRoomName(body) ?? "";
    const store = getSessionStore();
    const nowMs = Date.now();
    const controllerKey = crypto.randomBytes(24).toString("base64url");

    let created = null;
    for (let attempt = 0; attempt < MAX_CODE_COLLISION_ATTEMPTS; attempt += 1) {
      const roomCode = generateRoomCode((len) => crypto.randomBytes(len));
      const session = createSession(nowMs, {
        id: roomCode,
        roomCode,
        roomName,
        controllerKey,
      });
      try {
        created = await store.create(session);
        break;
      } catch (err) {
        if (
          err instanceof StorageError &&
          err.code === "ALREADY_EXISTS" &&
          attempt + 1 < MAX_CODE_COLLISION_ATTEMPTS
        ) {
          continue;
        }
        throw err;
      }
    }

    if (!created) {
      throw new StorageError(
        "CONFLICT",
        "Unable to allocate a unique room code; please retry",
      );
    }

    const snapshot = toSessionSnapshot(created, nowMs, { includeInvite: true });

    recordOpsEvent({
      event: "api.op",
      domain: "queue",
      op: "session.create",
      outcome: "ok",
      role: "controller",
      status: 201,
      durationMs: Date.now() - startedAt,
    });

    return apiJson(
      {
        sessionId: created.id,
        roomCode: created.roomCode ?? created.id,
        roomName: created.roomName ?? "",
        controllerKey: created.controllerKey,
        joinUrl: `/s/${created.id}`,
        controllerUrl: `/s/${created.id}?key=${encodeURIComponent(created.controllerKey)}`,
        snapshot,
      },
      201,
    );
  } catch (err) {
    return handleApiError(err, {
      domain: "queue",
      op: "session.create",
      startedAt,
      role: "controller",
    });
  }
}
