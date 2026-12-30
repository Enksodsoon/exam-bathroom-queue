import { reconcileNextAndAlerts } from "./alerts";
import {
  DomainError,
  type AlertInfo,
  type ApplyEntryActionInput,
  type EditEntryInput,
  type ExamConfig,
  type ExamSession,
  type NextBySex,
  type PublicRoomSummary,
  type PushSubscriptionRecord,
  type QueueEntry,
  type ReorderInput,
  type SessionSnapshot,
  type StaffMember,
  type SubmitStudentInput,
  type UndoRecord,
  type WindowStatus,
} from "./types";
import {
  evaluateExamWindow,
  getExamWindowBounds,
  MAX_VALID_DATE_MS,
} from "./window";

const MAX_STAFF_LABEL_LENGTH = 40;
const MAX_STUDENT_NUMBER_LENGTH = 32;
export const MAX_ROOM_NAME_LENGTH = 60;
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;
const MAX_ENTRIES_PER_SESSION = 500;
const MAX_STAFF_PER_SESSION = 50;
const MAX_UNDO_HISTORY = 10;
const MAX_PUSH_SUBSCRIPTIONS = 200;
const MAX_PUSH_SUBSCRIPTIONS_PER_ACTOR = 4;

export function generateRoomCode(randomByteSource?: (length: number) => Uint8Array): string {
  const bytes = new Uint8Array(ROOM_CODE_LENGTH);
  if (randomByteSource) {
    bytes.set(randomByteSource(ROOM_CODE_LENGTH).subarray(0, ROOM_CODE_LENGTH));
  } else if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function normalizeRoomName(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new DomainError("INVALID_INPUT", "Room name must be a string");
  }
  const trimmed = raw.trim();
  if (trimmed.length > MAX_ROOM_NAME_LENGTH) {
    throw new DomainError(
      "INVALID_INPUT",
      `Room name must be at most ${MAX_ROOM_NAME_LENGTH} characters`,
    );
  }
  return trimmed;
}

function defaultIdGenerator(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  throw new DomainError(
    "INVALID_STATE",
    "crypto.randomUUID is unavailable; provide an explicit idGenerator",
  );
}

function assertFiniteNow(nowMs: number, fieldName = "nowMs"): void {
  if (typeof nowMs !== "number" || !Number.isFinite(nowMs)) {
    throw new DomainError(
      "INVALID_INPUT",
      `${fieldName} must be a finite number`,
    );
  }
  if (Math.abs(nowMs) > MAX_VALID_DATE_MS) {
    throw new DomainError(
      "INVALID_INPUT",
      `${fieldName} must be within valid Date range`,
    );
  }
}

function assertNonEmptyId(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new DomainError(
      "INVALID_INPUT",
      `${fieldName} must be a non-empty string`,
    );
  }
  return value.trim();
}

function cloneExamConfig(config: ExamConfig | null): ExamConfig | null {
  if (!config) {
    return null;
  }
  return { ...config };
}

function cloneEntry(entry: QueueEntry): QueueEntry {
  return { ...entry };
}

function cloneStaff(member: StaffMember): StaffMember {
  return { ...member };
}

function cloneNextBySex(nextBySex: NextBySex): NextBySex {
  return { M: nextBySex.M, F: nextBySex.F };
}

function cloneAlert(alert: AlertInfo | null): AlertInfo | null {
  if (!alert) {
    return null;
  }
  return {
    ...alert,
    ...(alert.acknowledgedBy !== undefined
      ? {
          acknowledgedBy: alert.acknowledgedBy
            ? { ...alert.acknowledgedBy }
            : null,
        }
      : {}),
  };
}

function cloneSession(session: ExamSession): ExamSession {
  return {
    id: session.id,
    ...(session.roomCode !== undefined ? { roomCode: session.roomCode } : {}),
    ...(session.roomName !== undefined ? { roomName: session.roomName } : {}),
    controllerKey: session.controllerKey,
    ...(session.inviteCode !== undefined ? { inviteCode: session.inviteCode } : {}),
    ...(session.inviteVersion !== undefined
      ? { inviteVersion: session.inviteVersion }
      : {}),
    ...(session.staffTokens !== undefined
      ? { staffTokens: { ...session.staffTokens } }
      : {}),
    ...(session.pushSubscriptions !== undefined
      ? {
          pushSubscriptions: session.pushSubscriptions.map((sub) => ({
            endpoint: sub.endpoint,
            keys: { ...sub.keys },
            actorKey: sub.actorKey,
            updatedAt: sub.updatedAt,
          })),
        }
      : {}),
    createdAt: session.createdAt,
    version: session.version,
    clearedSeq: session.clearedSeq,
    alertSeq: session.alertSeq,
    examConfig: cloneExamConfig(session.examConfig),
    entries: session.entries.map(cloneEntry),
    staff: session.staff.map(cloneStaff),
    nextBySex: cloneNextBySex(session.nextBySex),
    lastNextAlert: cloneAlert(session.lastNextAlert),
    ...(session.undoStack !== undefined
      ? { undoStack: session.undoStack.map((u) => ({ ...u, ...(u.previousEntryIds ? { previousEntryIds: [...u.previousEntryIds] } : {}) })) }
      : {}),
  };
}

