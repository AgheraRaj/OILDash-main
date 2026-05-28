import { prisma }                from "../../db/prisma.js";
import { buildShiftReportWorkbook } from "./report.service.js";
import { sendShiftReportEmail }     from "./resend.service.js";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ParsedShift {
  label: string;
  // HH:MM strings from ShiftConfig
  startHHMM: string;
  endHHMM:   string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

// Returns an IST Date for today at the given HH:MM
function istDateForHHMM(hhmm: string, baseDate: Date): Date {
  const [h, m] = hhmm.split(":").map(Number);
  // Work in UTC — IST is UTC+5:30 (330 min)
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const istMidnight = new Date(
    Math.floor((baseDate.getTime() + IST_OFFSET_MS) / 86_400_000) * 86_400_000 - IST_OFFSET_MS
  );
  istMidnight.setUTCHours(h - 5, m - 30, 0, 0); // subtract IST offset
  // Normalise negative hours (e.g. 00:00 IST = 18:30 UTC previous day)
  return new Date(istMidnight.getTime() - IST_OFFSET_MS + (h * 60 + m) * 60_000);
}

// Returns current time as HH:MM in IST
function currentISTHHMM(): string {
  return new Date().toLocaleTimeString("en-IN", {
    hour:     "2-digit",
    minute:   "2-digit",
    hour12:   false,
    timeZone: "Asia/Kolkata",
  }).slice(0, 5);
}

// ─── Core: generate and send one shift's report ───────────────────────────────

async function dispatchShiftReport(shift: ParsedShift): Promise<void> {

  const now   = new Date();
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

  // Shift end = now (the boundary just triggered)
  const to = now;

  // Shift start: same day unless it crosses midnight (shift3: 22:00–06:00)
  const startMin = hhmmToMinutes(shift.startHHMM);
  const endMin   = hhmmToMinutes(shift.endHHMM);
  const crossesMidnight = endMin <= startMin; // e.g. 22:00 → 06:00

  let from: Date;
  if (crossesMidnight) {
    // Start was yesterday at startHHMM
    const [sh, sm] = shift.startHHMM.split(":").map(Number);
    from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    from = new Date(
      Date.UTC(
        from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(),
        sh, sm, 0, 0
      ) - IST_OFFSET_MS
    );
  } else {
    const [sh, sm] = shift.startHHMM.split(":").map(Number);
    from = new Date(
      Date.UTC(
        now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(),
        sh, sm, 0, 0
      ) - IST_OFFSET_MS
    );
  }

  console.log(`[shift-scheduler] generating report: ${shift.label} | ${from.toISOString()} → ${to.toISOString()}`);

  try {
    const buffer = await buildShiftReportWorkbook({ from, to });

    const dateStr = now.toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit", month: "short", year: "numeric",
    }).replace(/ /g, "-");

    const filename = `shift-report_${shift.label.replace(/\s/g, "_")}_${dateStr}.xlsx`;

    await sendShiftReportEmail({
      shiftLabel:     shift.label,
      excelBuffer:    buffer,
      attachmentName: filename,
    });

  } catch (err) {
    console.error(`[shift-scheduler] failed to dispatch ${shift.label}:`, err);
  }
}

// ─── Scheduler: polls every minute, fires at shift boundaries ─────────────────

export function startShiftScheduler(): void {

  console.log("[shift-scheduler] started");

  setInterval(async () => {

    const nowHHMM = currentISTHHMM();

    try {
      const config = await prisma.shiftConfig.upsert({
        where:  { id: "singleton" },
        update: {},
        create: {
          id:          "singleton",
          shift1Start: "06:00", shift1End: "14:00",
          shift2Start: "14:00", shift2End: "22:00",
          shift3Start: "22:00", shift3End: "06:00",
        },
      });

      const shifts: ParsedShift[] = [
        { label: `Shift 1 (${config.shift1Start}–${config.shift1End})`, startHHMM: config.shift1Start, endHHMM: config.shift1End },
        { label: `Shift 2 (${config.shift2Start}–${config.shift2End})`, startHHMM: config.shift2Start, endHHMM: config.shift2End },
        { label: `Shift 3 (${config.shift3Start}–${config.shift3End})`, startHHMM: config.shift3Start, endHHMM: config.shift3End },
      ];

      // A shift fires when the current IST time matches its end time
      for (const shift of shifts) {
        if (nowHHMM === shift.endHHMM) {
          await dispatchShiftReport(shift);
        }
      }

    } catch (err) {
      console.error("[shift-scheduler] tick error:", err);
    }

  }, 60_000); // check every minute
}