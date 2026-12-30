import type {
  EntryAction,
  ExamConfig,
  PublicRoomSummary,
  QueueEntry,
  ReorderInput,
  SessionSnapshot,
  Sex,
  SubmitStudentInput,
  WindowStatus,
} from "@/lib/domain/types";

export interface ListSessionsResponse {
  rooms: PublicRoomSummary[];
  serverNowMs: number;
}

export interface CreateSessionResponse {
  sessionId: string;
  roomCode: string;
  roomName: string;
  controllerKey: string;
  joinUrl: string;
  controllerUrl: string;
  snapshot: SessionSnapshot;
}

export type GetSessionResponse =
  | {
      unchanged: true;
      version: number;
      serverNowMs: number;
      effectiveNowMs: number;
      windowStatus: WindowStatus;
    }
  | {
      unchanged: false;
      snapshot: SessionSnapshot;
    };

export interface JoinSessionResponse {
  staffId: string;
  label: string;
  staffToken?: string;
  snapshot: SessionSnapshot;
}

export interface RequestAuth {
  controllerKey?: string | null;
  staffToken?: string | null;
}

export interface SnapshotResponse {
  snapshot: SessionSnapshot;
}

export interface SubmitEntryResponse {
  entry: QueueEntry;
  snapshot: SessionSnapshot;
  outsideWindow?: boolean;
  windowStatus?: WindowStatus;
}

export interface EditEntryResponse {
  entry: QueueEntry;
  snapshot: SessionSnapshot;
}

export interface ApiErrorPayload {
  error?: string;
  code?: string;
  windowStatus?: WindowStatus;
  details?: Record<string, unknown>;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly windowStatus?: WindowStatus;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    options?: {
      windowStatus?: WindowStatus;
      details?: Record<string, unknown>;
    },
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.windowStatus = options?.windowStatus;
    this.details = options?.details;
    Object.setPrototypeOf(this, ApiClientError.prototype);
  }
}

const DEFAULT_GET_TIMEOUT_MS = 4_000;
const DEFAULT_MUTATION_TIMEOUT_MS = 10_000;

