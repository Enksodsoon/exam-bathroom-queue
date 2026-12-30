import { describe, expect, it } from "vitest";
import { buildSessionCsv } from "@/lib/client/exportCsv";
import type { QueueEntry, SessionSnapshot, StaffMember } from "@/lib/domain/types";

function parseCsv(csvWithBom: string): string[][] {
  const input = csvWithBom.startsWith("\uFEFF") ? csvWithBom.slice(1) : csvWithBom;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" && input[i + 1] === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i += 1;
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field);
  rows.push(row);
  return rows;
}

function makeSyntheticSnapshot(
  entries: Array<Pick<QueueEntry, "studentNumber" | "submittedBy"> & Partial<QueueEntry>>,
  staff: Array<Pick<StaffMember, "label"> & Partial<StaffMember>> = [],
): SessionSnapshot {
  const t0 = 1_700_000_000_000;
  return {
    id: "syn-csv-session",
    roomCode: "SYNCSV",
    roomName: "Synthetic Hall",
    createdAt: t0,
    version: 2,
    clearedSeq: 0,
    serverNowMs: t0 + 60_000,
    effectiveNowMs: t0 + 60_000,
    windowStatus: "ALLOWED",
    examConfig: {
      startTimeMs: t0 - 40 * 60_000,
      durationMinutes: 120,
      firstBlockMinutes: 30,
      lastBlockMinutes: 20,
      clockOffsetMs: 0,
    },
    staff: staff.map((s, idx) => ({
      id: s.id ?? `syn-staff-${idx + 1}`,
      label: s.label,
      joinedAt: s.joinedAt ?? t0,
      lastSeenAt: s.lastSeenAt ?? t0 + 1000,
    })),
    entries: entries.map((e, idx) => ({
      id: e.id ?? `syn-entry-${idx + 1}`,
      sex: e.sex ?? "M",
      studentNumber: e.studentNumber,
      status: e.status ?? "returned",
      submittedBy: e.submittedBy,
      createdAt: e.createdAt ?? t0 + (idx + 1) * 1000,
      enteredAt: e.enteredAt ?? t0 + (idx + 1) * 1000 + 500,
      returnedAt: e.returnedAt ?? t0 + (idx + 1) * 1000 + 60_500,
      override: e.override ?? false,
    })),
    nextBySex: { M: null, F: null },
    lastNextAlert: null,
  };
}

