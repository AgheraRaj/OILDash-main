import http from "http";
import { prisma }              from "../../db/prisma.js";
import { sendFaultAlertEmail } from "../acm/resend.service.js";

// =====================================
// MEMORY
// =====================================

const knownEvents = new Set<string>();

// =====================================
// SEVERITY
// =====================================

function detectSeverity(text: string) {

  const t = text.toLowerCase();

  if (t.includes("fault high")) return "high";
  if (t.includes("fault low"))  return "low";
  if (t.includes("alarm high")) return "high";
  if (t.includes("alarm low"))  return "low";
  if (t.includes("cleared"))    return "cleared";
  if (t.includes("reset"))      return "info";

  return "info";
}

// =====================================
// VALUE EXTRACTION
// =====================================

function extractValues(text: string) {

  const valMatch = text.match(/Val:([-\d.]+)/i);
  const spMatch  = text.match(/Sp:([-\d.]+)/i);

  return {
    value:    valMatch ? parseFloat(valMatch[1]) : null,
    setpoint: spMatch  ? parseFloat(spMatch[1])  : null,
  };
}

// =====================================
// SOURCE TAG
// =====================================

function extractSourceTag(text: string) {

  if (!text) return null;

  const match = text.match(/\b([A-Z]{1,6}-[0-9]{2,5}[A-Z]?)\b/);
  return match ? match[1] : null;
}

// =====================================
// NORMALIZE
// =====================================

function normalizeEvent(event: any) {

  const values = extractValues(event.text || "");

  return {
    id:           `${event.time}_${event.text}`,
    timestamp:    new Date(event.time),
    type:         event.type || "unknown",
    severity:     detectSeverity(event.text || ""),
    sourceTag:    extractSourceTag(event.text || ""),
    message:      event.text || "",
    processValue: values.value,
    setpoint:     values.setpoint,
    raw:          event,
  };
}

// =====================================
// STORE EVENT
// =====================================

async function storeEvent({ deviceId, normalized }: any) {

  try {

    await prisma.event.create({
      data: {
        deviceId,
        timestamp:    normalized.timestamp,
        type:         normalized.type,
        severity:     normalized.severity,
        sourceTag:    normalized.sourceTag,
        message:      normalized.message,
        processValue: normalized.processValue,
        setpoint:     normalized.setpoint,
        raw:          normalized.raw,
      },
    });

  } catch (err) {
    console.log("EVENT STORE ERROR");
    console.log(err);
  }
}

// =====================================
// FAULT EMAIL TRIGGER
// Fires for both "fault high" and "fault low" severities
// =====================================

async function maybeSendFaultEmail(deviceId: string, normalized: any) {

  const isFault =
    normalized.message.toLowerCase().includes("fault high") ||
    normalized.message.toLowerCase().includes("fault low");

  if (!isFault) return;

  try {

    const device = await prisma.device.findUnique({
      where: { id: deviceId },
      select: { name: true, code: true },
    });

    await sendFaultAlertEmail({
      deviceName: device?.name ?? deviceId,
      message:    normalized.message,
      timestamp:  normalized.timestamp,
    });

  } catch (err) {
    // Email failure must never crash the event collector
    console.error("[mail] fault email failed:", err);
  }
}

// =====================================
// FETCH DEVICE EVENTS
// =====================================

export async function startEventCollector(device: any) {

  const url = `http://${device.ipAddress}/redis/get/logs`;

  console.log("");
  console.log("================================");
  console.log("EVENT COLLECTOR:", device.code);
  console.log(url);
  console.log("================================");

  async function poll() {

    http.get(url, (res) => {

      let body = "";

      res.on("data", (chunk) => { body += chunk; });

      res.on("end", async () => {

        try {

          if (body.startsWith("<!DOCTYPE") || body.startsWith("<html")) {
            console.log("INVALID EVENT RESPONSE:", device.code);
            return;
          }

          const parsed = JSON.parse(body);

          for (const event of parsed) {

            const id = `${event.time}_${event.text}`;

            if (knownEvents.has(id)) continue;
            knownEvents.add(id);

            const normalized = normalizeEvent(event);

            await storeEvent({ deviceId: device.id, normalized });

            // ── Fault email (non-blocking) ──────────────────────────────────
            await maybeSendFaultEmail(device.id, normalized);

            console.log("");
            console.log("NEW EVENT:", device.code);
            console.log(normalized.timestamp);
            console.log(normalized.message);
          }

        } catch (err) {
          console.log("EVENT PARSE ERROR");
          console.log(err);
        }

      });

    }).on("error", (err) => {
      console.log("");
      console.log("EVENT HTTP ERROR:", device.code);
      console.log(err.message);
    });
  }

  await poll();
  setInterval(poll, 5000);
}