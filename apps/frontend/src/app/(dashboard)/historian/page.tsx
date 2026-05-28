"use client";

import { useState, useEffect, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  IconBuildingFactory2,
  IconCpu,
  IconTag,
  IconRefresh,
  IconActivity,
  IconClock,
  IconCheck,
  IconAlertTriangle,
  IconWifi,
  IconWifiOff,
  IconChevronDown,
  IconDatabase,
  IconPlayerRecord,
  IconPlayerStop,
  IconLoader2,
} from "@tabler/icons-react";

import { getSites }                          from "@/services/api/dashboard.api";
import { getDevicesBySite, getTagsByDevice } from "@/services/api/historian.api";
import { useHistorian, INTERVAL_OPTIONS }    from "@/hooks/use-historian";

import type { Site }             from "@/types/dashboard";
import type {
  HistorianDevice,
  HistorianTag,
  HistorianLiveValue,
} from "@/services/api/historian.api";

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HistorianPage() {

  const [sites,          setSites]          = useState<Site[]>([]);
  const [devices,        setDevices]        = useState<HistorianDevice[]>([]);
  const [tags,           setTags]           = useState<HistorianTag[]>([]);
  const [selectedSite,   setSelectedSite]   = useState<Site | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<HistorianDevice | null>(null);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  const [sitesLoading,   setSitesLoading]   = useState(true);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [tagsLoading,    setTagsLoading]    = useState(false);
  const [, startDeviceTransition]           = useTransition();
  const [, startTagTransition]              = useTransition();

  const {
    liveValues,
    isLoading: liveLoading,
    isPolling,
    lastUpdated,
    intervalMs,
    setIntervalMs,
    refresh,
    activeSession,
    isRecording,
    sessionLoading,
    startRecording,
    stopRecording,
  } = useHistorian({
    deviceId:      selectedDevice?.id ?? null,
    selectedTagIds,
  });

  useEffect(() => {
    getSites()
      .then(setSites)
      .catch(console.error)
      .finally(() => setSitesLoading(false));
  }, []);

  function handleSelectSite(site: Site) {
    if (selectedSite?.id === site.id) return;
    setSelectedSite(site);
    setSelectedDevice(null);
    setTags([]);
    setSelectedTagIds([]);
    setDevices([]);
    setDevicesLoading(true);
    startDeviceTransition(() => {
      getDevicesBySite(site.id)
        .then(setDevices)
        .catch(console.error)
        .finally(() => setDevicesLoading(false));
    });
  }

  function handleSelectDevice(device: HistorianDevice) {
    if (selectedDevice?.id === device.id) return;
    setSelectedDevice(device);
    setTags([]);
    setSelectedTagIds([]);
    setTagsLoading(true);
    startTagTransition(() => {
      getTagsByDevice(device.id)
        .then(setTags)
        .catch(console.error)
        .finally(() => setTagsLoading(false));
    });
  }

  function toggleTag(tagId: string) {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  }

  function selectAllTags() { setSelectedTagIds(tags.map((t) => t.id)); }
  function clearAllTags()  { setSelectedTagIds([]); }

  const liveMap = new Map<string, HistorianLiveValue>(
    liveValues.map((lv) => [lv.tagId, lv])
  );

  return (
    <div className="min-h-full bg-background p-8 font-mono">
      <div className="mx-auto max-w-[1800px] space-y-8">

        {/* ── PAGE HEADER ──────────────────────────────────────────────────── */}
        <div className="flex items-end justify-between border-b border-border/60 pb-5">
          <div>
            <div className="text-[10px] font-black tracking-[0.28em] text-primary">
              TELEMETRY_HISTORIAN
            </div>
            <h1 className="mt-2 text-3xl font-black tracking-tight">HISTORIAN</h1>
            <p className="mt-3 max-w-2xl text-xs uppercase tracking-[0.14em] text-muted">
              Select a site, then a device, then choose tags to monitor and record live values.
            </p>
          </div>

          {selectedTagIds.length > 0 && (
            <div className="flex items-center gap-3">

              {/* Recording indicator */}
              {isRecording && (
                <div className="flex items-center gap-2 border border-danger-border bg-danger-soft px-3 h-10">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-danger" />
                  </span>
                  <span className="text-[10px] font-black tracking-[0.14em] text-danger">
                    RECORDING
                  </span>
                  {activeSession && (
                    <span className="text-[9px] font-bold text-muted">
                      · {activeSession.tagIds.length} TAGS
                    </span>
                  )}
                </div>
              )}

              <IntervalSelector value={intervalMs} onChange={setIntervalMs} />

              {/* Start / Stop recording button */}
              <RecordButton
                isRecording={isRecording}
                isLoading={sessionLoading}
                canRecord={selectedTagIds.length > 0}
                onStart={startRecording}
                onStop={stopRecording}
              />

              <button
                onClick={refresh}
                disabled={liveLoading}
                className="flex h-10 items-center gap-2 border border-border bg-surface-1 px-4
                           text-[10px] font-black tracking-[0.14em] transition-colors
                           hover:border-primary-border hover:text-primary disabled:opacity-40"
              >
                <IconRefresh size={13} className={isPolling ? "animate-spin" : ""} />
                REFRESH
              </button>

              {lastUpdated && (
                <div className="flex h-10 items-center gap-2 border border-border bg-surface-1 px-3">
                  <IconClock size={13} className="text-muted" />
                  <div className="flex flex-col">
                    <span className="text-[8px] font-bold tracking-[0.14em] text-muted">LAST_UPDATE</span>
                    <span className="text-[10px] font-black">
                      {lastUpdated.toLocaleTimeString("en-IN", { hour12: false })}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── STEP BREADCRUMB ───────────────────────────────────────────────── */}
        <StepBreadcrumb
          site={selectedSite}
          device={selectedDevice}
          tagCount={selectedTagIds.length}
          isRecording={isRecording}
        />

        {/* ── THREE-COLUMN SELECTION LAYOUT ─────────────────────────────────── */}
        <div className="grid grid-cols-12 gap-6">

          {/* SITE SELECTOR */}
          <div className="col-span-12 lg:col-span-3">
            <PanelHeader icon={<IconBuildingFactory2 size={14} />} label="01" title="SELECT SITE" />
            <div className="mt-3 space-y-1.5">
              {sitesLoading ? (
                <SkeletonList count={4} />
              ) : sites.length === 0 ? (
                <EmptyState message="No sites available" />
              ) : (
                sites.map((site) => (
                  <SelectionRow
                    key={site.id}
                    selected={selectedSite?.id === site.id}
                    onClick={() => handleSelectSite(site)}
                    primary={site.name}
                    secondary={`CODE // ${site.code}`}
                    meta={`${site.totalDevices} DEVICES`}
                  />
                ))
              )}
            </div>
          </div>

          {/* DEVICE SELECTOR */}
          <div className="col-span-12 lg:col-span-3">
            <PanelHeader icon={<IconCpu size={14} />} label="02" title="SELECT DEVICE" />
            <div className="mt-3 space-y-1.5">
              {!selectedSite ? (
                <EmptyState message="Select a site first" />
              ) : devicesLoading ? (
                <SkeletonList count={3} />
              ) : devices.length === 0 ? (
                <EmptyState message="No devices at this site" />
              ) : (
                devices.map((device) => (
                  <SelectionRow
                    key={device.id}
                    selected={selectedDevice?.id === device.id}
                    onClick={() => handleSelectDevice(device)}
                    primary={device.name}
                    secondary={`CODE // ${device.code}`}
                    meta={device.protocol ?? "NO PROTOCOL"}
                  />
                ))
              )}
            </div>
          </div>

          {/* TAG SELECTOR */}
          <div className="col-span-12 lg:col-span-6">
            <div className="flex items-center justify-between">
              <PanelHeader icon={<IconTag size={14} />} label="03" title="SELECT TAGS" />
              {tags.length > 0 && (
                <div className="flex gap-2 pb-1">
                  <ActionButton onClick={selectAllTags} label="ALL" />
                  <ActionButton onClick={clearAllTags}  label="CLEAR" />
                </div>
              )}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {!selectedDevice ? (
                <div className="col-span-2"><EmptyState message="Select a device first" /></div>
              ) : tagsLoading ? (
                <><SkeletonList count={6} /><SkeletonList count={6} /></>
              ) : tags.length === 0 ? (
                <div className="col-span-2"><EmptyState message="No tags for this device" /></div>
              ) : (
                tags.map((tag) => (
                  <TagRow
                    key={tag.id}
                    tag={tag}
                    selected={selectedTagIds.includes(tag.id)}
                    isRecorded={
                      isRecording &&
                      !!activeSession?.tagIds.includes(tag.id)
                    }
                    onToggle={() => toggleTag(tag.id)}
                  />
                ))
              )}
            </div>
          </div>
        </div>

        {/* ── LIVE VALUES TABLE ─────────────────────────────────────────────── */}
        <AnimatePresence>
          {selectedTagIds.length > 0 && (
            <motion.div
              key="live-table"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.25 }}
            >
              <LiveValueTable
                selectedTagIds={selectedTagIds}
                tags={tags}
                liveMap={liveMap}
                isLoading={liveLoading}
                isPolling={isPolling}
                isRecording={isRecording}
                activeSessionTagIds={activeSession?.tagIds ?? []}
              />
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}

// ─── Record Button ────────────────────────────────────────────────────────────

function RecordButton({
  isRecording,
  isLoading,
  canRecord,
  onStart,
  onStop,
}: {
  isRecording: boolean;
  isLoading:   boolean;
  canRecord:   boolean;
  onStart:     () => void;
  onStop:      () => void;
}) {
  if (isLoading) {
    return (
      <div className="flex h-10 items-center gap-2 border border-border bg-surface-1 px-4
                      text-[10px] font-black tracking-[0.14em] text-muted">
        <IconLoader2 size={13} className="animate-spin" />
        WAIT...
      </div>
    );
  }

  if (isRecording) {
    return (
      <button
        onClick={onStop}
        className="flex h-10 items-center gap-2 border border-danger-border bg-danger-soft px-4
                   text-[10px] font-black tracking-[0.14em] text-danger transition-colors
                   hover:bg-danger hover:text-white"
      >
        <IconPlayerStop size={13} />
        STOP RECORDING
      </button>
    );
  }

  return (
    <button
      onClick={onStart}
      disabled={!canRecord}
      className="flex h-10 items-center gap-2 border border-primary-border bg-primary-soft px-4
                 text-[10px] font-black tracking-[0.14em] text-primary transition-colors
                 hover:bg-primary hover:text-white disabled:opacity-40 disabled:cursor-not-allowed"
    >
      <IconPlayerRecord size={13} />
      START RECORDING
    </button>
  );
}

// ─── Step Breadcrumb ──────────────────────────────────────────────────────────

function StepBreadcrumb({
  site,
  device,
  tagCount,
  isRecording,
}: {
  site:        { name: string } | null;
  device:      { name: string } | null;
  tagCount:    number;
  isRecording: boolean;
}) {
  return (
    <div className="flex items-center gap-3 text-[10px] font-bold tracking-[0.14em]">
      <Crumb active={!!site}   label={site?.name   ?? "NO SITE SELECTED"} />
      <span className="text-border-strong">/</span>
      <Crumb active={!!device} label={device?.name ?? "NO DEVICE SELECTED"} />
      <span className="text-border-strong">/</span>
      <Crumb
        active={tagCount > 0}
        label={tagCount > 0 ? `${tagCount} TAG${tagCount > 1 ? "S" : ""} SELECTED` : "NO TAGS SELECTED"}
      />
      {isRecording && (
        <>
          <span className="text-border-strong">/</span>
          <span className="text-danger">● RECORDING TO DB</span>
        </>
      )}
    </div>
  );
}

function Crumb({ active, label }: { active: boolean; label: string }) {
  return <span className={active ? "text-primary" : "text-muted"}>{label}</span>;
}

// ─── Panel Header ─────────────────────────────────────────────────────────────

function PanelHeader({
  icon, label, title,
}: {
  icon: React.ReactNode; label: string; title: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-border/60 pb-3">
      <div className="flex h-6 w-6 items-center justify-center border border-primary-border bg-primary-soft text-primary text-[9px] font-black">
        {label}
      </div>
      <div className="flex items-center gap-2 text-muted">
        {icon}
        <span className="text-[10px] font-black tracking-[0.18em]">{title}</span>
      </div>
    </div>
  );
}

// ─── Selection Row ────────────────────────────────────────────────────────────

function SelectionRow({
  selected, onClick, primary, secondary, meta,
}: {
  selected: boolean; onClick: () => void;
  primary: string; secondary: string; meta: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        group relative w-full overflow-hidden border p-3 text-left transition-all duration-200
        ${selected
          ? "border-primary-border bg-primary-soft"
          : "border-border bg-surface-1 hover:border-primary/30 hover:bg-surface-2"
        }
      `}
    >
      <div className={`absolute left-0 top-0 h-full w-px transition-colors ${selected ? "bg-primary" : "bg-transparent group-hover:bg-primary/40"}`} />
      <div className="flex items-center justify-between pl-2">
        <div>
          <div className={`text-[11px] font-black tracking-[0.06em] ${selected ? "text-primary" : ""}`}>{primary}</div>
          <div className="mt-0.5 text-[9px] font-bold tracking-[0.12em] text-muted">{secondary}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[8px] font-bold tracking-[0.12em] text-muted">{meta}</span>
          {selected && (
            <div className="flex h-4 w-4 items-center justify-center bg-primary text-white">
              <IconCheck size={9} />
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

// ─── Tag Row ──────────────────────────────────────────────────────────────────

function TagRow({
  tag, selected, isRecorded, onToggle,
}: {
  tag: HistorianTag; selected: boolean; isRecorded: boolean; onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={`
        group relative w-full overflow-hidden border p-2.5 text-left transition-all duration-200
        ${selected
          ? "border-primary-border bg-primary-soft"
          : "border-border bg-surface-1 hover:border-primary/30 hover:bg-surface-2"
        }
      `}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`h-3 w-3 border flex-shrink-0 flex items-center justify-center transition-colors ${
            selected ? "border-primary bg-primary" : "border-border bg-transparent"
          }`}>
            {selected && <IconCheck size={8} className="text-white" />}
          </div>
          <div>
            <div className={`text-[10px] font-black tracking-[0.04em] ${selected ? "text-primary" : ""}`}>
              {tag.label}
            </div>
            <div className="mt-0.5 text-[8px] font-bold tracking-[0.12em] text-muted">
              T{tag.terminal} · CH{tag.channel}{tag.unit && ` · ${tag.unit}`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {/* Red dot on tags actively being recorded */}
          {isRecorded && (
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-danger" />
            </span>
          )}
          {tag.type && (
            <span className="text-[7px] font-black tracking-[0.14em] text-muted border border-border px-1 py-0.5">
              {tag.type.toUpperCase()}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

// ─── Live Value Table ─────────────────────────────────────────────────────────

function LiveValueTable({
  selectedTagIds, tags, liveMap, isLoading, isPolling, isRecording, activeSessionTagIds,
}: {
  selectedTagIds:      string[];
  tags:                HistorianTag[];
  liveMap:             Map<string, HistorianLiveValue>;
  isLoading:           boolean;
  isPolling:           boolean;
  isRecording:         boolean;
  activeSessionTagIds: string[];
}) {
  const selectedTags = tags.filter((t) => selectedTagIds.includes(t.id));

  return (
    <div className={`border bg-surface-1 transition-colors ${
      isRecording ? "border-danger/40" : "border-border"
    }`}>
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <div className="flex items-center gap-3">
          <IconDatabase size={14} className="text-primary" />
          <span className="text-[10px] font-black tracking-[0.18em]">LIVE_TAG_VALUES</span>
          <span className="border border-border bg-surface-0 px-2 py-0.5 text-[8px] font-black tracking-[0.12em] text-muted">
            {selectedTagIds.length} TAGS
          </span>
          {isRecording && (
            <span className="border border-danger-border bg-danger-soft px-2 py-0.5 text-[8px] font-black tracking-[0.12em] text-danger">
              WRITING TO DB
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isPolling && (
            <span className="flex items-center gap-1.5 text-[9px] font-bold tracking-[0.12em] text-primary">
              <IconActivity size={11} className="animate-pulse" />
              UPDATING
            </span>
          )}
          {isLoading && !isPolling && (
            <span className="text-[9px] font-bold tracking-[0.12em] text-muted">LOADING...</span>
          )}
        </div>
      </div>

      {/* Column headers */}
      <div className="grid grid-cols-12 gap-0 border-b border-border/60 bg-surface-0 px-5 py-2">
        {["TAG LABEL", "TERMINAL", "TYPE", "VALUE", "UNIT", "RAW", "STATUS", "TIMESTAMP"].map(
          (col, i) => (
            <div
              key={col}
              className={`text-[8px] font-black tracking-[0.16em] text-muted ${
                i === 0 ? "col-span-3" :
                i === 3 ? "col-span-2" :
                i === 7 ? "col-span-2" : "col-span-1"
              }`}
            >
              {col}
            </div>
          )
        )}
      </div>

      {/* Rows */}
      <div>
        {isLoading && liveMap.size === 0 ? (
          <div className="px-5 py-4 space-y-2">
            {selectedTags.map((t) => (
              <div key={t.id} className="h-10 animate-pulse bg-surface-0" />
            ))}
          </div>
        ) : (
          selectedTags.map((tag, idx) => (
            <LiveRow
              key={tag.id}
              tag={tag}
              lv={liveMap.get(tag.id)}
              zebra={idx % 2 === 1}
              isBeingRecorded={isRecording && activeSessionTagIds.includes(tag.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}

// ─── Live Row ─────────────────────────────────────────────────────────────────

function LiveRow({
  tag, lv, zebra, isBeingRecorded,
}: {
  tag:             HistorianTag;
  lv:              HistorianLiveValue | undefined;
  zebra:           boolean;
  isBeingRecorded: boolean;
}) {
  const hasAlarm   = lv?.alarm;
  const hasFault   = lv?.fault;
  const hasChanFlt = lv?.channelFault;
  const isOnline   = !!lv;

  const statusColor =
    hasFault || hasChanFlt ? "text-danger" :
    hasAlarm               ? "text-warning" :
    isOnline               ? "text-success" :
                             "text-muted";

  const rowBg = zebra ? "bg-surface-0" : "bg-surface-1";

  const displayValue = lv
    ? (lv.valueString ?? (lv.value !== null ? lv.value.toFixed(tag.decimals ?? 2) : "—"))
    : "—";

  const timestamp = lv?.timestamp
    ? new Date(lv.timestamp).toLocaleTimeString("en-IN", { hour12: false })
    : "—";

  return (
    <div className={`grid grid-cols-12 gap-0 border-b border-border/40 px-5 py-2.5 transition-colors ${rowBg}`}>

      {/* Label + recording dot */}
      <div className="col-span-3 flex items-center gap-2">
        {isBeingRecorded && (
          <span className="relative flex h-1.5 w-1.5 flex-shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-75" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-danger" />
          </span>
        )}
        <div>
          <div className="text-[10px] font-black tracking-[0.04em]">{tag.label}</div>
          <div className="text-[8px] font-bold tracking-[0.1em] text-muted">{tag.tag}</div>
        </div>
      </div>

      {/* Terminal */}
      <div className="col-span-1 flex items-center">
        <span className="text-[10px] font-bold text-muted">T{tag.terminal} / CH{tag.channel}</span>
      </div>

      {/* Type */}
      <div className="col-span-1 flex items-center">
        <span className="text-[9px] font-black tracking-[0.1em] text-muted border border-border px-1 py-0.5">
          {tag.type?.toUpperCase() ?? "—"}
        </span>
      </div>

      {/* Value */}
      <div className="col-span-2 flex items-center">
        <span className={`text-base font-black tracking-tight ${
          hasAlarm ? "text-warning" : hasFault ? "text-danger" : "text-foreground"
        }`}>
          {displayValue}
        </span>
      </div>

      {/* Unit */}
      <div className="col-span-1 flex items-center">
        <span className="text-[10px] font-bold text-muted">{tag.unit ?? "—"}</span>
      </div>

      {/* Raw */}
      <div className="col-span-1 flex items-center">
        <span className="text-[10px] font-bold text-muted">
          {lv?.raw !== null && lv?.raw !== undefined ? lv.raw.toFixed(2) : "—"}
        </span>
      </div>

      {/* Status */}
      <div className="col-span-1 flex items-center gap-1.5">
        <span className={statusColor}>
          {isOnline ? <IconWifi size={12} /> : <IconWifiOff size={12} />}
        </span>
        <div className="flex flex-col">
          {hasAlarm   && <span className="text-[7px] font-black tracking-[0.1em] text-warning flex items-center gap-0.5"><IconAlertTriangle size={8} /> ALM</span>}
          {hasFault   && <span className="text-[7px] font-black tracking-[0.1em] text-danger">FLT</span>}
          {hasChanFlt && <span className="text-[7px] font-black tracking-[0.1em] text-danger">CHF</span>}
          {!hasAlarm && !hasFault && !hasChanFlt && isOnline  && <span className="text-[7px] font-black tracking-[0.1em] text-success">OK</span>}
          {!isOnline && <span className="text-[7px] font-black tracking-[0.1em] text-muted">N/A</span>}
        </div>
      </div>

      {/* Timestamp */}
      <div className="col-span-2 flex items-center">
        <span className="text-[9px] font-bold tracking-[0.06em] text-muted">{timestamp}</span>
      </div>
    </div>
  );
}

// ─── Interval Selector ────────────────────────────────────────────────────────

function IntervalSelector({ value, onChange }: { value: number; onChange: (ms: number) => void }) {
  const [open, setOpen] = useState(false);
  const current = INTERVAL_OPTIONS.find((o) => o.value === value) ?? INTERVAL_OPTIONS[0];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-2 border border-border bg-surface-1 px-4
                   text-[10px] font-black tracking-[0.14em] transition-colors
                   hover:border-primary-border hover:text-primary"
      >
        <IconClock size={13} className="text-primary" />
        INTERVAL: {current.label}
        <IconChevronDown size={11} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full z-30 mt-1 w-36 border border-border bg-surface-1 shadow-md"
          >
            {INTERVAL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => { onChange(opt.value); setOpen(false); }}
                className={`flex w-full items-center justify-between px-4 py-2.5 text-[10px] font-black
                            tracking-[0.14em] transition-colors hover:bg-primary-soft hover:text-primary
                            ${opt.value === value ? "text-primary bg-primary-soft" : ""}`}
              >
                {opt.label}
                {opt.value === value && <IconCheck size={10} />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Small helpers ────────────────────────────────────────────────────────────

function ActionButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className="border border-border bg-surface-1 px-3 py-1.5 text-[9px] font-black
                 tracking-[0.14em] text-muted transition-colors hover:border-primary-border hover:text-primary"
    >
      {label}
    </button>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="border border-dashed border-border p-6 text-center">
      <p className="text-[10px] font-bold tracking-[0.14em] text-muted">{message}</p>
    </div>
  );
}

function SkeletonList({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="h-[58px] animate-pulse border border-border bg-surface-0" />
      ))}
    </>
  );
}