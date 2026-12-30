import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as createSessionRoute } from "@/app/api/sessions/route";
import {
  DELETE as deleteSessionRoute,
  GET as getSessionRoute,
} from "@/app/api/sessions/[id]/route";
import { PATCH as updateConfigRoute } from "@/app/api/sessions/[id]/config/route";
import { POST as submitEntryRoute } from "@/app/api/sessions/[id]/entries/route";
import { POST as entryActionRoute } from "@/app/api/sessions/[id]/entries/[entryId]/action/route";
import { GET as exportRoute } from "@/app/api/sessions/[id]/export/route";
import { POST as joinSessionRoute } from "@/app/api/sessions/[id]/join/route";
import type { QueueEntry, SessionSnapshot } from "@/lib/domain/types";
import {
  BS06_DETAIL_SHEET_NAME,
  BS06_SHEET_NAME,
  buildBs06Xlsx,
  planBs06Workbook,
  toExcelBangkokSerial,
} from "@/lib/export/bs06";
import { resetSessionStoreForTests } from "@/lib/storage";

function unzipArchive(buf: Buffer): Record<string, string> {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  expect(eocd).toBeGreaterThan(0);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const cdCount = buf.readUInt16LE(eocd + 10);
  let pos = cdOffset;
  const entries: Record<string, string> = {};
  for (let i = 0; i < cdCount; i += 1) {
    const compMethod = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const raw = buf.subarray(dataStart, dataStart + compSize);
    const data = compMethod === 0 ? raw : zlib.inflateRawSync(raw);
    entries[name] = data.toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function makeSnapshot(entries: QueueEntry[]): SessionSnapshot {
  const base = Date.UTC(2026, 11, 31, 2, 0, 0); // 2026-12-31 09:00:00 Asia/Bangkok
  return {
    id: "SYN006",
    roomCode: "SYN006",
    roomName: "Synthetic Hall 302",
    createdAt: base,
    version: 10,
    clearedSeq: 0,
    serverNowMs: base + 3600_000,
    effectiveNowMs: base + 3600_000,
    windowStatus: "ALLOWED",
    examConfig: {
      startTimeMs: base,
      durationMinutes: 120,
      firstBlockMinutes: 30,
      lastBlockMinutes: 20,
    },
    entries,
    staff: [
      {
        id: "staff-1",
        label: "Proctor A",
        joinedAt: base,
        lastSeenAt: base + 1000,
      },
    ],
    nextBySex: { M: null, F: null },
    lastNextAlert: null,
  };
}

function makeReq(
  urlPath: string,
  options?: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  },
): NextRequest {
  const headers = new Headers(options?.headers);
  let body: string | undefined;
  if (options?.body !== undefined) {
    body = JSON.stringify(options.body);
    if (!headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
  }
  return new NextRequest(`http://localhost:3000${urlPath}`, {
    method: options?.method ?? "GET",
    headers,
    body,
  });
}

describe("ExamQ บส. 06 XLSX Export & Open Room Deletion", () => {
  describe("BS-06 workbook structure, pagination, chronology, and formula safety", () => {
    it("generates exact Bangkok Excel serial date matching reference 31/12/2026 09:03:00", () => {
      const utcMs = Date.UTC(2026, 11, 31, 2, 3, 0);
      expect(toExcelBangkokSerial(utcMs)).toBeCloseTo(46387.37708333333, 8);
    });

    it("handles 0, 1, 23, 24, 46, and 47+ visits with exact 23 rows/page, repeated headers, and manual rowBreaks", () => {
      const base = Date.UTC(2026, 11, 31, 2, 0, 0);
      for (const [count, expectedPages] of [
        [0, 1],
        [1, 1],
        [23, 1],
        [24, 2],
        [46, 2],
        [47, 3],
      ] as const) {
        const entries: QueueEntry[] = Array.from({ length: count }, (_, i) => ({
          id: `e-${i + 1}`,
          sex: i % 2 === 0 ? "M" : "F",
          studentNumber: String(i + 1).padStart(3, "0"),
          status: "returned",
          submittedBy: "Proctor A",
          createdAt: base + i * 60_000,
          enteredAt: base + i * 60_000 + 30_000,
          returnedAt: base + i * 60_000 + 210_000,
          override: false,
        }));

        const snap = makeSnapshot(entries);
        const plan = planBs06Workbook(snap);
        expect(plan.pageCount).toBe(expectedPages);
        expect(plan.primaryVisits).toHaveLength(count);
        expect(plan.detailRows).toHaveLength(count);

        const buf = buildBs06Xlsx(snap);
        const zip = unzipArchive(buf);
        const wb = zip["xl/workbook.xml"]!;
        const s1 = zip["xl/worksheets/sheet1.xml"]!;
        const s2 = zip["xl/worksheets/sheet2.xml"]!;

        // Active sheet is sheet 1 ("บส. 06")
        expect(wb).toContain('activeTab="0"');
        expect(wb).toContain(`name="${BS06_SHEET_NAME}"`);
        expect(wb).toContain(`name="${BS06_DETAIL_SHEET_NAME}"`);
        expect(wb).toContain(`'${BS06_SHEET_NAME}'!$A$1:$G$${expectedPages * 34}`);
        expect(s1).toContain('tabSelected="1"');
        expect(s1).toContain('paperSize="9"');
        expect(s1).toContain('orientation="portrait"');
        expect(s1).toContain('fitToWidth="1"');
        expect(s1).toContain(`fitToHeight="${expectedPages === 1 ? 1 : 0}"`);

        // Official header repeated exactly once per page, and blank metadata cells NEVER autofilled
        const titleMatches = s1.match(/บันทึกสรุปประจำห้องสอบ/g) ?? [];
        expect(titleMatches).toHaveLength(expectedPages);
        expect(s1).not.toContain("Synthetic Hall 302");
        expect(s1).not.toContain("SYN006");

        // Manual row breaks match pageCount - 1
        if (expectedPages === 1) {
          expect(s1).not.toContain("<rowBreaks");
        } else {
          expect(s1).toContain(`<rowBreaks count="${expectedPages - 1}"`);
          for (let p = 1; p < expectedPages; p += 1) {
            expect(s1).toContain(`<brk id="${p * 34}" max="16383" man="1"/>`);
          }
        }

        // Sequence continues seamlessly across pages up to expectedPages * 23
        expect(s1).toContain(`<c r="B${expectedPages * 34}" s="11" t="n"><v>${expectedPages * 23}</v></c>`);
        if (count >= 24) {
          // Row 24 is first data row on page 2 -> row index 34 + 12 = 46
          expect(s1).toContain('<c r="B46" s="11" t="n"><v>24</v></c>');
          expect(s1).toContain('<c r="F46" s="14" t="inlineStr"><is><t>024</t></is></c>');
        }
        if (count >= 47) {
          // Row 47 is first data row on page 3 -> row index 68 + 12 = 80
          expect(s1).toContain('<c r="B80" s="11" t="n"><v>47</v></c>');
          expect(s1).toContain('<c r="F80" s="14" t="inlineStr"><is><t>047</t></is></c>');
        }

        // Never any formula cells
        expect(s1).not.toContain("<f");
        expect(s2).not.toContain("<f");
      }
    });

    it("enforces departure chronology, repeat visits, tie-breaking, leading zeros, unknown sex, midnight crossing, non-visits, legacy missing enteredAt, and formula literal safety", () => {
      // 2026-12-31 23:50:00 Asia/Bangkok = 2026-12-31T16:50:00Z
      const midnightBase = Date.UTC(2026, 11, 31, 16, 50, 0);
      const entries: QueueEntry[] = [
        // 0: Requested FIRST, departed SECOND (007 first visit, crosses midnight 23:55 -> 00:05)
        {
          id: "e-first-req",
          sex: "M",
          studentNumber: "007",
          status: "returned",
          submittedBy: "Proctor A",
          createdAt: midnightBase,
          enteredAt: midnightBase + 5 * 60_000, // 23:55
          returnedAt: midnightBase + 15 * 60_000, // 00:05 next day
          override: false,
        },
        // 1: Requested SECOND, departed FIRST (018)
        {
          id: "e-early-depart",
          sex: "F",
          studentNumber: "018",
          status: "returned",
          submittedBy: "=HYPERLINK(\"http://bad\",\"x\")",
          createdAt: midnightBase + 1 * 60_000,
          enteredAt: midnightBase + 2 * 60_000, // 23:52 (earliest!)
          returnedAt: midnightBase + 6 * 60_000,
          override: true,
        },
        // 2: Equal enteredAt tie-break #1 (storedIndex 2, studentNumber "Z99")
        {
          id: "e-tie-1",
          sex: "M",
          studentNumber: "Z99",
          status: "in_bathroom", // still away at export!
          submittedBy: "Proctor B",
          createdAt: midnightBase + 8 * 60_000,
          enteredAt: midnightBase + 10 * 60_000,
          returnedAt: null,
          override: false,
        },
        // 3: Equal enteredAt tie-break #2 (storedIndex 3, studentNumber "A01" -> must stay AFTER Z99!)
        {
          id: "e-tie-2",
          sex: "UNKNOWN" as unknown as "M", // unknown/unrecorded sex -> must stay blank!
          studentNumber: "=1+1\nLine2",
          status: "returned",
          submittedBy: "Proctor C",
          createdAt: midnightBase + 9 * 60_000,
          enteredAt: midnightBase + 10 * 60_000,
          returnedAt: midnightBase + 14 * 60_000,
          override: false,
        },
        // 4: Repeat visit by 007 (must NOT deduplicate!)
        {
          id: "e-repeat-007",
          sex: "M",
          studentNumber: "007",
          status: "returned",
          submittedBy: "Proctor A",
          createdAt: midnightBase + 20 * 60_000,
          enteredAt: midnightBase + 21 * 60_000,
          returnedAt: midnightBase + 25 * 60_000,
          override: false,
        },
        // 5: Queued only (never departed -> detail only, blank primarySeq)
        {
          id: "e-queued",
          sex: "F",
          studentNumber: "099",
          status: "queued",
          submittedBy: "Proctor A",
          createdAt: midnightBase + 22 * 60_000,
          enteredAt: null,
          returnedAt: null,
          override: false,
        },
        // 6: Removed/cancelled (detail only, blank primarySeq)
        {
          id: "e-removed",
          sex: "M",
          studentNumber: "088",
          status: "removed",
          submittedBy: "Proctor A",
          createdAt: midnightBase + 23 * 60_000,
          enteredAt: null,
          returnedAt: null,
          override: false,
        },
        // 7: Legacy record marked returned with missing enteredAt -> must NOT fabricate departure or put on primary sheet
        {
          id: "e-legacy-missing",
          sex: "F",
          studentNumber: "055",
          status: "returned",
          submittedBy: "Legacy",
          createdAt: midnightBase + 24 * 60_000,
          enteredAt: null,
          returnedAt: midnightBase + 28 * 60_000,
          override: false,
        },
      ];

      const snap = makeSnapshot(entries);
      const plan = planBs06Workbook(snap);

      // Exactly 5 primary visits in strict departure order + stable tie-break
      expect(plan.primaryVisits.map((v) => v.entryId)).toEqual([
        "e-early-depart", // #1: 018
        "e-first-req", // #2: 007 (1st visit)
        "e-tie-1", // #3: Z99 (still away; storedIndex 2 before 3)
        "e-tie-2", // #4: =1+1\nLine2 (unknown sex -> "")
        "e-repeat-007", // #5: 007 (2nd visit, no deduplication)
      ]);
      expect(plan.primaryVisits[3]!.sexLabel).toBe("");

      // Detail sheet has ALL 8 records: 5 with primarySeq 1..5, then 3 with primarySeq null
      expect(plan.detailRows).toHaveLength(8);
      expect(plan.detailRows.slice(0, 5).map((r) => r.primarySeq)).toEqual([1, 2, 3, 4, 5]);
      expect(plan.detailRows.slice(5).map((r) => r.primarySeq)).toEqual([null, null, null]);

      // Midnight crossing exact duration: 23:55 -> 00:05 = 10 min; wait 23:50 -> 23:55 = 5 min
      const midnightRow = plan.detailRows[1]!;
      expect(midnightRow.waitMinutes).toBe(5);
      expect(midnightRow.awayMinutes).toBe(10);

      // Still away row has null returnedAt & null awayMinutes
      const awayRow = plan.detailRows[2]!;
      expect(awayRow.returnedAt).toBeNull();
      expect(awayRow.awayMinutes).toBeNull();
      expect(awayRow.statusLabel).toBe("กำลังอยู่นอกห้องสอบ");

      // Legacy missing enteredAt flagged explicitly for manual reconciliation
      const legacyRow = plan.detailRows.find((r) => r.entryId === "e-legacy-missing")!;
      expect(legacyRow.primarySeq).toBeNull();
      expect(legacyRow.enteredAt).toBeNull();
      expect(legacyRow.awayMinutes).toBeNull();
      expect(legacyRow.notes).toContain("ไม่พบเวลาออกจริง");

      // Binary XLSX roundtrip checks literal strings & zero formulas
      const zip = unzipArchive(buildBs06Xlsx(snap));
      const s1 = zip["xl/worksheets/sheet1.xml"]!;
      const s2 = zip["xl/worksheets/sheet2.xml"]!;
      expect(s1).not.toContain("<f");
      expect(s2).not.toContain("<f");
      // Formula-like student number stored as literal inlineStr with preserved newline
      expect(s1).toContain('<c r="F15" s="14" t="inlineStr"><is><t xml:space="preserve">=1+1\nLine2</t></is></c>');
      // Unknown sex left blank (no ชาย/หญิง inferred)
      expect(s1).toContain('<c r="G15" s="11"/>');
      // Leading zero preserved as text
      expect(s1).toContain('<c r="F13" s="14" t="inlineStr"><is><t>007</t></is></c>');
      // Formula-like submittedBy stored as literal inlineStr in Detail sheet
      expect(s2).toContain('t="inlineStr"><is><t>=HYPERLINK(&quot;http://bad&quot;,&quot;x&quot;)</t></is></c>');
      // Non-visit row 7 (e-queued) has empty A cell (no primarySeq)
      expect(s2).toContain('<c r="A7" s="22"/>');
    });
  });

  describe("Server-side Export Route (Controller + Staff) and Open Room Deletion API", () => {
    let tempDir = "";
    let prevDataDir: string | undefined;
    let prevDisableRl: string | undefined;

    beforeEach(async () => {
      prevDataDir = process.env.EXAMQ_DATA_DIR;
      prevDisableRl = process.env.EXAMQ_DISABLE_RATE_LIMIT;
      tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "examq-bs06-api-"));
      process.env.EXAMQ_DATA_DIR = tempDir;
      process.env.EXAMQ_DISABLE_RATE_LIMIT = "1";
      resetSessionStoreForTests();
    });

    afterEach(async () => {
      resetSessionStoreForTests();
      if (prevDataDir === undefined) delete process.env.EXAMQ_DATA_DIR;
      else process.env.EXAMQ_DATA_DIR = prevDataDir;
      if (prevDisableRl === undefined) delete process.env.EXAMQ_DISABLE_RATE_LIMIT;
      else process.env.EXAMQ_DISABLE_RATE_LIMIT = prevDisableRl;
      if (tempDir) {
        await fs.rm(tempDir, { recursive: true, force: true });
        tempDir = "";
      }
    });

    it("enforces auth on /export, allows Controller and Staff for XLSX & CSV, and leaks zero secrets", async () => {
      const createRes = await createSessionRoute(
        makeReq("/api/sessions", { method: "POST", body: { roomName: "Hall BS06" } }),
      );
      expect(createRes.status).toBe(201);
      const { sessionId, controllerKey } = (await createRes.json()) as {
        sessionId: string;
        controllerKey: string;
      };

      await updateConfigRoute(
        makeReq(`/api/sessions/${sessionId}/config`, {
          method: "PATCH",
          headers: { "x-controller-key": controllerKey },
          body: { startTimeMs: Date.now() - 40 * 60_000, durationMinutes: 120 },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );

      const joinRes = await joinSessionRoute(
        makeReq(`/api/sessions/${sessionId}/join`, {
          method: "POST",
          body: { label: "Staff Exporter" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      const { staffToken } = (await joinRes.json()) as { staffToken: string };

      const addRes = await submitEntryRoute(
        makeReq(`/api/sessions/${sessionId}/entries`, {
          method: "POST",
          headers: { "x-staff-token": staffToken },
          body: { sex: "M", studentNumber: "007" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      const { entry } = (await addRes.json()) as { entry: QueueEntry };

      await entryActionRoute(
        makeReq(`/api/sessions/${sessionId}/entries/${entry.id}/action`, {
          method: "POST",
          headers: { "x-staff-token": staffToken },
          body: { action: "enter" },
        }),
        { params: Promise.resolve({ id: sessionId, entryId: entry.id }) },
      );

      // Unauthenticated & inherited-property tokens rejected
      const anonRes = await exportRoute(
        makeReq(`/api/sessions/${sessionId}/export?format=xlsx`),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(anonRes.status).toBe(401);

      const protoRes = await exportRoute(
        makeReq(`/api/sessions/${sessionId}/export?format=xlsx`, {
          headers: { "x-staff-token": "toString" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(protoRes.status).toBe(401);

      const badFmtRes = await exportRoute(
        makeReq(`/api/sessions/${sessionId}/export?format=pdf`, {
          headers: { "x-controller-key": controllerKey },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(badFmtRes.status).toBe(400);

      // Controller XLSX export succeeds
      const ctrlXlsx = await exportRoute(
        makeReq(`/api/sessions/${sessionId}/export?format=xlsx`, {
          headers: { "x-controller-key": controllerKey },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(ctrlXlsx.status).toBe(200);
      expect(ctrlXlsx.headers.get("content-type")).toBe(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      expect(ctrlXlsx.headers.get("content-disposition")).toMatch(
        new RegExp(`attachment; filename="examq-bs06-${sessionId}-.*\\.xlsx"`),
      );
      expect(ctrlXlsx.headers.get("cache-control")).toBe("no-store");
      const ctrlBuf = Buffer.from(await ctrlXlsx.arrayBuffer());
      const ctrlZip = unzipArchive(ctrlBuf);
      const allXml = Object.values(ctrlZip).join("\n");
      expect(allXml).toContain("007");
      expect(allXml).not.toContain(controllerKey);
      expect(allXml).not.toContain(staffToken);

      // Staff XLSX and CSV exports also succeed with zero secrets
      const staffXlsx = await exportRoute(
        makeReq(`/api/sessions/${sessionId}/export?format=xlsx`, {
          headers: { "x-staff-token": staffToken },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(staffXlsx.status).toBe(200);

      const staffCsv = await exportRoute(
        makeReq(`/api/sessions/${sessionId}/export?format=csv&locale=th`, {
          headers: { "x-staff-token": staffToken },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(staffCsv.status).toBe(200);
      expect(staffCsv.headers.get("content-type")).toContain("text/csv");
      const csvText = await staffCsv.text();
      expect(csvText).toContain("007");
      expect(csvText).not.toContain(controllerKey);
      expect(csvText).not.toContain(staffToken);
    });

    it("allows room deletion by anyone with matching 6-char room code confirmation while keeping unconfirmed/wrong-key DELETE protected", async () => {
      const createRes = await createSessionRoute(
        makeReq("/api/sessions", { method: "POST", body: { roomName: "Orphaned Room" } }),
      );
      const { sessionId, controllerKey } = (await createRes.json()) as {
        sessionId: string;
        controllerKey: string;
      };

      // Missing both controller key and confirm code -> 401
      const noAuthDel = await deleteSessionRoute(
        makeReq(`/api/sessions/${sessionId}`, { method: "DELETE" }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(noAuthDel.status).toBe(401);

      // Wrong controller key -> 403
      const badKeyDel = await deleteSessionRoute(
        makeReq(`/api/sessions/${sessionId}`, {
          method: "DELETE",
          headers: { "x-controller-key": "wrong-key" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(badKeyDel.status).toBe(403);

      // Mismatched confirm room code -> 403
      const badCodeDel = await deleteSessionRoute(
        makeReq(`/api/sessions/${sessionId}`, {
          method: "DELETE",
          headers: { "x-confirm-room-code": "ZZZZZZ" },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(badCodeDel.status).toBe(403);

      // Matching 6-char room code (lowercase + separator tolerant) deletes cleanly even without controllerKey!
      const formattedCode = `${sessionId.slice(0, 3).toLowerCase()} · ${sessionId.slice(3).toLowerCase()}`;
      const openDel = await deleteSessionRoute(
        makeReq(`/api/sessions/${sessionId}`, {
          method: "DELETE",
          headers: { "x-confirm-room-code": formattedCode },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(openDel.status).toBe(200);

      // Confirm room is gone (404)
      const afterDel = await getSessionRoute(
        makeReq(`/api/sessions/${sessionId}`, {
          headers: { "x-controller-key": controllerKey },
        }),
        { params: Promise.resolve({ id: sessionId }) },
      );
      expect(afterDel.status).toBe(404);
    });
  });
});