describe("buildSessionCsv formula neutralization & RFC 4180 quoting regressions", () => {
  it("neutralizes direct leading formula operators (=, +, -, @) and quotes embedded commas/quotes", () => {
    const snapshot = makeSyntheticSnapshot(
      [
        { studentNumber: "=1+1", submittedBy: "+Proctor" },
        { studentNumber: "-2+3", submittedBy: "@Proctor" },
        { studentNumber: '=HYPERLINK("https://example.invalid","x")', submittedBy: "SYN-Staff" },
      ],
      [{ label: "=StaffLead" }],
    );

    const csv = buildSessionCsv(snapshot, "en");
    const rows = parseCsv(csv);
    const headerRowIndex = rows.findIndex((r) => r[0] === "Seq");
    expect(headerRowIndex).toBeGreaterThan(0);

    const staffRow = rows.find((r) => r[0] === "Connected Staff");
    expect(staffRow?.[1]).toBe("'=StaffLead");

    const dataRows = rows.slice(headerRowIndex + 1);
    expect(dataRows).toHaveLength(3);
    expect(dataRows[0][1]).toBe("'=1+1");
    expect(dataRows[0][4]).toBe("'+Proctor");
    expect(dataRows[1][1]).toBe("'-2+3");
    expect(dataRows[1][4]).toBe("'@Proctor");
    expect(dataRows[2][1]).toBe('\'=HYPERLINK("https://example.invalid","x")');
  });

  it("neutralizes formula payloads preceded by real tab, CR, LF, or spaces and leading tab/CR control chars", () => {
    const snapshot = makeSyntheticSnapshot([
      { studentNumber: "\t=1+1", submittedBy: "  +1+1" },
      { studentNumber: "\r=1+1", submittedBy: "\n-2+3" },
      { studentNumber: "\n@SUM(A1:A2)", submittedBy: "\tSYN-CTRL" },
      { studentNumber: "\rSYN-CR", submittedBy: "SYN-Staff" },
    ]);

    const csv = buildSessionCsv(snapshot, "en");
    const rows = parseCsv(csv);
    const headerRowIndex = rows.findIndex((r) => r[0] === "Seq");
    const dataRows = rows.slice(headerRowIndex + 1);

    // Every entry must remain a single 13-column row (embedded CR/LF must be properly quoted)
    expect(dataRows).toHaveLength(4);
    for (const r of dataRows) {
      expect(r).toHaveLength(13);
    }

    expect(dataRows[0][1]).toBe("'\t=1+1");
    expect(dataRows[0][4]).toBe("'  +1+1");
    expect(dataRows[1][1]).toBe("'\r=1+1");
    expect(dataRows[1][4]).toBe("'\n-2+3");
    expect(dataRows[2][1]).toBe("'\n@SUM(A1:A2)");
    expect(dataRows[2][4]).toBe("'\tSYN-CTRL");
    expect(dataRows[3][1]).toBe("'\rSYN-CR");
  });

  it("does NOT corrupt benign identifiers starting with literal t, r, or n before -, =, +, or @", () => {
    const snapshot = makeSyntheticSnapshot(
      [
        { studentNumber: "r-101", submittedBy: "t-01" },
        { studentNumber: "n-5", submittedBy: "tr-09" },
        { studentNumber: "nr=1", submittedBy: "rt+2" },
        { studentNumber: "nn@room", submittedBy: "Proctor Demo A" },
      ],
      [{ label: "r-101" }, { label: "t-01" }],
    );

    const csv = buildSessionCsv(snapshot, "en");
    const rows = parseCsv(csv);
    const headerRowIndex = rows.findIndex((r) => r[0] === "Seq");
    const dataRows = rows.slice(headerRowIndex + 1);

    expect(dataRows[0][1]).toBe("r-101");
    expect(dataRows[0][4]).toBe("t-01");
    expect(dataRows[1][1]).toBe("n-5");
    expect(dataRows[1][4]).toBe("tr-09");
    expect(dataRows[2][1]).toBe("nr=1");
    expect(dataRows[2][4]).toBe("rt+2");
    expect(dataRows[3][1]).toBe("nn@room");

    // Plain cells containing literal r/n/t must not be needlessly double-quoted
    expect(csv).toContain("\r\n1,r-101,Male (M),returned,t-01,No,");
    expect(csv).not.toContain('"returned"');
    expect(csv).not.toContain('"Student Number"');
  });

  it("properly quotes cells with real newlines, carriage returns, commas, and double quotes", () => {
    const snapshot = makeSyntheticSnapshot([
      { studentNumber: "SYN-LINE\nBREAK", submittedBy: 'Hall "A", West' },
      { studentNumber: "SYN-CR\rBREAK", submittedBy: "SYN-OK" },
    ]);

    const csv = buildSessionCsv(snapshot, "en");
    const rows = parseCsv(csv);
    const headerRowIndex = rows.findIndex((r) => r[0] === "Seq");
    const dataRows = rows.slice(headerRowIndex + 1);

    expect(dataRows).toHaveLength(2);
    expect(dataRows[0]).toHaveLength(13);
    expect(dataRows[1]).toHaveLength(13);
    expect(dataRows[0][1]).toBe("SYN-LINE\nBREAK");
    expect(dataRows[0][4]).toBe('Hall "A", West');
    expect(dataRows[1][1]).toBe("SYN-CR\rBREAK");
    expect(csv).toContain('"SYN-LINE\nBREAK"');
    expect(csv).toContain('"SYN-CR\rBREAK"');
    expect(csv).toContain('"Hall ""A"", West"');
  });
});
