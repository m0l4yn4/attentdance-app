-- CreateTable
CREATE TABLE "Holiday" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roomId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "name" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Holiday_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AbsenceReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memberId" TEXT NOT NULL,
    "attendanceId" TEXT,
    "date" TEXT NOT NULL,
    "session" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "imagePath" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "adminNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AbsenceReport_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AbsenceReport_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "AttendanceRecord" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_AbsenceReport" ("adminNote", "createdAt", "date", "id", "imagePath", "memberId", "reason", "session", "status", "updatedAt") SELECT "adminNote", "createdAt", "date", "id", "imagePath", "memberId", "reason", "session", "status", "updatedAt" FROM "AbsenceReport";
DROP TABLE "AbsenceReport";
ALTER TABLE "new_AbsenceReport" RENAME TO "AbsenceReport";
CREATE UNIQUE INDEX "AbsenceReport_attendanceId_key" ON "AbsenceReport"("attendanceId");
CREATE TABLE "new_Member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#4f8ef7',
    "phone" TEXT,
    "note" TEXT,
    "avatar" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "roomId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Member_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Member" ("avatar", "color", "createdAt", "id", "name", "note", "password", "phone", "roomId", "status", "studentId", "updatedAt") SELECT "avatar", "color", "createdAt", "id", "name", "note", "password", "phone", "roomId", "status", "studentId", "updatedAt" FROM "Member";
DROP TABLE "Member";
ALTER TABLE "new_Member" RENAME TO "Member";
CREATE UNIQUE INDEX "Member_studentId_roomId_key" ON "Member"("studentId", "roomId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Holiday_roomId_date_key" ON "Holiday"("roomId", "date");
