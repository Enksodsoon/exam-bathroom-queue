import { after } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";
import type { ExamSession, PushSubscriptionRecord } from "@/lib/domain/types";
import { prunePushSubscriptions } from "@/lib/domain/queue";
import {
  classifyPushStatusCategory,
  recordOpsEvent,
  type OpsErrorCategory,
} from "@/lib/observability";
import { getSessionStore } from "@/lib/storage";
import {
  isSafePushEndpointUrl,
  isValidPushKeyMaterial,
} from "./validateEndpoint";

let vapidConfiguredForKey: string | null = null;
const PUSH_REQUEST_TIMEOUT_MS = 5_000;
const FALLBACK_VAPID_SUBJECT = "https://exam-bathroom-queue.vercel.app";

export function sanitizeVapidEnvValue(raw: string | undefined): string {
  if (!raw) return "";
  return raw
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\r|\\n|\r|\n/g, "")
    .trim();
}

export function resolveVapidSubject(raw: string | undefined): string {
  const cleaned = sanitizeVapidEnvValue(raw);
  const prodHost = sanitizeVapidEnvValue(
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  );
  const fallback = prodHost
    ? prodHost.startsWith("https://")
      ? prodHost
      : `https://${prodHost}`
    : FALLBACK_VAPID_SUBJECT;

  if (!cleaned) {
    return fallback;
  }

  // APNs and FCM reject .local / .localhost / .invalid domains with HTTP 400/403 (BadJwtToken).
  const lower = cleaned.toLowerCase();
  const hasValidScheme =
    lower.startsWith("mailto:") || lower.startsWith("https://");
  const hasDisallowedTld =
    /\.(local|localhost|invalid|example)(?:$|[/:?#])/i.test(lower) ||
    lower.includes("@localhost");
  if (!hasValidScheme || hasDisallowedTld) {
    return fallback;
  }
  return cleaned;
}

function ensureVapidConfigured(): boolean {
  const publicKey = sanitizeVapidEnvValue(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  );
  const privateKey = sanitizeVapidEnvValue(process.env.VAPID_PRIVATE_KEY);
  const subject = resolveVapidSubject(process.env.VAPID_SUBJECT);

  if (!publicKey || !privateKey) {
    return false;
  }

  const cacheKey = `${publicKey}:${privateKey}:${subject}`;
  if (vapidConfiguredForKey !== cacheKey) {
    try {
      setVapidDetails(subject, publicKey, privateKey);
      vapidConfiguredForKey = cacheKey;
    } catch {
      vapidConfiguredForKey = null;
      return false;
    }
  }
  return true;
}

/**
 * Schedules Web Push delivery outside the HTTP response path using Next.js `after()`
 * so queue mutations return immediately without waiting on APNs/FCM round trips.
 */
export async function scheduleNextStudentPushNotifications(
  sessionId: string,
  session: ExamSession,
  prevAlertSeq: number,
): Promise<void> {
  const alert = session.lastNextAlert;
  if (!alert || alert.seq <= prevAlertSeq) {
    return;
  }
  if ((session.pushSubscriptions?.length ?? 0) === 0) {
    return;
  }
  const task = () =>
    sendNextStudentPushNotifications(sessionId, session, prevAlertSeq).catch(
      () => undefined,
    );
  try {
    after(task);
  } catch {
    // Outside a Next.js request lifecycle (e.g. unit/integration tests), await deterministically.
    await task();
  }
}

export interface PushDeliverySummary {
  attempted: number;
  sent: number;
  expiredPruned: number;
  failed: number;
}

export async function sendNextStudentPushNotifications(
  sessionId: string,
  session: ExamSession,
  prevAlertSeq: number,
): Promise<PushDeliverySummary> {
  const alert = session.lastNextAlert;
  if (!alert || alert.seq <= prevAlertSeq) {
    return { attempted: 0, sent: 0, expiredPruned: 0, failed: 0 };
  }

  const subs = session.pushSubscriptions ?? [];
  if (subs.length === 0) {
    return { attempted: 0, sent: 0, expiredPruned: 0, failed: 0 };
  }
  if (!ensureVapidConfigured()) {
    recordOpsEvent({
      event: "push.delivery",
      domain: "notification",
      op: "push.next_alert",
      outcome: "skipped",
      errorCategory: "PUSH_UNCONFIGURED",
      counts: { attempted: subs.length, sent: 0, expiredPruned: 0, failed: 0 },
    });
    return { attempted: 0, sent: 0, expiredPruned: 0, failed: 0 };
  }

  const startedAt = Date.now();
  const sexLabel = alert.sex === "M" ? "Male" : "Female";
  const payload = JSON.stringify({
    title: `ExamQ · Next ${sexLabel} student ready`,
    body: "Open the room to send the next student.",
    tag: `examq-next-${sessionId}-${alert.sex}-${alert.seq}`,
    url: `/s/${encodeURIComponent(sessionId)}`,
  });

  const expiredEndpoints: string[] = [];
  let sent = 0;
  let failed = 0;
  let lastFailureCategory: OpsErrorCategory = "NONE";
  let lastFailureStatus: number | undefined;

  await Promise.allSettled(
    subs.map(async (sub) => {
      if (
        !isSafePushEndpointUrl(sub.endpoint) ||
        !isValidPushKeyMaterial(sub.keys?.p256dh) ||
        !isValidPushKeyMaterial(sub.keys?.auth)
      ) {
        failed += 1;
        lastFailureCategory = "VALIDATION";
        return;
      }
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          payload,
          { TTL: 300, urgency: "high", timeout: PUSH_REQUEST_TIMEOUT_MS },
        );
        sent += 1;
      } catch (err) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? (err as { statusCode?: number }).statusCode
            : undefined;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.push(sub.endpoint);
        } else {
          failed += 1;
          lastFailureCategory = classifyPushStatusCategory(statusCode);
          if (typeof statusCode === "number" && Number.isFinite(statusCode)) {
            lastFailureStatus = statusCode;
          }
        }
      }
    }),
  );

  if (expiredEndpoints.length > 0) {
    try {
      await getSessionStore().mutate(sessionId, (current) => ({
        session: prunePushSubscriptions(current, expiredEndpoints),
        result: null,
      }));
    } catch {
      // Best-effort cleanup
    }
  }

  recordOpsEvent({
    event: "push.delivery",
    domain: "notification",
    op: "push.next_alert",
    outcome: failed > 0 ? "degraded" : "ok",
    ...(lastFailureStatus !== undefined ? { status: lastFailureStatus } : {}),
    errorCategory:
      failed > 0
        ? lastFailureCategory
        : expiredEndpoints.length > 0
          ? "PUSH_EXPIRED"
          : "NONE",
    durationMs: Date.now() - startedAt,
    counts: {
      attempted: subs.length,
      sent,
      expiredPruned: expiredEndpoints.length,
      failed,
    },
  });

  return {
    attempted: subs.length,
    sent,
    expiredPruned: expiredEndpoints.length,
    failed,
  };
}

