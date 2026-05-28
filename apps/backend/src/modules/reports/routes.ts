import {
  FastifyInstance
} from "fastify";

import {
  prisma
} from "../../db/prisma.js";

export async function reportRoutes(
  app: FastifyInstance
) {

  // =====================================
  // GET HISTORIAN REPORT
  // Query: deviceId, tagIds (comma-sep), startTime, endTime
  // =====================================

  app.get(
    "/reports/historian",
    async (request, reply) => {

      const {
        deviceId,
        tagIds,
        startTime,
        endTime
      } = request.query as {
        deviceId: string;
        tagIds: string;
        startTime: string;
        endTime: string;
      };

      if (
        !deviceId ||
        !tagIds ||
        !startTime ||
        !endTime
      ) {
        return reply
          .code(400)
          .send({
            error:
              "deviceId, tagIds, startTime, endTime are required"
          });
      }

      const tagIdList =
        tagIds
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);

      const start =
        new Date(startTime);

      const end =
        new Date(endTime);

      const rows =
        await prisma.historian.findMany({

          where: {

            deviceId,

            tagId: {
              in: tagIdList
            },

            timestamp: {
              gte: start,
              lte: end
            }

          },

          include: {
            tag: {
              select: {
                tag: true,
                label: true,
                unit: true
              }
            }
          },

          orderBy: {
            timestamp: "asc"
          }

        });

      return rows.map((row) => ({

        id:
          row.id,

        timestamp:
          row.timestamp,

        deviceId:
          row.deviceId,

        tagId:
          row.tagId,

        tag:
          row.tag.tag,

        label:
          row.tag.label,

        unit:
          row.tag.unit ?? "",

        value:
          row.value,

        raw:
          row.raw,

        channelFault:
          row.channelFault,

        alarm:
          row.alarm

      }));

    }
  );

  // =====================================
  // GET TAGS BY DEVICE
  // =====================================

  app.get(
    "/reports/tags",
    async (request, reply) => {

      const { deviceId } =
        request.query as {
          deviceId: string;
        };

      if (!deviceId) {
        return reply
          .code(400)
          .send({
            error: "deviceId is required"
          });
      }

      return await prisma.tag.findMany({

        where: {
          deviceId,
          enabled: true
        },

        select: {
          id: true,
          tag: true,
          label: true,
          unit: true,
          type: true,
          channel: true
        },

        orderBy: {
          label: "asc"
        }

      });

    }
  );

}