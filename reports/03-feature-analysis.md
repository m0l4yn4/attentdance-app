# 03 - Feature Analysis Report

## Summary
An audit of the application's business requirements and codebase was conducted to determine which architectural features are active, which are unnecessary, and which represent hidden requirements (such as background jobs and push notifications). This mapping helps guide the database migration choice by evaluating whether advanced managed services are justified.

---

## Evidence & File References

### 1. Authentication
- **Status**: **Active (Required)**
- **Reason**: The application enforces a strict split-role security model:
  - **Superadmin**: Accesses global stats, manages rooms (`/api/super`).
  - **Admin (Room Leader)**: Creates QR codes, approves registration, overrides attendance, and exports sheets (`/api/qr`, `/api/members/pending`, `/api/attendance/mark-absent`, `/api/export`).
  - **Member (Student)**: Submits attendance via QR scan and submits absence reports (`/api/attendance/scan`, `/api/absence`).
- **Implementation**: Housed in [backend/src/routes/auth.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/auth.js). Includes custom password hashing via `bcryptjs`, access and refresh token rotation, and local session lockout counters.

### 2. OAuth (Google, GitHub, etc.)
- **Status**: **Not Needed (Inactive)**
- **Reason**: The app operates in a classroom sandbox. Students and admins log in using a specific `Room Code` and `Student ID` or room password. There is no public user signup without a specific room assignment.
- **Implementation**: No OAuth libraries are present in [backend/package.json](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/package.json).

### 3. Email Verification & Password Reset
- **Status**: **Not Needed (Inactive)**
- **Reason**: Accounts are provisioned and approved manually by room admins (class leaders). If a student forgets their password, they must contact their class admin to reset it via the admin dashboard (`PATCH /api/members/:id`). No email sending infrastructure exists in the project.

### 4. File Storage / Image Uploads
- **Status**: **Active (Required)**
- **Reason**: 
  - Students can optionally upload profile photos during registration (`avatarBase64`).
  - Students can attach photos/proof to absence reports (`imageBase64`).
- **Implementation**: Handled as Base64 strings sent via JSON payloads. The backend decodes the Base64 data and writes it to the local filesystem (`uploads/avatars` and `uploads/absence`) in:
  - [backend/src/routes/auth.js#L279-L293](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/auth.js#L279-L293)
  - [backend/src/routes/absence.js#L25-L35](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/absence.js#L25-L35)
- **Production Vulnerability**: Because files are written to the local Express container's filesystem, they will be permanently lost every time the container redeploys or restarts on Railway.

### 5. Realtime features & WebSockets
- **Status**: **Not Needed (Inactive)**
- **Reason**: Live attendance dashboards and notifications do not require instant WebSocket updates. The frontend utilizes standard HTTP polling:
  - In [frontend/src/components/NotificationBell.jsx#L38](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/frontend/src/components/NotificationBell.jsx#L38), notifications are fetched using a `setInterval` poll every 30 seconds.
  - No socket libraries (Socket.io, WS) are installed in the package configurations.

### 6. Presence
- **Status**: **Not Needed (Inactive)**
- **Reason**: There are no requirements to monitor whether students are online/offline in real-time. Scan times are captured statically at the moment of scanning.

### 7. Notifications
- **Status**: **Active (Required)**
- **Reason**: Crucial for student-admin communication. Admins are notified of new student registration requests and absence excuse submissions. Students are notified when their registrations or excuses are approved/rejected.
- **Implementation**: In-app notifications are written to the `Notification` table and polled by the client:
  - [backend/src/routes/notifications.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/notifications.js)
  - [backend/src/utils/notifications.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/utils/notifications.js)

### 8. Web Push (VAPID)
- **Status**: **Partially Active (Backend only)**
- **Reason**: The backend contains database models (`PushSubscription`) and utility helper scripts using the `web-push` library to push background notifications to mobile devices.
- **Implementation**: [backend/src/routes/push.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/routes/push.js) and [backend/src/utils/notifications.js#L53-L84](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/utils/notifications.js#L53-L84).
- **Gaps**: The React frontend does not call `/api/push/subscribe` or register for Web Push credentials.

### 9. Row Level Security (RLS)
- **Status**: **Not Needed (Inactive)**
- **Reason**: Data isolation is enforced at the Express controller level by joining queries against the client's decoded JWT payload (`req.user.roomId`). Security does not rely on database-level policies.

### 10. Edge Functions / Serverless
- **Status**: **Not Needed (Inactive)**
- **Reason**: The Express backend is designed as a long-running monolith. Running on serverless functions would cause cold-start delays during QR scanning windows and break the memory-based scheduler.

### 11. Scheduled Jobs / Background Workers
- **Status**: **Active (Required)**
- **Reason**: The application automatically runs a catch-up job to mark students as "absent" if they fail to check-in before the session window closes.
- **Implementation**: The job runs immediately on startup and every 5 minutes using `setInterval` in [backend/src/index.js#L71](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/index.js#L71), executing query logic inside [backend/src/utils/autoAbsence.js](file:///c:/Users/laocom/OneDrive/Desktop/my%20app/attendance-app/backend/src/utils/autoAbsence.js).

### 12. Vector Database & Full-Text Search
- **Status**: **Not Needed (Inactive)**
- **Reason**: No AI features or advanced textual search capabilities are required. The attendance lists are filtered directly by specific keys (`roomId`, `memberId`, `date`).

---

## Reasons for Findings
- Custom JWT and in-app notifications fit the monolithic single-server architecture perfectly, keeping the operational footprint low.
- File storage is currently the most significant limitation due to the ephemeral nature of containerized host disks.
- Cron execution via in-memory interval works well for a single-container setup, but would duplicate runs if the server were scaled horizontally.

---

## Confidence Level
**High (100%)**: Based entirely on full analysis of dependencies, routes, and components.
