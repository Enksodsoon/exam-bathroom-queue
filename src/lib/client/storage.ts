"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";

export interface StoredStaffIdentity {
  staffId: string;
  label: string;
  staffToken?: string;
}

export interface RecentSessionRecord {
  sessionId: string;
  role: "controller" | "staff";
  label?: string;
  roomName?: string;
  updatedAt: number;
}

const STORAGE_EVENT_NAME = "examq-storage-change";
const RECENT_SESSIONS_KEY = "examq_recent_sessions_v1";
const PROCTOR_NAME_KEY = "examq_proctor_name_v1";
const MAX_RECENT_SESSIONS = 8;
const COOKIE_MAX_AGE_SECONDS = 2_592_000; // 30 days
const IDB_NAME = "examq_persist_v1";
const IDB_STORE = "kv";
const EMPTY_RECENT_SESSIONS: RecentSessionRecord[] = [];
let cachedRecentRaw: string | null | undefined;
let cachedRecentParsed: RecentSessionRecord[] = EMPTY_RECENT_SESSIONS;

// In-memory mirror so restored IndexedDB values are immediately readable synchronously.
const memoryCache = new Map<string, string>();
let idbHydrationStarted = false;

export function getControllerKeyStorageKey(sessionId: string): string {
  return `examq_controller_key_${sessionId}`;
}

export function getStaffStorageKey(sessionId: string): string {
  return `examq_staff_${sessionId}`;
}

function cookieNameForKey(key: string): string {
  if (key === PROCTOR_NAME_KEY) return "eq_pname";
  if (key.startsWith("examq_controller_key_")) {
    const id = key.slice("examq_controller_key_".length).replace(/[^A-Za-z0-9_-]/g, "");
    return `eq_k_${id}`;
  }
  if (key.startsWith("examq_staff_")) {
    const id = key.slice("examq_staff_".length).replace(/[^A-Za-z0-9_-]/g, "");
    return `eq_s_${id}`;
  }
  return "";
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined" || !name) {
    return null;
  }
  try {
    const prefix = `${name}=`;
    const parts = document.cookie ? document.cookie.split(";") : [];
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
  } catch {
    // Ignore cookie read errors
  }
  return null;
}

function writeCookie(name: string, value: string): boolean {
  if (typeof document === "undefined" || !name) {
    return false;
  }
  try {
    const encoded = encodeURIComponent(value);
    if (encoded.length > 3_500) {
      return false;
    }
    const isSecure =
      typeof window !== "undefined" && window.location.protocol === "https:";
    document.cookie = `${name}=${encoded}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${isSecure ? "; Secure" : ""}`;
    return true;
  } catch {
    return false;
  }
}

