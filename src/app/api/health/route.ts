import { apiJson } from "@/lib/api/http";
import { getReleaseInfo, recordOpsEvent } from "@/lib/observability";
import { getSessionStore, getStorageHealth } from "@/lib/storage";

export const dynamic = "force-dynamic";

function withReleaseHeaders<T>(response: ReturnType<typeof apiJson<T>>) {
  const release = getReleaseInfo();
  response.headers.set("X-ExamQ-Version", release.version);
  response.headers.set("X-ExamQ-Release", release.sha);
  return response;
}

export async function GET() {
  const startedAt = Date.now();
  const health = getStorageHealth();
  if (!health.ok) {
    recordOpsEvent({
      event: "api.op",
      domain: "health",
      op: "health.check",
      outcome: "error",
      status: 500,
      storage: health.storage,
      errorCategory: "STORAGE_MISCONFIGURED",
      durationMs: Date.now() - startedAt,
    });
    return withReleaseHeaders(apiJson(health, 500));
  }

  try {
    const store = getSessionStore();
    await store.ping();
    recordOpsEvent({
      event: "api.op",
      domain: "health",
      op: "health.check",
      outcome: "ok",
      status: 200,
      storage: health.storage,
      durationMs: Date.now() - startedAt,
    });
    return withReleaseHeaders(apiJson(health, 200));
  } catch {
    recordOpsEvent({
      event: "api.op",
      domain: "health",
      op: "health.check",
      outcome: "error",
      status: 503,
      storage: health.storage,
      errorCategory: "STORAGE_UNAVAILABLE",
      durationMs: Date.now() - startedAt,
    });
    return withReleaseHeaders(
      apiJson(
        {
          ok: false,
          storage: health.storage,
          error: "Storage unavailable",
        },
        503,
      ),
    );
  }
}
