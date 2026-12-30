import { Redis } from "@upstash/redis";
import type { ExamSession } from "@/lib/domain";
import { classifyErrorCategory, recordOpsEvent } from "@/lib/observability";
import {
  assertValidSessionId,
  parseStoredSession,
  StorageError,
  type MutateResult,
  type SessionMutator,
  type SessionStore,
} from "./types";

export const SESSION_TTL_SECONDS = 259_200; // 72 hours sliding TTL
const DEFAULT_MAX_RETRIES = 24;
const MAX_LISTED_SESSIONS = 50;
const ROOM_CODE_6_RE = /^[a-z0-9]{6}$/i;

function resolveDefaultKeyPrefix(): string {
  const explicit = process.env.EXAMQ_REDIS_PREFIX?.trim();
  if (explicit) {
    return explicit.endsWith(":") ? explicit : `${explicit}:`;
  }
  const env = process.env.VERCEL_ENV?.trim();
  return env ? `examq:${env}:session:` : "examq:session:";
}

const CAS_LUA_SCRIPT = `
local current = redis.call("GET", KEYS[1])
if not current then
  return -1
end
local ok, decoded = pcall(cjson.decode, current)
if not ok or type(decoded) ~= "table" then
  return -2
end
if tonumber(decoded["version"]) ~= tonumber(ARGV[1]) then
  return 0
end
redis.call("SET", KEYS[1], ARGV[2], "EX", tonumber(ARGV[3]))
return 1
`.trim();

export interface RedisLike {
  get<TData = unknown>(key: string): Promise<TData | null>;
  set<TData = unknown>(
    key: string,
    value: TData,
    opts?: { ex: number } | { ex: number; nx: true },
  ): Promise<"OK" | TData | null>;
  eval<TArgs extends unknown[], TData = unknown>(
    script: string,
    keys: string[],
    args: TArgs,
  ): Promise<TData>;
  del?(...keys: string[]): Promise<number>;
  zadd?(key: string, ...args: unknown[]): Promise<unknown>;
  zrange?(
    key: string,
    min: number,
    max: number,
    opts?: { rev?: boolean },
  ): Promise<unknown[]>;
  zrem?(key: string, ...members: string[]): Promise<unknown>;
  expire?(key: string, seconds: number): Promise<unknown>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveEnvRedisCredentials(): { url: string; token: string } {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim() || "";
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || "";
  if (upstashUrl && upstashToken) {
    return { url: upstashUrl, token: upstashToken };
  }

  const kvUrl = process.env.KV_REST_API_URL?.trim() || "";
  const kvToken = process.env.KV_REST_API_TOKEN?.trim() || "";
  if (kvUrl && kvToken) {
    return { url: kvUrl, token: kvToken };
  }

  throw new StorageError(
    "STORAGE_MISCONFIGURED",
    "Redis backend requires UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN or KV_REST_API_URL + KV_REST_API_TOKEN",
  );
}

export class UpstashRedisSessionStore implements SessionStore {
  public readonly backendName = "upstash-redis" as const;
  private readonly redis: RedisLike;
  private readonly keyPrefix: string;
  private readonly maxRetries: number;

  constructor(options?: {
    redis?: RedisLike;
    keyPrefix?: string;
    maxRetries?: number;
  }) {
    if (options?.redis) {
      this.redis = options.redis;
    } else {
      const { url, token } = resolveEnvRedisCredentials();
      this.redis = new Redis({ url, token });
    }
    this.keyPrefix = options?.keyPrefix ?? resolveDefaultKeyPrefix();
    this.maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;
  }

