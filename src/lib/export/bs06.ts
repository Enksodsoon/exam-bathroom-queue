import type { QueueEntry, SessionSnapshot } from "@/lib/domain/types";
import { buildZipArchive } from "./zip";

export const BS06_SHEET_NAME = "บส. 06";
export const BS06_DETAIL_SHEET_NAME = "รายละเอียด";
export const BS06_ROWS_PER_PAGE = 23;
export const BS06_PAGE_BLOCK_ROWS = 34;

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const MS_PER_DAY = 86_400_000;
const EXCEL_EPOCH_DAYS = 25_569; // 1970-01-01 in Excel 1900 date system

export interface Bs06PrimaryVisit {
  primarySeq: number;
  entryId: string;
  storedIndex: number;
  studentNumber: string;
  sexLabel: "ชาย" | "หญิง" | "";
  enteredAt: number;
}

export interface Bs06DetailRow {
  primarySeq: number | null;
  entryId: string;
  storedIndex: number;
  studentNumber: string;
  sexLabel: "ชาย" | "หญิง" | "";
  createdAt: number | null;
  enteredAt: number | null;
  returnedAt: number | null;
  waitMinutes: number | null;
  awayMinutes: number | null;
  statusLabel: string;
  submittedBy: string;
  overrideLabel: string;
  notes: string;
}

export interface Bs06WorkbookPlan {
  primaryVisits: Bs06PrimaryVisit[];
  detailRows: Bs06DetailRow[];
  pageCount: number;
}

function isValidTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function mapSexLabel(sex: unknown): "ชาย" | "หญิง" | "" {
  if (sex === "M") return "ชาย";
  if (sex === "F") return "หญิง";
  return "";
}

function roundMinutes(deltaMs: number): number {
  return Math.round((deltaMs / 60_000) * 100) / 100;
}

/**
 * Convert UTC epoch ms to an Excel serial date representing Asia/Bangkok (UTC+07:00) wall time.
 */
export function toExcelBangkokSerial(epochMs: number): number {
  return (epochMs + BANGKOK_OFFSET_MS) / MS_PER_DAY + EXCEL_EPOCH_DAYS;
}

/**
 * Format UTC epoch ms as YYYYMMDD-HHMMSS in Asia/Bangkok (UTC+07:00) for safe filenames.
 */
