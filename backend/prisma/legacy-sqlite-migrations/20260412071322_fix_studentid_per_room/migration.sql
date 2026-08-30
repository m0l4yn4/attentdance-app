-- AlterTable
ALTER TABLE "AttendanceRecord" ADD COLUMN "markedBy" TEXT;

-- CreateTable
CREATE TABLE "HeadAttendance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roomId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "session" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HeadAttendance_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "HeadAttendance_roomId_date_session_key" ON "HeadAttendance"("roomId", "date", "session");

-- CreateIndex
CREATE UNIQUE INDEX "QRToken_roomId_session_date_key" ON "QRToken"("roomId", "session", "date");