export function createSession(
  nowMs: number = Date.now(),
  options?: {
    id?: string;
    roomCode?: string;
    roomName?: string;
    controllerKey?: string;
    inviteCode?: string;
    idGenerator?: () => string;
  },
): ExamSession {
  assertFiniteNow(nowMs);
  const gen = options?.idGenerator ?? defaultIdGenerator;
  const id = assertNonEmptyId(options?.id ?? gen(), "session id");
  const roomCode = assertNonEmptyId(
    options?.roomCode ?? id,
    "roomCode",
  );
  const roomName =
    options?.roomName !== undefined ? normalizeRoomName(options.roomName) : "";
  const controllerKey = assertNonEmptyId(
    options?.controllerKey ?? gen(),
    "controllerKey",
  );
  const inviteCode = assertNonEmptyId(
    options?.inviteCode ?? gen(),
    "inviteCode",
  );

  return {
    id,
    roomCode,
    roomName,
    controllerKey,
    inviteCode,
    inviteVersion: 1,
    staffTokens: {},
    createdAt: nowMs,
    version: 1,
    clearedSeq: 0,
    alertSeq: 0,
    examConfig: null,
    entries: [],
    staff: [],
    nextBySex: { M: null, F: null },
    lastNextAlert: null,
  };
}

export function updateRoomName(
  session: ExamSession,
  roomName: string,
  nowMs: number = Date.now(),
): ExamSession {
  assertFiniteNow(nowMs);
  const normalized = normalizeRoomName(roomName);
  if ((session.roomName ?? "") === normalized) {
    return session;
  }
  return {
    ...cloneSession(session),
    roomName: normalized,
    version: session.version + 1,
  };
}

function isUndoRecordApplicable(
  entries: QueueEntry[],
  record: UndoRecord,
): boolean {
  if (record.action === "reorder") {
    return true;
  }
  const target = entries.find((item) => item.id === record.entryId);
  if (!target) {
    return false;
  }
  if (record.action === "enter") {
    return target.status === "in_bathroom";
  }
  if (record.action === "return") {
    return target.status === "returned";
  }
  if (record.action === "remove") {
    return target.status === "removed";
  }
  if (record.action === "edit") {
    return target.status === "queued" || target.status === "in_bathroom";
  }
  return false;
}

export function toSessionSnapshot(
  session: ExamSession,
  nowMs: number = Date.now(),
  options?: { includeInvite?: boolean },
): SessionSnapshot {
  assertFiniteNow(nowMs);
  const { windowStatus, effectiveNowMs } = evaluateExamWindow(
    session.examConfig,
    nowMs,
  );
  const applicableUndoStack = (session.undoStack ?? []).filter((u) =>
    isUndoRecordApplicable(session.entries, u),
  );

  return {
    id: session.id,
    roomCode: session.roomCode ?? session.id,
    roomName: session.roomName ?? "",
    ...(options?.includeInvite && session.inviteCode !== undefined
      ? { inviteCode: session.inviteCode }
      : {}),
    ...(options?.includeInvite && session.inviteVersion !== undefined
      ? { inviteVersion: session.inviteVersion }
      : {}),
    createdAt: session.createdAt,
    version: session.version,
    clearedSeq: session.clearedSeq,
    serverNowMs: nowMs,
    effectiveNowMs,
    windowStatus,
    examConfig: cloneExamConfig(session.examConfig),
    entries: session.entries.map(cloneEntry),
    staff: session.staff.map(cloneStaff),
    nextBySex: cloneNextBySex(session.nextBySex),
    lastNextAlert: cloneAlert(session.lastNextAlert),
    ...(applicableUndoStack.length > 0
      ? {
          undoStack: applicableUndoStack.map((u) => ({
            id: u.id,
            action: u.action,
            actorKey: u.actorKey,
            studentNumber: u.studentNumber,
            createdAt: u.createdAt,
          })),
        }
      : {}),
  };
}

export function toPublicRoomSummary(
  session: ExamSession,
  nowMs: number = Date.now(),
): PublicRoomSummary {
  assertFiniteNow(nowMs);
  const { windowStatus } = evaluateExamWindow(session.examConfig, nowMs);
  let queuedM = 0;
  let queuedF = 0;
  let inBathroomM = false;
  let inBathroomF = false;
  for (const entry of session.entries) {
    if (entry.status === "queued") {
      if (entry.sex === "M") queuedM += 1;
      else queuedF += 1;
    } else if (entry.status === "in_bathroom") {
      if (entry.sex === "M") inBathroomM = true;
      else inBathroomF = true;
    }
  }
  return {
    id: session.id,
    roomCode: session.roomCode ?? session.id,
    roomName: session.roomName ?? "",
    createdAt: session.createdAt,
    windowStatus,
    examConfig: cloneExamConfig(session.examConfig),
    staffCount: session.staff.length,
    queuedCount: { M: queuedM, F: queuedF },
    inBathroom: { M: inBathroomM, F: inBathroomF },
  };
}

