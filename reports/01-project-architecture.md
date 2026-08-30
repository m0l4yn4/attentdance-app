# 01 - Project Architecture Report

## Summary
The Attendance Application is a full-stack, classroom-focused web application built to manage attendance tracking using QR code scans and manual logging. It utilizes a monorepo structure containing separate `frontend` and `backend` services. The codebase is well-organized but has critical production deployment gaps, particularly regarding database engine configuration and file storage persistence.

---

## Evidence & File References

### 1. Folder Structure
The repository is split into two primary folders:
- **[frontend/](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend)**: A React Single Page Application (SPA) built with Vite and TailwindCSS.
- **[backend/](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend)**: A Node.js Express server utilizing Prisma ORM.

### 2. Frontend Architecture
- **Framework & Routing**: React 18.2.0, [frontend/package.json](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/package.json). SPA routing is handled by React Router DOM (`v6.22.3`) using dynamic lazy loading of pages in [frontend/src/App.jsx](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/src/App.jsx).
- **State & Context**: Authentication state is managed via React Context in [frontend/src/context/AuthContext.jsx](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/src/context/AuthContext.jsx). There is no global state manager like Redux or Zustand; local UI state is kept inside components.
- **API Client**: [frontend/src/api/client.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/src/api/client.js) sets up an Axios client with interceptors. It automatically injects the JWT access token from `localStorage` into the `Authorization` header and handles automatic token refreshing (`POST /api/auth/refresh`) upon receiving a `401 Unauthorized` response.
- **QR scanning**: Performed using the `jsqr` package within the custom camera component [frontend/src/components/home/Cam.jsx](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/src/components/home/Cam.jsx).
- **PWA features**: Enabled via `vite-plugin-pwa` in [frontend/vite.config.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/vite.config.js) to support offline access and mobile installation.

### 3. Backend Architecture
- **Server Entry**: [backend/src/index.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/index.js) initializes the Express server, runs security middlewares, registers routes, and boots a background interval worker.
- **Security Middlewares**:
  - `helmet`: Sets HTTP security headers.
  - `cors`: Configured to allow credentials and requests from the frontend URL.
  - `express-rate-limit`: Implements rate limits (`apiLimiter` and `authLimiter`) defined in [backend/src/middleware/security.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/middleware/security.js).
- **Routing**: Routed modularly:
  - Auth: [backend/src/routes/auth.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/auth.js)
  - Members: [backend/src/routes/members.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/members.js)
  - Attendance: [backend/src/routes/attendance.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/attendance.js)
  - QR: [backend/src/routes/qr.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/qr.js)
  - Absence Reports: [backend/src/routes/absence.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/absence.js)
  - Notifications: [backend/src/routes/notifications.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/notifications.js)
  - Push Web Subscriptions: [backend/src/routes/push.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/push.js)
  - Superadmin: [backend/src/routes/superadmin.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/superadmin.js)
- **Background Worker**: A standard `setInterval` job in [backend/src/index.js#L68-L71](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/index.js#L68-L71) triggers the auto-absence check job in [backend/src/utils/autoAbsence.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/utils/autoAbsence.js) every 5 minutes.

### 4. Database Layer & ORM
- Uses Prisma ORM with schema defined in [backend/prisma/schema.prisma](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/prisma/schema.prisma).
- The Prisma client is exported as a singleton in [backend/src/lib/prisma.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/lib/prisma.js).
- **Critical Mismatch**: The schema provider is configured as `"sqlite"`, but production deployments target PostgreSQL.

### 5. Authentication & Authorization
- **Custom JWT Auth**: Utilizes `jsonwebtoken` for access tokens (15-minute lifespan) and `crypto` random bytes for refresh tokens (7-day lifespan) stored in the `RefreshToken` database table.
- **Account Lockout**: Tracks `failedAttempts` and sets `lockoutUntil` for rooms and members after 5 consecutive failures, implemented directly in [backend/src/routes/auth.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/auth.js).
- **Route Authorization**: Handled via middleware functions (`verifyToken`, `requireAdmin`, `requireSuperAdmin`, `requireMember`) in [backend/src/middleware/auth.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/middleware/auth.js).

### 6. Environment Variables
Defined in `backend/.env` (example in [backend/.env.example](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/.env.example)):
- `DATABASE_URL`: Connection string.
- `JWT_SECRET`, `QR_SECRET`: Secrets for signing JWTs.
- `QR_EXPIRES_MINUTES`: Expiry duration for QR codes.
- `SUPER_ADMIN_PASSWORD`: Plaintext configuration check for Superadmin dashboard access.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: Configuration for push notifications.

### 7. Deployment Configuration
- **Frontend**: Vercel (SPA build with `npm run build` pointing to the `/dist` output folder).
- **Backend**: Railway (Docker container running `npm start` linked to a provisioned PostgreSQL instance).
- **File uploads**: Handled locally in the [backend/uploads/](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/uploads) directory.

---

## Reasons for Current Architecture
- The split monorepo (React SPA + Express API) allows independent deployment, frontend optimization on Vercel's edge network, and flexible hosting of the backend.
- The use of Prisma Client abstracts the database layer, allowing SQL-free development.
- In-memory scheduling (`setInterval`) was selected to keep the application self-contained without needing external message queues (like Redis/BullMQ) or infrastructure.
- Local uploads were used for simplicity during development.

---

## Confidence Level
**High (100%)**: The architectural description is directly derived from structural inspection of the workspace, including configuration files, package files, routes, and middleware code.
