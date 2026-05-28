import { FastifyInstance } from "fastify";
import { prisma } from "../../db/prisma.js";
import {
  startHistorianSession,
  stopHistorianSession,
  getActiveSessions,
} from "../../services/acm/historian-session.service.js";

export async function historianRoutes(app: FastifyInstance) {

  // =====================================
  // GET DEVICES BY SITE
  // =====================================

  app.get(
    "/historian/sites/:siteId/devices",
    async (request: any, reply) => {

      const { siteId } = request.params;

      const site = await prisma.site.findUnique({ where: { id: siteId } });

      if (!site) {
        return reply.code(404).send({ error: "Site not found" });
      }

      return prisma.device.findMany({
        where: { siteId },
        orderBy: { name: "asc" },
      });

    }
  );

  // =====================================
  // GET TAGS BY DEVICE
  // =====================================

  app.get(
    "/historian/devices/:deviceId/tags",
    async (request: any, reply) => {

      const { deviceId } = request.params;

      const device = await prisma.device.findUnique({ where: { id: deviceId } });

      if (!device) {
        return reply.code(404).send({ error: "Device not found" });
      }

      return prisma.tag.findMany({
        where: { deviceId, enabled: true },
        orderBy: [{ terminal: "asc" }, { label: "asc" }],
      });

    }
  );

  // =====================================
  // GET LIVE VALUES FOR SELECTED TAGS
  // GET /historian/live?tagIds=id1,id2
  // =====================================

  app.get(
    "/historian/live",
    async (request: any, reply) => {

      const { tagIds } = request.query;

      if (!tagIds) {
        return reply.code(400).send({ error: "tagIds query param is required" });
      }

      const idList: string[] = tagIds
        .split(",")
        .map((id: string) => id.trim())
        .filter(Boolean);

      if (idList.length === 0) {
        return reply.code(400).send({ error: "No valid tag IDs provided" });
      }

      const liveValues = await prisma.liveValue.findMany({
        where: { tagId: { in: idList } },
        include: { tag: true },
      });

      return liveValues.map((lv) => ({
        tagId:        lv.tagId,
        tag:          lv.tag.tag,
        label:        lv.tag.label,
        unit:         lv.tag.unit ?? null,
        type:         lv.tag.type ?? null,
        terminal:     lv.tag.terminal,
        channel:      lv.tag.channel,
        value:        lv.value,
        valueString:  lv.valueString,
        raw:          lv.raw,
        alarm:        lv.alarm,
        fault:        lv.fault,
        channelFault: lv.channelFault,
        timestamp:    lv.timestamp,
      }));

    }
  );

  // =====================================
  // START HISTORIAN SESSION
  // POST /historian/sessions/start
  // Body: { deviceId, tagIds: string[], intervalMs: number }
  // =====================================

  app.post(
    "/historian/sessions/start",
    async (request: any, reply) => {

      const { deviceId, tagIds, intervalMs } = request.body ?? {};

      if (!deviceId || !Array.isArray(tagIds) || tagIds.length === 0 || !intervalMs) {
        return reply.code(400).send({
          error: "deviceId, tagIds (array), and intervalMs are required",
        });
      }

      const device = await prisma.device.findUnique({ where: { id: deviceId } });

      if (!device) {
        return reply.code(404).send({ error: "Device not found" });
      }

      const sessionId = await startHistorianSession(deviceId, tagIds, intervalMs);

      return { sessionId };

    }
  );

  // =====================================
  // STOP HISTORIAN SESSION
  // POST /historian/sessions/stop
  // Body: { sessionId }
  // =====================================

  app.post(
    "/historian/sessions/stop",
    async (request: any, reply) => {

      const { sessionId } = request.body ?? {};

      if (!sessionId) {
        return reply.code(400).send({ error: "sessionId is required" });
      }

      const session = await prisma.historianSession.findUnique({
        where: { id: sessionId },
      });

      if (!session) {
        return reply.code(404).send({ error: "Session not found" });
      }

      if (!session.isActive) {
        return reply.code(400).send({ error: "Session is already stopped" });
      }

      await stopHistorianSession(sessionId);

      return { success: true };

    }
  );

  // =====================================
  // GET ALL ACTIVE SESSIONS
  // GET /historian/sessions
  // =====================================

  app.get(
    "/historian/sessions",
    async () => {

      const sessions = await getActiveSessions();

      // Deserialize tagIds back from comma-separated string to array
      return sessions.map((s) => ({
        ...s,
        tagIds: s.tagIds.split(",").filter(Boolean),
      }));

    }
  );

}