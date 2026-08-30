-- PostgreSQL baseline generated from prisma/schema.prisma.
-- The pre-PostgreSQL SQLite migration history is preserved in ../legacy-sqlite-migrations.

CREATE TABLE "Room" (
  "id" TEXT NOT NULL, "code" TEXT NOT NULL, "name" TEXT NOT NULL, "adminName" TEXT,
  "adminPass" TEXT NOT NULL, "failedAttempts" INTEGER NOT NULL DEFAULT 0, "lockoutUntil" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Member" (
  "id" TEXT NOT NULL, "studentId" TEXT NOT NULL, "name" TEXT NOT NULL, "password" TEXT,
  "color" TEXT NOT NULL DEFAULT '#4f8ef7', "phone" TEXT, "email" TEXT, "googleId" TEXT,
  "authProvider" TEXT NOT NULL DEFAULT 'google', "lastActiveAt" TIMESTAMP(3), "note" TEXT, "avatar" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending', "isAdmin" BOOLEAN NOT NULL DEFAULT false, "roomId" TEXT NOT NULL,
  "failedAttempts" INTEGER NOT NULL DEFAULT 0, "lockoutUntil" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AttendanceRecord" (
  "id" TEXT NOT NULL, "memberId" TEXT NOT NULL, "date" TEXT NOT NULL, "session" TEXT NOT NULL,
  "status" TEXT NOT NULL, "scanTime" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "markedBy" TEXT, CONSTRAINT "AttendanceRecord_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AbsenceReport" (
  "id" TEXT NOT NULL, "memberId" TEXT NOT NULL, "attendanceId" TEXT, "date" TEXT NOT NULL,
  "session" TEXT NOT NULL, "reason" TEXT NOT NULL, "imagePath" TEXT, "status" TEXT NOT NULL DEFAULT 'pending',
  "adminNote" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "AbsenceReport_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Holiday" (
  "id" TEXT NOT NULL, "roomId" TEXT, "date" TEXT NOT NULL, "name" TEXT,
  "isGlobal" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Holiday_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AuditLog" (
  "id" TEXT NOT NULL, "action" TEXT NOT NULL, "actorRole" TEXT NOT NULL, "actorId" TEXT,
  "actorName" TEXT, "details" TEXT, "ipAddress" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "QRToken" (
  "id" TEXT NOT NULL, "roomId" TEXT NOT NULL, "session" TEXT NOT NULL, "date" TEXT NOT NULL,
  "token" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QRToken_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "HeadAttendance" (
  "id" TEXT NOT NULL, "roomId" TEXT NOT NULL, "name" TEXT NOT NULL, "date" TEXT NOT NULL,
  "session" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HeadAttendance_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "RefreshToken" (
  "id" TEXT NOT NULL, "token" TEXT NOT NULL, "role" TEXT NOT NULL, "userId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Notification" (
  "id" TEXT NOT NULL, "roomId" TEXT NOT NULL, "memberId" TEXT, "recipientRole" TEXT NOT NULL,
  "type" TEXT NOT NULL, "title" TEXT NOT NULL, "message" TEXT NOT NULL, "link" TEXT, "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "PushSubscription" (
  "id" TEXT NOT NULL, "roomId" TEXT NOT NULL, "memberId" TEXT, "recipientRole" TEXT NOT NULL,
  "endpoint" TEXT NOT NULL, "p256dh" TEXT NOT NULL, "auth" TEXT NOT NULL, "userAgent" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Event" (
  "id" TEXT NOT NULL, "roomId" TEXT NOT NULL, "title" TEXT NOT NULL, "description" TEXT, "organizer" TEXT,
  "location" TEXT, "coverImage" TEXT, "dates" TEXT[], "startTime" TEXT NOT NULL, "endTime" TEXT NOT NULL,
  "lateMinutes" INTEGER NOT NULL DEFAULT 15, "status" TEXT NOT NULL DEFAULT 'active',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EventParticipant" (
  "id" TEXT NOT NULL, "eventId" TEXT NOT NULL, "memberId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "EventParticipant_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EventAttendance" (
  "id" TEXT NOT NULL, "eventId" TEXT NOT NULL, "memberId" TEXT NOT NULL, "date" TEXT NOT NULL,
  "scanTime" TEXT, "status" TEXT NOT NULL DEFAULT 'present', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EventAttendance_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Room_code_key" ON "Room"("code");
CREATE INDEX "Member_roomId_idx" ON "Member"("roomId");
CREATE INDEX "Member_email_idx" ON "Member"("email");
CREATE UNIQUE INDEX "Member_studentId_roomId_key" ON "Member"("studentId", "roomId");
CREATE UNIQUE INDEX "Member_googleId_roomId_key" ON "Member"("googleId", "roomId");
CREATE INDEX "AttendanceRecord_date_idx" ON "AttendanceRecord"("date");
CREATE INDEX "AttendanceRecord_memberId_date_idx" ON "AttendanceRecord"("memberId", "date");
CREATE UNIQUE INDEX "AttendanceRecord_memberId_date_session_key" ON "AttendanceRecord"("memberId", "date", "session");
CREATE UNIQUE INDEX "AbsenceReport_attendanceId_key" ON "AbsenceReport"("attendanceId");
CREATE INDEX "AbsenceReport_memberId_idx" ON "AbsenceReport"("memberId");
CREATE INDEX "AbsenceReport_date_idx" ON "AbsenceReport"("date");
CREATE INDEX "AbsenceReport_status_idx" ON "AbsenceReport"("status");
CREATE INDEX "Holiday_date_idx" ON "Holiday"("date");
CREATE UNIQUE INDEX "Holiday_roomId_date_key" ON "Holiday"("roomId", "date");
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");
CREATE UNIQUE INDEX "QRToken_token_key" ON "QRToken"("token");
CREATE UNIQUE INDEX "QRToken_roomId_session_date_key" ON "QRToken"("roomId", "session", "date");
CREATE UNIQUE INDEX "HeadAttendance_roomId_date_session_key" ON "HeadAttendance"("roomId", "date", "session");
CREATE UNIQUE INDEX "RefreshToken_token_key" ON "RefreshToken"("token");
CREATE INDEX "Notification_roomId_recipientRole_readAt_idx" ON "Notification"("roomId", "recipientRole", "readAt");
CREATE INDEX "Notification_memberId_readAt_idx" ON "Notification"("memberId", "readAt");
CREATE INDEX "Notification_createdAt_idx" ON "Notification"("createdAt");
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX "PushSubscription_roomId_recipientRole_idx" ON "PushSubscription"("roomId", "recipientRole");
CREATE INDEX "PushSubscription_memberId_idx" ON "PushSubscription"("memberId");
CREATE INDEX "Event_roomId_idx" ON "Event"("roomId");
CREATE INDEX "Event_status_idx" ON "Event"("status");
CREATE INDEX "EventParticipant_eventId_idx" ON "EventParticipant"("eventId");
CREATE INDEX "EventParticipant_memberId_idx" ON "EventParticipant"("memberId");
CREATE UNIQUE INDEX "EventParticipant_eventId_memberId_key" ON "EventParticipant"("eventId", "memberId");
CREATE INDEX "EventAttendance_eventId_idx" ON "EventAttendance"("eventId");
CREATE INDEX "EventAttendance_memberId_idx" ON "EventAttendance"("memberId");
CREATE INDEX "EventAttendance_date_idx" ON "EventAttendance"("date");
CREATE UNIQUE INDEX "EventAttendance_eventId_memberId_date_key" ON "EventAttendance"("eventId", "memberId", "date");

ALTER TABLE "Member" ADD CONSTRAINT "Member_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AbsenceReport" ADD CONSTRAINT "AbsenceReport_attendanceId_fkey" FOREIGN KEY ("attendanceId") REFERENCES "AttendanceRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AbsenceReport" ADD CONSTRAINT "AbsenceReport_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Holiday" ADD CONSTRAINT "Holiday_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QRToken" ADD CONSTRAINT "QRToken_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "HeadAttendance" ADD CONSTRAINT "HeadAttendance_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Event" ADD CONSTRAINT "Event_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventParticipant" ADD CONSTRAINT "EventParticipant_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventParticipant" ADD CONSTRAINT "EventParticipant_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventAttendance" ADD CONSTRAINT "EventAttendance_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventAttendance" ADD CONSTRAINT "EventAttendance_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