export function joinStaff(
  session: ExamSession,
  input: { label: string },
  nowMs: number = Date.now(),
  options?: { idGenerator?: () => string },
): { session: ExamSession; staff: StaffMember; staffToken: string } {
  assertFiniteNow(nowMs);
  if (typeof input?.label !== "string") {
    throw new DomainError("INVALID_INPUT", "Staff label must be a string");
  }

  const label = input.label.trim();
  if (label.length === 0 || label.length > MAX_STAFF_LABEL_LENGTH) {
    throw new DomainError(
      "INVALID_INPUT",
      `Staff label must be 1 to ${MAX_STAFF_LABEL_LENGTH} characters`,
    );
  }

  const gen = options?.idGenerator ?? defaultIdGenerator;
  const nextStaffList = session.staff.map(cloneStaff);
  if (nextStaffList.length >= MAX_STAFF_PER_SESSION) {
    throw new DomainError(
      "INVALID_STATE",
      `Maximum staff limit (${MAX_STAFF_PER_SESSION}) reached for this session`,
    );
  }
  const id = assertNonEmptyId(gen(), "staff id");
  const staffMember: StaffMember = {
    id,
    label,
    joinedAt: nowMs,
    lastSeenAt: nowMs,
  };
  nextStaffList.push(staffMember);

  const staffToken = assertNonEmptyId(gen(), "staffToken");
  const nextTokens = { ...(session.staffTokens ?? {}), [staffToken]: staffMember.id };

  const nextSession: ExamSession = {
    ...cloneSession(session),
    staff: nextStaffList,
    staffTokens: nextTokens,
    version: session.version + 1,
  };

  return {
    session: nextSession,
    staff: { ...staffMember },
    staffToken,
  };
}

export function renameStaffMember(
  session: ExamSession,
  input: { staffId: string; label: string },
  nowMs: number = Date.now(),
): { session: ExamSession; staff: StaffMember } {
  assertFiniteNow(nowMs);
  if (typeof input?.label !== "string") {
    throw new DomainError("INVALID_INPUT", "Staff label must be a string");
  }
  const label = input.label.trim();
  if (label.length === 0 || label.length > MAX_STAFF_LABEL_LENGTH) {
    throw new DomainError(
      "INVALID_INPUT",
      `Staff label must be 1 to ${MAX_STAFF_LABEL_LENGTH} characters`,
    );
  }

  const targetIndex = session.staff.findIndex(
    (member) => member.id === input.staffId,
  );
  if (targetIndex < 0) {
    throw new DomainError("NOT_FOUND", "Staff member not found in this room");
  }

  const existing = session.staff[targetIndex]!;
  if (existing.label === label) {
    return { session, staff: { ...existing } };
  }

  const nextStaffList = session.staff.map(cloneStaff);
  const updated: StaffMember = {
    ...nextStaffList[targetIndex]!,
    label,
    lastSeenAt: nowMs,
  };
  nextStaffList[targetIndex] = updated;

  const nextSession: ExamSession = {
    ...cloneSession(session),
    staff: nextStaffList,
    version: session.version + 1,
  };

  return {
    session: nextSession,
    staff: { ...updated },
  };
}

export function rotateInvite(
  session: ExamSession,
  nowMs: number = Date.now(),
  options?: { idGenerator?: () => string },
): ExamSession {
  assertFiniteNow(nowMs);
  const gen = options?.idGenerator ?? defaultIdGenerator;
  const inviteCode = assertNonEmptyId(gen(), "inviteCode");
  const cloned = cloneSession(session);
  const retainedSubs = (cloned.pushSubscriptions ?? []).filter(
    (sub) => !sub.actorKey.startsWith("staff:"),
  );

  return {
    ...cloned,
    inviteCode,
    inviteVersion: (session.inviteVersion ?? 1) + 1,
    staffTokens: {},
    ...(cloned.pushSubscriptions !== undefined
      ? { pushSubscriptions: retainedSubs }
      : {}),
    version: session.version + 1,
  };
}

export function acknowledgeAlert(
  session: ExamSession,
  input: {
    actorKey: string;
    label: string;
    seq: number;
  },
  nowMs: number = Date.now(),
): ExamSession {
  assertFiniteNow(nowMs);
  const currentAlert = session.lastNextAlert;
  if (
    !currentAlert ||
    currentAlert.seq !== input.seq ||
    currentAlert.acknowledgedBy
  ) {
    return session;
  }

  const cloned = cloneSession(session);
  return {
    ...cloned,
    lastNextAlert: {
      ...currentAlert,
      acknowledgedBy: {
        actorKey: input.actorKey,
        label: input.label,
        at: nowMs,
      },
    },
    version: session.version + 1,
  };
}

export function updateExamConfig(
  session: ExamSession,
  input: ExamConfig,
  nowMs: number = Date.now(),
): ExamSession {
  assertFiniteNow(nowMs);
  if (!input || typeof input !== "object") {
    throw new DomainError("INVALID_INPUT", "ExamConfig input is required");
  }

  getExamWindowBounds(input);

  if (
    input.clockOffsetMs !== undefined &&
    (typeof input.clockOffsetMs !== "number" ||
      !Number.isFinite(input.clockOffsetMs))
  ) {
    throw new DomainError(
      "INVALID_INPUT",
      "clockOffsetMs must be a finite number",
    );
  }

  // Older clients can save the timer without resetting already-saved block lengths.
  const firstBlockMinutes = input.firstBlockMinutes ?? session.examConfig?.firstBlockMinutes;
  const lastBlockMinutes = input.lastBlockMinutes ?? session.examConfig?.lastBlockMinutes;
  const nextConfig: ExamConfig = {
    startTimeMs: input.startTimeMs,
    durationMinutes: input.durationMinutes,
    ...(firstBlockMinutes !== undefined ? { firstBlockMinutes } : {}),
    ...(lastBlockMinutes !== undefined ? { lastBlockMinutes } : {}),
    clockOffsetMs: input.clockOffsetMs ?? 0,
  };

  evaluateExamWindow(nextConfig, nowMs);

  return {
    ...cloneSession(session),
    examConfig: nextConfig,
    version: session.version + 1,
  };
}

