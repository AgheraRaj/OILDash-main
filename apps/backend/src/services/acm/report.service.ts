import ExcelJS from "exceljs";
import { prisma } from "../../db/prisma.js";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ReportRange {
  from: Date;
  to:   Date;
}

// ─── Timestamp formatter ──────────────────────────────────────────────────────
// Matches the format in the sample: "22 May 2026, 19:14:21"

function formatTimestamp(date: Date): string {
  return date.toLocaleString("en-IN", {
    day:    "2-digit",
    month:  "short",
    year:   "numeric",
    hour:   "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).replace(/\//g, " ").replace(",", ",");
}

// ─── Build workbook ───────────────────────────────────────────────────────────
// One sheet per device. Columns: Timestamp | <tag labels...> | CH. FAULT
// Each row is one Historian record — value goes in its tag's column, rest blank.

export async function buildShiftReportWorkbook(
  range: ReportRange
): Promise<ExcelJS.Buffer> {

  const workbook = new ExcelJS.Workbook();

  // Fetch all devices that have historian data in the range
  const devices = await prisma.device.findMany({
    where: {
      historians: {
        some: {
          timestamp: { gte: range.from, lte: range.to },
        },
      },
    },
    include: { tags: { where: { enabled: true }, orderBy: { label: "asc" } } },
  });

  for (const device of devices) {

    const sheet = workbook.addWorksheet(
      // Sheet name max 31 chars (Excel limit)
      device.name.slice(0, 31)
    );

    // Build tag label → column index map (1-based, col 1 = Timestamp)
    const tagLabelMap = new Map<string, number>();
    device.tags.forEach((tag, i) => {
      tagLabelMap.set(tag.id, i + 2); // col 2 onwards
    });

    const chFaultColIndex = device.tags.length + 2;

    // ── Header row ────────────────────────────────────────────────────────────
    const headerRow = ["Timestamp"];
    device.tags.forEach((tag) => headerRow.push(tag.label));
    headerRow.push("CH. FAULT");

    const header = sheet.addRow(headerRow);
    header.font      = { bold: true };
    header.fill      = {
      type:    "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1F1F1F" },
    };
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };

    // ── Data rows ─────────────────────────────────────────────────────────────
    const records = await prisma.historian.findMany({
      where: {
        deviceId:  device.id,
        timestamp: { gte: range.from, lte: range.to },
      },
      orderBy: { timestamp: "asc" },
    });

    for (const record of records) {

      // Build sparse row — only the matched tag column gets the value
      const rowData: (string | number | null)[] = new Array(chFaultColIndex).fill(null);

      rowData[0] = formatTimestamp(record.timestamp);

      const colIndex = tagLabelMap.get(record.tagId);
      if (colIndex !== undefined) {
        rowData[colIndex - 1] = record.value ?? null;
      }

      rowData[chFaultColIndex - 1] = record.channelFault ? "YES" : "NO";

      sheet.addRow(rowData);
    }

    // ── Column widths ─────────────────────────────────────────────────────────
    sheet.getColumn(1).width = 24; // Timestamp
    for (let i = 2; i <= chFaultColIndex; i++) {
      sheet.getColumn(i).width = 20;
    }
  }

  // Return as Buffer so it can be attached to an email or sent as download
  return workbook.xlsx.writeBuffer();
}