# 02 - Database Analysis Report

## Summary
The database layer is managed using Prisma ORM. The relational schema is well-designed for a classroom context, featuring composite unique constraints to maintain transactional integrity (e.g., preventing duplicate scans or attendance records for a single session). However, the system currently runs on SQLite (`sqlite`) in development, while production documentation targets PostgreSQL. This dialect mismatch is a critical blocker since the Prisma client provider must match the deployment database.

---

## Evidence & File References

### 1. Database-Related Files
All database interactions are housed in the following files:
- **[backend/prisma/schema.prisma](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/prisma/schema.prisma)**: The main database schema definition defining all models, relations, indexes, and constraints.
- **[backend/src/lib/prisma.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/lib/prisma.js)**: Configures and exports the global Prisma client singleton instance.
- **[backend/prisma/migrations/](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/prisma/migrations)**: Directory containing SQLite-formatted SQL migration files.

### 2. Prisma Schema Analysis (SQLite vs PostgreSQL Mismatch)
The schema datasource configuration is defined as:
```prisma
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}
```
> [!IMPORTANT]
> Because the schema provider is explicitly set to `"sqlite"`, Prisma client compilation only supports SQLite-compatible syntax and connection protocols. Pointing `DATABASE_URL` to a PostgreSQL server in production without changing this provider to `"postgresql"` will cause immediate application startup failure.

### 3. Entity Models & Relationships
The schema defines 10 core tables:
- **`Room`**: Classrooms. One-to-many relationship with `Member`, `Holiday`, `QRToken`, `HeadAttendance`, `Notification`, and `PushSubscription`.
- **`Member`**: Students/Admins. Belongs to a `Room`. One-to-many relationship with `AttendanceRecord`, `AbsenceReport`, `Notification`, and `PushSubscription`. Contains status field (`pending`, `approved`, `rejected`) and credentials.
- **`AttendanceRecord`**: Session attendance. Belongs to a `Member`. One-to-one relationship with `AbsenceReport` (optional).
- **`AbsenceReport`**: EXCUSE submissions. Belongs to a `Member`. References an `AttendanceRecord` once approved. Includes an optional local path for uploaded image attachment (`imagePath`).
- **`Holiday`**: Excluded days per room. Belongs to a `Room`.
- **`QRToken`**: Signed active session tokens. Belongs to a `Room`. Used to prevent replay attacks on QR scans.
- **`HeadAttendance`**: Dedicated attendance record for the class admin. Belongs to a `Room`.
- **`RefreshToken`**: Stored JWT refresh tokens. Note: This model is orphaned in the schema and does not have a formal relation to `Member` or `Room` (references `userId` as a generic String field).
- **`Notification`**: In-app notifications. Belongs to a `Room` and optionally a `Member` (or globally targeted by `recipientRole`).
- **`PushSubscription`**: Push API endpoints. Belongs to a `Room` and optionally a `Member`.

### 4. Database Queries & Raw SQL
- All routes and utilities use the Prisma Client API (e.g., `findMany`, `findUnique`, `create`, `update`, `delete`, `upsert`, `createMany`, `deleteMany`).
- There are **no raw SQL queries** (`$queryRaw` or `$executeRaw`) used in the entire project. This makes migration between database dialects significantly simpler.

### 5. Database Transactions
Relational transactional consistency is maintained via Prisma's `$transaction` API. These are used in:
- **[backend/src/routes/superadmin.js#L58-L76](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/superadmin.js#L58-L76)**: Creating a new room and automatically provisioning the Room Admin user profile as a Member.
- **[backend/src/routes/superadmin.js#L89-L119](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/superadmin.js#L89-L119)**: Modifying a room name/password and syncing the associated Room Admin member record.
- **[backend/src/routes/superadmin.js#L127-L141](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/superadmin.js#L127-L141)**: Cascade deleting a room along with holidays, QR tokens, head attendances, attendance records, and member profiles.

### 6. Integrity Constraints
The schema enforces integrity via constraints:
- **Composite Unique Constraints**:
  - `Member`: `@@unique([studentId, roomId])` (prevents duplicate student IDs within the same class/room).
  - `AttendanceRecord`: `@@unique([memberId, date, session])` (prevents double attendance submissions per session).
  - `AbsenceReport`: `@@unique([memberId, date, session])` (prevents duplicate excuse submissions).
  - `Holiday`: `@@unique([roomId, date])` (prevents duplicate holidays).
  - `QRToken`: `@@unique([roomId, session, date])` (ensures one active token per session).
  - `HeadAttendance`: `@@unique([roomId, date, session])` (ensures one admin check-in per session).
- **Foreign Key Constraints**: Standard 1:N relations with `onDelete: Cascade` rules to prevent orphaned records in `AttendanceRecord`, `AbsenceReport`, `Notification`, and `PushSubscription` when a member or room is deleted.

### 7. Indexes
- **Current Index Coverage**:
  - `Member`: `@@index([roomId])`
  - `AttendanceRecord`: `@@index([date])`, `@@index([memberId, date])`
  - `AbsenceReport`: `@@index([memberId])`, `@@index([date])`, `@@index([status])`
  - `Notification`: `@@index([roomId, recipientRole, readAt])`, `@@index([memberId, readAt])`, `@@index([createdAt])`
  - `PushSubscription`: `@@index([roomId, recipientRole])`, `@@index([memberId])`
- **Missing / Recommended Indexes**:
  - `RefreshToken`: No index on `expiresAt` or `userId`, which slows down cleanup scripts.
  - `Member`: No index on `name` or `status` (status is frequently queried in list routes).

---

## Reasons for Findings
- The development setup prioritized zero-setup convenience by employing a local SQLite database (`dev.db`).
- SQLite's lack of support for multi-user concurrent writes and strict foreign key checks makes it completely unsuitable for production scaling (especially during peak scanning hours when hundreds of students scan simultaneously).
- The absence of raw SQL simplifies database migration, but Prisma's strict dialect compilation still mandates updating the schema file before deployment.

---

## Confidence Level
**High (100%)**: Based directly on an exhaustive parse of the schema and codebase files.
