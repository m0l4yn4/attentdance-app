# 05 - Impact Analysis Report

## Summary
This report analyzes the software development impact of migrating the Attendance Application database and backend from SQLite/Express to Supabase. It maps every affected file, details required logic rewrites, evaluates database schema compatibility, and rates the overall difficulty of execution.

---

## Migration Impact Level: HIGH

Migrating to Supabase is a **High Impact** task because the project contains custom session limits, lockouts, in-app notification routing, and in-memory background cron workers. A database migration to Supabase also dictates refactoring the authentication and storage architectures.

---

## Detailed Impact Breakdown

### 1. Affected Code Files
If migrated to Supabase, the following files must be modified or entirely rewritten:
- **[backend/prisma/schema.prisma](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/prisma/schema.prisma)**:
  - Modify datasource provider from `"sqlite"` to `"postgresql"`.
  - Add connection pool configurations.
- **[backend/src/routes/auth.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/auth.js)**:
  - Must replace standard password bcrypt hashing and JWT token generation with the Supabase Auth JS library (`supabase.auth.signUp`, `signInWithPassword`).
  - Delete `RefreshToken` db operations since Supabase Auth handles refresh rotation natively.
  - Rewrite member self-registration to sync with Supabase `auth.users` tables.
- **[backend/src/middleware/auth.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/middleware/auth.js)**:
  - Replace JWT verify custom routines with Supabase JWT parsing middleware (`supabase.auth.getUser`).
- **[backend/src/routes/absence.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/absence.js)** and **[backend/src/routes/members.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/members.js)**:
  - Replace local file uploads (`fs.writeFileSync`) with Supabase Storage upload requests (`supabase.storage.from().upload()`).
- **[frontend/src/api/client.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/src/api/client.js)**:
  - Replace manual cookies/localStorage token checking and 401 refresh queues with Supabase Client SDK listeners (`onAuthStateChange`).
- **[frontend/src/context/AuthContext.jsx](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/src/context/AuthContext.jsx)**:
  - Integrate Supabase Authentication State instead of local state variables.
- **[frontend/src/pages/RegisterPage.jsx](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/src/pages/RegisterPage.jsx)**:
  - Update avatar image upload handling from Base64 posting to raw files uploaded via Supabase client.

### 2. Prisma Compatibility
- Prisma is fully compatible with PostgreSQL databases hosted on Supabase.
- However, Supabase's built-in connection poolers (PgBouncer/Supavisor) require setting **two separate connection URLs** in the environment variables:
  1. `DIRECT_DATABASE_URL`: Direct link to port `5432` for running migrations.
  2. `DATABASE_URL`: Pooled connection link to port `6543` for normal Express client operations.

### 3. API Changes
- If Supabase is queried directly from the frontend React app (bypassing the Express container):
  - Almost all routes (`/api/members`, `/api/attendance`, `/api/qr`, etc.) can be deleted from the Express server.
  - The frontend must be rewritten to perform direct queries using the Supabase Client SDK.
- If the Express server is kept as an intermediary API Gateway:
  - API endpoints stay the same, but the backend controller code acts as a wrapper requesting data from Supabase DB/Auth/Storage client APIs instead of direct Prisma calls.

### 4. Upload Changes
- Currently, files are uploaded as Base64 strings inside JSON requests and decoded/written locally.
- In Supabase, the React frontend should upload files directly to a public Supabase Storage bucket (e.g. `avatars`, `excuses`) using the Supabase Client. The returned public URL is then stored in the database. This saves backend server CPU and bandwidth.

### 5. Environment Variables Changes
- **Remove**: `JWT_SECRET`, `JWT_EXPIRES_IN`.
- **Add**:
  - `SUPABASE_URL`: API Endpoint.
  - `SUPABASE_ANON_KEY`: Client token.
  - `SUPABASE_SERVICE_ROLE_KEY`: Admin bypass token.
  - `DIRECT_DATABASE_URL`: Database connection for migrations.

### 6. Database Schema Impact
- **Auth Sync**: Supabase Auth manages users in a system schema (`auth.users`). To keep the `Member` tables linked, a PostgreSQL Trigger must be created inside Supabase to automatically copy newly signed-up users from the auth schema into the public schema tables.
- **Data type changes**: SQLite is date-agnostic, storing dates as standard strings. PostgreSQL is strict; date strings must be migrated into standard Postgres date/timestamp data types.

---

## Reasons for Findings
- The Express backend contains high levels of custom logic (such as lockout timers, transaction blocks, and Winston error logging) that is tightly coupled with custom JWT cookies. Refactoring this is a highly invasive process that changes code files across both frontend and backend layers.

---

## Confidence Level
**High (100%)**: Code impacts were identified by tracing files that handle authentication state, static serving directories, and router-level imports.
