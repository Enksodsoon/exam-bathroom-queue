import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { ExamSession } from "@/lib/domain";
import { recordOpsEvent } from "@/lib/observability";
import {
  assertValidSessionId,
  parseStoredSession,
  StorageError,
  type MutateResult,
  type SessionMutator,
  type SessionStore,
} from "./types";

const SESSION_LOCKS_SYMBOL = Symbol.for("examq.fileSessionLocks");

function getSessionLocksMap(): Map<string, Promise<void>> {
  const globalStore = globalThis as unknown as Record<
    symbol,
    Map<string, Promise<void>> | undefined
  >;
  let locks = globalStore[SESSION_LOCKS_SYMBOL];
  if (!locks) {
    locks = new Map<string, Promise<void>>();
    globalStore[SESSION_LOCKS_SYMBOL] = locks;
  }
  return locks;
}

const sessionLocks = getSessionLocksMap();
const RETRYABLE_FS_CODES = new Set(["EPERM", "EBUSY", "EACCES"]);
const MAX_RENAME_ATTEMPTS = 6;
export const FILE_SESSION_TTL_MS = 259_200_000; // 72 hours sliding TTL
const MAX_LISTED_SESSIONS = 50;
const ROOM_CODE_6_RE = /^[a-z0-9]{6}$/i;

function isNodeErrorWithCode(err: unknown, codes: Set<string>): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code?: unknown }).code === "string" &&
    codes.has((err as { code: string }).code)
  );
}

function isNodeErrorCode(err: unknown, code: string): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === code
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function renameWithRetry(src: string, dest: string): Promise<void> {
  for (let attempt = 0; attempt < MAX_RENAME_ATTEMPTS; attempt += 1) {
    try {
      await fs.rename(src, dest);
      return;
    } catch (err) {
      if (
        attempt + 1 < MAX_RENAME_ATTEMPTS &&
        isNodeErrorWithCode(err, RETRYABLE_FS_CODES)
      ) {
        await sleep(5 * (attempt + 1));
        continue;
      }
      throw err;
    }
  }
}

export function resolveFileStoreDataDir(dataDir?: string): string {
  const configured =
    dataDir?.trim() ||
    process.env.EXAMQ_DATA_DIR?.trim() ||
    path.join(process.cwd(), ".data", "sessions");
  return path.resolve(/*turbopackIgnore: true*/ configured);
}

export class FileSessionStore implements SessionStore {
  public readonly backendName = "file" as const;
  private readonly dataDir: string;

  constructor(dataDir?: string) {
    this.dataDir = resolveFileStoreDataDir(dataDir);
  }

  async ping(): Promise<void> {
    // Process-local file store is always ready when dataDir is resolved
  }

  private sessionPath(sessionId: string): string {
    const id = assertValidSessionId(sessionId);
    const resolved = path.resolve(this.dataDir, `${id}.json`);
    const prefix = this.dataDir.endsWith(path.sep)
      ? this.dataDir
      : `${this.dataDir}${path.sep}`;
    if (!resolved.startsWith(prefix)) {
      throw new StorageError(
        "INVALID_SESSION_ID",
        "Session ID resolves outside storage directory",
      );
    }
    return resolved;
  }

