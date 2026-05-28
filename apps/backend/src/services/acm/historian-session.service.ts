import { prisma } from "../../db/prisma.js";

// ─── In-memory timer registry ─────────────────────────────────────────────────
// Maps sessionId → NodeJS interval handle.
// This is the only runtime state we keep in memory; everything else lives in DB.

const activeTimers = new Map<string, NodeJS.Timeout>();

// ─── Core: take one snapshot for a session ────────────────────────────────────

async function recordSnapshot(sessionId: string, tagIds: string[]): Promise<void> {

  // Fetch current live values for all tags in the session
  const liveValues = await prisma.liveValue.findMany({
    where: { tagId: { in: tagIds } },
    select: {
      tagId:       true,
      deviceId:    true,
      value:       true,
      raw:         true,
      channelFault:true,
      alarm:       true,
      fault:       true,
      timestamp:   true,
    },
  });

  if (liveValues.length === 0) return;

  // Write one Historian row per tag — this is the "every poll snapshot" requirement
  await prisma.historian.createMany({
    data: liveValues.map((lv) => ({
      deviceId:    lv.deviceId,
      tagId:       lv.tagId,
      value:       lv.value,
      raw:         lv.raw,
      channelFault:lv.channelFault,
      alarm:       lv.alarm,
      fault:       lv.fault,
      timestamp:   new Date(),
    })),
  });
}

// ─── Start a session timer ────────────────────────────────────────────────────

function startTimer(sessionId: string, tagIds: string[], intervalMs: number): void {

  // Guard against double-starting (e.g. on server restart recovery)
  if (activeTimers.has(sessionId)) return;

  const timer = setInterval(async () => {
    try {
      await recordSnapshot(sessionId, tagIds);
    } catch (err) {
      console.error(`[historian] snapshot failed for session ${sessionId}:`, err);
    }
  }, intervalMs);

  activeTimers.set(sessionId, timer);
}

// ─── Stop a session timer ─────────────────────────────────────────────────────

function stopTimer(sessionId: string): void {
  const timer = activeTimers.get(sessionId);
  if (timer) {
    clearInterval(timer);
    activeTimers.delete(sessionId);
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function startHistorianSession(
  deviceId: string,
  tagIds: string[],
  intervalMs: number,
): Promise<string> {

  // Persist the session so it survives server restarts
  const session = await prisma.historianSession.create({
    data: {
      deviceId,
      tagIds:    tagIds.join(","),
      intervalMs,
      isActive:  true,
    },
  });

  startTimer(session.id, tagIds, intervalMs);

  return session.id;
}

export async function stopHistorianSession(sessionId: string): Promise<void> {

  stopTimer(sessionId);

  await prisma.historianSession.update({
    where: { id: sessionId },
    data: {
      isActive:  false,
      stoppedAt: new Date(),
    },
  });
}

export async function getActiveSessions() {
  return prisma.historianSession.findMany({
    where: { isActive: true },
    include: { device: { select: { id: true, name: true, code: true } } },
    orderBy: { startedAt: "desc" },
  });
}

// ─── Recovery: called once on server boot ─────────────────────────────────────
// Reads all active sessions from DB and restarts their timers so recording
// continues across server restarts without any frontend action.

export async function restoreHistorianSessions(): Promise<void> {

  const activeSessions = await prisma.historianSession.findMany({
    where: { isActive: true },
  });

  if (activeSessions.length === 0) return;

  console.log(`[historian] restoring ${activeSessions.length} active session(s)...`);

  for (const session of activeSessions) {
    const tagIds = session.tagIds.split(",").filter(Boolean);
    startTimer(session.id, tagIds, session.intervalMs);
    console.log(`[historian] resumed session ${session.id} (${tagIds.length} tags, ${session.intervalMs}ms)`);
  }
}