async function requestJson<T>(
  url: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const method = (init?.method ?? "GET").toUpperCase();
  if (method === "GET") {
    headers.set("Pragma", "no-cache");
    headers.set("Cache-Control", "no-cache");
  }
  const timeoutMs =
    init?.timeoutMs ??
    (method === "GET" ? DEFAULT_GET_TIMEOUT_MS : DEFAULT_MUTATION_TIMEOUT_MS);

  const timeoutController = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, timeoutMs);

  const callerSignal = init?.signal;
  const onCallerAbort = () => timeoutController.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException("Aborted", "AbortError");
    }
    callerSignal.addEventListener("abort", onCallerAbort, { once: true });
  }

  let response: Response;
  let parsed: unknown = null;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      signal: timeoutController.signal,
      cache: "no-store",
    });
    // Keep the timeout active while reading the response body so stalled streams cannot hang.
    try {
      parsed = await response.json();
    } catch (jsonErr) {
      if (timedOut) {
        throw jsonErr;
      }
      parsed = null;
    }
  } catch (err) {
    if (timedOut) {
      throw new ApiClientError(
        408,
        "TIMEOUT",
        "Request timed out. Please check your connection.",
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    if (callerSignal) {
      callerSignal.removeEventListener("abort", onCallerAbort);
    }
  }

  if (!response.ok) {
    const payload =
      typeof parsed === "object" && parsed !== null
        ? (parsed as ApiErrorPayload)
        : {};
    throw new ApiClientError(
      response.status,
      typeof payload.code === "string" ? payload.code : "REQUEST_FAILED",
      typeof payload.error === "string"
        ? payload.error
        : `Request failed with status ${response.status}`,
      {
        windowStatus: payload.windowStatus,
        details: payload.details,
      },
    );
  }

  if (parsed === null) {
    throw new ApiClientError(
      response.status,
      "INVALID_RESPONSE",
      "Server returned an invalid JSON response",
    );
  }

  return parsed as T;
}

export function listSessions(
  signal?: AbortSignal,
): Promise<ListSessionsResponse> {
  return requestJson<ListSessionsResponse>("/api/sessions", {
    method: "GET",
    signal,
  });
}

export function createSession(options?: {
  roomName?: string;
}): Promise<CreateSessionResponse> {
  const body =
    options?.roomName !== undefined
      ? JSON.stringify({ roomName: options.roomName })
      : "{}";
  return requestJson<CreateSessionResponse>("/api/sessions", {
    method: "POST",
    body,
  });
}

export function updateRoomName(
  sessionId: string,
  controllerKey: string,
  roomName: string,
): Promise<SnapshotResponse> {
  const encodedId = encodeURIComponent(sessionId);
  return requestJson<SnapshotResponse>(`/api/sessions/${encodedId}`, {
    method: "PATCH",
    headers: {
      "x-controller-key": controllerKey,
    },
    body: JSON.stringify({ roomName }),
  });
}

export function getSession(
  sessionId: string,
  sinceVersion?: number,
  signal?: AbortSignal,
  auth?: RequestAuth,
): Promise<GetSessionResponse> {
  const encodedId = encodeURIComponent(sessionId);
  const query =
    sinceVersion !== undefined
      ? `?sinceVersion=${encodeURIComponent(String(sinceVersion))}`
      : "";
  const headers: Record<string, string> = {};
  if (auth?.controllerKey) {
    headers["x-controller-key"] = auth.controllerKey;
  } else if (auth?.staffToken) {
    headers["x-staff-token"] = auth.staffToken;
  }
  return requestJson<GetSessionResponse>(`/api/sessions/${encodedId}${query}`, {
    method: "GET",
    headers,
    signal,
  });
}

export function joinSession(
  sessionId: string,
  label: string,
  inviteCode?: string | null,
): Promise<JoinSessionResponse> {
  const encodedId = encodeURIComponent(sessionId);
  return requestJson<JoinSessionResponse>(`/api/sessions/${encodedId}/join`, {
    method: "POST",
    body: JSON.stringify({
      label,
      ...(inviteCode ? { inviteCode } : {}),
    }),
  });
}

export function renameStaffSession(
  sessionId: string,
  staffToken: string,
  label: string,
): Promise<{ staffId: string; label: string; snapshot: SessionSnapshot }> {
  const encodedId = encodeURIComponent(sessionId);
  return requestJson<{
    staffId: string;
    label: string;
    snapshot: SessionSnapshot;
  }>(`/api/sessions/${encodedId}/join`, {
    method: "PATCH",
    headers: {
      "x-staff-token": staffToken,
    },
    body: JSON.stringify({ label }),
  });
}

export function updateConfig(
  sessionId: string,
  controllerKey: string,
  config: ExamConfig,
  options?: { roomName?: string },
): Promise<SnapshotResponse> {
  const encodedId = encodeURIComponent(sessionId);
  const payload: ExamConfig & { roomName?: string } = {
    startTimeMs: config.startTimeMs,
    durationMinutes: config.durationMinutes,
    ...(config.firstBlockMinutes !== undefined
      ? { firstBlockMinutes: config.firstBlockMinutes }
      : {}),
    ...(config.lastBlockMinutes !== undefined
      ? { lastBlockMinutes: config.lastBlockMinutes }
      : {}),
    ...(config.clockOffsetMs !== undefined
      ? { clockOffsetMs: config.clockOffsetMs }
      : {}),
    ...(options?.roomName !== undefined ? { roomName: options.roomName } : {}),
  };

  return requestJson<SnapshotResponse>(`/api/sessions/${encodedId}/config`, {
    method: "PATCH",
    headers: {
      "x-controller-key": controllerKey,
    },
    body: JSON.stringify(payload),
  });
}

export function submitEntry(
  sessionId: string,
  input: SubmitStudentInput,
  controllerKeyOrAuth?: string | RequestAuth,
): Promise<SubmitEntryResponse> {
  const encodedId = encodeURIComponent(sessionId);
  const headers: Record<string, string> = {};
  if (typeof controllerKeyOrAuth === "string") {
    headers["x-controller-key"] = controllerKeyOrAuth;
  } else if (controllerKeyOrAuth?.controllerKey) {
    headers["x-controller-key"] = controllerKeyOrAuth.controllerKey;
  } else if (controllerKeyOrAuth?.staffToken) {
    headers["x-staff-token"] = controllerKeyOrAuth.staffToken;
  }

  return requestJson<SubmitEntryResponse>(
    `/api/sessions/${encodedId}/entries`,
    {
      method: "POST",
      headers,
      body: JSON.stringify(input),
    },
  );
}

export function editEntry(
  sessionId: string,
  auth: string | RequestAuth,
  entryId: string,
  patch: { studentNumber?: string; sex?: Sex },
): Promise<EditEntryResponse> {
  const encodedId = encodeURIComponent(sessionId);
  const encodedEntryId = encodeURIComponent(entryId);
  const headers: Record<string, string> = {};
  if (typeof auth === "string") {
    headers["x-controller-key"] = auth;
  } else if (auth.controllerKey) {
    headers["x-controller-key"] = auth.controllerKey;
  } else if (auth.staffToken) {
    headers["x-staff-token"] = auth.staffToken;
  }

  return requestJson<EditEntryResponse>(
    `/api/sessions/${encodedId}/entries/${encodedEntryId}`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify(patch),
    },
  );
}