export function formatBangkokFilenameStamp(epochMs: number): string {
  const safeMs = Number.isFinite(epochMs) ? epochMs : Date.now();
  const dt = new Date(safeMs + BANGKOK_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}-${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}${pad(dt.getUTCSeconds())}`;
}

export function buildExportFilename(
  roomCode: string,
  epochMs: number,
  format: "xlsx" | "csv",
): string {
  const safeCode =
    roomCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "")
      .slice(0, 16) || "ROOM";
  const stamp = formatBangkokFilenameStamp(epochMs);
  return format === "xlsx"
    ? `examq-bs06-${safeCode}-${stamp}.xlsx`
    : `examq-log-${safeCode}-${stamp}.csv`;
}

/**
 * Deterministically map canonical session entries to BS-06 primary-sheet visits
 * and the complete detail sheet. Never invents timestamps or deduplicates repeat visits.
 */
export function planBs06Workbook(snapshot: SessionSnapshot): Bs06WorkbookPlan {
  interface IndexedEntry {
    entry: QueueEntry;
    storedIndex: number;
  }

  const indexed: IndexedEntry[] = (snapshot.entries ?? []).map((entry, idx) => ({
    entry,
    storedIndex: idx,
  }));

  const actualDepartureItems: IndexedEntry[] = [];
  const nonPrimaryItems: IndexedEntry[] = [];

  for (const item of indexed) {
    const { entry } = item;
    const isActiveOrCompletedVisit =
      entry.status === "in_bathroom" || entry.status === "returned";

    if (isActiveOrCompletedVisit && isValidTimestamp(entry.enteredAt)) {
      actualDepartureItems.push(item);
    } else {
      nonPrimaryItems.push(item);
    }
  }

  // Primary sheet order: ascending actual departure time, stable tie-breaker by storedIndex then id
  actualDepartureItems.sort((a, b) => {
    const diff = (a.entry.enteredAt as number) - (b.entry.enteredAt as number);
    if (diff !== 0) return diff;
    if (a.storedIndex !== b.storedIndex) return a.storedIndex - b.storedIndex;
    return a.entry.id.localeCompare(b.entry.id);
  });

  // Non-primary order on detail sheet: ascending request time, stable tie-breaker
  nonPrimaryItems.sort((a, b) => {
    const aCreated = isValidTimestamp(a.entry.createdAt) ? a.entry.createdAt : Number.MAX_SAFE_INTEGER;
    const bCreated = isValidTimestamp(b.entry.createdAt) ? b.entry.createdAt : Number.MAX_SAFE_INTEGER;
    if (aCreated !== bCreated) return aCreated - bCreated;
    if (a.storedIndex !== b.storedIndex) return a.storedIndex - b.storedIndex;
    return a.entry.id.localeCompare(b.entry.id);
  });

  const primaryVisits: Bs06PrimaryVisit[] = actualDepartureItems.map(
    ({ entry, storedIndex }, idx) => ({
      primarySeq: idx + 1,
      entryId: entry.id,
      storedIndex,
      studentNumber: typeof entry.studentNumber === "string" ? entry.studentNumber : "",
      sexLabel: mapSexLabel(entry.sex),
      enteredAt: entry.enteredAt as number,
    }),
  );

  const buildDetailRow = (
    item: IndexedEntry,
    primarySeq: number | null,
  ): Bs06DetailRow => {
    const { entry, storedIndex } = item;
    const createdAt = isValidTimestamp(entry.createdAt) ? entry.createdAt : null;
    const enteredAt = isValidTimestamp(entry.enteredAt) ? entry.enteredAt : null;
    const returnedAt = isValidTimestamp(entry.returnedAt) ? entry.returnedAt : null;

    const noteParts: string[] = [];

    let waitMinutes: number | null = null;
    if (createdAt !== null && enteredAt !== null) {
      if (enteredAt >= createdAt) {
        waitMinutes = roundMinutes(enteredAt - createdAt);
      } else {
        noteParts.push("เวลาออกก่อนเวลาขอเข้าคิว — ไม่คำนวณเวลารอ");
      }
    }

    let awayMinutes: number | null = null;
    if (enteredAt !== null && returnedAt !== null) {
      if (returnedAt >= enteredAt) {
        awayMinutes = roundMinutes(returnedAt - enteredAt);
      } else {
        noteParts.push("เวลากลับก่อนเวลาออก — ไม่คำนวณระยะเวลา");
      }
    }

    let statusLabel: string;
    if (entry.status === "returned") {
      if (enteredAt === null) {
        statusLabel = "ไม่พบเวลาออกจริง (กลับแล้ว)";
        noteParts.push("ไม่พบเวลาออกจริง — ต้องตรวจสอบและลงแบบ บส. 06 ด้วยตนเอง");
      } else {
        statusLabel = "กลับเข้าห้องสอบแล้ว";
      }
    } else if (entry.status === "in_bathroom") {
      if (enteredAt === null) {
        statusLabel = "ไม่พบเวลาออกจริง (กำลังอยู่นอกห้อง)";
        noteParts.push("ไม่พบเวลาออกจริง — ต้องตรวจสอบและลงแบบ บส. 06 ด้วยตนเอง");
      } else {
        statusLabel = "กำลังอยู่นอกห้องสอบ";
        noteParts.push("ยังไม่อยู่ในห้องสอบ ณ เวลาส่งออก");
      }
    } else if (entry.status === "queued") {
      statusLabel = "รอคิว (ยังไม่ได้ออก)";
    } else if (entry.status === "removed") {
      statusLabel = "ยกเลิก/ลบรายการ";
      if (enteredAt !== null) {
        noteParts.push("ลบรายการหลังมีเวลาออก — ตรวจสอบด้วยตนเอง");
      }
    } else {
      statusLabel = String(entry.status ?? "");
    }

    return {
      primarySeq,
      entryId: entry.id,
      storedIndex,
      studentNumber: typeof entry.studentNumber === "string" ? entry.studentNumber : "",
      sexLabel: mapSexLabel(entry.sex),
      createdAt,
      enteredAt,
      returnedAt,
      waitMinutes,
      awayMinutes,
      statusLabel,
      submittedBy: typeof entry.submittedBy === "string" ? entry.submittedBy : "",
      overrideLabel: entry.override ? "ใช่" : "",
      notes: noteParts.join(" • "),
    };
  };

  const detailRows: Bs06DetailRow[] = [
    ...actualDepartureItems.map((item, idx) => buildDetailRow(item, idx + 1)),
    ...nonPrimaryItems.map((item) => buildDetailRow(item, null)),
  ];

  const pageCount = Math.max(
    1,
    Math.ceil(primaryVisits.length / BS06_ROWS_PER_PAGE),
  );

  return {
    primaryVisits,
    detailRows,
    pageCount,
  };
}

/**
 * Escape XML text safely and strip illegal XML 1.0 control characters while preserving
 * tabs (0x09), newlines (0x0A), and all Unicode/Thai characters.
 */
function escapeXmlText(value: string): string {
  // Normalize CRLF/CR to LF and remove disallowed XML 1.0 control chars
  const cleaned = value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "");
  return cleaned
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function inlineStrCell(ref: string, style: number, text: string): string {
  if (text.length === 0) {
    return `<c r="${ref}" s="${style}"/>`;
  }
  const needsPreserve = /^\s|\s$|\n|\t|  /.test(text);
  const preserveAttr = needsPreserve ? ' xml:space="preserve"' : "";
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t${preserveAttr}>${escapeXmlText(text)}</t></is></c>`;
}

