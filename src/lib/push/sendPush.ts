import { sendNotification, setVapidDetails } from "web-push";
import type { ExamSession, PushSubscriptionRecord } from "@/lib/domain/types";
import { prunePushSubscriptions } from "@/lib/domain/queue";
import {
  classifyPushStatusCategory,
  recordOpsEvent,
  type OpsErrorCategory,
} from "@/lib/observability";
import { getSessionStore } from "@/lib/storage";

let vapidConfiguredForKey: string | null = null;

function ensureVapidConfigured(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || "";
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:admin@examq.local";

  if (!publicKey || !privateKey) {
    return false;
  }

  const cacheKey = `${publicKey}:${privateKey}:${subject}`;
  if (vapidConfiguredForKey !== cacheKey) {
    setVapidDetails(subject, publicKey, privateKey);
    vapidConfiguredForKey = cacheKey;
  }
  return true;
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
  const payload = JSON.stringify({
    title: "ExamQ · Queue updated",
    body: "A student is ready. Tap to open the queue.",
    tag: `examq-next-${sessionId}-${alert.sex}-${alert.seq}`,
    url: `/s/${encodeURIComponent(sessionId)}`,
  });

  const expiredEndpoints: string[] = [];
  let sent = 0;
  let failed = 0;
  let lastFailureCategory: OpsErrorCategory = "NONE";

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          payload,
          { TTL: 300, urgency: "high" },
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
      { TTL: 300, urgency: "high" },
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
      errorCategory: category,
      durationMs: Date.now() - startedAt,
      counts: { attempted: 1, sent: 0, expiredPruned: 0, failed: 1 },
    });
    return { sent: false, reason: "Push delivery failed.", category };
  }
}
