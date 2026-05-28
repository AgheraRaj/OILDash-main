const API_URL = "http://localhost:4100";

// =====================================
// TAG TYPE
// =====================================

export interface ReportTag {
  id: string;
  tag: string;
  label: string;
  unit?: string;
  type?: string;
  channel: string;
}

// =====================================
// HISTORIAN ROW TYPE
// =====================================

export interface HistorianRow {
  id: string;
  timestamp: string;
  deviceId: string;
  tagId: string;
  tag: string;
  label: string;
  unit: string;
  value: number | null;
  raw: number | null;
  channelFault: boolean;
  alarm: boolean;
}

// =====================================
// GET TAGS BY DEVICE
// =====================================

export async function getReportTags(
  deviceId: string
): Promise<ReportTag[]> {

  const res = await fetch(
    `${API_URL}/reports/tags?deviceId=${encodeURIComponent(deviceId)}`,
    { cache: "no-store" }
  );

  if (!res.ok) {
    throw new Error("Failed to fetch tags");
  }

  return res.json();

}

// =====================================
// FETCH HISTORIAN REPORT
// =====================================

export async function fetchHistorianReport(params: {
  deviceId: string;
  tagIds: string[];
  startTime: string;
  endTime: string;
}): Promise<HistorianRow[]> {

  const query = new URLSearchParams({
    deviceId: params.deviceId,
    tagIds: params.tagIds.join(","),
    startTime: params.startTime,
    endTime: params.endTime,
  });

  const res = await fetch(
    `${API_URL}/reports/historian?${query.toString()}`,
    { cache: "no-store" }
  );

  if (!res.ok) {
    throw new Error("Failed to fetch historian report");
  }

  return res.json();

}