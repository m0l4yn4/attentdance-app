# 01 Project Analysis

This document provides a comprehensive technical analysis of the project's current database architecture, database-related files, data flow, and migration risks associated with moving from SQLite to PostgreSQL.

---

## 1. Current Architecture

The application is structured as a full-stack JavaScript web application:
- **Frontend**: React application built with Vite, React Router, TailwindCSS, and jsQR for scanning.
- **Backend**: Express.js REST API using Prisma ORM.
- **Database**: SQLite (currently stored locally in `backend/prisma/dev.db`).
- **ORM**: Prisma ORM, which abstracts SQL operations and handles schema definition, migrations, and seeding.

---

## 2. Current Database Details

- **Database Engine**: SQLite 3
- **Storage Location**: Local file `backend/prisma/dev.db`
- **Current Database URL**: `file:./dev.db` (configured via environment variable in `backend/.env`)

---

## 3. Prisma Version

- **Prisma CLI Version**: `^5.10.0` (specified in `backend/package.json` devDependencies)
- **Prisma Client Version**: `^5.10.0` (specified in `backend/package.json` dependencies)
- **Resolved Version**: Major version 5

---

## 4. Project Database Structure

Below is the directory tree highlighting all database-related configuration, schemas, scripts, and source files:

```text
attendance-app/
├── backend/
│   ├── prisma/
│   │   ├── migrations/                  # SQLite migration files (SQL scripts)
│   │   │   ├── 20260317153624_init/
│   │   │   ├── 20260319140630_add_register_absence/
│   │   │   ├── 20260324084908_add_holiday/
│   │   │   ├── 20260412071322_fix_studentid_per_room/
│   │   │   ├── 20260529162000_add_notifications/
│   │   │   ├── 20260531090000_add_push_subscriptions/
│   │   │   └── migration_lock.toml
│   │   ├── dev.db                      # SQLite local database file
│   │   └── schema.prisma               # Prisma schema definition file
│   ├── src/
│   │   ├── lib/
│   │   │   └── prisma.js               # Prisma Client singleton wrapper
│   │   ├── prisma/
│   │   │   └── seed.js                 # Seeding script for database initialization
│   │   ├── routes/                     # Express.js REST API routes relying on Prisma
│   │   │   ├── absence.js
│   │   │   ├── attendance.js
│   │   │   ├── auth.js
│   │   │   ├── export.js
│   │   │   ├── holidays.js
│   │   │   ├── members.js
│   │   │   ├── notifications.js
│   │   │   ├── push.js
│   │   │   ├── qr.js
│   │   │   └── superadmin.js
│   │   └── utils/
│   │       └── autoAbsence.js          # Cron-like job executing queries automatically
│   ├── .env                            # Active environment configurations (contains DB URL)
│   ├── .env.example                    # Template environment variables
│   └── package.json                    # Dependency manager (defines prisma client and cli)
```

---

## 5. Database Data Flow

1. **Client Initialization**: On server start-up, `backend/src/lib/prisma.js` initializes a singleton instance of `PrismaClient` using standard settings.
2. **Environment Variable Loading**: The environment variables configured in `backend/.env` are loaded via `dotenv/config` at the start of `backend/src/index.js`, mapping the `DATABASE_URL` parameter to the Prisma Client datasource configurations.
3. **HTTP Route Handling**: Incoming Express API requests are processed inside `/src/routes/` where Prisma queries (`findMany`, `create`, `update`, `delete`, etc.) are executed using the imported Prisma singleton.
4. **Transactions**: The `/api/super` room creation and deletion routes utilize `$transaction` blocks to execute multiple interdependent writes. 
5. **Background Jobs**: The `catchUpAbsences` utility runs automatically every 5 minutes and runs on startup to find missing attendance data and write default `absent` records.

---

## 6. Migration Risks & Analysis

Here are the primary risks associated with migrating the database from SQLite to PostgreSQL:

### A. Incompatible Migration History
* **Risk Description**: The SQL scripts inside `backend/prisma/migrations/` use SQLite dialect syntax (such as SQLite-specific constraints and auto-increment defaults). If you try to run these migration history files on PostgreSQL, Prisma will fail to execute them.
* **Mitigation**: Existing migrations must be cleared/archived, and a fresh schema-to-database migration state must be generated for PostgreSQL.
* **Confidence Level**: **High** (100% chance of failure if existing SQLite migration files are executed on PostgreSQL).

### B. SQLite Loose Typing vs. PostgreSQL Strict Typing
* **Risk Description**: SQLite is a loosely-typed database; it allows storing a string in an integer column under some circumstances. PostgreSQL, on the other hand, strictly validates data types and will reject requests with incorrect data formats.
* **Mitigation**: Validate that data format inputs align perfectly with PostgreSQL expectations.
* **Confidence Level**: **Medium-High** (Since we are using Prisma ORM, Prisma acts as a type-safety layer and handles type conversions before reaching the database, but raw query/seed data must be verified).

### C. Concurrency and Row Locking
* **Risk Description**: SQLite locks the entire database file during writes. PostgreSQL operates with table-level and row-level locking. Migrating will drastically improve concurrency but may surface hidden race conditions or lock contentions in transactions if multiple writes overlap on identical rows.
* **Mitigation**: Implement transaction error handling and test the backend under simulated multi-client concurrency.
* **Confidence Level**: **Medium** (Only a factor under high concurrent write loads).

### D. Case Sensitivity of Text Operations
* **Risk Description**: SQLite handles searches (such as checking matching strings) in a case-insensitive manner for basic ASCII. PostgreSQL is strictly case-sensitive for comparisons unless explicitly formatted or using `ILIKE`.
* **Mitigation**: Ensure search operations in Prisma are configured to be case-insensitive (e.g. `mode: 'insensitive'`) if user search queries are added.
* **Confidence Level**: **High** (Case sensitivity behaviors differ significantly between these database engines).