export function submitStudent(
  session: ExamSession,
  input: SubmitStudentInput,
  nowMs: number = Date.now(),
  options?: { idGenerator?: () => string },
): {
  session: ExamSession;
  entry: QueueEntry;
  outsideWindow: boolean;
  windowStatus: WindowStatus;
} {
  assertFiniteNow(nowMs);

  if (!input || (input.sex !== "M" && input.sex !== "F")) {
    throw new DomainError("INVALID_INPUT", "sex must be 'M' or 'F'");
  }

  if (typeof input.studentNumber !== "string") {
    throw new DomainError("INVALID_INPUT", "studentNumber must be a string");
  }

  const studentNumber = input.studentNumber.trim();
  if (
    studentNumber.length === 0 ||
    studentNumber.length > MAX_STUDENT_NUMBER_LENGTH
  ) {
    throw new DomainError(
      "INVALID_INPUT",
      `studentNumber must be 1 to ${MAX_STUDENT_NUMBER_LENGTH} characters`,
    );
  }

  // Anyone may pre-register students into the queue even during no-toilet periods.
  const { windowStatus } = evaluateExamWindow(session.examConfig, nowMs);
  const outsideWindow = windowStatus !== "ALLOWED";
  const override = Boolean(input.override);

  const normalizedStudent = studentNumber.toLowerCase();
  const duplicate = session.entries.find(
    (entry) =>
      (entry.status === "queued" || entry.status === "in_bathroom") &&
      entry.studentNumber.toLowerCase() === normalizedStudent,
  );
  if (duplicate) {
    throw new DomainError(
      "DUPLICATE_STUDENT",
      `Student '${studentNumber}' is already active in the queue`,
      { details: { entryId: duplicate.id, status: duplicate.status } },
    );
  }

  const nextStaff = session.staff.map(cloneStaff);
  let submittedBy: string;
  if (typeof input.staffId === "string" && input.staffId.trim().length > 0) {
    const trimmedStaffId = input.staffId.trim();
    const matchedStaff = nextStaff.find(
      (member) => member.id === trimmedStaffId,
    );
    if (matchedStaff) {
      matchedStaff.lastSeenAt = nowMs;
      submittedBy = matchedStaff.label;
    } else if (
      typeof input.submittedBy === "string" &&
      input.submittedBy.trim().length > 0
    ) {
      submittedBy = input.submittedBy
        .trim()
        .slice(0, MAX_STAFF_LABEL_LENGTH);
    } else {
      submittedBy = override ? "Controller" : "Staff";
    }
  } else if (
    typeof input.submittedBy === "string" &&
    input.submittedBy.trim().length > 0
  ) {
    submittedBy = input.submittedBy.trim().slice(0, MAX_STAFF_LABEL_LENGTH);
  } else {
    submittedBy = override ? "Controller" : "Staff";
  }

  const gen = options?.idGenerator ?? defaultIdGenerator;
  const entryId = assertNonEmptyId(gen(), "entry id");

  const newEntry: QueueEntry = {
    id: entryId,
    sex: input.sex,
    studentNumber,
    status: "queued",
    submittedBy,
    createdAt: nowMs,
    enteredAt: null,
    returnedAt: null,
    override,
  };

  const nextEntries = [...session.entries.map(cloneEntry), newEntry];
  if (nextEntries.length > MAX_ENTRIES_PER_SESSION) {
    const pruneIdx = nextEntries.findIndex(
      (item) => item.status === "returned" || item.status === "removed",
    );
    if (pruneIdx >= 0) {
      nextEntries.splice(pruneIdx, 1);
    } else {
      throw new DomainError(
        "INVALID_STATE",
        `Maximum active entries (${MAX_ENTRIES_PER_SESSION}) reached for this session`,
      );
    }
  }
  const reconciled = reconcileNextAndAlerts({
    prevNextBySex: session.nextBySex,
    prevEntries: session.entries,
    entries: nextEntries,
    prevAlertSeq: session.alertSeq,
    prevLastNextAlert: session.lastNextAlert,
    triggeredAt: nowMs,
  });

  const nextSession: ExamSession = {
    ...cloneSession(session),
    staff: nextStaff,
    entries: nextEntries,
    nextBySex: reconciled.nextBySex,
    alertSeq: reconciled.alertSeq,
    lastNextAlert: reconciled.lastNextAlert,
    version: session.version + 1,
  };

  return {
    session: nextSession,
    entry: { ...newEntry },
    outsideWindow,
    windowStatus,
  };
}