  private async withSessionLock<T>(
    sessionId: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    const id = assertValidSessionId(sessionId);
    const lockKey = `${this.dataDir}\0${id}`;
    const prev = sessionLocks.get(lockKey) ?? Promise.resolve();

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = prev.then(() => gate);
    sessionLocks.set(lockKey, tail);

    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (sessionLocks.get(lockKey) === tail) {
        sessionLocks.delete(lockKey);
      }
    }
  }

  private async writeAtomic(
    targetPath: string,
    sessionId: string,
    session: ExamSession,
  ): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
    const tmpPath = path.join(
      this.dataDir,
      `.${sessionId}.${crypto.randomUUID()}.tmp`,
    );
    try {
      await fs.writeFile(tmpPath, JSON.stringify(session), "utf8");
      await renameWithRetry(tmpPath, targetPath);
    } finally {
      await fs.rm(tmpPath, { force: true }).catch(() => undefined);
    }
  }

  async create(session: ExamSession): Promise<ExamSession> {
    const targetPath = this.sessionPath(session.id);

    return this.withSessionLock(session.id, async () => {
      await fs.mkdir(this.dataDir, { recursive: true });
      await this.pruneExpiredFiles().catch(() => undefined);

      try {
        await fs.access(targetPath);
        throw new StorageError(
          "ALREADY_EXISTS",
          `Session '${session.id}' already exists`,
        );
      } catch (err) {
        if (err instanceof StorageError) {
          throw err;
        }
        if (!isNodeErrorCode(err, "ENOENT")) {
          throw err;
        }
      }

      const payload = JSON.stringify(session);
      const tmpPath = path.join(
        this.dataDir,
        `.${session.id}.${crypto.randomUUID()}.tmp`,
      );
      try {
        await fs.writeFile(tmpPath, payload, "utf8");
        try {
          await fs.link(tmpPath, targetPath);
        } catch (linkErr) {
          if (isNodeErrorCode(linkErr, "EEXIST")) {
            throw new StorageError(
              "ALREADY_EXISTS",
              `Session '${session.id}' already exists`,
            );
          }
          if (
            isNodeErrorCode(linkErr, "ENOTSUP") ||
            isNodeErrorCode(linkErr, "EXDEV")
          ) {
            await renameWithRetry(tmpPath, targetPath);
          } else {
            throw linkErr;
          }
        }
      } finally {
        await fs.rm(tmpPath, { force: true }).catch(() => undefined);
      }

      return parseStoredSession(payload);
    });
  }

  private async isExpired(filePath: string): Promise<boolean> {
    try {
      const stat = await fs.stat(filePath);
      return Date.now() - stat.mtimeMs > FILE_SESSION_TTL_MS;
    } catch {
      return false;
    }
  }

  private async pruneExpiredFiles(): Promise<void> {
    const entries = await fs.readdir(this.dataDir);
    const now = Date.now();
    await Promise.all(
      entries
        .filter((name) => name.endsWith(".json"))
        .map(async (name) => {
          const fullPath = path.join(this.dataDir, name);
          try {
            const stat = await fs.stat(fullPath);
            if (now - stat.mtimeMs > FILE_SESSION_TTL_MS) {
              await fs.rm(fullPath, { force: true });
            }
          } catch {
            // Ignore race conditions
          }
        }),
    );
  }

  private async readSingleSession(sessionId: string): Promise<ExamSession | null> {
    const targetPath = this.sessionPath(sessionId);

    return this.withSessionLock(sessionId, async () => {
      try {
        if (await this.isExpired(targetPath)) {
          await fs.rm(targetPath, { force: true }).catch(() => undefined);
          return null;
        }
        const raw = await fs.readFile(targetPath, "utf8");
        return parseStoredSession(raw);
      } catch (err) {
        if (isNodeErrorCode(err, "ENOENT")) {
          return null;
        }
        throw err;
      }
    });
  }

  async get(sessionId: string): Promise<ExamSession | null> {
    const exact = await this.readSingleSession(sessionId);
    if (exact) {
      return exact;
    }
    if (ROOM_CODE_6_RE.test(sessionId)) {
      const upper = sessionId.toUpperCase();
      if (upper !== sessionId) {
        return this.readSingleSession(upper);
      }
    }
    return null;
  }

  async list(): Promise<ExamSession[]> {
    const startedAt = Date.now();
    try {
      await fs.mkdir(this.dataDir, { recursive: true });
      await this.pruneExpiredFiles().catch(() => undefined);
      const entries = await fs.readdir(this.dataDir);
      const sessionFiles = entries.filter(
        (name) => name.endsWith(".json") && !name.startsWith("."),
      );
      const loaded = await Promise.all(
        sessionFiles.map(async (name) => {
          const id = name.slice(0, -5);
          try {
            return await this.readSingleSession(id);
          } catch {
            return null;
          }
        }),
      );
      const sessions = loaded
        .filter((item): item is ExamSession => item !== null)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, MAX_LISTED_SESSIONS);
      recordOpsEvent({
        event: "storage.op",
        domain: "storage",
        op: "storage.list",
        outcome: "ok",
        storage: "file",
        durationMs: Date.now() - startedAt,
      });
      return sessions;
    } catch (err) {
      if (isNodeErrorCode(err, "ENOENT")) {
        return [];
      }
      recordOpsEvent({
        event: "storage.op",
        domain: "storage",
        op: "storage.list",
        outcome: "error",
        storage: "file",
        errorCategory: "STORAGE_UNAVAILABLE",
        durationMs: Date.now() - startedAt,
      });
      throw err;
    }
  }

  private async resolveExistingSessionId(sessionId: string): Promise<string> {
    const targetPath = this.sessionPath(sessionId);
    try {
      await fs.access(targetPath);
      return sessionId;
    } catch {
      if (ROOM_CODE_6_RE.test(sessionId)) {
        const upper = sessionId.toUpperCase();
        if (upper !== sessionId) {
          try {
            await fs.access(this.sessionPath(upper));
            return upper;
          } catch {
            // Fall through to original sessionId
          }
        }
      }
      return sessionId;
    }
  }

  async mutate<T>(
    sessionId: string,
    mutator: SessionMutator<T>,
  ): Promise<MutateResult<T>> {
    const startedAt = Date.now();
    const resolvedId = await this.resolveExistingSessionId(sessionId);
    const targetPath = this.sessionPath(resolvedId);

    return this.withSessionLock(resolvedId, async () => {
      if (await this.isExpired(targetPath)) {
        await fs.rm(targetPath, { force: true }).catch(() => undefined);
        throw new StorageError(
          "NOT_FOUND",
          `Session '${sessionId}' not found`,
        );
      }
      let raw: string;
      try {
        raw = await fs.readFile(targetPath, "utf8");
      } catch (err) {
        if (isNodeErrorCode(err, "ENOENT")) {
          throw new StorageError(
            "NOT_FOUND",
            `Session '${sessionId}' not found`,
          );
        }
        recordOpsEvent({
          event: "storage.op",
          domain: "storage",
          op: "storage.mutate",
          outcome: "error",
          storage: "file",
          errorCategory: "STORAGE_UNAVAILABLE",
          durationMs: Date.now() - startedAt,
        });
        throw err;
      }

      const current = parseStoredSession(raw);
      const { session: nextSession, result } = mutator(current);
      if (nextSession === current) {
        recordOpsEvent({
          event: "storage.op",
          domain: "storage",
          op: "storage.mutate",
          outcome: "unchanged",
          storage: "file",
          durationMs: Date.now() - startedAt,
        });
        return { session: current, result };
      }
      if (nextSession.version !== current.version + 1) {
        recordOpsEvent({
          event: "storage.op",
          domain: "storage",
          op: "storage.mutate",
          outcome: "error",
          storage: "file",
          errorCategory: "STORAGE_CORRUPT",
          durationMs: Date.now() - startedAt,
        });
        throw new StorageError(
          "CORRUPT_DATA",
          "Session mutations must advance the version by exactly one",
        );
      }
      await this.writeAtomic(targetPath, current.id, nextSession);
      recordOpsEvent({
        event: "storage.op",
        domain: "storage",
        op: "storage.mutate",
        outcome: "ok",
        storage: "file",
        durationMs: Date.now() - startedAt,
      });
      return { session: nextSession, result };
    });
  }

  async delete(sessionId: string): Promise<boolean> {
    const resolvedId = await this.resolveExistingSessionId(sessionId);
    const targetPath = this.sessionPath(resolvedId);
    return this.withSessionLock(resolvedId, async () => {
      try {
        await fs.stat(targetPath);
        await fs.rm(targetPath, { force: true });
        return true;
      } catch (err) {
        if (isNodeErrorCode(err, "ENOENT")) {
          return false;
        }
        throw err;
      }
    });
  }
}
