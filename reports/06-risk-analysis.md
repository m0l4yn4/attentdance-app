# 06 - Risk Analysis Report

## Summary
This report identifies and assesses technical, performance, security, migration, maintenance, and lock-in risks associated with modifying the database infrastructure of the Attendance Application.

---

## Risk Assessment Matrix

| Risk Category | Risk Description | Severity | Probability | Mitigation Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **Technical** | Prisma connection pool exhaustion in serverless or PgBouncer environments. | **Medium** | **High** | Configure explicit connection limits and use direct connection string for migrations. |
| **Performance** | Latency overhead caused by double-hop API requests (Client → Express → Supabase). | **Low** | **High** | Keep database and server in the same region, or fetch directly from the client. |
| **Security** | Accidental data exposure due to misconfigured Row Level Security (RLS) policies. | **High** | **Medium** | Thoroughly test RLS using the Supabase CLI, or keep queries routed through the Express backend. |
| **Migration** | Data corruption or type conversion issues when migrating SQLite database files to Postgres. | **Medium** | **Medium** | Export SQLite to clean CSV/SQL dump, convert date formats, and run validations. |
| **Lock-in** | Tightly coupling backend logic to proprietary Supabase SDKs, Storage APIs, and auth triggers. | **Medium** | **High** | Abstract database queries and file uploads behind service wrappers. |

---

## Detailed Risk Analysis

### 1. Technical Risks
- **Prisma Connection Limits**: Prisma's engine opens multiple TCP connections to the database. In a serverless or pooled Supabase database, this can quickly exhaust connection thresholds if multiple container instances spin up. 
- **Cron Reliability**: Migrating the background task (`catchUpAbsences`) to a serverless platform risks execution failure. Standard node servers run persistent loops, whereas serverless functions might scale down or timeout.

### 2. Performance Risks
- **Network Latency**: Running the Express server on Railway and connecting it to Supabase Postgres (Option B) adds an extra network route for every request, slowing API responses. Standard PostgreSQL (Option A) provisioned directly inside Railway operates within the same low-latency internal network.
- **Cold Starts**: If Supabase Edge Functions are used to replace Express route controllers, the client will face cold start latency spikes (up to 2–3 seconds) on initial API requests.

### 3. Security Risks
- **Row Level Security (RLS)**: When querying Supabase directly from React, RLS must be enabled. Writing complex RLS policies (e.g., verifying if a member belongs to a specific room to view attendance) is difficult and error-prone. A simple policy mistake could expose other classrooms' attendance records.
- **Middleware Redundancy**: If keeping Express as a proxy and querying Supabase on the backend, RLS is bypassed via the service role key. This increases security but negates the benefits of using Supabase Auth/Client natively, meaning the app maintains the complexity of both architectures.

### 4. Migration Risks
- **Base64 to Binary Storage**: Current profile pictures and absence report attachments are stored as Base64 strings. Migrating this data requires writing custom scripts to decode the strings, upload them to Supabase Storage, and update the URL paths in the database schema.
- **SQLite Dialect Translation**: SQLite does not strictly enforce types (e.g., date formats). PostgreSQL requires strict formatting. Any malformed date string in the SQLite database will fail migrations when imported to PostgreSQL.

### 5. Long-Term Maintenance Risks
- **SDK Drift**: Standard Postgres connections are stable over decades. In contrast, Supabase uses JavaScript SDK libraries that release updates and breaking changes periodically, requiring constant code maintenance.
- **Complex Trigger Audits**: Copying data from Supabase Auth (`auth.users`) to custom tables (`Member`) using database triggers moves logic into the database, making debug and deployment tracing harder for backend developers.

### 6. Vendor Lock-in Risks
- Choosing Option B (Supabase) locks the application into a proprietary hosting platform. Migrating to standard PostgreSQL later requires a complete rewrite of the authentication, storage, and notification API calls. Option A (PostgreSQL) is fully open-source and can be moved to Neon, AWS, Google Cloud, or a self-hosted server with zero code edits.

---

## Reasons for Findings
- The application was built as a traditional server monolith. Layering it over a Backend-as-a-Service introduces unnecessary architectural friction, technical risks, and code complexity that standard PostgreSQL avoids.

---

## Confidence Level
**High (90%)**: Risks represent standard technical hurdles associated with Prisma-Supabase integrations and cloud network typologies.
