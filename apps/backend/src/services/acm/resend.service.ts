import { Resend } from "resend";
import { prisma } from "../../db/prisma.js";

// Initialised once — RESEND_API_KEY must be set in .env
const resend = new Resend(process.env.RESEND_API_KEY);

// The verified Resend shared sender — swap for your own domain when ready
const FROM_ADDRESS =
  process.env.RESEND_FROM ?? "onboarding@resend.dev";

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function getEmailConfig() {
  return prisma.emailConfig.upsert({
    where:  { id: "singleton" },
    update: {},
    create: { id: "singleton", sendTo: "", subject: "Industrial Telemetry Report" },
  });
}

// ─── Send fault alert email ───────────────────────────────────────────────────

export async function sendFaultAlertEmail(params: {
  deviceName: string;
  message:    string;
  timestamp:  Date;
}): Promise<void> {

  const config = await getEmailConfig();

  if (!config.sendTo) {
    console.warn("[mail] sendTo not configured — skipping fault alert");
    return;
  }

  const formattedTime = params.timestamp.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour12:   false,
  });

  await resend.emails.send({
    from:    FROM_ADDRESS,
    to:      config.sendTo,
    subject: `⚠️ FAULT DETECTED — ${params.deviceName}`,
    html: `
      <div style="font-family: monospace; padding: 24px; background: #f9f9f9;">
        <h2 style="color: #cc1525; margin: 0 0 16px;">FAULT DETECTED</h2>
        <table style="border-collapse: collapse; width: 100%; max-width: 500px;">
          <tr>
            <td style="padding: 8px 12px; font-weight: bold; background: #eee; border: 1px solid #ddd;">Device</td>
            <td style="padding: 8px 12px; border: 1px solid #ddd;">${params.deviceName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; font-weight: bold; background: #eee; border: 1px solid #ddd;">Message</td>
            <td style="padding: 8px 12px; border: 1px solid #ddd;">${params.message}</td>
          </tr>
          <tr>
            <td style="padding: 8px 12px; font-weight: bold; background: #eee; border: 1px solid #ddd;">Time (IST)</td>
            <td style="padding: 8px 12px; border: 1px solid #ddd;">${formattedTime}</td>
          </tr>
        </table>
      </div>
    `,
  });

  console.log(`[mail] fault alert sent → ${config.sendTo} (${params.deviceName})`);
}

// ─── Send shift report email ──────────────────────────────────────────────────

export async function sendShiftReportEmail(params: {
  shiftLabel:     string;
  excelBuffer:    ExcelJS.Buffer;
  attachmentName: string;
}): Promise<void> {

  const config = await getEmailConfig();

  if (!config.sendTo) {
    console.warn("[mail] sendTo not configured — skipping shift report");
    return;
  }

  // Resend expects base64 string for attachments
  const base64 = Buffer.from(params.excelBuffer as ArrayBuffer).toString("base64");

  await resend.emails.send({
    from:    FROM_ADDRESS,
    to:      config.sendTo,
    subject: `${config.subject} — ${params.shiftLabel}`,
    html: `
      <div style="font-family: monospace; padding: 24px; background: #f9f9f9;">
        <h2 style="color: #cc1525; margin: 0 0 8px;">Shift Report</h2>
        <p style="color: #444; margin: 0;">${params.shiftLabel} historian data is attached as an Excel file.</p>
      </div>
    `,
    attachments: [
      {
        filename:    params.attachmentName,
        content:     base64,
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    ],
  });

  console.log(`[mail] shift report sent → ${config.sendTo} (${params.shiftLabel})`);
}

// Re-export ExcelJS.Buffer type so resend.service doesn't need exceljs import
import type ExcelJS from "exceljs";