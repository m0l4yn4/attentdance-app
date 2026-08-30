# 06 TODO List

Use this checklist to track your progress through the database migration lifecycle.

---

## Migration Task Checklist

- [ ] **1. Preparation**
  - [ ] Backup the existing SQLite database file: `backend/prisma/dev.db`
  - [ ] Archive/Backup the old SQLite migrations folder: `backend/prisma/migrations/`

- [ ] **2. Database Provisioning**
  - [ ] Install or start a PostgreSQL server instance (locally, via Docker, or on cloud).
  - [ ] Create a target database named `attendance_db`.

- [ ] **3. Configurations**
  - [ ] Update the `DATABASE_URL` in `backend/.env` with the PostgreSQL connection credentials.
  - [ ] Update the template connection string in `backend/.env.example`.
  - [ ] Change `provider = "sqlite"` to `provider = "postgresql"` in `backend/prisma/schema.prisma`.

- [ ] **4. Migrations & Client Rebuild**
  - [ ] Delete all old SQLite migration subdirectories inside `backend/prisma/migrations/`.
  - [ ] Run `npx prisma migrate dev --name init` in `backend/` directory to generate the new initial PostgreSQL migration.
  - [ ] Confirm client generation outputs successfully (`npx prisma generate`).

- [ ] **5. Seeding**
  - [ ] Run the database seed script: `npm run db:seed`
  - [ ] Verify the default room `ROOM001` is written to the table database.

- [ ] **6. Dev Launch & API Check**
  - [ ] Launch both backend and frontend servers: `npm run dev`
  - [ ] Verify API health endpoint: `http://localhost:4000/api/health`

- [ ] **7. Verification & Testing**
  - [ ] Test CRUD operations for Rooms and Student registration.
  - [ ] Test Authentication workflows (login, lockout status, tokens).
  - [ ] Verify Cascading delete triggers (Member deletion cascades records, Room deletion cascades dependencies).
  - [ ] Test background auto-absence job and excel report exports.
