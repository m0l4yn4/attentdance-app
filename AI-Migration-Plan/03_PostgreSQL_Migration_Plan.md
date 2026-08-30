# 03 PostgreSQL Migration Plan

This document maps out a detailed step-by-step roadmap for migrating the database layer from SQLite to PostgreSQL.

---

## Migration Roadmap

```mermaid
graph TD
    P1[Phase 1: Setup Postgres & Env] --> P2[Phase 2: Configure Prisma Provider]
    P2 --> P3[Phase 3: Reset Migration History]
    P3 --> P4[Phase 4: Generate & Run Migrations]
    P4 --> P5[Phase 5: Seed database]
    P5 --> P6[Phase 6: Verify API & Transactions]
    P6 --> P7[Phase 7: Run Integration Tests]
    P7 --> P8[Phase 8: Optimize & Index]
```

---

## Phase 1: Setup PostgreSQL & Configure Environment

1. **Install PostgreSQL**:
   - **Docker Option (Recommended)**: Spin up a PostgreSQL instance using Docker:
     ```bash
     docker run --name attendance-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=attendance_db -p 5432:5432 -d postgres
     ```
   - **Local Installer Option**: Install PostgreSQL locally via system installer. Create a database named `attendance_db`.
2. **Update Environment Variables**:
   - Open `backend/.env` and update the `DATABASE_URL` line:
     ```ini
     DATABASE_URL="postgresql://postgres:postgres@localhost:5432/attendance_db?schema=public"
     ```
   - Change username, password, port, and database name as matching your PostgreSQL instance.

---

## Phase 2: Configure Prisma Provider

1. **Modify Schema File**:
   - Open `backend/prisma/schema.prisma`
   - In the `datasource db` block, update `provider` to `"postgresql"`:
     ```prisma
     datasource db {
       provider = "postgresql"
       url      = env("DATABASE_URL")
     }
     ```
2. **Verify Model Fields**:
   - Make sure no SQLite-specific annotations are present. (The current schema utilizes Prisma standard types like `String`, `Int`, `Boolean`, `DateTime`, which are fully compatible with Postgres).

---

## Phase 3: Reset Migration History

1. **Archive Old Migrations**:
   - Prisma maintains SQL migration files under `backend/prisma/migrations/`. These files use the SQLite dialect and will crash on PostgreSQL.
   - Delete or move the contents of `backend/prisma/migrations/` out of the directory to start a clean migration history.
     *(Keep the `schema.prisma` file intact)*.

---

## Phase 4: Generate & Run Migrations

1. **Generate and Apply Initial Migration**:
   - Open a terminal and run the migration generator inside the `backend` folder:
     ```bash
     cd backend
     npx prisma migrate dev --name init
     ```
   - This command performs the following:
     - Generates a new initial SQL migration file written in PostgreSQL syntax.
     - Connects to your PostgreSQL database.
     - Creates all tables, unique constraints, foreign keys, and indexes defined in `schema.prisma`.
     - Automatically runs `npx prisma generate` to rebuild the local Prisma Client library to target PostgreSQL.

---

## Phase 5: Seed Database

1. **Verify Default Seed Script**:
   - Run the database seeding command to populate initial admin rooms:
     ```bash
     npm run db:seed
     ```
   - Confirm that the terminal outputs `✅ Room created: ROOM001`.
   - Verify in your database manager (such as pgAdmin or DBeaver) that the `Room` table contains the seeded record.

---

## Phase 6: Verify API & Transactions

1. **Inspect Multi-table Transactions**:
   - Review `$transaction` blocks in `backend/src/routes/superadmin.js`.
   - SQLite uses database-wide lockouts on writes. PostgreSQL supports advanced, concurrent row-level locking. Verify that sequential creations or deletions do not cause transaction locks or deadlocks.
2. **Examine JSON or Special Outputs**:
   - Verify that endpoints returning boolean statuses function identically (Prisma handles SQLite 0/1 to Postgres True/False mapping automatically, but verifying the JSON output is required).

---

## Phase 7: Run Integration Tests

1. **Run Dev Servers**:
   - Run `npm run dev` in the root workspace.
2. **Execute Health Check**:
   - Test backend connectivity by requesting `/api/health`.
3. **Execute Manual Operations**:
   - Test Login (`/api/auth/login`).
   - Register a new student member under `ROOM001`.
   - Request daily scan QR tokens.
   - Submit check-in logs and upload absence reports.
   - Export reports to Excel to ensure no issues with dates or constraints.

---

## Phase 8: Performance Optimization & Cleanup

1. **Analyze Database Indexes**:
   - Ensure indexes defined in `schema.prisma` (`@@index` and `@@unique`) are generated as native PostgreSQL B-Tree indexes.
   - Relational foreign keys such as `roomId` and `memberId` are indexed to guarantee fast joins.
2. **Verify Logs**:
   - Scan `logs/combined.log` to check for any unexpected database errors or slow query warnings.
