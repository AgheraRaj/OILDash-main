-- CreateTable
CREATE TABLE "EmailConfig" (
    "id"      TEXT NOT NULL DEFAULT 'singleton',
    "sendTo"  TEXT NOT NULL DEFAULT '',
    "subject" TEXT NOT NULL DEFAULT 'Industrial Telemetry Report',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftConfig" (
    "id"          TEXT NOT NULL DEFAULT 'singleton',
    "shift1Start" TEXT NOT NULL DEFAULT '06:00',
    "shift1End"   TEXT NOT NULL DEFAULT '14:00',
    "shift2Start" TEXT NOT NULL DEFAULT '14:00',
    "shift2End"   TEXT NOT NULL DEFAULT '22:00',
    "shift3Start" TEXT NOT NULL DEFAULT '22:00',
    "shift3End"   TEXT NOT NULL DEFAULT '06:00',
    "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShiftConfig_pkey" PRIMARY KEY ("id")
);

-- Seed singleton rows so upsert logic always has a row to update
INSERT INTO "EmailConfig" ("id", "sendTo", "subject")
VALUES ('singleton', '', 'Industrial Telemetry Report')
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "ShiftConfig" ("id", "shift1Start", "shift1End", "shift2Start", "shift2End", "shift3Start", "shift3End")
VALUES ('singleton', '06:00', '14:00', '14:00', '22:00', '22:00', '06:00')
ON CONFLICT ("id") DO NOTHING;