function numCell(ref: string, style: number, value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return `<c r="${ref}" s="${style}"/>`;
  }
  return `<c r="${ref}" s="${style}" t="n"><v>${value}</v></c>`;
}

function emptyCell(ref: string, style: number): string {
  return `<c r="${ref}" s="${style}"/>`;
}

function buildStylesXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    '<numFmts count="1">',
    '<numFmt numFmtId="165" formatCode="dd/mm/yyyy hh:mm:ss"/>',
    "</numFmts>",
    '<fonts count="9">',
    '<font><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="13"/><color rgb="FF000000"/><name val="TH Sarabun New"/></font>',
    '<font><b/><sz val="19"/><color rgb="FF000000"/><name val="TH Sarabun New"/></font>',
    '<font><b/><sz val="16"/><color rgb="FF000000"/><name val="TH Sarabun New"/></font>',
    '<font><b/><sz val="17"/><color rgb="FF000000"/><name val="TH Sarabun New"/></font>',
    '<font><sz val="15"/><color rgb="FF000000"/><name val="TH Sarabun New"/></font>',
    '<font><b/><sz val="15"/><color rgb="FF000000"/><name val="TH Sarabun New"/></font>',
    '<font><sz val="14"/><color rgb="FF000000"/><name val="TH Sarabun New"/></font>',
    '<font><b/><sz val="13"/><color rgb="FF64748B"/><name val="TH Sarabun New"/></font>',
    "</fonts>",
    '<fills count="4">',
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF3F6FA"/></patternFill></fill>',
    "</fills>",
    '<borders count="5">',
    "<border><left/><right/><top/><bottom/><diagonal/></border>",
    '<border><left/><right/><top/><bottom style="dotted"><color rgb="FF333333"/></bottom><diagonal/></border>',
    '<border><left style="thin"><color rgb="FF333333"/></left><right style="thin"><color rgb="FF333333"/></right><top style="thin"><color rgb="FF333333"/></top><bottom style="thin"><color rgb="FF333333"/></bottom><diagonal/></border>',
    '<border><left style="medium"><color rgb="FF333333"/></left><right style="thin"><color rgb="FF333333"/></right><top style="thin"><color rgb="FF333333"/></top><bottom style="thin"><color rgb="FF333333"/></bottom><diagonal/></border>',
    '<border><left/><right/><top/><bottom style="medium"><color rgb="FF333333"/></bottom><diagonal/></border>',
    "</borders>",
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
    '<cellXfs count="27">',
    // 0: default
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    // 1: top-right code "บส. 06"
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    // 2: main title
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    // 3: semester/year
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    // 4: faculty
    '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
    // 5: metadata label (left)
    '<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    // 6: metadata dotted blank line (first cell of merged D:G)
    '<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    // 7: metadata dotted blank continuation
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>',
    // 8: unlabeled A header cell (no border)
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 9: official table header cell (thin border)
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 10: appended column F header cell (medium left divider border)
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="3" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 11: data cell centered, thin border (A, B, G)
    '<xf numFmtId="0" fontId="5" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 12: data cell left, text format @, thin border (C เลขประจำตัว)
    '<xf numFmtId="49" fontId="5" fillId="0" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>',
    // 13: data cell left, thin border (D, E)
    '<xf numFmtId="0" fontId="5" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>',
    // 14: appended column F data cell centered, text format @, medium left border
    '<xf numFmtId="49" fontId="5" fillId="0" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 15: detail sheet header
    '<xf numFmtId="0" fontId="6" fillId="2" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    // 16: detail sheet muted timezone/disclaimer note
    '<xf numFmtId="0" fontId="8" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    // 17..21: detail odd row (white fill) — center, text @, datetime, numeric 0.00, left
    '<xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="49" fontId="7" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="165" fontId="7" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="2" fontId="7" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>',
    // 22..26: detail even row (tinted #F3F6FA fill) — center, text @, datetime, numeric 0.00, left
    '<xf numFmtId="0" fontId="7" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="49" fontId="7" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="165" fontId="7" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="2" fontId="7" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="0" fontId="7" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>',
    "</cellXfs>",
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>',
    "</styleSheet>",
  ].join("");
}