function deleteCookie(name: string): void {
  if (typeof document === "undefined" || !name) {
    return;
  }
  try {
    const isSecure =
      typeof window !== "undefined" && window.location.protocol === "https:";
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${isSecure ? "; Secure" : ""}`;
  } catch {
    // Ignore cookie delete errors
  }
}

function openPersistDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeIdbItem(key: string, value: string): void {
  void openPersistDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
    }
  });
}

function removeIdbItem(key: string): void {
  void openPersistDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      db.close();
    }
  });
}

function hydrateFromIdbOnce(): void {
  if (idbHydrationStarted || typeof window === "undefined") {
    return;
  }
  idbHydrationStarted = true;
  void openPersistDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.openCursor();
      let restoredAny = false;
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const key = String(cursor.key);
          const value = typeof cursor.value === "string" ? cursor.value : null;
          if (value !== null) {
            let hasLocal = false;
            try {
              hasLocal = window.localStorage.getItem(key) !== null;
            } catch {
              hasLocal = false;
            }
            if (!hasLocal && !memoryCache.has(key)) {
              memoryCache.set(key, value);
              try {
                window.localStorage.setItem(key, value);
              } catch {
                // Ignore
              }
              const cookieName = cookieNameForKey(key);
              if (cookieName) {
                writeCookie(cookieName, value);
              }
              restoredAny = true;
            }
          }
          cursor.continue();
        } else {
          db.close();
          if (restoredAny) {
            notifyStorageChange();
          }
        }
      };
      req.onerror = () => db.close();
    } catch {
      db.close();
    }
  });
}

function notifyStorageChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_EVENT_NAME));
  }
}

function subscribeToStorage(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  hydrateFromIdbOnce();
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT_NAME, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT_NAME, callback);
  };
}

function readPersistentItem(key: string): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const fromSession = window.sessionStorage.getItem(key);
    if (fromSession !== null) {
      return fromSession;
    }
  } catch {
    // Ignore sessionStorage errors
  }
  try {
    const fromLocal = window.localStorage.getItem(key);
    if (fromLocal !== null) {
      return fromLocal;
    }
  } catch {
    // Ignore localStorage errors
  }
  const cookieName = cookieNameForKey(key);
  if (cookieName) {
    const fromCookie = readCookie(cookieName);
    if (fromCookie !== null) {
      memoryCache.set(key, fromCookie);
      try {
        window.localStorage.setItem(key, fromCookie);
      } catch {
        // Ignore
      }
      return fromCookie;
    }
  }
  return memoryCache.get(key) ?? null;
}

function writePersistentItem(key: string, value: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  memoryCache.set(key, value);
  let wroteAny = false;
  try {
    window.sessionStorage.setItem(key, value);
    wroteAny = true;
  } catch {
    // Ignore sessionStorage errors
  }
  try {
    window.localStorage.setItem(key, value);
    wroteAny = true;
  } catch {
    // Ignore localStorage errors
  }
  const cookieName = cookieNameForKey(key);
  if (cookieName && writeCookie(cookieName, value)) {
    wroteAny = true;
  }
  writeIdbItem(key, value);
  if (wroteAny) {
    notifyStorageChange();
  }
  return wroteAny;
}

function removePersistentItem(key: string): void {
  if (typeof window === "undefined") {
    return;
  }
  memoryCache.delete(key);
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore sessionStorage errors
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore localStorage errors
  }
  const cookieName = cookieNameForKey(key);
  if (cookieName) {
    deleteCookie(cookieName);
  }
  removeIdbItem(key);
  notifyStorageChange();
}

export function getRememberedProctorName(): string | null {
  const raw = readPersistentItem(PROCTOR_NAME_KEY);
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function saveRememberedProctorName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return false;
  return writePersistentItem(PROCTOR_NAME_KEY, trimmed);
}

export function clearRememberedProctorName(): void {
  removePersistentItem(PROCTOR_NAME_KEY);
}

export function useRememberedProctorName(): string | null {
  useEffect(() => {
    hydrateFromIdbOnce();
  }, []);
  return useSyncExternalStore(
    subscribeToStorage,
    getRememberedProctorName,
    () => null,
  );
}

export function saveControllerKey(
  sessionId: string,
  controllerKey: string,
): boolean {
  const ok = writePersistentItem(
    getControllerKeyStorageKey(sessionId),
    controllerKey,
  );
  if (ok) {
    saveRecentSession({
      sessionId,
      role: "controller",
      updatedAt: Date.now(),
    });
  }
  return ok;
}

export function clearControllerKey(sessionId: string): void {
  removePersistentItem(getControllerKeyStorageKey(sessionId));
}

export function saveStaffIdentity(
  sessionId: string,
  identity: StoredStaffIdentity,
): boolean {
  const ok = writePersistentItem(
    getStaffStorageKey(sessionId),
    JSON.stringify(identity),
  );
  if (identity.label.trim().length > 0) {
    saveRememberedProctorName(identity.label);
  }
  if (ok) {
    saveRecentSession({
      sessionId,
      role: "staff",
      label: identity.label,
      updatedAt: Date.now(),
    });
  }
  return ok;
}

export function clearStaffIdentity(sessionId: string): void {
  removePersistentItem(getStaffStorageKey(sessionId));
}

function readRecentSessionsSnapshot(): RecentSessionRecord[] {
  if (typeof window === "undefined") {
    return EMPTY_RECENT_SESSIONS;
  }
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(RECENT_SESSIONS_KEY);
  } catch {
    raw = memoryCache.get(RECENT_SESSIONS_KEY) ?? null;
  }
  if (raw === cachedRecentRaw) {
    return cachedRecentParsed;
  }
  cachedRecentRaw = raw;
  if (!raw) {
    cachedRecentParsed = EMPTY_RECENT_SESSIONS;
    return EMPTY_RECENT_SESSIONS;
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      cachedRecentParsed = EMPTY_RECENT_SESSIONS;
      return EMPTY_RECENT_SESSIONS;
    }
    const valid = parsed.filter(
      (item): item is RecentSessionRecord =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as RecentSessionRecord).sessionId === "string" &&
        ((item as RecentSessionRecord).role === "controller" ||
          (item as RecentSessionRecord).role === "staff") &&
        typeof (item as RecentSessionRecord).updatedAt === "number",
    );
    cachedRecentParsed = valid;
    return valid;
  } catch {
    cachedRecentParsed = EMPTY_RECENT_SESSIONS;
    return EMPTY_RECENT_SESSIONS;
  }
}

export function saveRecentSession(record: RecentSessionRecord): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const existing = readRecentSessionsSnapshot().filter(
      (item) =>
        !(item.sessionId === record.sessionId && item.role === record.role),
    );
    const next = [record, ...existing].slice(0, MAX_RECENT_SESSIONS);
    const serialized = JSON.stringify(next);
    memoryCache.set(RECENT_SESSIONS_KEY, serialized);
    window.localStorage.setItem(RECENT_SESSIONS_KEY, serialized);
    writeIdbItem(RECENT_SESSIONS_KEY, serialized);
    cachedRecentRaw = serialized;
    cachedRecentParsed = next;
    notifyStorageChange();
  } catch {
    // Ignore storage errors
  }
}

export function removeRecentSession(sessionId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    const existing = readRecentSessionsSnapshot();
    const next = existing.filter((item) => item.sessionId !== sessionId);
    if (next.length === existing.length) {
      return;
    }
    const serialized = JSON.stringify(next);
    memoryCache.set(RECENT_SESSIONS_KEY, serialized);
    window.localStorage.setItem(RECENT_SESSIONS_KEY, serialized);
    writeIdbItem(RECENT_SESSIONS_KEY, serialized);
    cachedRecentRaw = serialized;
    cachedRecentParsed = next;
    notifyStorageChange();
  } catch {
    // Ignore storage errors
  }
}

export function useRecentSessions(): RecentSessionRecord[] {
  useEffect(() => {
    hydrateFromIdbOnce();
  }, []);
  return useSyncExternalStore(
    subscribeToStorage,
    readRecentSessionsSnapshot,
    () => EMPTY_RECENT_SESSIONS,
  );
}

export function useStoredControllerKey(sessionId: string): string | null {
  const storageKey = getControllerKeyStorageKey(sessionId);
  useEffect(() => {
    hydrateFromIdbOnce();
  }, []);
  return useSyncExternalStore(
    subscribeToStorage,
    () => readPersistentItem(storageKey),
    () => null,
  );
}

export function useStoredStaffIdentity(
  sessionId: string,
): StoredStaffIdentity | null {
  const storageKey = getStaffStorageKey(sessionId);
  useEffect(() => {
    hydrateFromIdbOnce();
  }, []);
  const raw = useSyncExternalStore(
    subscribeToStorage,
    () => readPersistentItem(storageKey),
    () => null,
  );

  return useMemo(() => {
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        typeof (parsed as StoredStaffIdentity).staffId === "string" &&
        typeof (parsed as StoredStaffIdentity).label === "string"
      ) {
        return {
          staffId: (parsed as StoredStaffIdentity).staffId,
          label: (parsed as StoredStaffIdentity).label,
          ...(typeof (parsed as StoredStaffIdentity).staffToken === "string"
            ? { staffToken: (parsed as StoredStaffIdentity).staffToken }
            : {}),
        };
      }
      return null;
    } catch {
      return null;
    }
  }, [raw]);
}

function subscribeNoop(): () => void {
  return () => {};
}

export function useClientOrigin(): string {
  return useSyncExternalStore(
    subscribeNoop,
    () => (typeof window !== "undefined" ? window.location.origin : ""),
    () => "",
  );
}
