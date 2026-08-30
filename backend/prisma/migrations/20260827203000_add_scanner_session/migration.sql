-- CreateTable
CREATE TABLE IF NOT EXISTS "ScannerSession" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "expiredAt" TIMESTAMP(3),

    CONSTRAINT "ScannerSession_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "AttendanceRecord" ADD COLUMN IF NOT EXISTS "scannerSessionId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ScannerSession_roomId_status_idx" ON "ScannerSession"("roomId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ScannerSession_memberId_status_idx" ON "ScannerSession"("memberId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ScannerSession_adminId_idx" ON "ScannerSession"("adminId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ScannerSession_startTime_endTime_idx" ON "ScannerSession"("startTime", "endTime");

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'AttendanceRecord_scannerSessionId_fkey'
    ) THEN
        ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_scannerSessionId_fkey" FOREIGN KEY ("scannerSessionId") REFERENCES "ScannerSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ScannerSession_roomId_fkey'
    ) THEN
        ALTER TABLE "ScannerSession" ADD CONSTRAINT "ScannerSession_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ScannerSession_adminId_fkey'
    ) THEN
        ALTER TABLE "ScannerSession" ADD CONSTRAINT "ScannerSession_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'ScannerSession_memberId_fkey'
    ) THEN
        ALTER TABLE "ScannerSession" ADD CONSTRAINT "ScannerSession_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