export function editEntry(
  session: ExamSession,
  input: EditEntryInput,
  nowMs: number = Date.now(),
): { session: ExamSession; entry: QueueEntry } {
  assertFiniteNow(nowMs);
  if (!input || typeof input !== "object") {
    throw new DomainError("INVALID_INPUT", "Edit input is required");
  }
  const entryId = assertNonEmptyId(input.entryId, "entryId");
  const hasStudentNumber = input.studentNumber !== undefined;
  const hasSex = input.sex !== undefined;
  if (!hasStudentNumber && !hasSex) {
    throw new DomainError(
      "INVALID_INPUT",
      "Provide studentNumber or sex to update",
    );
  }

  const nextEntries = session.entries.map(cloneEntry);
  const targetIndex = nextEntries.findIndex((item) => item.id === entryId);
  if (targetIndex < 0) {
    throw new DomainError("NOT_FOUND", `Queue entry '${entryId}' not found`);
  }

  const target = nextEntries[targetIndex];
  if (target.status !== "queued" && target.status !== "in_bathroom") {
    throw new DomainError(
      "INVALID_STATE",
      `Cannot edit entry '${entryId}' from status '${target.status}'`,
    );
  }

  let nextStudentNumber = target.studentNumber;
  if (hasStudentNumber) {
    if (typeof input.studentNumber !== "string") {
      throw new DomainError("INVALID_INPUT", "studentNumber must be a string");
    }
    const trimmed = input.studentNumber.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_STUDENT_NUMBER_LENGTH) {
      throw new DomainError(
        "INVALID_INPUT",
        `studentNumber must be 1 to ${MAX_STUDENT_NUMBER_LENGTH} characters`,
      );
    }
    nextStudentNumber = trimmed;
  }

  let nextSex = target.sex;
  if (hasSex) {
    if (input.sex !== "M" && input.sex !== "F") {
      throw new DomainError("INVALID_INPUT", "sex must be 'M' or 'F'");
    }
    nextSex = input.sex;
  }

  if (nextStudentNumber === target.studentNumber && nextSex === target.sex) {
    return { session, entry: { ...target } };
  }

  const normalizedStudent = nextStudentNumber.toLowerCase();
  const duplicate = nextEntries.find(
    (entry) =>
      entry.id !== target.id &&
      (entry.status === "queued" || entry.status === "in_bathroom") &&
      entry.studentNumber.toLowerCase() === normalizedStudent,
  );
  if (duplicate) {
    throw new DomainError(
      "DUPLICATE_STUDENT",
      `Student '${nextStudentNumber}' is already active in the queue`,
      { details: { entryId: duplicate.id, status: duplicate.status } },
    );
  }

  if (target.status === "in_bathroom" && nextSex !== target.sex) {
    const occupied = nextEntries.find(
      (entry) =>
        entry.id !== target.id &&
        entry.sex === nextSex &&
        entry.status === "in_bathroom",
    );
    if (occupied) {
      throw new DomainError(
        "BATHROOM_OCCUPIED",
        `A ${nextSex === "M" ? "Male" : "Female"} student is already in the bathroom`,
        { details: { occupiedEntryId: occupied.id } },
      );
    }
  }

  const updatedEntry: QueueEntry = {
    ...target,
    studentNumber: nextStudentNumber,
    sex: nextSex,
  };
  nextEntries[targetIndex] = updatedEntry;

  const undoRecord: UndoRecord = {
    id: defaultIdGenerator(),
    action: "edit",
    actorKey: input.actorKey ?? "controller",
    entryId: target.id,
    studentNumber: nextStudentNumber,
    previousStudentNumber: target.studentNumber,
    previousSex: target.sex,
    createdAt: nowMs,
  };
  const nextUndoStack = [...(session.undoStack ?? []), undoRecord].slice(
    -MAX_UNDO_HISTORY,
  );

  const reconciled = reconcileNextAndAlerts({
    prevNextBySex: session.nextBySex,
    prevEntries: session.entries,
    entries: nextEntries,
    prevAlertSeq: session.alertSeq,
    prevLastNextAlert: session.lastNextAlert,
    triggeredAt: nowMs,
  });

  const nextSession: ExamSession = {
    ...cloneSession(session),
    entries: nextEntries,
    nextBySex: reconciled.nextBySex,
    alertSeq: reconciled.alertSeq,
    lastNextAlert: reconciled.lastNextAlert,
    undoStack: nextUndoStack,
    version: session.version + 1,
  };

  return {
    session: nextSession,
    entry: { ...updatedEntry },
  };
}