export function applyEntryAction(
  sessionId: string,
  auth: string | RequestAuth,
  entryId: string,
  action: EntryAction,
  options?: { override?: boolean },
): Promise<SnapshotResponse> {
  const encodedId = encodeURIComponent(sessionId);
  const encodedEntryId = encodeURIComponent(entryId);
  const body =
    options?.override !== undefined
      ? { action, override: options.override }
      : { action };

  const headers: Record<string, string> = {};
  if (typeof auth === "string") {
    headers["x-controller-key"] = auth;
  } else if (auth.controllerKey) {
    headers["x-controller-key"] = auth.controllerKey;
  } else if (auth.staffToken) {
    headers["x-staff-token"] = auth.staffToken;
  }

  return requestJson<SnapshotResponse>(
    `/api/sessions/${encodedId}/entries/${encodedEntryId}/action`,
    {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    },
  );
}

export function postUndo(
  sessionId: string,
  auth: RequestAuth,
): Promise<SnapshotResponse> {
  const encodedId = encodeURIComponent(sessionId);
  const headers: Record<string, string> = {};
  if (auth.controllerKey) {
    headers["x-controller-key"] = auth.controllerKey;
  } else if (auth.staffToken) {
    headers["x-staff-token"] = auth.staffToken;
  }

  return requestJson<SnapshotResponse>(`/api/sessions/${encodedId}/undo`, {
    method: "POST",
    headers,
    body: "{}",
  });
}

export function reorderEntry(
  sessionId: string,
  controllerKey: string,
  input: ReorderInput,
): Promise<SnapshotResponse> {
  const encodedId = encodeURIComponent(sessionId);
  return requestJson<SnapshotResponse>(`/api/sessions/${encodedId}/reorder`, {
    method: "POST",
    headers: {
      "x-controller-key": controllerKey,
    },
    body: JSON.stringify(input),
  });
}

export function clearSession(
  sessionId: string,
  controllerKey: string,
  options?: { force?: boolean },
): Promise<SnapshotResponse> {
  const encodedId = encodeURIComponent(sessionId);
  return requestJson<SnapshotResponse>(`/api/sessions/${encodedId}/clear`, {
    method: "POST",
    headers: {
      "x-controller-key": controllerKey,
    },
    body: JSON.stringify(options?.force ? { force: true } : {}),
  });
}

