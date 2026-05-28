const API_URL = "http://localhost:4100";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface EmailConfig {
  id:        string;
  sendTo:    string;
  subject:   string;
  updatedAt: string;
}

export interface ShiftConfig {
  id:          string;
  shift1Start: string;
  shift1End:   string;
  shift2Start: string;
  shift2End:   string;
  shift3Start: string;
  shift3End:   string;
  updatedAt:   string;
}

// ─── Email config ─────────────────────────────────────────────────────────────

export async function getEmailConfig(): Promise<EmailConfig> {
  const res = await fetch(`${API_URL}/mail-engine/config`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch email config");
  return res.json();
}

export async function updateEmailConfig(
  data: Pick<EmailConfig, "sendTo" | "subject">
): Promise<EmailConfig> {
  const res = await fetch(`${API_URL}/mail-engine/config`, {
    method:  "PUT",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to update email config");
  return res.json();
}

// ─── Shift config ─────────────────────────────────────────────────────────────

export async function getShiftConfig(): Promise<ShiftConfig> {
  const res = await fetch(`${API_URL}/mail-engine/shifts`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch shift config");
  return res.json();
}

export async function updateShiftConfig(
  data: Omit<ShiftConfig, "id" | "updatedAt">
): Promise<ShiftConfig> {
  const res = await fetch(`${API_URL}/mail-engine/shifts`, {
    method:  "PUT",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to update shift config");
  return res.json();
}