export function applyEntryAction(
  session: ExamSession,
  input: ApplyEntryActionInput,
  nowMs: number = Date.now(),
): { session: ExamSession; entry: QueueEntry } {
  assertFiniteNow(nowMs);

  if (
    !input ||
    (input.action !== "enter" &&
      input.action !== "return" &&
      input.action !== "remove")
  ) {
    throw new DomainError(
      "INVALID_INPUT",
      "action must be 'enter', 'return', or 'remove'",
    );
  }

  const entryId = assertNonEmptyId(input.entryId, "entryId");
  const nextEntries = session.entries.map(cloneEntry);
  const targetIndex = nextEntries.findIndex((item) => item.id === entryId);
  if (targetIndex < 0) {
    throw new DomainError("NOT_FOUND", `Queue entry '${entryId}' not found`);
  }

  const target = nextEntries[targetIndex];
  let updatedEntry: QueueEntry;

  if (input.action === "enter") {
    if (target.status !== "queued") {
      throw new DomainError(
        "INVALID_STATE",
        `Cannot mark entry '${entryId}' as in_bathroom from status '${target.status}'`,
      );
    }

    const shouldEnforceFifo = input.enforceFifo ?? false;
    if (shouldEnforceFifo) {
      const headQueued = nextEntries.find(
        (item) => item.sex === target.sex && item.status === "queued",
      );
      if (headQueued && headQueued.id !== target.id) {
        throw new DomainError(
          "INVALID_STATE",
          `Only the next ${target.sex === "M" ? "Male" : "Female"} student in queue (#${headQueued.studentNumber}) can enter the bathroom`,
          { details: { nextEntryId: headQueued.id } },
        );
      }
    }

    const occupied = nextEntries.find(
      (item) => item.sex === target.sex && item.status === "in_bathroom",
    );
    if (occupied) {
      throw new DomainError(
        "BATHROOM_OCCUPIED",
        `A ${target.sex === "M" ? "Male" : "Female"} student is already in the bathroom`,
        { details: { occupiedEntryId: occupied.id } },
      );
    }

    const { windowStatus } = evaluateExamWindow(session.examConfig, nowMs);
    const override = Boolean(input.override);
    if (windowStatus !== "ALLOWED" && !override) {
      throw new DomainError(
        "OUTSIDE_TIME_WINDOW",
        `Entering bathroom is blocked during ${windowStatus}`,
        { windowStatus },
      );
    }

    updatedEntry = {
      ...target,
      status: "in_bathroom",
      enteredAt: nowMs,
      override: target.override || override,
    };
  } else if (input.action === "return") {
    if (target.status !== "in_bathroom") {
      throw new DomainError(
        "INVALID_STATE",
        `Cannot mark entry '${entryId}' as returned from status '${target.status}'`,
      );
    }

    updatedEntry = {
      ...target,
      status: "returned",
      returnedAt: nowMs,
    };
  } else {
    if (target.status === "in_bathroom") {
      throw new DomainError(
        "INVALID_STATE",
        `Cannot remove entry '${entryId}' while student is in the bathroom; mark returned instead`,
      );
    }
    if (target.status !== "queued") {
      throw new DomainError(
        "INVALID_STATE",
        `Cannot remove entry '${entryId}' from status '${target.status}'`,
      );
    }

    updatedEntry = {
      ...target,
      status: "removed",
    };
  }

  nextEntries[targetIndex] = updatedEntry;

  const undoRecord: UndoRecord = {
    id: defaultIdGenerator(),
    action: input.action,
    actorKey: input.actorKey ?? "controller",
    entryId: target.id,
    studentNumber: target.studentNumber,
    previousStatus: target.status,
    previousEnteredAt: target.enteredAt,
    previousReturnedAt: target.returnedAt,
    previousOverride: target.override,
    createdAt: nowMs,
  };
  const nextUndoStack = [...(session.undoStack ?? []), undoRecord].slice(
    -MAX_UNDO_HISTORY,
  );

  const reconciled = reconcileNextAndAlerts({
    prevNextBySex: session.nextBySex,
    prevEntries: session.entries,
    entries: nextEntries,
    prevAlertSeq: session.alertSeq,
    prevLastNextAlert: session.lastNextAlert,
    triggeredAt: nowMs,
  });

  const nextSession: ExamSession = {
    ...cloneSession(session),
    entries: nextEntries,
    nextBySex: reconciled.nextBySex,
    alertSeq: reconciled.alertSeq,
    lastNextAlert: reconciled.lastNextAlert,
    undoStack: nextUndoStack,
    version: session.version + 1,
  };

  return {
    session: nextSession,
    entry: { ...updatedEntry },
  };
}

export function reorderQueuedEntry(
  session: ExamSession,
  input: ReorderInput,
  nowMs: number = Date.now(),
): ExamSession {
  assertFiniteNow(nowMs);
  if (!input || typeof input !== "object") {
    throw new DomainError("INVALID_INPUT", "Reorder input is required");
  }

  const raw = input as {
    entryId?: unknown;
    direction?: unknown;
    targetIndex?: unknown;
  };
  const entryId = assertNonEmptyId(raw.entryId, "entryId");
  const hasDirection = raw.direction !== undefined;
  const hasTargetIndex = raw.targetIndex !== undefined;

  if (hasDirection && hasTargetIndex) {
    throw new DomainError(
      "INVALID_INPUT",
      "Provide either direction or targetIndex, not both",
    );
  }
  if (!hasDirection && !hasTargetIndex) {
    throw new DomainError(
      "INVALID_INPUT",
      "Must provide direction or targetIndex",
    );
  }

  const entryIndex = session.entries.findIndex((item) => item.id === entryId);
  if (entryIndex < 0) {
    throw new DomainError("NOT_FOUND", `Queue entry '${entryId}' not found`);
  }

  const targetEntry = session.entries[entryIndex];
  if (targetEntry.status !== "queued") {
    throw new DomainError(
      "INVALID_STATE",
      `Only queued entries can be reordered (got '${targetEntry.status}')`,
    );
  }

  const queuedIndices: number[] = [];
  for (let i = 0; i < session.entries.length; i += 1) {
    const candidate = session.entries[i];
    if (candidate.sex === targetEntry.sex && candidate.status === "queued") {
      queuedIndices.push(i);
    }
  }

  const currentPos = queuedIndices.indexOf(entryIndex);
  let targetPos: number;

  if (hasDirection) {
    if (raw.direction !== "up" && raw.direction !== "down") {
      throw new DomainError(
        "INVALID_INPUT",
        "direction must be 'up' or 'down'",
      );
    }
    const delta = raw.direction === "up" ? -1 : 1;
    targetPos = Math.max(
      0,
      Math.min(queuedIndices.length - 1, currentPos + delta),
    );
  } else {
    if (
      typeof raw.targetIndex !== "number" ||
      !Number.isInteger(raw.targetIndex) ||
      raw.targetIndex < 0 ||
      raw.targetIndex >= queuedIndices.length
    ) {
      throw new DomainError(
        "INVALID_INPUT",
        `targetIndex must be an integer between 0 and ${queuedIndices.length - 1}`,
      );
    }
    targetPos = raw.targetIndex;
  }

  if (targetPos === currentPos) {
    return session;
  }

  const nextEntries = session.entries.map(cloneEntry);
  const queuedForSex = queuedIndices.map((idx) => nextEntries[idx]);
  const [moved] = queuedForSex.splice(currentPos, 1);
  queuedForSex.splice(targetPos, 0, moved);

  for (let i = 0; i < queuedIndices.length; i += 1) {
    nextEntries[queuedIndices[i]] = queuedForSex[i];
  }

  const undoRecord: UndoRecord = {
    id: defaultIdGenerator(),
    action: "reorder",
    actorKey: "controller",
    entryId: targetEntry.id,
    studentNumber: targetEntry.studentNumber,
    previousEntryIds: session.entries.map((e) => e.id),
    createdAt: nowMs,
  };
  const nextUndoStack = [...(session.undoStack ?? []), undoRecord].slice(
    -MAX_UNDO_HISTORY,
  );

  const reconciled = reconcileNextAndAlerts({
    prevNextBySex: session.nextBySex,
    prevEntries: session.entries,
    entries: nextEntries,
    prevAlertSeq: session.alertSeq,
    prevLastNextAlert: session.lastNextAlert,
    triggeredAt: nowMs,
  });

  return {
    ...cloneSession(session),
    entries: nextEntries,
    nextBySex: reconciled.nextBySex,
    alertSeq: reconciled.alertSeq,
    lastNextAlert: reconciled.lastNextAlert,
    undoStack: nextUndoStack,
    version: session.version + 1,
  };
}

