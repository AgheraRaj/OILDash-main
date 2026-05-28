"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  getLiveValues,
  startSession,
  stopSession,
  getActiveSessions,
  HistorianLiveValue,
  HistorianSession,
} from "@/services/api/historian.api";

export const INTERVAL_OPTIONS = [
  { label: "5s",  value: 5_000 },
  { label: "10s", value: 10_000 },
  { label: "15s", value: 15_000 },
  { label: "30s", value: 30_000 },
  { label: "1m",  value: 60_000 },
] as const;

export type IntervalOption = (typeof INTERVAL_OPTIONS)[number];

interface UseHistorianOptions {
  deviceId:       string | null;
  selectedTagIds: string[];
}

interface UseHistorianReturn {
  liveValues:       HistorianLiveValue[];
  isLoading:        boolean;
  isPolling:        boolean;
  lastUpdated:      Date | null;
  intervalMs:       number;
  setIntervalMs:    (ms: number) => void;
  refresh:          () => void;
  // Session
  activeSession:    HistorianSession | null;
  isRecording:      boolean;
  sessionLoading:   boolean;
  startRecording:   () => Promise<void>;
  stopRecording:    () => Promise<void>;
}

export function useHistorian({
  deviceId,
  selectedTagIds,
}: UseHistorianOptions): UseHistorianReturn {

  const [liveValues,     setLiveValues]     = useState<HistorianLiveValue[]>([]);
  const [isLoading,      setIsLoading]      = useState(false);
  const [isPolling,      setIsPolling]      = useState(false);
  const [lastUpdated,    setLastUpdated]    = useState<Date | null>(null);
  const [intervalMs,     setIntervalMs]     = useState<number>(INTERVAL_OPTIONS[0].value);
  const [activeSession,  setActiveSession]  = useState<HistorianSession | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);

  const tagIdsRef  = useRef<string[]>(selectedTagIds);
  tagIdsRef.current = selectedTagIds;

  // ── Live value fetching ────────────────────────────────────────────────────

  const fetchValues = useCallback(async (isInitial = false) => {
    if (tagIdsRef.current.length === 0) {
      setLiveValues([]);
      return;
    }
    if (isInitial) setIsLoading(true);
    else           setIsPolling(true);

    try {
      const data = await getLiveValues(tagIdsRef.current);
      setLiveValues(data);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Historian live fetch failed:", err);
    } finally {
      setIsLoading(false);
      setIsPolling(false);
    }
  }, []);

  // Fetch immediately on tag selection change
  useEffect(() => {
    fetchValues(true);
  }, [selectedTagIds, fetchValues]);

  // Polling interval for live display
  useEffect(() => {
    if (selectedTagIds.length === 0) return;
    const timer = setInterval(() => fetchValues(false), intervalMs);
    return () => clearInterval(timer);
  }, [selectedTagIds, intervalMs, fetchValues]);

  // ── Session recovery on mount ──────────────────────────────────────────────
  // When the page loads, check if there's already an active session for this
  // device so the UI reflects the real backend state.

  useEffect(() => {
    if (!deviceId) {
      setActiveSession(null);
      return;
    }

    getActiveSessions()
      .then((sessions) => {
        const existing = sessions.find((s) => s.deviceId === deviceId) ?? null;
        setActiveSession(existing);
      })
      .catch(console.error);

  }, [deviceId]);

  // ── Session start / stop ───────────────────────────────────────────────────

  async function startRecording() {
    if (!deviceId || selectedTagIds.length === 0) return;

    setSessionLoading(true);
    try {
      const { sessionId } = await startSession(deviceId, selectedTagIds, intervalMs);

      // Reload full session object so we have all fields (startedAt, device, etc.)
      const sessions = await getActiveSessions();
      const created = sessions.find((s) => s.id === sessionId) ?? null;
      setActiveSession(created);
    } catch (err) {
      console.error("Failed to start historian session:", err);
    } finally {
      setSessionLoading(false);
    }
  }

  async function stopRecording() {
    if (!activeSession) return;

    setSessionLoading(true);
    try {
      await stopSession(activeSession.id);
      setActiveSession(null);
    } catch (err) {
      console.error("Failed to stop historian session:", err);
    } finally {
      setSessionLoading(false);
    }
  }

  return {
    liveValues,
    isLoading,
    isPolling,
    lastUpdated,
    intervalMs,
    setIntervalMs,
    refresh: () => fetchValues(true),
    activeSession,
    isRecording: !!activeSession,
    sessionLoading,
    startRecording,
    stopRecording,
  };
}