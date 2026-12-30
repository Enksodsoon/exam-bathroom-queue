import { describe, expect, it } from "vitest";
import { doesSubscriptionMatchVapidKey } from "../../src/lib/client/usePushNotifications";
import {
  acknowledgeAlert,
  createSession,
  joinStaff,
  prunePushSubscriptions,
  removePushSubscription,
  rotateInvite,
  submitStudent,
  toSessionSnapshot,
  updateExamConfig,
  upsertPushSubscription,
} from "../../src/lib/domain";

describe("push subscription domain helpers", () => {
  it("upserts, updates, and removes push subscriptions while keeping them redacted from snapshots", () => {
    const initial = createSession(1_700_000_000_000, {
      id: "push-test-1",
    });

    const sub1 = upsertPushSubscription(
      initial,
      {
        endpoint: "https://push.example.com/sub/1",
        keys: { p256dh: "p256-1", auth: "auth-1" },
        actorKey: "controller",
      },
      1_700_000_001_000,
    );

    expect(sub1.version).toBe(initial.version + 1);
    expect(sub1.pushSubscriptions).toHaveLength(1);
    expect(sub1.pushSubscriptions?.[0]).toMatchObject({
      endpoint: "https://push.example.com/sub/1",
      actorKey: "controller",
      updatedAt: 1_700_000_001_000,
    });

    // Cross-actor upsert or removal on an existing endpoint is rejected with FORBIDDEN
    expect(() =>
      upsertPushSubscription(
        sub1,
        {
          endpoint: "https://push.example.com/sub/1",
          keys: { p256dh: "hijack", auth: "hijack" },
          actorKey: "staff:s1",
        },
        1_700_000_001_500,
      ),
    ).toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));

    expect(() =>
      removePushSubscription(
        sub1,
        "https://push.example.com/sub/1",
        "staff:s1",
      ),
    ).toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));

    // Re-upserting the same endpoint by its owning actor updates keys and updatedAt without duplicating
    const sub1Updated = upsertPushSubscription(
      sub1,
      {
        endpoint: "https://push.example.com/sub/1",
        keys: { p256dh: "p256-1b", auth: "auth-1b" },
        actorKey: "controller",
      },
      1_700_000_002_000,
    );

    expect(sub1Updated.pushSubscriptions).toHaveLength(1);
    expect(sub1Updated.pushSubscriptions?.[0]).toMatchObject({
      keys: { p256dh: "p256-1b", auth: "auth-1b" },
      actorKey: "controller",
      updatedAt: 1_700_000_002_000,
    });

    // Snapshot must NEVER expose pushSubscriptions
    const snapshot = toSessionSnapshot(sub1Updated, 1_700_000_002_000);
    expect("pushSubscriptions" in snapshot).toBe(false);

    // Add second subscription, prune first, remove second
    const sub2 = upsertPushSubscription(
      sub1Updated,
      {
        endpoint: "https://push.example.com/sub/2",
        keys: { p256dh: "p256-2", auth: "auth-2" },
        actorKey: "controller",
      },
      1_700_000_003_000,
    );
    expect(sub2.pushSubscriptions).toHaveLength(2);

    const pruned = prunePushSubscriptions(sub2, [
      "https://push.example.com/sub/1",
    ]);
    expect(pruned.pushSubscriptions).toHaveLength(1);
    expect(pruned.pushSubscriptions?.[0]?.endpoint).toBe(
      "https://push.example.com/sub/2",
    );

    const removed = removePushSubscription(
      pruned,
      "https://push.example.com/sub/2",
      "controller",
    );
    expect(removed.pushSubscriptions).toHaveLength(0);
    expect(removed.version).toBe(pruned.version + 1);
  });

  it("atomically acknowledges alerts and prunes staff tokens + staff push subscriptions on rotateInvite", () => {
    const start = 1_700_000_000_000;
    let session = createSession(start, { id: "ack-rotate-1" });
    session = updateExamConfig(
      session,
      { startTimeMs: start, durationMinutes: 120, firstBlockMinutes: 0, lastBlockMinutes: 0 },
      start,
    );
    const joined = joinStaff(session, { label: "Hall A" }, start + 1000);
    session = joined.session;

    session = upsertPushSubscription(
      session,
      {
        endpoint: "https://push.example.com/controller",
        keys: { p256dh: "c1", auth: "a1" },
        actorKey: "controller",
      },
      start + 1500,
    );
    session = upsertPushSubscription(
      session,
      {
        endpoint: "https://push.example.com/staff-1",
        keys: { p256dh: "s1", auth: "a2" },
        actorKey: `staff:${joined.staff.id}`,
      },
      start + 1600,
    );

    const submitted = submitStudent(
      session,
      { sex: "M", studentNumber: "S101", staffId: joined.staff.id },
      start + 2000,
    );
    session = submitted.session;
    const seq = session.lastNextAlert!.seq;

    // First acknowledgment wins atomically
    const acked1 = acknowledgeAlert(
      session,
      { actorKey: `staff:${joined.staff.id}`, label: "Hall A", seq },
      start + 3000,
    );
    expect(acked1.lastNextAlert?.acknowledgedBy).toEqual({
      actorKey: `staff:${joined.staff.id}`,
      label: "Hall A",
      at: start + 3000,
    });

    // Second acknowledgment for same seq is ignored (no overwrite)
    const acked2 = acknowledgeAlert(
      acked1,
      { actorKey: "controller", label: "Controller", seq },
      start + 4000,
    );
    expect(acked2.lastNextAlert?.acknowledgedBy?.label).toBe("Hall A");

    // Rotating invite invalidates staffTokens and removes staff:* push subscriptions, keeping controller's
    const rotated = rotateInvite(acked2, start + 5000);
    expect(rotated.staffTokens).toEqual({});
    expect(rotated.pushSubscriptions?.map((s) => s.actorKey)).toEqual([
      "controller",
    ]);
  });

  it("verifies PushSubscription applicationServerKey bytes against current VAPID public key", () => {
    const keyBytes = new Uint8Array([4, 1, 2, 3, 250, 251, 252, 253]);
    const base64url = Buffer.from(keyBytes).toString("base64url");
    const mismatchedBytes = new Uint8Array([4, 1, 2, 3, 250, 251, 252, 99]);

    const makeMockSub = (applicationServerKey: ArrayBuffer | null) =>
      ({
        options: { applicationServerKey },
      }) as unknown as PushSubscription;

    expect(
      doesSubscriptionMatchVapidKey(makeMockSub(keyBytes.buffer), base64url),
    ).toBe(true);
    expect(
      doesSubscriptionMatchVapidKey(
        makeMockSub(mismatchedBytes.buffer),
        base64url,
      ),
    ).toBe(false);
    expect(doesSubscriptionMatchVapidKey(makeMockSub(null), base64url)).toBe(
      false,
    );
    expect(doesSubscriptionMatchVapidKey(makeMockSub(keyBytes.buffer), "")).toBe(
      false,
    );
  });

  it("caps subscriptions per actor and prevents staff flooding from evicting controller subscriptions", () => {
    const start = 1_700_000_000_000;
    let session = createSession(start, { id: "push-flood-1" });
    session = upsertPushSubscription(
      session,
      {
        endpoint: "https://push.example.com/controller-primary",
        keys: { p256dh: "ctrl-p", auth: "ctrl-a" },
        actorKey: "controller",
      },
      start + 1000,
    );

    // A single staff member flooding 20 endpoints is capped at 4 and cannot evict controller
    for (let i = 0; i < 20; i += 1) {
      session = upsertPushSubscription(
        session,
        {
          endpoint: `https://push.example.com/staff-flood-${i}`,
          keys: { p256dh: `p-${i}`, auth: `a-${i}` },
          actorKey: "staff:flooder",
        },
        start + 2000 + i,
      );
    }

    const subs = session.pushSubscriptions ?? [];
    expect(subs.filter((s) => s.actorKey === "controller")).toHaveLength(1);
    expect(subs.filter((s) => s.actorKey === "staff:flooder")).toHaveLength(4);
    expect(subs.some((s) => s.endpoint === "https://push.example.com/controller-primary")).toBe(
      true,
    );
  });
});