export function clearSession(
  session: ExamSession,
  nowMs: number = Date.now(),
  options?: { force?: boolean },
): ExamSession {
  assertFiniteNow(nowMs);

  const activeOut = session.entries.filter(
    (entry) => entry.status === "in_bathroom",
  );
  if (activeOut.length > 0 && !options?.force) {
    throw new DomainError(
      "BATHROOM_OCCUPIED",
      `Cannot clear session while ${activeOut.map((e) => `#${e.studentNumber}`).join(", ")} is still in the bathroom`,
      {
        details: {
          activeStudentNumbers: activeOut.map((e) => e.studentNumber),
        },
      },
    );
  }

  const cloned = cloneSession(session);
  return {
    ...cloned,
    entries: [],
    nextBySex: { M: null, F: null },
    lastNextAlert: null,
    undoStack: [],
    clearedSeq: session.clearedSeq + 1,
    version: session.version + 1,
  };
}

export function applyUndo(
  session: ExamSession,
  input: { actorKey: string; isController: boolean },
  nowMs: number = Date.now(),
): ExamSession {
  assertFiniteNow(nowMs);
  const stack = session.undoStack ?? [];
  let recordIndex = -1;
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    const candidate = stack[i];
    const matchesActor = input.isController
      ? true
      : candidate.actorKey === input.actorKey &&
        (candidate.action === "enter" ||
          candidate.action === "return" ||
          candidate.action === "remove" ||
          candidate.action === "edit");
    if (!matchesActor) {
      continue;
    }
    if (!isUndoRecordApplicable(session.entries, candidate)) {
      continue;
    }
    recordIndex = i;
    break;
  }

  if (recordIndex < 0) {
    throw new DomainError("NOT_FOUND", "Nothing to undo");
  }

  const record = stack[recordIndex];
  const nextEntries = session.entries.map(cloneEntry);
  let reorderedEntries: QueueEntry[] | null = null;

  if (record.action === "reorder") {
    const order = record.previousEntryIds ?? [];
    const byId = new Map(nextEntries.map((e) => [e.id, e]));
    const restored: QueueEntry[] = [];
    for (const id of order) {
      const item = byId.get(id);
      if (item) {
        restored.push(item);
        byId.delete(id);
      }
    }
    for (const remaining of byId.values()) {
      restored.push(remaining);
    }
    reorderedEntries = restored;
  } else {
    const idx = nextEntries.findIndex((item) => item.id === record.entryId);
    if (idx < 0) {
      throw new DomainError(
        "NOT_FOUND",
        `Cannot undo: entry #${record.studentNumber} no longer exists`,
      );
    }
    const target = nextEntries[idx];

    if (record.action === "enter") {
      if (target.status !== "in_bathroom") {
        throw new DomainError(
          "INVALID_STATE",
          `Cannot undo enter for #${target.studentNumber} (status is '${target.status}')`,
        );
      }
      nextEntries[idx] = {
        ...target,
        status: record.previousStatus ?? "queued",
        enteredAt: record.previousEnteredAt ?? null,
        override: record.previousOverride ?? false,
      };
    } else if (record.action === "return") {
      if (target.status !== "returned") {
        throw new DomainError(
          "INVALID_STATE",
          `Cannot undo return for #${target.studentNumber} (status is '${target.status}')`,
        );
      }
      const occupied = nextEntries.find(
        (item) => item.sex === target.sex && item.status === "in_bathroom",
      );
      if (occupied) {
        throw new DomainError(
          "BATHROOM_OCCUPIED",
          `Cannot undo return for #${target.studentNumber} because #${occupied.studentNumber} is now in the bathroom`,
        );
      }
      nextEntries[idx] = {
        ...target,
        status: "in_bathroom",
        returnedAt: record.previousReturnedAt ?? null,
      };
    } else if (record.action === "remove") {
      if (target.status !== "removed") {
        throw new DomainError(
          "INVALID_STATE",
          `Cannot undo remove for #${target.studentNumber} (status is '${target.status}')`,
        );
      }
      const normalized = target.studentNumber.trim().toLowerCase();
      const duplicate = nextEntries.find(
        (item) =>
          item.id !== target.id &&
          (item.status === "queued" || item.status === "in_bathroom") &&
          item.studentNumber.trim().toLowerCase() === normalized,
      );
      if (duplicate) {
        throw new DomainError(
          "DUPLICATE_STUDENT",
          `Cannot restore #${target.studentNumber} because that number is already active in the queue`,
        );
      }
      nextEntries[idx] = {
        ...target,
        status: record.previousStatus ?? "queued",
      };
    } else if (record.action === "edit") {
      if (target.status !== "queued" && target.status !== "in_bathroom") {
        throw new DomainError(
          "INVALID_STATE",
          `Cannot undo edit for #${target.studentNumber} (status is '${target.status}')`,
        );
      }
      const restoredNumber = record.previousStudentNumber ?? target.studentNumber;
      const restoredSex = record.previousSex ?? target.sex;
      const normalized = restoredNumber.trim().toLowerCase();
      const duplicate = nextEntries.find(
        (item) =>
          item.id !== target.id &&
          (item.status === "queued" || item.status === "in_bathroom") &&
          item.studentNumber.trim().toLowerCase() === normalized,
      );
      if (duplicate) {
        throw new DomainError(
          "DUPLICATE_STUDENT",
          `Cannot undo edit to #${restoredNumber} because that number is already active`,
        );
      }
      if (target.status === "in_bathroom" && restoredSex !== target.sex) {
        const occupied = nextEntries.find(
          (item) =>
            item.id !== target.id &&
            item.sex === restoredSex &&
            item.status === "in_bathroom",
        );
        if (occupied) {
          throw new DomainError(
            "BATHROOM_OCCUPIED",
            `Cannot undo edit because ${restoredSex === "M" ? "Male" : "Female"} bathroom is occupied`,
          );
        }
      }
      nextEntries[idx] = {
        ...target,
        studentNumber: restoredNumber,
        sex: restoredSex,
      };
    }
  }

  const finalEntries = reorderedEntries ?? nextEntries;
  const nextUndoStack = stack
    .filter((_, idx) => idx !== recordIndex)
    .map((u) => ({
      ...u,
      ...(u.previousEntryIds ? { previousEntryIds: [...u.previousEntryIds] } : {}),
    }));

  const reconciled = reconcileNextAndAlerts({
    prevNextBySex: session.nextBySex,
    prevEntries: session.entries,
    entries: finalEntries,
    prevAlertSeq: session.alertSeq,
    prevLastNextAlert: session.lastNextAlert,
    triggeredAt: nowMs,
  });

  return {
    ...cloneSession(session),
    entries: finalEntries,
    nextBySex: reconciled.nextBySex,
    alertSeq: reconciled.alertSeq,
    lastNextAlert: reconciled.lastNextAlert,
    undoStack: nextUndoStack,
    version: session.version + 1,
  };
}