function buildPrimarySheetXml(plan: Bs06WorkbookPlan): string {
  const rows: string[] = [];
  const merges: string[] = [];
  const rowBreaks: number[] = [];

  for (let p = 0; p < plan.pageCount; p += 1) {
    const base = p * BS06_PAGE_BLOCK_ROWS;

    // Row +1: บส. 06
    const r1 = base + 1;
    rows.push(
      `<row r="${r1}" ht="17" customHeight="1">${inlineStrCell(`F${r1}`, 1, "บส. 06")}${emptyCell(`G${r1}`, 1)}</row>`,
    );
    merges.push(`F${r1}:G${r1}`);

    // Row +2: บันทึกสรุปประจำห้องสอบ
    const r2 = base + 2;
    rows.push(
      `<row r="${r2}" ht="24" customHeight="1">${inlineStrCell(`A${r2}`, 2, "บันทึกสรุปประจำห้องสอบ")}</row>`,
    );
    merges.push(`A${r2}:G${r2}`);

    // Row +3: ภาคการศึกษา ................ ปีการศึกษา 25 ................
    const r3 = base + 3;
    rows.push(
      `<row r="${r3}" ht="22" customHeight="1">${inlineStrCell(`A${r3}`, 3, "ภาคการศึกษา ................ ปีการศึกษา 25 ................")}</row>`,
    );
    merges.push(`A${r3}:G${r3}`);

    // Row +4: คณะแพทยศาสตร์จุฬาลงกรณ์มหาวิทยาลัย
    const r4 = base + 4;
    rows.push(
      `<row r="${r4}" ht="24" customHeight="1">${inlineStrCell(`A${r4}`, 4, "คณะแพทยศาสตร์จุฬาลงกรณ์มหาวิทยาลัย")}</row>`,
    );
    merges.push(`A${r4}:G${r4}`);

    // Row +5: blank spacer
    const r5 = base + 5;
    rows.push(`<row r="${r5}" ht="7" customHeight="1"/>`);

    // Rows +6..+9: writable blank metadata lines (NEVER autofilled!)
    const metaLabels = [
      "รหัสวิชา",
      "ชื่อรายวิชา",
      "วันเดือนปีและเวลาสอบ",
      "สถานที่สอบ (ห้อง/อาคาร)",
    ];
    for (let m = 0; m < metaLabels.length; m += 1) {
      const rm = base + 6 + m;
      rows.push(
        `<row r="${rm}" ht="20" customHeight="1">${inlineStrCell(`A${rm}`, 5, metaLabels[m]!)}${emptyCell(`D${rm}`, 6)}${emptyCell(`E${rm}`, 7)}${emptyCell(`F${rm}`, 7)}${emptyCell(`G${rm}`, 7)}</row>`,
      );
      merges.push(`A${rm}:C${rm}`, `D${rm}:G${rm}`);
    }

    // Row +10: blank spacer
    const r10 = base + 10;
    rows.push(`<row r="${r10}" ht="7" customHeight="1"/>`);

    // Row +11: Table column headings
    const r11 = base + 11;
    rows.push(
      `<row r="${r11}" ht="33" customHeight="1">` +
        emptyCell(`A${r11}`, 8) +
        inlineStrCell(`B${r11}`, 9, "ลำดับที่") +
        inlineStrCell(`C${r11}`, 9, "เลขประจำตัว") +
        inlineStrCell(`D${r11}`, 9, "ชื่อ-นามสกุล") +
        inlineStrCell(`E${r11}`, 9, "ปัญหาที่พบในห้องสอบ/ไม่มีบัตร (ทุกกรณี)") +
        inlineStrCell(`F${r11}`, 10, "หมายเลข") +
        inlineStrCell(`G${r11}`, 9, "เพศ") +
        "</row>",
    );

    // Rows +12..+34: 23 numbered lines per page
    for (let i = 0; i < BS06_ROWS_PER_PAGE; i += 1) {
      const rRow = base + 12 + i;
      const seqNum = p * BS06_ROWS_PER_PAGE + i + 1;
      const visit = plan.primaryVisits[seqNum - 1] ?? null;

      rows.push(
        `<row r="${rRow}" ht="25" customHeight="1">` +
          emptyCell(`A${rRow}`, 11) +
          numCell(`B${rRow}`, 11, seqNum) +
          emptyCell(`C${rRow}`, 12) +
          emptyCell(`D${rRow}`, 13) +
          emptyCell(`E${rRow}`, 13) +
          (visit
            ? inlineStrCell(`F${rRow}`, 14, visit.studentNumber)
            : emptyCell(`F${rRow}`, 14)) +
          (visit && visit.sexLabel
            ? inlineStrCell(`G${rRow}`, 11, visit.sexLabel)
            : emptyCell(`G${rRow}`, 11)) +
          "</row>",
      );
    }

    if (p < plan.pageCount - 1) {
      rowBreaks.push(base + BS06_PAGE_BLOCK_ROWS);
    }
  }

  const lastRow = plan.pageCount * BS06_PAGE_BLOCK_ROWS;
  const rowBreaksXml =
    rowBreaks.length > 0
      ? `<rowBreaks count="${rowBreaks.length}" manualBreakCount="${rowBreaks.length}">${rowBreaks.map((r) => `<brk id="${r}" max="16383" man="1"/>`).join("")}</rowBreaks>`
      : "";

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    '<sheetPr><outlinePr summaryBelow="1" summaryRight="1"/><pageSetUpPr autoPageBreaks="0" fitToPage="1"/></sheetPr>',
    `<dimension ref="A1:G${lastRow}"/>`,
    '<sheetViews><sheetView tabSelected="1" showGridLines="0" zoomScale="90" workbookViewId="0"><selection activeCell="A1" sqref="A1"/></sheetView></sheetViews>',
    '<sheetFormatPr baseColWidth="8" defaultRowHeight="15"/>',
    "<cols>",
    '<col min="1" max="1" width="5.4" customWidth="1"/>',
    '<col min="2" max="2" width="6.8" customWidth="1"/>',
    '<col min="3" max="3" width="15.5" customWidth="1"/>',
    '<col min="4" max="4" width="17.6" customWidth="1"/>',
    '<col min="5" max="5" width="28" customWidth="1"/>',
    '<col min="6" max="6" width="11" customWidth="1"/>',
    '<col min="7" max="7" width="9" customWidth="1"/>',
    "</cols>",
    `<sheetData>${rows.join("")}</sheetData>`,
    `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>`,
    '<printOptions horizontalCentered="1"/>',
    '<pageMargins left="0.25" right="0.25" top="0.35" bottom="0.35" header="0.15" footer="0.15"/>',
    `<pageSetup orientation="portrait" paperSize="9" fitToWidth="1" fitToHeight="${plan.pageCount === 1 ? 1 : 0}"/>`,
    rowBreaksXml,
    "</worksheet>",
  ].join("");
}

