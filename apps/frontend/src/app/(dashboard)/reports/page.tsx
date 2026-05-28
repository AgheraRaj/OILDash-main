"use client";

import React, { useState, useEffect, useCallback } from "react";

import {
  IconReportAnalytics,
  IconBuilding,
  IconCpu,
  IconTag,
  IconCalendar,
  IconDownload,
  IconSearch,
  IconLoader2,
  IconAlertTriangle,
  IconCheck,
  IconX,
  IconChevronDown,
  IconDatabase,
} from "@tabler/icons-react";

import { getSites } from "@/services/api/sites.api";

import { getDevices } from "@/services/api/devices.api";

import {
  getReportTags,
  fetchHistorianReport,
  type ReportTag,
  type HistorianRow,
} from "@/services/api/report.api";

import { Site } from "@/types/site";

// =====================================
// HELPERS
// =====================================

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function toLocalDatetimeInput(date: Date): string {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

// =====================================
// PIVOT  raw rows → { timestamp → { tagId → value } }
// =====================================

export interface PivotRow {
  timestamp: string;
  channelFault: boolean;
  values: Record<string, number | null>; // tagId → value
}

function pivotRows(
  rows: HistorianRow[],
  selectedTags: ReportTag[],
): PivotRow[] {
  // Collect all unique timestamps in insertion order
  const tsMap = new Map<string, PivotRow>();

  for (const row of rows) {
    const ts = row.timestamp;
    if (!tsMap.has(ts)) {
      tsMap.set(ts, {
        timestamp: ts,
        channelFault: false,
        values: {},
      });
    }
    const pivot = tsMap.get(ts)!;
    pivot.values[row.tagId] = row.value;
    if (row.channelFault) pivot.channelFault = true;
  }

  // Sort chronologically
  return Array.from(tsMap.values()).sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );
}

// =====================================
// EXCEL EXPORT  (pivoted — one row per timestamp)
// =====================================

