# 04 Risk Report

This document outlines potential breaking changes, data loss risks, general migration risks, and a rollback strategy to ensure a safe database transition.

---

## 1. Breaking Changes

| Change Item | Risk Level | Description |
| :--- | :--- | :--- |
| **Migration SQL Dialect** | **Critical** | The old SQLite migration files are incompatible with PostgreSQL syntax and will fail immediately if run. |
| **Case Sensitivity** | **Medium** | PostgreSQL text searches are case-sensitive by default. Searching or filtering user columns might return different results compared to SQLite's default case-insensitive searches. |
| **Transaction Isolation** | **Medium** | Transaction behavior differs. SQLite locks the entire database on write, preventing concurrent writes. Postgres locks individual rows/tables and can throw deadlock or serialization errors if concurrent operations clash. |

---

## 2. Data Loss Risks

* **Risk of Database Overwrite**: Running `prisma migrate dev` on a database with existing data will drop the schema and recreate it, resulting in absolute loss of any existing production/local database state.
* **Direct SQLite File Disconnect**: Once the connection URL is modified in `.env`, the server will no longer communicate with the SQLite database. Any changes made since the switch will be saved in PostgreSQL only.
* **Seed Overwrite**: The seed script uses `upsert` for `ROOM001`. If other test rooms exist in SQLite, they will not be copied automatically unless a custom ETL/data dump script is run.

---

## 3. Migration Risks

* **PostgreSQL Service Availability**: The Postgres server must be running and accessible over the network (check local firewalls, Docker states, and port 5432 configuration).
* **Connection String Syntax Errors**: Postgres connection strings require specific formats. Special characters in passwords (like `@`, `#`, `:`) must be percent-encoded (URL encoded).
* **SSL Requirement**: Production PostgreSQL servers (e.g., hosted on Railway, AWS RDS, Neon) require SSL configurations (appending `?sslmode=require` to the database URL).

---

## 4. Rollback Strategy

If critical bugs, connection failures, or performance regressions arise during testing with PostgreSQL, follow these rollback steps to restore the working SQLite version:

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Env as Environment (.env)
    participant Schema as schema.prisma
    participant DB as SQLite File (dev.db)

    Dev->>Schema: Revert provider to "sqlite"
    Dev->>Env: Revert DATABASE_URL to "file:./dev.db"
    Dev->>Dev: Restore migrations/ folder from backup
    Dev->>Dev: Run "npx prisma generate"
    Dev->>DB: Restart Dev Server (Reads local dev.db)
```

1. **Revert Schema Configuration**:
   - Open `backend/prisma/schema.prisma` and restore:
     ```prisma
     datasource db {
       provider = "sqlite"
       url      = env("DATABASE_URL")
     }
     ```
2. **Revert Environment Variable**:
   - Open `backend/.env` and restore:
     ```ini
     DATABASE_URL="file:./dev.db"
     ```
3. **Restore Migrations Backup**:
   - Restore the archived SQLite migration folders into `backend/prisma/migrations/`.
4. **Regenerate Prisma Client**:
   - Run the client generator:
     ```bash
     cd backend
     npx prisma generate
     ```
5. **Restart Server**:
   - Restart the server. The application will resume reading and writing to the local `dev.db` file instantly.
