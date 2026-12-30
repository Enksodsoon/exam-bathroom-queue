# Exam Bathroom Queue (`ExamQ`) — Operational Logging, Readiness & Release Checklist

## 1. Privacy-Safe Operational Logging (`examq.ops.v1`)

ExamQ emits bounded, structured single-line JSON records (`<= 1024 bytes`) to server stdout/stderr (`console.info` / `console.warn` / `console.error`) for Vercel Runtime Logs and local server logs.

### What Is Logged (Allowlist Only)
- **Schema & Timestamp:** `schema: "examq.ops.v1"`, ISO-8601 `ts`, `level` (`info` | `warn` | `error`).
- **Operation & Domain:** `event` (`api.op`, `storage.op`, `push.delivery`, `client.summary`, `ops.summary`), `domain` (`queue`, `sync`, `storage`, `notification`, `auth`, `health`, `client`), `op`, `outcome` (`ok`, `unchanged`, `error`, `rate_limited`, `degraded`, `skipped`), `role` (`controller`, `staff`, `anonymous`, `system`, `home`).
- **Bounded Diagnostics:** HTTP `status`, fixed `errorCategory` enum (e.g., `BATHROOM_OCCUPIED`, `STORAGE_CONFLICT`, `PUSH_EXPIRED`, `RATE_LIMITED`), `durationMs`, `retries`, `storage` backend (`upstash-redis` | `file`), aggregate integer `counts`, and periodic `ops.summary` top-16 bucket summaries (flushed every 100 operations or 60 seconds; max 64 distinct buckets; max 60 immediate error/degraded lines per 60 seconds).
- **Release Attribution:** `release: { version, sha, env }`. `GET /api/health` also returns `X-ExamQ-Version` and `X-ExamQ-Release` response headers without changing its JSON response shape (`{ ok, storage }`).
- **Client Failure Counters (`POST /api/telemetry`):** Accepts strictly validated counter-only payloads (`<= 512 bytes`) from an explicit metric allowlist (`syncError`, `syncStale`, `syncAuthExpired`, `syncNotFound`, `queueActionError`, `pushDenied`, `pushUnsupported`, `pushSubscribeError`, `pushTestError`, `swRegisterError`, `wakeLockError`, `qrCameraError`, `audioAlertError`), role, `maxSyncErrorMs`, and `clientVersion`. Unknown keys, free text, URLs, or identifiers return `400` without echoing or logging the rejected payload.

### Strictly Forbidden (Never Logged)
- Individual bathroom histories, queue entries, student numbers, or exam room configurations.
- Session IDs, staff IDs, staff labels, device IDs, or room names.
- Controller keys, staff tokens, invite codes, Redis URLs/tokens, or VAPID keys.
- Push subscription endpoints, `p256dh`/`auth` keys, raw provider error messages, raw URLs/query strings, IP addresses, or free-form user text.
- Third-party analytics or tracking SDKs (none are installed or called).

### Fail-Safe Guarantee
All server logging and client telemetry calls are wrapped in non-throwing handlers. If the log sink throws, the network is offline, or `/api/telemetry` returns an error, queue operations continue normally and client buffers drain immediately without retry loops.

---

## 2. Where to View Summaries, Retention & Access

- **Vercel Production / Preview:** Open **Vercel Dashboard → Project (`exam-bathroom-queue`) → Logs (Runtime Logs)** and filter by `examq.ops.v1`, `ops.summary`, `client.summary`, or `level:error` / `level:warn`.
- **Release Attribution Check:** Run `curl -i https://<deployment>/api/health` and inspect `X-ExamQ-Version` and `X-ExamQ-Release` alongside `{ "ok": true, "storage": "upstash-redis" }`.
- **Retention & Access:** Retention follows the Vercel workspace plan's Runtime Logs window (no external log drain is configured by default). Access is restricted to authorized Vercel project members only. Do not forward raw request logs containing query strings to third-party services.

---

## 3. Disable & Rollback Controls

All operational logging controls work immediately without schema changes or data loss:

| Control | Scope | Effect |
| --- | --- | --- |
| `EXAMQ_DISABLE_OPS_LOGS=1` | Server (Vercel Env) | Disables all server structured operational logs and causes `POST /api/telemetry` to return `204` immediately without logging. |
| `EXAMQ_OPS_LOG_LEVEL=off\|error\|warn\|info` | Server (Vercel Env) | Filters minimum emitted server log level (`info` default; `error` emits only 5xx/storage/push failures; `off` disables all output). |
| `NEXT_PUBLIC_DISABLE_OPS_LOGS=1` | Client (Build/Vercel Env) | Stops browsers from buffering or sending `POST /api/telemetry` beacons. |
| Vercel Instant Rollback | Deployment | Rolling back to any prior deployment requires zero database migration; clients on an older bundle continue talking to compatible endpoints cleanly. |

---

## 4. Active-Session Compatibility

- **Additive Storage Compatibility:** `ExamSession` JSON payloads in `UpstashRedisSessionStore` and `FileSessionStore` preserve backward-compatible defaults (`roomCode`, `roomName`), Redis key prefixes, and an extended sliding TTL (`72h`) alongside the privacy-safe active-rooms index (`examq:active-rooms`).
- **Live Session Safety:** Active exam rooms, controller keys, staff tokens, room codes, and push subscriptions continue working uninterrupted across deployments, log-level changes, `EXAMQ_DISABLE_OPS_LOGS=1` toggles, and rollbacks.

---

## 5. Persistent Release Checklist (Required for Every Software Update)

1. **In-App Bilingual Guidebook Sync (Standing Owner Requirement):**
   - Update the in-app guide (`/guide`, both **English** and **Thai**) and [docs/manual.md](./manual.md) with **every** software update so flows, labels, roles, controls, and illustrations match the exact build.
   - For internal-only changes (security, logging, storage, or refactoring with no UI changes), refresh the verified version note in both languages without inventing user-facing changes.
2. **Privacy & Safety Verification:**
   - Confirm zero real student data in code, fixtures, screenshots, or tests.
   - Confirm `tests/unit/ops-logging.test.ts` and `tests/integration/ops-logging-privacy.test.ts` pass with zero PII/credential/identifier leaks and fail-safe recovery.
3. **Automated Quality Gates (Local Synthetic Build):**
   - `npm run typecheck` (0 errors)
   - `npm run lint` (0 errors)
   - `npm test` (100% pass across all unit and integration suites)
   - `npm run build` (clean Next.js production build)
   - Synthetic multi-viewport Playwright verification (320px through wide desktop, tablet ~768px, portrait/landscape, EN/TH, touch & keyboard, and both guide languages).
4. **Independent QA Sign-Off:**
   - Independent QA runs synthetic verification on the exact combined commit SHA (privacy, recovery, concurrency, responsive UI, and both in-app guide languages) before any GitHub push or Vercel deployment.
5. **Post-Deploy Synthetic Smoke Check (Only After Owner Approval):**
   - Verify `GET /api/health` (`200`, `storage: "upstash-redis"`, expected `X-ExamQ-Version` / `X-ExamQ-Release`), security headers, and one synthetic room end-to-end flow, then delete the synthetic test room.