function buildDetailSheetXml(plan: Bs06WorkbookPlan): string {
  const rows: string[] = [];

  // Header row (A1:L1) + timezone/disclaimer note in N1 (outside autoFilter)
  rows.push(
    '<row r="1" ht="33" customHeight="1">' +
      inlineStrCell("A1", 15, "ลำดับที่ บส. 06") +
      inlineStrCell("B1", 15, "หมายเลข") +
      inlineStrCell("C1", 15, "เพศ") +
      inlineStrCell("D1", 15, "เวลาขอเข้าห้องน้ำ") +
      inlineStrCell("E1", 15, "เวลาออกจากห้องสอบ") +
      inlineStrCell("F1", 15, "เวลากลับเข้าห้องสอบ") +
      inlineStrCell("G1", 15, "เวลารอ (นาที)") +
      inlineStrCell("H1", 15, "ระยะเวลาอยู่นอกห้องสอบ (นาที)") +
      inlineStrCell("I1", 15, "สถานะ") +
      inlineStrCell("J1", 15, "ผู้บันทึก") +
      inlineStrCell("K1", 15, "นอกช่วงเวลา") +
      inlineStrCell("L1", 15, "หมายเหตุ") +
      inlineStrCell(
        "N1",
        16,
        "เวลาประเทศไทย Asia/Bangkok (UTC+07:00) • บันทึกคิวห้องน้ำเท่านั้น ไม่ใช่การยืนยันตัวตน",
      ) +
      "</row>",
  );

  plan.detailRows.forEach((row, idx) => {
    const r = idx + 2;
    const isEven = idx % 2 === 1;
    const sCenter = isEven ? 22 : 17;
    const sText = isEven ? 23 : 18;
    const sDate = isEven ? 24 : 19;
    const sNum = isEven ? 25 : 20;
    const sLeft = isEven ? 26 : 21;

    rows.push(
      `<row r="${r}" ht="24" customHeight="1">` +
        numCell(`A${r}`, sCenter, row.primarySeq) +
        inlineStrCell(`B${r}`, sText, row.studentNumber) +
        inlineStrCell(`C${r}`, sCenter, row.sexLabel) +
        numCell(
          `D${r}`,
          sDate,
          row.createdAt !== null ? toExcelBangkokSerial(row.createdAt) : null,
        ) +
        numCell(
          `E${r}`,
          sDate,
          row.enteredAt !== null ? toExcelBangkokSerial(row.enteredAt) : null,
        ) +
        numCell(
          `F${r}`,
          sDate,
          row.returnedAt !== null ? toExcelBangkokSerial(row.returnedAt) : null,
        ) +
        numCell(`G${r}`, sNum, row.waitMinutes) +
        numCell(`H${r}`, sNum, row.awayMinutes) +
        inlineStrCell(`I${r}`, sCenter, row.statusLabel) +
        inlineStrCell(`J${r}`, sLeft, row.submittedBy) +
        inlineStrCell(`K${r}`, sCenter, row.overrideLabel) +
        inlineStrCell(`L${r}`, sLeft, row.notes) +
        "</row>",
    );
  });

  const lastDataRow = Math.max(2, plan.detailRows.length + 1);
  const dimensionLastRow = Math.max(1, plan.detailRows.length + 1);

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    '<sheetPr><outlinePr summaryBelow="1" summaryRight="1"/><pageSetUpPr fitToPage="1"/></sheetPr>',
    `<dimension ref="A1:N${dimensionLastRow}"/>`,
    '<sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="2" ySplit="1" topLeftCell="C2" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="A1" sqref="A1"/></sheetView></sheetViews>',
    '<sheetFormatPr baseColWidth="8" defaultRowHeight="15"/>',
    "<cols>",
    '<col min="1" max="1" width="14" customWidth="1"/>',
    '<col min="2" max="2" width="13" customWidth="1"/>',
    '<col min="3" max="3" width="11" customWidth="1"/>',
    '<col min="4" max="4" width="23" customWidth="1"/>',
    '<col min="5" max="5" width="23" customWidth="1"/>',
    '<col min="6" max="6" width="23" customWidth="1"/>',
    '<col min="7" max="7" width="16" customWidth="1"/>',
    '<col min="8" max="8" width="29" customWidth="1"/>',
    '<col min="9" max="9" width="26" customWidth="1"/>',
    '<col min="10" max="10" width="20" customWidth="1"/>',
    '<col min="11" max="11" width="14" customWidth="1"/>',
    '<col min="12" max="12" width="38" customWidth="1"/>',
    "</cols>",
    `<sheetData>${rows.join("")}</sheetData>`,
    `<autoFilter ref="A1:L${lastDataRow}"/>`,
    '<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>',
    '<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>',
    "</worksheet>",
  ].join("");
}

