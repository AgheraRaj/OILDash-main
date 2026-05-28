-- CreateTable
CREATE TABLE "HistorianSession" (
    "id"         TEXT NOT NULL,
    "deviceId"   TEXT NOT NULL,
    "tagIds"     TEXT NOT NULL,
    "intervalMs" INTEGER NOT NULL,
    "isActive"   BOOLEAN NOT NULL DEFAULT true,
    "startedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stoppedAt"  TIMESTAMP(3),

    CONSTRAINT "HistorianSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HistorianSession_isActive_idx" ON "HistorianSession"("isActive");

-- CreateIndex
CREATE INDEX "HistorianSession_deviceId_idx" ON "HistorianSession"("deviceId");

-- AddForeignKey
ALTER TABLE "HistorianSession" ADD CONSTRAINT "HistorianSession_deviceId_fkey"
    FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE RESTRICT ON UPDATE CASCADE;