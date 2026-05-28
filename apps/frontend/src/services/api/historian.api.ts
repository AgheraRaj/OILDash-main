const API_URL = "http://localhost:4100";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface HistorianDevice {
  id: string;
  siteId: string;
  code: string;
  name: string;
  ipAddress: string | null;
  protocol: string | null;
}

export interface HistorianTag {
  id: string;
  deviceId: string;
  tag: string;
  label: string;
  terminal: string;
  channel: string;
  unit: string | null;
  type: string | null;
  category: string | null;
  enabled: boolean;
  rangeLow: number | null;
  rangeHigh: number | null;
}

export interface HistorianLiveValue {
  tagId: string;
  tag: string;
  label: string;
  unit: string | null;
  type: string | null;
  terminal: string;
  channel: string;
  value: number | null;
  valueString: string | null;
  raw: number | null;
  alarm: boolean;
  fault: boolean;
  channelFault: boolean;
  timestamp: string;
}

export interface HistorianSession {
  id: string;
  deviceId: string;
  tagIds: string[];
  intervalMs: number;
  isActive: boolean;
  startedAt: string;
  stoppedAt: string | null;
  device: { id: string; name: string; code: string };
}

// ─── Tag & Device fetching ────────────────────────────────────────────────────

export async function getDevicesBySite(siteId: string): Promise<HistorianDevice[]> {
  const res = await fetch(`${API_URL}/historian/sites/${siteId}/devices`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch devices for site");
  return res.json();
}

export async function getTagsByDevice(deviceId: string): Promise<HistorianTag[]> {
  const res = await fetch(`${API_URL}/historian/devices/${deviceId}/tags`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch tags for device");
  return res.json();
}

export async function getLiveValues(tagIds: string[]): Promise<HistorianLiveValue[]> {
  if (tagIds.length === 0) return [];
  const res = await fetch(`${API_URL}/historian/live?tagIds=${tagIds.join(",")}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch live values");
  return res.json();
}

// ─── Session management ───────────────────────────────────────────────────────

export async function startSession(
  deviceId: string,
  tagIds: string[],
  intervalMs: number,
): Promise<{ sessionId: string }> {
  const res = await fetch(`${API_URL}/historian/sessions/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deviceId, tagIds, intervalMs }),
  });
  if (!res.ok) throw new Error("Failed to start historian session");
  return res.json();
}

export async function stopSession(sessionId: string): Promise<void> {
  const res = await fetch(`${API_URL}/historian/sessions/stop`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId }),
  });
  if (!res.ok) throw new Error("Failed to stop historian session");
}

export async function getActiveSessions(): Promise<HistorianSession[]> {
  const res = await fetch(`${API_URL}/historian/sessions`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch active sessions");
  return res.json();
}