function buildWorkbookXml(plan: Bs06WorkbookPlan): string {
  const primaryLastRow = plan.pageCount * BS06_PAGE_BLOCK_ROWS;
  const detailLastRow = Math.max(2, plan.detailRows.length + 1);

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
    "<workbookPr/>",
    '<bookViews><workbookView visibility="visible" minimized="0" showHorizontalScroll="1" showVerticalScroll="1" showSheetTabs="1" tabRatio="600" firstSheet="0" activeTab="0" autoFilterDateGrouping="1"/></bookViews>',
    "<sheets>",
    `<sheet name="${BS06_SHEET_NAME}" sheetId="1" state="visible" r:id="rId1"/>`,
    `<sheet name="${BS06_DETAIL_SHEET_NAME}" sheetId="2" state="visible" r:id="rId2"/>`,
    "</sheets>",
    "<definedNames>",
    `<definedName name="_xlnm.Print_Area" localSheetId="0">'${BS06_SHEET_NAME}'!$A$1:$G$${primaryLastRow}</definedName>`,
    `<definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">'${BS06_DETAIL_SHEET_NAME}'!$A$1:$L$${detailLastRow}</definedName>`,
    `<definedName name="_xlnm.Print_Titles" localSheetId="1">'${BS06_DETAIL_SHEET_NAME}'!$1:$1</definedName>`,
    "</definedNames>",
    '<calcPr calcId="124519" fullCalcOnLoad="1"/>',
    "</workbook>",
  ].join("");
}

function buildContentTypesXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
    '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>',
    "</Types>",
  ].join("");
}

function buildRootRelsXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>',
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>',
    "</Relationships>",
  ].join("");
}

function buildWorkbookRelsXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>',
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>',
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    "</Relationships>",
  ].join("");
}

function buildCorePropsXml(createdIso: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
    "<dc:creator>ExamQ</dc:creator>",
    "<cp:lastModifiedBy>ExamQ</cp:lastModifiedBy>",
    `<dcterms:created xsi:type="dcterms:W3CDTF">${createdIso}</dcterms:created>`,
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${createdIso}</dcterms:modified>`,
    "</cp:coreProperties>",
  ].join("");
}

function buildAppPropsXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">',
    "<Application>ExamQ</Application>",
    `<TitlesOfParts><vt:vector size="2" baseType="lpstr"><vt:lpstr>${BS06_SHEET_NAME}</vt:lpstr><vt:lpstr>${BS06_DETAIL_SHEET_NAME}</vt:lpstr></vt:vector></TitlesOfParts>`,
    "</Properties>",
  ].join("");
}

/**
 * Generate a native OOXML (.xlsx) workbook for ExamQ บส. 06 export.
 * Contains two sheets: "บส. 06" (active on open, A4 portrait, 23 rows/page)
 * and "รายละเอียด" (complete visit & non-visit audit log in UTC+07:00).
 */
export function buildBs06Xlsx(snapshot: SessionSnapshot): Buffer {
  const plan = planBs06Workbook(snapshot);
  const nowDate = Number.isFinite(snapshot.serverNowMs)
    ? new Date(snapshot.serverNowMs)
    : new Date();
  const iso = nowDate.toISOString();

  return buildZipArchive(
    [
      { name: "[Content_Types].xml", data: buildContentTypesXml() },
      { name: "_rels/.rels", data: buildRootRelsXml() },
      { name: "docProps/core.xml", data: buildCorePropsXml(iso) },
      { name: "docProps/app.xml", data: buildAppPropsXml() },
      { name: "xl/workbook.xml", data: buildWorkbookXml(plan) },
      { name: "xl/_rels/workbook.xml.rels", data: buildWorkbookRelsXml() },
      { name: "xl/styles.xml", data: buildStylesXml() },
      { name: "xl/worksheets/sheet1.xml", data: buildPrimarySheetXml(plan) },
      { name: "xl/worksheets/sheet2.xml", data: buildDetailSheetXml(plan) },
    ],
    nowDate,
  );
}