export function rotateInvite(
  sessionId: string,
  controllerKey: string,
): Promise<SnapshotResponse> {
  const encodedId = encodeURIComponent(sessionId);
  return requestJson<SnapshotResponse>(
    `/api/sessions/${encodedId}/rotate-invite`,
    {
      method: "POST",
      headers: {
        "x-controller-key": controllerKey,
      },
      body: "{}",
    },
  );
}

export function acknowledgeAlert(
  sessionId: string,
  seq: number,
  auth: RequestAuth,
): Promise<SnapshotResponse> {
  const encodedId = encodeURIComponent(sessionId);
  const headers: Record<string, string> = {};
  if (auth.controllerKey) {
    headers["x-controller-key"] = auth.controllerKey;
  } else if (auth.staffToken) {
    headers["x-staff-token"] = auth.staffToken;
  }
  return requestJson<SnapshotResponse>(`/api/sessions/${encodedId}/ack`, {
    method: "POST",
    headers,
    body: JSON.stringify({ seq }),
  });
}

export async function downloadSessionExport(
  sessionId: string,
  auth: RequestAuth,
  options: { format: "xlsx" | "csv"; locale?: "en" | "th" },
): Promise<{ filename: string }> {
  const encodedId = encodeURIComponent(sessionId);
  const params = new URLSearchParams({
    format: options.format,
    ...(options.locale ? { locale: options.locale } : {}),
  });
  const headers: Record<string, string> = {};
  if (auth.controllerKey) {
    headers["x-controller-key"] = auth.controllerKey;
  } else if (auth.staffToken) {
    headers["x-staff-token"] = auth.staffToken;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15_000);

  let response: Response;
  try {
    response = await fetch(
      `/api/sessions/${encodedId}/export?${params.toString()}`,
      {
        method: "GET",
        headers,
        cache: "no-store",
        signal: controller.signal,
      },
    );
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(
        408,
        "TIMEOUT",
        "Export request timed out. Please try again.",
      );
    }
    throw err;
  }

  if (!response.ok) {
    let payload: ApiErrorPayload = {};
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      payload = {};
    } finally {
      clearTimeout(timeoutId);
    }
    throw new ApiClientError(
      response.status,
      typeof payload.code === "string" ? payload.code : "EXPORT_FAILED",
      typeof payload.error === "string"
        ? payload.error
        : `Export failed with status ${response.status}`,
    );
  }

  let blob: Blob;
  try {
    blob = await response.blob();
  } finally {
    clearTimeout(timeoutId);
  }

  const disposition = response.headers.get("content-disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/i);
  const fallbackExt = options.format === "xlsx" ? "xlsx" : "csv";
  const filename =
    match?.[1] ??
    `examq-${options.format === "xlsx" ? "bs06" : "log"}-${sessionId.toUpperCase()}.${fallbackExt}`;

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return { filename };
}

export function deleteSession(
  sessionId: string,
  controllerKeyOrOptions:
    | string
    | {
        controllerKey?: string | null;
        confirmRoomCode?: string | null;
        staffToken?: string | null;
      },
): Promise<{ ok: true }> {
  const encodedId = encodeURIComponent(sessionId);
  const headers: Record<string, string> = {};
  if (typeof controllerKeyOrOptions === "string") {
    headers["x-controller-key"] = controllerKeyOrOptions;
  } else {
    if (controllerKeyOrOptions.controllerKey) {
      headers["x-controller-key"] = controllerKeyOrOptions.controllerKey;
    }
    if (controllerKeyOrOptions.confirmRoomCode) {
      headers["x-confirm-room-code"] = controllerKeyOrOptions.confirmRoomCode;
    }
    if (controllerKeyOrOptions.staffToken) {
      headers["x-staff-token"] = controllerKeyOrOptions.staffToken;
    }
  }
  return requestJson<{ ok: true }>(`/api/sessions/${encodedId}`, {
    method: "DELETE",
    headers,
  });
}
