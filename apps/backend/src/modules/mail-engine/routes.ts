import { FastifyInstance } from "fastify";
import { prisma }          from "../../db/prisma.js";

const SINGLETON_ID = "singleton";

export async function mailEngineRoutes(app: FastifyInstance) {

  // =====================================
  // GET EMAIL CONFIG
  // =====================================

  app.get("/mail-engine/config", async () => {

    return prisma.emailConfig.upsert({
      where:  { id: SINGLETON_ID },
      update: {},
      create: { id: SINGLETON_ID, sendTo: "", subject: "Industrial Telemetry Report" },
    });

  });

  // =====================================
  // UPDATE EMAIL CONFIG
  // PUT /mail-engine/config
  // Body: { sendTo, subject }
  // =====================================

  app.put("/mail-engine/config", async (request: any, reply) => {

    const { sendTo, subject } = request.body ?? {};

    if (!sendTo || !subject) {
      return reply.code(400).send({ error: "sendTo and subject are required" });
    }

    return prisma.emailConfig.upsert({
      where:  { id: SINGLETON_ID },
      update: { sendTo, subject },
      create: { id: SINGLETON_ID, sendTo, subject },
    });

  });

  // =====================================
  // GET SHIFT CONFIG
  // =====================================

  app.get("/mail-engine/shifts", async () => {

    return prisma.shiftConfig.upsert({
      where:  { id: SINGLETON_ID },
      update: {},
      create: {
        id:          SINGLETON_ID,
        shift1Start: "06:00", shift1End: "14:00",
        shift2Start: "14:00", shift2End: "22:00",
        shift3Start: "22:00", shift3End: "06:00",
      },
    });

  });

  // =====================================
  // UPDATE SHIFT CONFIG
  // PUT /mail-engine/shifts
  // Body: { shift1Start, shift1End, shift2Start, shift2End, shift3Start, shift3End }
  // =====================================

  app.put("/mail-engine/shifts", async (request: any, reply) => {

    const {
      shift1Start, shift1End,
      shift2Start, shift2End,
      shift3Start, shift3End,
    } = request.body ?? {};

    const fields = [shift1Start, shift1End, shift2Start, shift2End, shift3Start, shift3End];

    if (fields.some((f) => !f)) {
      return reply.code(400).send({ error: "All six shift time fields are required" });
    }

    // Validate HH:MM format
    const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (fields.some((f) => !hhmmRegex.test(f))) {
      return reply.code(400).send({ error: "All times must be in HH:MM format (24h)" });
    }

    return prisma.shiftConfig.upsert({
      where:  { id: SINGLETON_ID },
      update: { shift1Start, shift1End, shift2Start, shift2End, shift3Start, shift3End },
      create: { id: SINGLETON_ID, shift1Start, shift1End, shift2Start, shift2End, shift3Start, shift3End },
    });

  });

}