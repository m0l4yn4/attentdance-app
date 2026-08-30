# 04 - Postgres vs Supabase Evaluation

## Summary
This report presents a side-by-side technical evaluation of deploying the Attendance Application using a **Standard PostgreSQL** database (Option A) versus **Supabase** (Option B). The comparison focuses on developer overhead, architectural compatibility with the existing Express/Prisma setup, storage handling, and long-term costs.

---

## Option A: Standard PostgreSQL (Neon, Railway, AWS RDS, etc.)

A standard, managed relational database that integrates directly with the existing Express.js + Prisma monolith.

### Pros
- **Immediate Compatibility**: Fits the existing Prisma architecture perfectly. The only change required is changing the provider string in `schema.prisma` and configuring the `DATABASE_URL`.
- **Zero Code Refactoring**: Maintains the custom Express-based authentication, JWT rotation, session lockout, and in-memory background cron tasks.
- **Infrastructure Simplicity**: Connects directly via standard TCP/IP pool configurations.
- **Portability**: Database migrations are managed via standard Prisma CLI migrations, leaving the application independent of any specific database provider.

### Cons
- **Media Storage Gap**: Standard PostgreSQL does not solve the ephemeral storage issue for uploaded avatars and absence reports. Solving this requires configuring a third-party object storage service (like AWS S3 or Cloudinary) or attaching a persistent Volume to the Railway container.
- **Connection Management**: High traffic spikes (hundreds of students scanning at once) can exhaust Postgres connection limits. This requires configuring connection pooling (e.g., using Neon's connection pooling or PgBouncer).

### Performance, Scalability, & Security
- **Performance**: High. Express and PostgreSQL communicate over low-latency connections within the same Railway/hosting private network.
- **Scalability**: Easily handles thousands of parallel scans when scaled vertically or configured with connection pools.
- **Security**: Robust. Standard SSL connection configurations protect data transit. Access is restricted using standard network security group rules.
- **Maintenance**: Extremely low. Hosting providers handle backups, point-in-time recovery, security patches, and scaling.
- **Cost**: Very low ($5 to $15/month for managed Neon/Railway DB instances).

---

## Option B: Supabase (Postgres + Auth + Storage + Realtime + Edge Functions)

An all-in-one Backend-as-a-Service (BaaS) built on PostgreSQL.

### Pros
- **Built-in Storage**: Provides a pre-configured Object Storage service. This completely solves the avatar and absence report file persistence issue without requiring S3 setup.
- **Built-in Authentication**: Offers robust, pre-built OAuth, JWT handling, and verification services.
- **Realtime WebSocket engine**: Can replace the frontend's 30-second polling loops with direct PostgreSQL database change listeners.
- **Auto-Scale Connection Pooling**: Features integrated Supavisor connection pooling out-of-the-box.

### Cons
- **High Refactoring Overhead**: Supabase Auth uses its own user tables and tokens. Migrating would require rewriting the Express authentication middleware, token verify flows, session lockouts, and registration approvals.
- **Prisma Friction**: Prisma requires specialized double-connection setups (direct connection for migrations and pooled connection for runtime queries) when working with Supabase.
- **Cron Migration**: The backend's memory-based `setInterval` auto-absence background cron job cannot easily run in a serverless database environment without configuring PgCron, Supabase Edge Functions, or external webhooks.
- **Vendor Lock-in**: Hardcodes the database client to Supabase SDKs, making it difficult to migrate to a standard PostgreSQL provider later.

### Performance, Scalability, & Security
- **Performance**: Standard queries are fast. However, routing frontend calls through the Express backend to Supabase adds a network hop, introducing latency unless the frontend is rewritten to query Supabase directly.
- **Scalability**: High. Built-in Supavisor pooling scales to thousands of concurrent client connections.
- **Security**: Supabase enforces Row Level Security (RLS) on tables. While secure, this requires writing database policies for every schema model if querying directly from the client.
- **Maintenance**: Low. Managed infrastructure handles backups and updates.
- **Cost**: Has a free tier; however, paid tiers start at $25/month. Small additions (like extra storage or egress bandwidth) can quickly increase costs.

---

## Technical Comparison Matrix

| Criteria | Option A: Standard PostgreSQL | Option B: Supabase |
| :--- | :--- | :--- |
| **Prisma Compatibility** | 100% Native | Requires pool adjustments |
| **Auth Migration Cost** | **Zero** (Keep current Express JWT) | **High** (Dismantle custom auth) |
| **File Storage Solution** | Needs Volume or AWS S3 config | Built-in Supabase Storage |
| **Background Jobs** | **Supported** via Node.js runtime | Requires Edge Functions or PgCron |
| **Realtime Features** | Not built-in | Built-in Realtime |
| **Vendor Lock-in** | None | High |
| **Estimated Cost** | $5 - $15 / month | Free / $25+ / month |
| **Code Impact** | **Low** (Schema change only) | **High** (Major routes rewrite) |

---

## Confidence Level
**High (95%)**: Based on direct examination of existing backend structures (JWT, lockouts, local fs uploads, setInterval crons) and standard Supabase integration guidelines.