export async function sendTestPushNotification(
  sessionId: string,
  sub: PushSubscriptionRecord,
): Promise<{ sent: boolean; reason?: string; category?: OpsErrorCategory }> {
  const startedAt = Date.now();
  if (!ensureVapidConfigured()) {
    recordOpsEvent({
      event: "push.delivery",
      domain: "notification",
      op: "push.test",
      outcome: "error",
      errorCategory: "PUSH_UNCONFIGURED",
      durationMs: Date.now() - startedAt,
      counts: { attempted: 1, sent: 0, expiredPruned: 0, failed: 1 },
    });
    return {
      sent: false,
      reason: "VAPID keys not configured on server.",
      category: "PUSH_UNCONFIGURED",
    };
  }

  if (
    !isSafePushEndpointUrl(sub.endpoint) ||
    !isValidPushKeyMaterial(sub.keys?.p256dh) ||
    !isValidPushKeyMaterial(sub.keys?.auth)
  ) {
    recordOpsEvent({
      event: "push.delivery",
      domain: "notification",
      op: "push.test",
      outcome: "error",
      errorCategory: "VALIDATION",
      durationMs: Date.now() - startedAt,
      counts: { attempted: 1, sent: 0, expiredPruned: 0, failed: 1 },
    });
    return {
      sent: false,
      reason: "Invalid push subscription destination.",
      category: "VALIDATION",
    };
  }

  const payload = JSON.stringify({
    title: "ExamQ · Lock-screen test",
    body: "Check that ExamQ can notify this device while locked.",
    tag: `examq-test-${sessionId}-${Date.now()}`,
    url: `/s/${encodeURIComponent(sessionId)}`,
  });

  try {
    await sendNotification(
      {
        endpoint: sub.endpoint,
        keys: sub.keys,
      },
      payload,
      { TTL: 300, urgency: "high", timeout: PUSH_REQUEST_TIMEOUT_MS },
    );
    recordOpsEvent({
      event: "push.delivery",
      domain: "notification",
      op: "push.test",
      outcome: "ok",
      durationMs: Date.now() - startedAt,
      counts: { attempted: 1, sent: 1, expiredPruned: 0, failed: 0 },
    });
    return { sent: true };
  } catch (err) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? (err as { statusCode?: number }).statusCode
        : undefined;
    if (statusCode === 404 || statusCode === 410) {
      await getSessionStore()
        .mutate(sessionId, (current) => ({
          session: prunePushSubscriptions(current, [sub.endpoint]),
          result: null,
        }))
        .catch(() => {});
      recordOpsEvent({
        event: "push.delivery",
        domain: "notification",
        op: "push.test",
        outcome: "degraded",
        errorCategory: "PUSH_EXPIRED",
        durationMs: Date.now() - startedAt,
        counts: { attempted: 1, sent: 0, expiredPruned: 1, failed: 0 },
      });
      return {
        sent: false,
        reason: "Push subscription expired.",
        category: "PUSH_EXPIRED",
      };
    }
    const category = classifyPushStatusCategory(statusCode);
    recordOpsEvent({
      event: "push.delivery",
      domain: "notification",
      op: "push.test",
      outcome: "error",
      ...(typeof statusCode === "number" && Number.isFinite(statusCode)
        ? { status: statusCode }
        : {}),
      errorCategory: category,
      durationMs: Date.now() - startedAt,
      counts: { attempted: 1, sent: 0, expiredPruned: 0, failed: 1 },
    });
    return {
      sent: false,
      reason:
        typeof statusCode === "number"
          ? `Push service rejected delivery (HTTP ${statusCode}).`
          : "Push delivery failed.",
      category,
    };
  }
}