export function upsertPushSubscription(
  session: ExamSession,
  input: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    actorKey: string;
  },
  nowMs: number = Date.now(),
): ExamSession {
  assertFiniteNow(nowMs);
  const endpoint = input.endpoint.trim();
  const cloned = cloneSession(session);
  const existing = cloned.pushSubscriptions ?? [];
  const existingOwner = existing.find((s) => s.endpoint === endpoint);
  if (existingOwner && existingOwner.actorKey !== input.actorKey) {
    throw new DomainError(
      "FORBIDDEN",
      "Push subscription endpoint belongs to another user",
    );
  }
  const otherActorSubs = existing.filter((s) => s.actorKey !== input.actorKey);
  const sameActorSubs = existing.filter(
    (s) => s.actorKey === input.actorKey && s.endpoint !== endpoint,
  );
  const nextRecord: PushSubscriptionRecord = {
    endpoint,
    keys: {
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
    actorKey: input.actorKey,
    updatedAt: nowMs,
  };
  const cappedSameActor = [...sameActorSubs, nextRecord].slice(
    -MAX_PUSH_SUBSCRIPTIONS_PER_ACTOR,
  );
  const combined = [...otherActorSubs, ...cappedSameActor];
  const controllerSubs = combined.filter((s) => s.actorKey === "controller");
  const staffSubs = combined.filter((s) => s.actorKey !== "controller");
  const maxStaffSubs = Math.max(0, MAX_PUSH_SUBSCRIPTIONS - controllerSubs.length);
  const nextSubs = [
    ...controllerSubs.slice(-MAX_PUSH_SUBSCRIPTIONS),
    ...staffSubs.slice(-maxStaffSubs),
  ];

  return {
    ...cloned,
    pushSubscriptions: nextSubs,
    version: session.version + 1,
  };
}

export function removePushSubscription(
  session: ExamSession,
  endpoint: string,
  actorKey: string,
): ExamSession {
  const trimmed = endpoint.trim();
  const existing = session.pushSubscriptions ?? [];
  const match = existing.find((s) => s.endpoint === trimmed);
  if (!match) {
    return session;
  }
  if (match.actorKey !== actorKey) {
    throw new DomainError(
      "FORBIDDEN",
      "Push subscription endpoint belongs to another user",
    );
  }
  const nextSubs = existing.filter((s) => s.endpoint !== trimmed);
  const cloned = cloneSession(session);
  return {
    ...cloned,
    pushSubscriptions: nextSubs,
    version: session.version + 1,
  };
}

export function prunePushSubscriptions(
  session: ExamSession,
  expiredEndpoints: string[],
): ExamSession {
  if (expiredEndpoints.length === 0) {
    return session;
  }
  const expiredSet = new Set(expiredEndpoints.map((e) => e.trim()));
  const existing = session.pushSubscriptions ?? [];
  const nextSubs = existing.filter((s) => !expiredSet.has(s.endpoint));
  if (nextSubs.length === existing.length) {
    return session;
  }
  const cloned = cloneSession(session);
  return {
    ...cloned,
    pushSubscriptions: nextSubs,
    version: session.version + 1,
  };
}
