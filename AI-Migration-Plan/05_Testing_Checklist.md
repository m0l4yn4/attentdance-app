# 05 Testing Checklist

This document details the test scenarios that must be verified on the PostgreSQL database state before marking the migration as complete.

---

## 1. CRUD Testing

- [ ] **Rooms**:
  - [ ] Create a new Room with code, name, admin name, and password.
  - [ ] Read Room overview details and verify response schema.
  - [ ] Update Room parameters (e.g., name or password).
  - [ ] Delete a Room and verify it is completely removed.
- [ ] **Members / Students**:
  - [ ] Create/Register a new Member under a specific Room.
  - [ ] Read Member details, profile configuration, and status.
  - [ ] Update Member details (e.g. phone, notes, avatar).
  - [ ] Verify that registering duplicate `studentId` inside the same `roomId` fails with a unique constraint error.
- [ ] **Attendance Records**:
  - [ ] Add an attendance entry for a student (morning and afternoon sessions).
  - [ ] Attempt duplicate scan check-ins for the same member, date, and session (must fail).
  - [ ] Update attendance status (present, late, absent, excused).
- [ ] **Holidays**:
  - [ ] Add a holiday for a specific date in a Room.
  - [ ] Verify that duplicate holidays on the same date for the same room fail unique checks.

---

## 2. Authentication & Security Testing

- [ ] **Room Login (Admin)**:
  - [ ] Attempt login with correct credentials.
  - [ ] Attempt login with incorrect credentials. Verify failed attempts increment.
  - [ ] Verify lockout threshold (lockout triggers after maximum failures).
- [ ] **Student Login**:
  - [ ] Attempt login with correct student ID and password.
  - [ ] Verify that students with "pending" status are blocked from logging in.
- [ ] **Tokens & JWT**:
  - [ ] Verify refresh tokens are generated and stored in the database.
  - [ ] Verify token renewal via `/api/auth/refresh` succeeds.
  - [ ] Verify user logout deletes the stored refresh token.

---

## 3. Foreign Key & Cascade Testing

- [ ] **Referential Integrity**:
  - [ ] Attempt to create a Member referencing a non-existent `roomId` (must fail).
  - [ ] Attempt to create an AttendanceRecord referencing a non-existent `memberId` (must fail).
- [ ] **Cascade Deletion**:
  - [ ] Delete a Student Member: Verify all associated `AttendanceRecord` and `AbsenceReport` records are deleted automatically by the database.
  - [ ] Delete a Room (via superadmin endpoint): Verify all associated `Holiday`, `QRToken`, `Member`, `HeadAttendance`, `Notification`, and `PushSubscription` records are removed.

---

## 4. API & Business Logic Testing

- [ ] **Health Status**:
  - [ ] Request `/api/health` and verify `{"ok":true}` return.
- [ ] **Automatic Absence Job**:
  - [ ] Trigger/Wait for the catch-up absence script.
  - [ ] Verify it identifies missing dates (excluding weekends and room holidays) and successfully batch-writes "absent" records into the database.
- [ ] **Export Feature**:
  - [ ] Request `/api/export/attendance` for a weekly/monthly span.
  - [ ] Open the downloaded Excel file and verify that the Lao language fonts (Phetsarath OT), names, dates, check-in emojis, and final summation counts are correct.