  async ping(): Promise<void> {
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      await Promise.race([
        this.redis.get(`${this.keyPrefix}__healthcheck__`),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Redis ping timed out")),
            2_000,
          );
        }),
      ]);
      recordOpsEvent({
        event: "storage.op",
        domain: "storage",
        op: "storage.ping",
        outcome: "ok",
        storage: "upstash-redis",
        durationMs: Date.now() - startedAt,
      });
    } catch (err) {
      recordOpsEvent({
        event: "storage.op",
        domain: "storage",
        op: "storage.ping",
        outcome: "error",
        storage: "upstash-redis",
        errorCategory: "STORAGE_UNAVAILABLE",
        durationMs: Date.now() - startedAt,
      });
      throw err;
    } finally {
      if (timer !== null) {
        clearTimeout(timer);
      }
    }
  }

  private keyFor(sessionId: string): string {
    const id = assertValidSessionId(sessionId);
    return `${this.keyPrefix}${id}`;
  }

  private get activeRoomsIndexKey(): string {
    return `${this.keyPrefix}__active_rooms__`;
  }

  async create(session: ExamSession): Promise<ExamSession> {
    const key = this.keyFor(session.id);
    const payload = JSON.stringify(session);
    const res = await this.redis.set(key, payload, {
      ex: SESSION_TTL_SECONDS,
      nx: true,
    });
    if (res !== "OK") {
      throw new StorageError(
        "ALREADY_EXISTS",
        `Session '${session.id}' already exists`,
      );
    }
    if (typeof this.redis.zadd === "function") {
      await this.redis
        .zadd(this.activeRoomsIndexKey, {
          score: session.createdAt,
          member: session.id,
        })
        .catch(() => undefined);
      if (typeof this.redis.expire === "function") {
        await this.redis
          .expire(this.activeRoomsIndexKey, SESSION_TTL_SECONDS)
          .catch(() => undefined);
      }
    }
    return parseStoredSession(payload);
  }

  private async getExact(sessionId: string): Promise<ExamSession | null> {
    const key = this.keyFor(sessionId);
    const raw = await this.redis.get<ExamSession | string>(key);
    if (raw === null || raw === undefined) {
      return null;
    }
    return parseStoredSession(raw);
  }

  async get(sessionId: string): Promise<ExamSession | null> {
    const exact = await this.getExact(sessionId);
    if (exact) {
      return exact;
    }
    if (ROOM_CODE_6_RE.test(sessionId)) {
      const upper = sessionId.toUpperCase();
      if (upper !== sessionId) {
        return this.getExact(upper);
      }
    }
    return null;
  }

  async list(): Promise<ExamSession[]> {
    const startedAt = Date.now();
    if (typeof this.redis.zrange !== "function") {
      return [];
    }
    try {
      const rawIds = await this.redis.zrange(
        this.activeRoomsIndexKey,
        0,
        MAX_LISTED_SESSIONS - 1,
        { rev: true },
      );
      const ids = Array.isArray(rawIds)
        ? rawIds.filter((item): item is string => typeof item === "string")
        : [];
      if (ids.length === 0) {
        recordOpsEvent({
          event: "storage.op",
          domain: "storage",
          op: "storage.list",
          outcome: "ok",
          storage: "upstash-redis",
          durationMs: Date.now() - startedAt,
        });
        return [];
      }
      const staleIds: string[] = [];
      const fetched = await Promise.all(
        ids.map(async (id) => {
          try {
            const session = await this.getExact(id);
            if (!session) {
              staleIds.push(id);
              return null;
            }
            return session;
          } catch {
            staleIds.push(id);
            return null;
          }
        }),
      );
      if (staleIds.length > 0 && typeof this.redis.zrem === "function") {
        void this.redis
          .zrem(this.activeRoomsIndexKey, ...staleIds)
          .catch(() => undefined);
      }
      const sessions = fetched
        .filter((item): item is ExamSession => item !== null)
        .sort((a, b) => b.createdAt - a.createdAt);
      recordOpsEvent({
        event: "storage.op",
        domain: "storage",
        op: "storage.list",
        outcome: "ok",
        storage: "upstash-redis",
        durationMs: Date.now() - startedAt,
      });
      return sessions;
    } catch (err) {
      recordOpsEvent({
        event: "storage.op",
        domain: "storage",
        op: "storage.list",
        outcome: "error",
        storage: "upstash-redis",
        errorCategory: "STORAGE_UNAVAILABLE",
        durationMs: Date.now() - startedAt,
      });
      throw err;
    }
  }

  async mutate<T>(
    sessionId: string,
    mutator: SessionMutator<T>,
  ): Promise<MutateResult<T>> {
    const startedAt = Date.now();
    let resolvedId = sessionId;
    let key = this.keyFor(resolvedId);

    for (let attempt = 0; attempt < this.maxRetries; attempt += 1) {
      let current = await this.getExact(resolvedId);
      if (!current && attempt === 0 && ROOM_CODE_6_RE.test(resolvedId)) {
        const upper = resolvedId.toUpperCase();
        if (upper !== resolvedId) {
          const upperMatch = await this.getExact(upper);
          if (upperMatch) {
            resolvedId = upper;
            key = this.keyFor(resolvedId);
            current = upperMatch;
          }
        }
      }
      if (!current) {
        throw new StorageError("NOT_FOUND", `Session '${sessionId}' not found`);
      }

      const { session: nextSession, result } = mutator(current);
      if (nextSession === current) {
        recordOpsEvent({
          event: "storage.op",
          domain: "storage",
          op: "storage.mutate",
          outcome: "unchanged",
          storage: "upstash-redis",
          retries: attempt,
          durationMs: Date.now() - startedAt,
        });
        return { session: current, result };
      }
      if (nextSession.version !== current.version + 1) {
        const err = new StorageError(
          "CORRUPT_DATA",
          "Session mutations must advance the version by exactly one",
        );
        recordOpsEvent({
          event: "storage.op",
          domain: "storage",
          op: "storage.mutate",
          outcome: "error",
          storage: "upstash-redis",
          retries: attempt,
          errorCategory: classifyErrorCategory(err),
          durationMs: Date.now() - startedAt,
        });
        throw err;
      }
      const status = await this.redis.eval<[number, string, number], number>(
        CAS_LUA_SCRIPT,
        [key],
        [
          current.version,
          JSON.stringify(nextSession),
          SESSION_TTL_SECONDS,
        ],
      );

      if (status === 1) {
        recordOpsEvent({
          event: "storage.op",
          domain: "storage",
          op: "storage.mutate",
          outcome: "ok",
          storage: "upstash-redis",
          retries: attempt,
          durationMs: Date.now() - startedAt,
        });
        return { session: nextSession, result };
      }
      if (status === -1) {
        throw new StorageError("NOT_FOUND", `Session '${sessionId}' not found`);
      }
      if (status === -2) {
        const err = new StorageError(
          "CORRUPT_DATA",
          `Stored session '${sessionId}' is corrupt`,
        );
        recordOpsEvent({
          event: "storage.op",
          domain: "storage",
          op: "storage.mutate",
          outcome: "error",
          storage: "upstash-redis",
          retries: attempt,
          errorCategory: "STORAGE_CORRUPT",
          durationMs: Date.now() - startedAt,
        });
        throw err;
      }
      if (status !== 0) {
        const err = new StorageError(
          "CORRUPT_DATA",
          `Unexpected CAS result code '${String(status)}' for session '${sessionId}'`,
        );
        recordOpsEvent({
          event: "storage.op",
          domain: "storage",
          op: "storage.mutate",
          outcome: "error",
          storage: "upstash-redis",
          retries: attempt,
          errorCategory: "STORAGE_CORRUPT",
          durationMs: Date.now() - startedAt,
        });
        throw err;
      }

      if (attempt + 1 < this.maxRetries) {
        const capMs = Math.min(150, Math.round(8 * Math.pow(1.4, attempt)));
        const delayMs = 2 + Math.floor(Math.random() * capMs);
        await sleep(delayMs);
      }
    }

    recordOpsEvent({
      event: "storage.op",
      domain: "storage",
      op: "storage.mutate",
      outcome: "error",
      storage: "upstash-redis",
      retries: this.maxRetries,
      errorCategory: "STORAGE_CONFLICT",
      durationMs: Date.now() - startedAt,
    });
    throw new StorageError(
      "CONFLICT",
      `Concurrent update conflict on session '${sessionId}' after ${this.maxRetries} attempts`,
    );
  }

  async delete(sessionId: string): Promise<boolean> {
    const resolved = (await this.get(sessionId))?.id ?? sessionId;
    const key = this.keyFor(resolved);
    if (typeof this.redis.zrem === "function") {
      await this.redis
        .zrem(this.activeRoomsIndexKey, resolved)
        .catch(() => undefined);
    }
    if (typeof this.redis.del === "function") {
      const removed = await this.redis.del(key);
      return removed > 0;
    }
    return false;
  }
}