function exportToExcel(
  rows: HistorianRow[],
  selectedTags: ReportTag[],
  siteName: string,
  deviceName: string,
) {
  const pivoted = pivotRows(rows, selectedTags);

  // Header: Timestamp, [Label (unit) per tag], CH. FAULT
  const headers = [
    "Timestamp",
    ...selectedTags.map((t) => (t.unit ? `${t.label} (${t.unit})` : t.label)),
    "CH. FAULT",
  ];

  const csvRows = pivoted.map((pr) => [
    formatDateTime(pr.timestamp),
    ...selectedTags.map((t) => {
      const v = pr.values[t.id];
      return v !== null && v !== undefined ? v : "";
    }),
    pr.channelFault ? "YES" : "NO",
  ]);

  const escapeCell = (cell: string | number) => {
    const s = String(cell);
    return s.includes(",") || s.includes('"')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };

  const csvContent =
    "\uFEFF" +
    [headers, ...csvRows].map((r) => r.map(escapeCell).join(",")).join("\n");

  const blob = new Blob([csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  const ts = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 16);

  link.href = url;
  link.download = `report_${siteName}_${deviceName}_${ts}.csv`;
  link.click();

  URL.revokeObjectURL(url);
}

// =====================================
// STEP INDICATOR
// =====================================

function StepBadge({
  step,
  active,
  done,
}: {
  step: number;
  active: boolean;
  done: boolean;
}) {
  return (
    <div
      className={`
        flex
        h-7
        w-7
        items-center
        justify-center
        border
        font-mono
        text-[11px]
        font-black
        transition-all
        ${
          done
            ? "border-success bg-success/10 text-success"
            : active
              ? "border-primary bg-primary text-white"
              : "border-border bg-surface-1 text-muted"
        }
      `}
    >
      {done ? <IconCheck size={13} /> : String(step).padStart(2, "0")}
    </div>
  );
}

// =====================================
// MULTI-SELECT TAGS COMPONENT
// =====================================

function TagMultiSelect({
  tags,
  selected,
  onChange,
}: {
  tags: ReportTag[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = tags.filter(
    (t) =>
      t.label.toLowerCase().includes(search.toLowerCase()) ||
      t.tag.toLowerCase().includes(search.toLowerCase()),
  );

  function toggle(id: string) {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  }

  function selectAll() {
    onChange(tags.map((t) => t.id));
  }

  function clearAll() {
    onChange([]);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`
          flex
          w-full
          items-center
          justify-between
          border
          border-border
          bg-surface-1
          px-3
          py-2.5
          text-left
          text-xs
          font-mono
          transition-colors
          hover:bg-surface-2
          ${open ? "border-primary" : ""}
        `}
      >
        <span
          className={selected.length === 0 ? "text-muted" : "text-foreground"}
        >
          {selected.length === 0
            ? "SELECT TAGS..."
            : `${selected.length} TAG${selected.length > 1 ? "S" : ""} SELECTED`}
        </span>
        <IconChevronDown
          size={14}
          className={`
            text-muted
            transition-transform
            ${open ? "rotate-180" : ""}
          `}
        />
      </button>

      {open && (
        <div
          className="
            absolute
            top-full
            left-0
            z-50
            mt-1
            w-full
            border
            border-border
            bg-card
            shadow-lg
          "
        >
          {/* Search + Actions */}
          <div className="border-b border-border p-2 space-y-1.5">
            <input
              autoFocus
              type="text"
              placeholder="SEARCH TAGS..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="
                w-full
                border
                border-border
                bg-surface-1
                px-2.5
                py-1.5
                font-mono
                text-xs
                outline-none
                placeholder:text-muted
                focus:border-primary
              "
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={selectAll}
                className="
                  flex-1
                  border
                  border-border
                  py-1
                  font-mono
                  text-[10px]
                  font-black
                  tracking-widest
                  text-muted
                  transition-colors
                  hover:border-primary
                  hover:text-primary
                "
              >
                SELECT ALL
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="
                  flex-1
                  border
                  border-border
                  py-1
                  font-mono
                  text-[10px]
                  font-black
                  tracking-widest
                  text-muted
                  transition-colors
                  hover:border-danger
                  hover:text-danger
                "
              >
                CLEAR ALL
              </button>
            </div>
          </div>

          {/* Tag List */}
          <div className="max-h-52 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-3 text-center font-mono text-xs text-muted">
                NO TAGS FOUND
              </div>
            ) : (
              filtered.map((tag) => {
                const isSelected = selected.includes(tag.id);
                return (
                  <button
                    type="button"
                    key={tag.id}
                    onClick={() => toggle(tag.id)}
                    className={`
                      flex
                      w-full
                      items-center
                      gap-3
                      border-b
                      border-border/40
                      px-3
                      py-2.5
                      text-left
                      transition-colors
                      hover:bg-surface-1
                      ${isSelected ? "bg-primary/5" : ""}
                    `}
                  >
                    <div
                      className={`
                        flex
                        h-4
                        w-4
                        flex-shrink-0
                        items-center
                        justify-center
                        border
                        transition-colors
                        ${
                          isSelected
                            ? "border-primary bg-primary text-white"
                            : "border-border"
                        }
                      `}
                    >
                      {isSelected && <IconCheck size={10} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[11px] font-black tracking-wider text-foreground truncate">
                        {tag.label}
                      </div>
                      <div className="font-mono text-[10px] text-muted tracking-wider">
                        {tag.tag}
                        {tag.unit ? ` · ${tag.unit}` : ""}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// =====================================
// MAIN PAGE
// =====================================

interface Device {
  id: string;
  name: string;
  code: string;
  siteId: string;
  protocol?: string;
}

export default function ReportsPage() {
  // ---- State ----
  const [sites, setSites] = useState<Site[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [tags, setTags] = useState<ReportTag[]>([]);

  const [selectedSiteId, setSelectedSiteId] = useState<string>("");
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const defaultStart = toLocalDatetimeInput(
    new Date(Date.now() - 24 * 60 * 60 * 1000),
  );
  const defaultEnd = toLocalDatetimeInput(new Date());

  const [startTime, setStartTime] = useState<string>(defaultStart);
  const [endTime, setEndTime] = useState<string>(defaultEnd);

  const [reportData, setReportData] = useState<HistorianRow[] | null>(null);

  const [loadingSites, setLoadingSites] = useState(true);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [loadingTags, setLoadingTags] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);

  const [error, setError] = useState<string | null>(null);

  // ---- Derived ----
  const selectedSite = sites.find((s) => s.id === selectedSiteId);
  const selectedDevice = devices.find((d) => d.id === selectedDeviceId);
  const siteDevices = devices.filter((d) => d.siteId === selectedSiteId);

  // ---- Load Sites ----
  useEffect(() => {
    setLoadingSites(true);
    getSites()
      .then((data) => setSites(data))
      .catch(() => setError("Failed to load sites"))
      .finally(() => setLoadingSites(false));
  }, []);

  // ---- Load All Devices once ----
  useEffect(() => {
    getDevices()
      .then((data) => setDevices(data))
      .catch(() => {});
  }, []);

  // ---- When site changes ----
  function handleSiteChange(siteId: string) {
    setSelectedSiteId(siteId);
    setSelectedDeviceId("");
    setSelectedTagIds([]);
    setTags([]);
    setReportData(null);
    setError(null);
  }

  // ---- When device changes ----
  async function handleDeviceChange(deviceId: string) {
    setSelectedDeviceId(deviceId);
    setSelectedTagIds([]);
    setTags([]);
    setReportData(null);
    setError(null);

    if (!deviceId) return;

    setLoadingTags(true);
    try {
      const data = await getReportTags(deviceId);
      setTags(data);
    } catch {
      setError("Failed to load tags for device");
    } finally {
      setLoadingTags(false);
    }
  }

  // ---- Fetch Report ----
  const handleFetchReport = useCallback(async () => {
    if (
      !selectedDeviceId ||
      selectedTagIds.length === 0 ||
      !startTime ||
      !endTime
    ) {
      setError("Please complete all selections before fetching report.");
      return;
    }

    setError(null);
    setLoadingReport(true);
    setReportData(null);

    try {
      const data = await fetchHistorianReport({
        deviceId: selectedDeviceId,
        tagIds: selectedTagIds,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
      });
      setReportData(data);
    } catch {
      setError(
        "Failed to fetch report data. Check your selections and try again.",
      );
    } finally {
      setLoadingReport(false);
    }
  }, [selectedDeviceId, selectedTagIds, startTime, endTime]);

  // ---- Download Excel ----
  function handleDownload() {
    if (!reportData || !selectedSite || !selectedDevice) return;
    // Only pass tags that are actually selected (preserve order)
    const orderedTags = tags.filter((t) => selectedTagIds.includes(t.id));
    exportToExcel(
      reportData,
      orderedTags,
      selectedSite.name,
      selectedDevice.name,
    );
  }

  // ---- Steps done ----
  const step1Done = !!selectedSiteId;
  const step2Done = !!selectedDeviceId;
  const step3Done = selectedTagIds.length > 0 && !!startTime && !!endTime;

  // =====================================
  // RENDER
  // =====================================

  return (
    <div
      className="
        min-h-full
        bg-background
        p-8
        font-mono
      "
    >
      <div
        className="
          mx-auto
          max-w-[1400px]
          space-y-8
        "
      >
        {/* ===== HEADER ===== */}
        <div
          className="
            flex
            items-end
            justify-between
            border-b
            border-border/60
            pb-5
          "
        >
          <div>
            <div
              className="
                text-[10px]
                font-black
                tracking-[0.28em]
                text-primary
              "
            >
              DATA_SYSTEMS.REPORTING
            </div>
            <h1
              className="
                mt-2
                text-3xl
                font-black
                tracking-tight
              "
            >
              REPORT ENGINE
            </h1>
            <p
              className="
                mt-3
                max-w-2xl
                text-xs
                uppercase
                tracking-[0.14em]
                text-muted
              "
            >
              Historian data export. Select site, device, tags and time range to
              generate tabular report.
            </p>
          </div>

          <div
            className="
              flex
              items-center
              gap-2
              border
              border-border
              bg-surface-1
              px-4
              py-3
            "
          >
            <IconDatabase size={16} className="text-primary" />
            <div>
              <div
                className="
                  text-[9px]
                  font-black
                  tracking-[0.16em]
                  text-muted
                "
              >
                HISTORIAN_ROWS
              </div>
              <div
                className="
                  mt-1
                  text-2xl
                  font-black
                  tracking-tight
                "
              >
                {reportData !== null
                  ? String(reportData.length).padStart(4, "0")
                  : "——"}
              </div>
            </div>
          </div>
        </div>

        {/* ===== FILTER PANEL ===== */}
        <div
          className="
            border
            border-border
            bg-card
          "
        >
          {/* Panel Header */}
          <div
            className="
              flex
              items-center
              gap-3
              border-b
              border-border
              bg-surface-1
              px-5
              py-3
            "
          >
            <IconSearch size={14} className="text-primary" />
            <span
              className="
                text-[10px]
                font-black
                tracking-[0.22em]
                text-foreground
              "
            >
              REPORT_CONFIGURATION
            </span>
          </div>

          <div className="p-5 space-y-6">
            {/* STEP GRID */}
            <div
              className="
                grid
                gap-6
                lg:grid-cols-3
              "
            >
              {/* ---- STEP 1: SITE ---- */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <StepBadge step={1} active={true} done={step1Done} />
                  <div className="flex items-center gap-1.5">
                    <IconBuilding size={13} className="text-muted" />
                    <span
                      className="
                        text-[10px]
                        font-black
                        tracking-[0.18em]
                        text-muted
                      "
                    >
                      SELECT_SITE
                    </span>
                  </div>
                </div>

                {loadingSites ? (
                  <div
                    className="
                      flex
                      h-10
                      items-center
                      gap-2
                      border
                      border-border
                      bg-surface-1
                      px-3
                    "
                  >
                    <IconLoader2
                      size={13}
                      className="animate-spin text-muted"
                    />
                    <span className="text-xs text-muted">LOADING SITES...</span>
                  </div>
                ) : (
                  <select
                    value={selectedSiteId}
                    onChange={(e) => handleSiteChange(e.target.value)}
                    className="
                      w-full
                      appearance-none
                      border
                      border-border
                      bg-surface-1
                      px-3
                      py-2.5
                      font-mono
                      text-xs
                      font-medium
                      tracking-wider
                      outline-none
                      transition-colors
                      hover:bg-surface-2
                      focus:border-primary
                    "
                  >
                    <option value="">— SELECT SITE —</option>
                    {sites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.name}
                        {site.code ? ` [${site.code}]` : ""}
                      </option>
                    ))}
                  </select>
                )}

                {selectedSite && (
                  <div
                    className="
                      border-l-2
                      border-primary
                      bg-primary/5
                      px-3
                      py-2
                    "
                  >
                    <div className="text-[10px] font-black tracking-wider text-primary">
                      {selectedSite.name}
                    </div>
                    {selectedSite.region && (
                      <div className="text-[10px] text-muted">
                        {selectedSite.region}
                      </div>
                    )}
                    <div className="text-[10px] text-muted">
                      {siteDevices.length} DEVICE
                      {siteDevices.length !== 1 ? "S" : ""}
                    </div>
                  </div>
                )}
              </div>

              {/* ---- STEP 2: DEVICE ---- */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <StepBadge step={2} active={step1Done} done={step2Done} />
                  <div className="flex items-center gap-1.5">
                    <IconCpu size={13} className="text-muted" />
                    <span
                      className="
                        text-[10px]
                        font-black
                        tracking-[0.18em]
                        text-muted
                      "
                    >
                      SELECT_DEVICE
                    </span>
                  </div>
                </div>

                <select
                  value={selectedDeviceId}
                  onChange={(e) => handleDeviceChange(e.target.value)}
                  disabled={!step1Done}
                  className="
                    w-full
                    appearance-none
                    border
                    border-border
                    bg-surface-1
                    px-3
                    py-2.5
                    font-mono
                    text-xs
                    font-medium
                    tracking-wider
                    outline-none
                    transition-colors
                    hover:bg-surface-2
                    focus:border-primary
                    disabled:cursor-not-allowed
                    disabled:opacity-40
                  "
                >
                  <option value="">— SELECT DEVICE —</option>
                  {siteDevices.map((device) => (
                    <option key={device.id} value={device.id}>
                      {device.name}
                      {device.code ? ` [${device.code}]` : ""}
                    </option>
                  ))}
                </select>

                {selectedDevice && (
                  <div
                    className="
                      border-l-2
                      border-primary
                      bg-primary/5
                      px-3
                      py-2
                    "
                  >
                    <div className="text-[10px] font-black tracking-wider text-primary">
                      {selectedDevice.name}
                    </div>
                    {selectedDevice.protocol && (
                      <div className="text-[10px] text-muted">
                        {selectedDevice.protocol} · {tags.length} TAGS
                      </div>
                    )}
                    {loadingTags && (
                      <div className="mt-1 flex items-center gap-1.5">
                        <IconLoader2
                          size={11}
                          className="animate-spin text-muted"
                        />
                        <span className="text-[10px] text-muted">
                          LOADING TAGS...
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ---- STEP 3: TAGS + TIME ---- */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <StepBadge step={3} active={step2Done} done={step3Done} />
                  <div className="flex items-center gap-1.5">
                    <IconTag size={13} className="text-muted" />
                    <span
                      className="
                        text-[10px]
                        font-black
                        tracking-[0.18em]
                        text-muted
                      "
                    >
                      SELECT_TAGS
                    </span>
                  </div>
                </div>

                <div
                  className={`
                    transition-opacity
                    ${!step2Done ? "pointer-events-none opacity-40" : ""}
                  `}
                >
                  <TagMultiSelect
                    tags={tags}
                    selected={selectedTagIds}
                    onChange={setSelectedTagIds}
                  />
                </div>
              </div>
            </div>

            {/* DATE/TIME ROW */}
            <div
              className="
                grid
                gap-4
                md:grid-cols-2
              "
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <IconCalendar size={12} className="text-muted" />
                  <span
                    className="
                      text-[10px]
                      font-black
                      tracking-[0.18em]
                      text-muted
                    "
                  >
                    START_DATE_TIME
                  </span>
                </div>
                <input
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="
                    w-full
                    border
                    border-border
                    bg-surface-1
                    px-3
                    py-2.5
                    font-mono
                    text-xs
                    outline-none
                    transition-colors
                    focus:border-primary
                  "
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <IconCalendar size={12} className="text-muted" />
                  <span
                    className="
                      text-[10px]
                      font-black
                      tracking-[0.18em]
                      text-muted
                    "
                  >
                    END_DATE_TIME
                  </span>
                </div>
                <input
                  type="datetime-local"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="
                    w-full
                    border
                    border-border
                    bg-surface-1
                    px-3
                    py-2.5
                    font-mono
                    text-xs
                    outline-none
                    transition-colors
                    focus:border-primary
                  "
                />
              </div>
            </div>

            {/* ERROR */}
            {error && (
              <div
                className="
                  flex
                  items-center
                  gap-3
                  border
                  border-danger/30
                  bg-danger/5
                  px-4
                  py-3
                "
              >
                <IconAlertTriangle
                  size={14}
                  className="text-danger flex-shrink-0"
                />
                <span className="font-mono text-xs text-danger">{error}</span>
                <button onClick={() => setError(null)} className="ml-auto">
                  <IconX
                    size={13}
                    className="text-danger/60 hover:text-danger"
                  />
                </button>
              </div>
            )}

            {/* ACTIONS */}
            <div
              className="
                flex
                items-center
                justify-between
                border-t
                border-border/60
                pt-4
              "
            >
              <div className="text-[10px] font-mono text-muted">
                {step3Done
                  ? `${selectedTagIds.length} TAG${selectedTagIds.length > 1 ? "S" : ""} · READY TO FETCH`
                  : "COMPLETE STEPS 01 → 02 → 03"}
              </div>

              <button
                onClick={handleFetchReport}
                disabled={!step3Done || loadingReport}
                className="
                  flex
                  items-center
                  gap-2.5
                  border
                  border-primary
                  bg-primary
                  px-5
                  py-2.5
                  font-mono
                  text-xs
                  font-black
                  tracking-[0.18em]
                  text-white
                  transition-all
                  hover:bg-primary-hover
                  disabled:cursor-not-allowed
                  disabled:opacity-40
                "
              >
                {loadingReport ? (
                  <IconLoader2 size={13} className="animate-spin" />
                ) : (
                  <IconSearch size={13} />
                )}
                {loadingReport ? "FETCHING..." : "FETCH REPORT"}
              </button>
            </div>
          </div>
        </div>

        {/* ===== RESULTS TABLE ===== */}
        {reportData !== null &&
          (() => {
            // Build ordered tag list and pivot once here so both
            // the header bar count and the table use the same data.
            const orderedTags = tags.filter((t) =>
              selectedTagIds.includes(t.id),
            );
            const pivoted = pivotRows(reportData, orderedTags);

            return (
              <div
                className="
                border
                border-border
                bg-card
              "
              >
                {/* Table Header Bar */}
                <div
                  className="
                  flex
                  items-center
                  justify-between
                  border-b
                  border-border
                  bg-surface-1
                  px-5
                  py-3
                "
                >
                  <div className="flex items-center gap-3">
                    <IconReportAnalytics size={14} className="text-primary" />
                    <span
                      className="
                      text-[10px]
                      font-black
                      tracking-[0.22em]
                    "
                    >
                      REPORT_DATA
                    </span>
                    <div
                      className="
                      border
                      border-primary/30
                      bg-primary/10
                      px-2
                      py-0.5
                    "
                    >
                      <span
                        className="
                        font-mono
                        text-[10px]
                        font-black
                        text-primary
                      "
                      >
                        {pivoted.length.toLocaleString()} ROWS
                      </span>
                    </div>
                    <div
                      className="
                      border
                      border-border
                      bg-surface-0
                      px-2
                      py-0.5
                    "
                    >
                      <span
                        className="
                        font-mono
                        text-[10px]
                        font-black
                        text-muted
                      "
                      >
                        {orderedTags.length} TAGS
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={handleDownload}
                    disabled={pivoted.length === 0}
                    className="
                    flex
                    items-center
                    gap-2
                    border
                    border-success/40
                    bg-success/10
                    px-4
                    py-2
                    font-mono
                    text-[10px]
                    font-black
                    tracking-[0.16em]
                    text-success
                    transition-colors
                    hover:bg-success/20
                    disabled:cursor-not-allowed
                    disabled:opacity-40
                  "
                  >
                    <IconDownload size={13} />
                    DOWNLOAD EXCEL
                  </button>
                </div>

                {/* Empty State */}
                {pivoted.length === 0 ? (
                  <div
                    className="
                    flex
                    flex-col
                    items-center
                    justify-center
                    gap-3
                    py-16
                  "
                  >
                    <IconDatabase size={32} className="text-border" />
                    <div className="text-center">
                      <div
                        className="
                        font-mono
                        text-xs
                        font-black
                        tracking-widest
                        text-muted
                      "
                      >
                        NO_DATA_FOUND
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-muted/60">
                        No historian records match the selected criteria.
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        {/* ── Row 1: column group labels ── */}
                        <tr className="border-b border-border/60 bg-surface-0">
                          {/* Fixed cols span */}
                          <th
                            colSpan={2}
                            className="
                            border-r
                            border-border/40
                            px-4
                            py-1.5
                            text-left
                            font-mono
                            text-[9px]
                            font-black
                            tracking-[0.18em]
                            text-muted/60
                          "
                          >
                            {/* intentionally blank — time axis */}
                          </th>
                          {/* One group header per tag */}
                          {orderedTags.map((tag) => (
                            <th
                              key={tag.id}
                              className="
                              border-l
                              border-border/20
                              px-4
                              py-1.5
                              text-center
                              font-mono
                              text-[9px]
                              font-black
                              tracking-[0.14em]
                              text-primary/70
                              whitespace-nowrap
                            "
                            >
                              {tag.tag}
                            </th>
                          ))}
                          {/* CH. FAULT group header */}
                          <th
                            className="
                            border-l
                            border-border/40
                            px-4
                            py-1.5
                            text-center
                            font-mono
                            text-[9px]
                            font-black
                            tracking-[0.14em]
                            text-muted/60
                          "
                          >
                            STATUS
                          </th>
                        </tr>

                        {/* ── Row 2: actual column headers ── */}
                        <tr className="border-b border-border bg-surface-1">
                          <th
                            className="
                            w-12
                            px-4
                            py-2.5
                            text-left
                            font-mono
                            text-[10px]
                            font-black
                            tracking-[0.14em]
                            text-muted
                          "
                          >
                            #
                          </th>
                          <th
                            className="
                            border-r
                            border-border/40
                            px-4
                            py-2.5
                            text-left
                            font-mono
                            text-[10px]
                            font-black
                            tracking-[0.14em]
                            text-muted
                            whitespace-nowrap
                          "
                          >
                            TIMESTAMP
                          </th>
                          {orderedTags.map((tag) => (
                            <th
                              key={tag.id}
                              className="
                              border-l
                              border-border/20
                              px-4
                              py-2.5
                              text-right
                              font-mono
                              text-[10px]
                              font-black
                              tracking-[0.14em]
                              text-foreground
                              whitespace-nowrap
                            "
                            >
                              <div>{tag.label}</div>
                              {tag.unit && (
                                <div className="mt-0.5 font-mono text-[9px] font-normal text-muted">
                                  {tag.unit}
                                </div>
                              )}
                            </th>
                          ))}
                          <th
                            className="
                            border-l
                            border-border/40
                            px-4
                            py-2.5
                            text-center
                            font-mono
                            text-[10px]
                            font-black
                            tracking-[0.14em]
                            text-muted
                            whitespace-nowrap
                          "
                          >
                            CH. FAULT
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {pivoted.map((pr, idx) => (
                          <tr
                            key={pr.timestamp}
                            className="
                            border-b
                            border-border/40
                            transition-colors
                            hover:bg-surface-1
                            even:bg-surface-0/30
                          "
                          >
                            {/* Row number */}
                            <td className="px-4 py-2.5 font-mono text-[10px] text-muted">
                              {String(idx + 1).padStart(4, "0")}
                            </td>

                            {/* Timestamp */}
                            <td
                              className="
                              border-r
                              border-border/40
                              px-4
                              py-2.5
                              font-mono
                              text-[11px]
                              text-foreground
                              whitespace-nowrap
                            "
                            >
                              {formatDateTime(pr.timestamp)}
                            </td>

                            {/* One cell per tag */}
                            {orderedTags.map((tag) => {
                              const v = pr.values[tag.id];
                              const hasValue = v !== null && v !== undefined;
                              return (
                                <td
                                  key={tag.id}
                                  className="
                                  border-l
                                  border-border/20
                                  px-4
                                  py-2.5
                                  text-right
                                  font-mono
                                  text-[11px]
                                  whitespace-nowrap
                                "
                                >
                                  {hasValue ? (
                                    <span className="font-black text-foreground">
                                      {Number(v).toFixed(3)}
                                    </span>
                                  ) : (
                                    <span className="text-muted/40">—</span>
                                  )}
                                </td>
                              );
                            })}

                            {/* CH. FAULT */}
                            <td
                              className="
                              border-l
                              border-border/40
                              px-4
                              py-2.5
                              text-center
                            "
                            >
                              <span
                                className={`
                                inline-block
                                border
                                px-1.5
                                py-0.5
                                font-mono
                                text-[9px]
                                font-black
                                tracking-widest
                                ${
                                  pr.channelFault
                                    ? "border-warning/30 bg-warning/10 text-warning"
                                    : "border-border bg-surface-1 text-muted"
                                }
                              `}
                              >
                                {pr.channelFault ? "FAULT" : "OK"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}
      </div>
    </div>
  );
}
