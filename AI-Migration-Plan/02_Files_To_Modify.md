# 02 Files To Modify

This document identifies every file in the project that requires modification or action to transition from SQLite to PostgreSQL.

---

## 1. Schema Configuration

### File: [schema.prisma](file:///c:/Users/laocom/OneDrive/Desktop/test/attendance-app/backend/prisma/schema.prisma)
- **Purpose**: Defines database models, indexes, relational constraints, generator, and datasource configurations.
- **Why it must change**: 
  - The datasource `provider` must be updated from `"sqlite"` to `"postgresql"`.
  - The connection URL maps to the `DATABASE_URL` environment variable, which needs to point to a PostgreSQL server.
- **Estimated Difficulty**: **Easy**

---

## 2. Environment Configurations

### File: [backend/.env](file:///c:/Users/laocom/OneDrive/Desktop/test/attendance-app/backend/.env)
- **Purpose**: Local environment variables configuration file.
- **Why it must change**:
  - The `DATABASE_URL` value needs to change from `"file:./dev.db"` to a valid PostgreSQL connection string, e.g., `postgresql://postgres:password@localhost:5432/attendance_db?schema=public`.
- **Estimated Difficulty**: **Easy**

### File: [backend/.env.example](file:///c:/Users/laocom/OneDrive/Desktop/test/attendance-app/backend/.env.example)
- **Purpose**: Template used by developers to set up their local settings.
- **Why it must change**:
  - Instruct developers to supply a PostgreSQL connection URL instead of a SQLite path reference.
- **Estimated Difficulty**: **Easy**

---

## 3. Database Migration Files

### Folder: [backend/prisma/migrations/](file:///c:/Users/laocom/OneDrive/Desktop/test/attendance-app/backend/prisma/migrations)
- **Purpose**: Holds database schema version history.
- **Why it must change**:
  - The existing SQLite migrations contain dialect-specific SQL that will crash when applied to PostgreSQL.
  - All existing subdirectories inside `migrations/` must be archived or deleted so a fresh PostgreSQL initial migration history can be generated.
- **Estimated Difficulty**: **Easy-Medium** (requires running prisma CLI commands to generate a clean initialization).

---

## 4. Seeding & DB Scripts

### File: [backend/src/prisma/seed.js](file:///c:/Users/laocom/OneDrive/Desktop/test/attendance-app/backend/src/prisma/seed.js)
- **Purpose**: Populates the database with default initialization data (e.g. ROOM001 and password).
- **Why it must change**:
  - The file does not strictly need code changes because it uses the Prisma client API (`upsert`), which handles dialect differences automatically. However, this script must be re-run after Postgres migration is completed.
- **Estimated Difficulty**: **Easy** (Verification only).
