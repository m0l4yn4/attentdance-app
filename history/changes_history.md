# ประวัติการแก้ไขระบบ (System Changes History)

เอกสารฉบับนี้รวบรวมรายละเอียดการเปลี่ยนแปลงและการอัปเดตระบบเช็คชื่อ (Attendance App) เพื่อให้ติดตามการพัฒนาได้ง่ายขึ้น

## [2026-05-22] Frontend Performance Optimization
- **Route-level lazy loading:** Updated `frontend/src/App.jsx` so login, register, layout, home, and super admin pages are loaded with `React.lazy`/`Suspense` instead of being bundled into the initial app entry.
- **Section-level lazy loading:** Updated `frontend/src/pages/HomePage.jsx` so dashboard, QR, approvals, members, holidays, records, export, member scan, absence, and classmates sections load only when their route is opened.
- **Heavy dependency splitting:** Moved `qrcode` to a dynamic import inside QR generation and lazy-loaded the camera scanner component from `MemberScanSection.jsx`, so QR/camera code is not loaded until needed.
- **Route-aware polling:** Reduced admin/member refresh work in `HomePage.jsx` by fetching only the API data required for the current route instead of polling every admin/member endpoint on every page.
- **Build result:** `npm run build` passed. The previous large main chunk warning disappeared; the former `assets/index-*.js` main bundle around `776 kB` was split into smaller route chunks, with the app entry around `15 kB`, shared vendor around `210 kB`, dashboard chart code around `367 kB`, and `jsQR` around `130 kB`.
- **Verification:** `git diff --check`, `npx prisma validate`, `node --check src/index.js`, and frontend production build all passed.

## [2026-05-22] Run & Test Verification
- **Frontend build:** Ran `npm run build` in `frontend` successfully outside the sandbox. The first sandboxed run failed with an esbuild `Access is denied` path-read error, but the unrestricted build completed and generated the production PWA output in `frontend/dist`.
- **Build warning:** Vite reported one non-blocking warning that the main JavaScript chunk is larger than 500 kB after minification. No runtime-breaking frontend error was found.
- **Backend checks:** Ran `npx prisma validate` successfully; the Prisma schema is valid. Ran `node --check src/index.js` successfully; no backend syntax error was found.
- **Backend smoke test:** Started the backend on temporary port `4100` and verified `GET /api/health` returned `{"ok":true}`. The auto absence catch-up job also ran and reported no missing records.
- **Port note:** Port `4000` was already in use during the first smoke test attempt, so the clean backend verification was rerun on `4100`.
- **Code changes:** No application code changes were required from this verification pass.

## [2026-05-17] การปรับปรุงหน้าประวัติและการแสดงผล QR Code (UI/UX & QR Error Fixes)
- **ระบบคัดกรองประวัติการเช็คชื่อรายวัน/รายสัปดาห์ (Daily & Weekly Records Filter):** ปรับปรุงหน้าประวัติให้แสดงผลแบบ "รายวัน" เป็นค่าเริ่มต้น โดยเพิ่มปุ่มเลื่อน **< (ดูเมื่อวาน)** และ **> (ดูพรุ่งนี้)** ประกบข้างตัวเลือกวันที่ (Date Picker) เพื่อความสะดวกในการเปลี่ยนวันอย่างรวดเร็ว พร้อมลบ Checkbox ที่ไม่ได้ใช้งานออกเพื่อความสะอาดตา นอกจากนี้ได้เปลี่ยนปุ่มดูทั้งเดือนเป็นปุ่ม **"เບິ່ງທັງອາທິດ"** (ดูทั้งสัปดาห์) ซึ่งจะแสดงข้อมูล 7 วันที่อยู่ในสัปดาห์ของวันที่เลือก ช่วยให้ตรวจสอบประวัติได้ง่ายและตรงประเด็นมากขึ้นโดยไม่ต้องเลื่อนข้อมูลยาวเกินความจำเป็น
- **ปรับรูปแบบตารางแสดงผลให้กระชับขึ้น (Grouped Records UI):** เปลี่ยนโครงสร้างตารางประวัติ จากเดิมที่แสดง 1 แถวต่อ 1 ช่วงเวลา (แยกเช้า-บ่าย) มาเป็น **1 แถวต่อ 1 คน/วัน** โดยยุบรวมข้อมูลให้แสดงคอลัมน์สถานะการมาของ "ตອນເຊົ້າ (Morning)" และ "ຕອນສວາຍ (Afternoon)" ไว้ในบรรทัดเดียวกัน ทำให้ตารางสั้นลง 50% และง่ายต่อการเปรียบเทียบการมาเรียนของแต่ละคนในพริบตา
- **แยกเมนูการส่งออกข้อมูล (Export UI Separation):** แยกส่วนกล่อง "ส่งออกรายงาน Excel (Export)" ที่เคยอยู่ด้านล่างหน้าประวัติ ออกมาเป็นเมนูหลักใหม่ของตัวเองชื่อ **"ສົ່ງອອກ" (Export)** บนแถบเมนูนำทาง เพื่อให้หาเมนูและใช้งานได้ง่ายขึ้นอย่างเป็นสัดเป็นส่วน
- **ระบบป้องกันการสแกนและแก้ไขข้อผิดพลาด QR (Holiday Scan Blocker & QR Fix):** 
  - แก้ไขปัญหา Error สีแดงเวลากดสแกนหรือสร้าง QR ในช่วงวันหยุด โดยเปลี่ยนให้ระบบตรวจสอบสถานะก่อนสร้างเสมอ
  - หากเป็นวันหยุดสุดสัปดาห์ (เสาร์-อาทิตย์) หรือวันหยุดพิเศษ ระบบจะแสดงข้อความแจ้งเตือนสีแดงว่า **"🔒 ບໍ່ສາມາດສະແກນໄດ້"** ให้ทั้งหัวหน้าห้อง (Admin) และนักเรียน (Member) เห็นตรงกัน และจะทำการล็อคปุ่มเปิดกล้องเพื่อป้องกันการสแกนนอกเวลา
- **ปรับปรุง State ภายในหน้า Home:** อัปเดต `HomePage.jsx` ให้ส่ง State สู่ Component ย่อยได้อย่างมีประสิทธิภาพ เพื่อรองรับการตั้งค่าการดูประวัติล่วงหน้าในวันปัจจุบัน

---

## [2026-05-17] การยกระดับความโปร่งใสและสิทธิ์ในการเช็คชื่อ (Attendance Transparency & Permissions Updates)
- **จำกัดสิทธิ์การเช็คชื่อ Manual ของ Admin:** ลบความสามารถในการเช็คชื่อเพื่อนแบบ Manual ของหัวหน้าห้อง (Admin) ออกอย่างสมบูรณ์ โดยลบปุ่มเช็คชื่อแบบแมนนวลออกจากหน้า [MembersSection.jsx](file:///c:/Users/laocom/OneDrive/Desktop/test/attendance-app/frontend/src/components/home/MembersSection.jsx) เพื่อป้องกันโอกาสในการเอื้อประโยชน์หรือการเช็คชื่อแทนกันในกลุ่มเพื่อนร่วมชั้น
- **การทำความสะอาดโค้ดหน้าหลัก:** นำโค้ด State `checkInTarget`, ฟังก์ชัน `manualCheckIn` และ Modal `ManualCheckInModal` ที่ตกค้างอยู่ออกจากหน้าหลัก [HomePage.jsx](file:///c:/Users/laocom/OneDrive/Desktop/test/attendance-app/frontend/src/pages/HomePage.jsx) และ [HomeModals.jsx](file:///c:/Users/laocom/OneDrive/Desktop/test/attendance-app/frontend/src/components/home/HomeModals.jsx) เพื่อลดความซ้ำซ้อนและรักษามาตรฐาน Clean Code

---

## [2026-05-14] การกู้คืนและปรับปรุงระบบเมนู (Navigation Menu Restoration & Responsiveness)
- **กู้คืนเมนูที่หายไป (Menu Restoration):** แก้ไขปัญหาแถบเมนู (Menu Tabs) หายไปในบางอุปกรณ์ โดยเฉพาะมือถือ
- **ระบบ Responsive Navigation:**
  * **Mobile:** เพิ่มแถบเมนูด้านล่าง (Bottom Navigation Bar) เพื่อให้ใช้งานง่ายในมือถือ
  * **Desktop:** คงไว้ซึ่งเมนูด้านบน (Header Menu) แบบเดิม แต่ปรับปรุงให้สะอาดขึ้น
- **Refactoring Layout:** เปลี่ยนการจัดการ Style จาก Inline เป็น CSS Classes ใน `Layout.jsx` เพื่อความไวและความง่ายในการปรับเปลี่ยนในอนาคต
- **Header Optimization:** ปรับปรุง Header ให้กะทัดรัดขึ้นในมือถือ โดยแสดงเฉพาะโลโก้และปุ่มออกจากระบบ

---

## [2026-05-10] v1.1.2 - Advanced Security & Infrastructure Upgrades
- **Database Refactoring**: เตรียมพร้อม Database Schema สำหรับ PostgreSQL (รักษาระบบ SQLite ไว้สำหรับ Local Testing) และเพิ่มฟิลด์ด้านความปลอดภัย (`lockoutUntil`, `failedAttempts`)
- **Authentication Flow**: นำระบบ JWT Access/Refresh token rotation ผ่าน HttpOnly cookies มาใช้ เพื่อป้องกันการขโมย Token จาก XSS
- **Brute-Force Protection**: เพิ่ม Account Lockout Mechanism หากใส่รหัสผิดติดต่อกัน 5 ครั้ง บัญชีจะถูกล็อคชั่วคราว 15 นาที
- **Logging System**: เปลี่ยนจากการใช้ `console.log` แบบดิบๆ เป็นไลบรารี `winston` สำหรับบันทึก Log ลงไฟล์อย่างเป็นระบบ (Structured Logging)
- **Progressive Web App (PWA)**: ติดตั้ง `vite-plugin-pwa` ช่วยให้ผู้ใช้สามารถติดตั้งระบบเป็นเหมือนแอปพลิเคชันพื้นฐานลงบนหน้าจอมือถือ (Home Screen) ได้โดยตรง
- **Dashboard Analytics**: อัปเกรดระบบกราฟด้วย `Recharts` ประกอบด้วย LineChart สำหรับเทรนด์การเข้าเรียนทั้งเดือน และเพิ่มระบบจัดอันดับ "Top Latecomers" (นักเรียนที่มาสายบ่อยที่สุด) เพื่อให้แอดมินดูแลได้ง่ายขึ้น

## [2026-05-09] การแก้ไขระบบ Export ข้อมูล (Export System Fixes)
- **ปรับปรุงระบบ Export Excel ให้เสถียรขึ้น:**
  *   **Backend:** เพิ่มระบบ Logging เพื่อตรวจสอบจำนวนสมาชิกและบันทึกที่พบ (`Members found`, `Records found`) และเพิ่ม Error Handling เพื่อแจ้งเตือนเมื่อเกิดปัญหา แทนการส่งไฟล์เปล่า
  *   **Frontend:** เพิ่มการแจ้งเตือน (Toast) เมื่อ Export สำเร็จหรือล้มเหลว และแก้ไขระบบการดึงชื่อไฟล์ให้รองรับทุกเบราว์เซอร์
  *   **การเลือกวันที่:** ปรับปรุงให้ระบบเลือกวันที่เริ่มต้นที่เหมาะสมให้อัตโนมัติเมื่อสลับระหว่างโหมด "รายเดือน" และ "รายสัปดาห์"
- **การแบ่งสัปดาห์สำหรับการ Export รายเดือน (Monthly 4-Week Split):**
  *   **Backend:** ปรับปรุงให้การ Export รายเดือนแบ่งออกเป็น 4 Worksheets (Week 1-4) ในไฟล์เดียว โดยแต่ละแผ่นจะมีสรุปยอด ขาด/ช้า/ลา ของสัปดาห์นั้นๆ
  *   **Frontend:** แก้ไขข้อความจาก "CSV" เป็น "Excel" ในหน้า Export เพื่อให้ตรงกับประเภทไฟล์ที่ระบบส่งออกจริง
- **ปรับปรุงรูปแบบหัวตาราง Excel (Excel Header Refinement):**
  *   **Merged Cells:** รวมเซลล์วันที่ (DD/MM) ให้อยู่ด้านบน และแบ่งช่องย่อยเป็น "เช้า" และ "สวาย" (บ่าย) ด้านล่าง เพื่อให้อ่านง่ายขึ้น
  *   **Compact Format:** แสดงเฉพาะ วัน/เดือน (เช่น 15/03) แทนรูปแบบปี-เดือน-วันแบบยาว
  *   **Freeze Panes:** ปรับปรุงระบบตรึงแนว (Freeze Panes) ให้ครอบคลุมทั้ง 2 แถวหัวกระดgeาษและ 2 คอลัมน์แรก (รหัส/ชื่อ)

---

## [2026-05-07] การปรับปรุงสิทธิ์และการสแกน (Permissions & Scanning Updates)
- **อนุญาตให้ Admin สแกนได้ (Admin Scan Support):**
  - แก้ไข `backend/src/routes/auth.js` เพื่อเพิ่ม `memberId` เข้าไปใน Token ของ Admin
  - แก้ไข `backend/src/routes/attendance.js` ยอมรับสิทธิ์ `admin` ในการสแกน QR Code
  - ทำให้หัวหน้าห้องสามารถเช็คชื่อตัวเองผ่านการสแกนได้เหมือนสมาชิกทั่วไป
- **ปลดล็อกฟีเจอร์อื่นๆ สำหรับ Admin:**
  - แก้ไข `backend/src/routes/members.js` และ `backend/src/routes/absence.js` ให้ Admin เข้าถึงข้อมูลเพื่อนในห้องและหน้าแจ้งเหตุขาดได้

## [2026-05-02] การปรับปรุงหน้าแสดงผลสมาชิก (Member UI Refinement)
- **ระบบสถานะ "ขาด" อัตโนมัติ (Auto-Absent Badge):**
  - แก้ไข `HomePage.jsx` และ `ScanPage.jsx` ให้แสดงสถานะ **"ຂາດ" (ขาด)** สีแดงทันทีเมื่อหมดเวลาเช็คชื่อ (11:30 และ 15:30) หากยังไม่ได้สแกน
  - ลบข้อความ "ຍັງບໍ່ເຊັກ" ออกเมื่อเลยเวลาที่กำหนด เพื่อความชัดเจน

## [ช่วงก่อนหน้า] การตั้งค่าเวลาและพื้นฐาน (Time Windows & Core Logic)
- **กำหนดช่วงเวลาเช็คชื่อใหม่ (Hardcoded Time Windows):**
  - ช่วงเช้า: 08:00 – 11:30
  - ช่วงสວາຍ: 13:00 – 15:30
- **เกณฑ์การให้สถานะ (Status Thresholds):**
  - **ຕົງເວລາ (ตรงเวลา):** 0-40 นาทีแรกของช่วง (08:00-08:40 / 13:00-13:40)
  - **ມາຊ້າ (มาช้า):** 40-60 นาที (08:41-09:00 / 13:41-14:00)
  - **ຂາດ (ขาด):** หลังจาก 60 นาทีเป็นต้นไปจนถึงหมดเวลา
- **ระบบ QR Code:**
  - ปรับให้ QR Code ค้างไว้และไม่เปลี่ยนแปลงหลังจากหมดเวลา เพื่อให้ Admin สามารถตรวจสอบสถานะได้
- **วันหยุดและวันเสาร์-อาทิตย์:**
  - เพิ่มระบบตรวจสอบวันหยุด (Holidays) และบล็อกการเช็คชื่อในวันเสาร์-อาทิตย์ทั้งใน Backend และ Frontend

---

---

## [2026-05-10] การตรวจสอบและเสริมความแข็งแกร่งด้านความปลอดภัย (Security Audit & Hardening)
- **การวิเคราะห์ความปลอดภัย (Security Audit):**
  - ตรวจสอบช่องโหว่ตามมาตรฐาน **OWASP Top 10** และจัดทำรายงานละเอียดใน [security_audit.md](file:///C:/Users/laocom/.gemini/antigravity/brain/76cb6f47-c7ea-4021-a10f-498949433d4e/security_audit.md)
  - พบจุดเสี่ยงสำคัญเรื่องการเก็บ Token ใน `localStorage` และการขาดระบบ Rate Limiting
- **การเสริมความแข็งแกร่ง (Hardening Implementation):**
  - **Secure Headers:** ติดตั้งและใช้งาน `helmet` เพื่อตั้งค่า HTTP Headers ที่ปลอดภัย (ป้องกัน XSS, Clickjacking, Information Leakage)
  - **Rate Limiting:** ติดตั้ง `express-rate-limit` และใช้ระบบจำกัดจำนวน Request:
    - **General API:** สูงสุด 100 ครั้งต่อ 15 นาที
    - **Auth Routes (Login/Register):** สูงสุด 10 ครั้งต่อชั่วโมง เพื่อป้องกัน Brute Force
  - **Hardened Auth Middleware:**
    - ปรับปรุงการตรวจสอบ JWT ให้ตรวจสอบตัวตนจากฐานข้อมูลทุกครั้ง (User Existence Check)
    - รวมศูนย์ระบบ RBAC (Role-Based Access Control) ให้เป็นมาตรฐานเดียวกันทั้ง Admin และ Super Admin
  - **File Upload Security:**
    - เพิ่มการตรวจสอบขนาดไฟล์ (Max 2MB) สำหรับการอัปโหลด Avatar
    - ปรับปรุงการตั้งชื่อไฟล์และตรวจสอบ Format เพื่อป้องกันการโจมตีผ่านไฟล์ภาพ
  - **Error Handling:** ปรับปรุงไม่ให้ส่ง Error Detail (เช่น Stack Trace) ไปยัง Client ในโหมด Production
- **เอกสารประกอบการปรับปรุง:**
  - [Architecture Design](file:///C:/Users/laocom/.gemini/antigravity/brain/76cb6f47-c7ea-4021-a10f-498949433d4e/architecture.md): แนวทางการจัดการโฟลเดอร์ให้ปลอดภัย
  - [Deployment Guide](file:///C:/Users/laocom/.gemini/antigravity/brain/76cb6f47-c7ea-4021-a10f-498949433d4e/deployment.md): คำแนะนำการตั้งค่า Nginx, HTTPS และ Firewall ในระดับ Production

---

### [12/05/2026] Major Refactoring & Project Optimization

การปรับปรุงโครงสร้างระดับสถาปัตยกรรม (Architecture) เพื่อความยั่งยืน ประสิทธิภาพ และความง่ายในการดูแลรักษา (Maintainability)

- **Backend Architecture Optimization:**
  - **Prisma Singleton Implementation:** สร้าง `backend/src/lib/prisma.js` เพื่อจัดการการเชื่อมต่อฐานข้อมูลแบบจุดเดียว (Singleton) แทนการสร้าง Instance ใหม่ในทุกไฟล์ ช่วยป้องกันปัญหา Connection Leak และประหยัดทรัพยากรเซิร์ฟเวอร์
  - **Query Performance Tuning:** ปรับปรุง API `/api/members/stats` ให้ดึงข้อมูลเฉพาะฟิลด์ที่จำเป็น (Field Selection) ลดการโหลดข้อมูล Attendance ทั้งหมดลงหน่วยความจำ
  - **Centralized Database Management:** อัปเดตทุก Route และ Utility ให้ใช้ Prisma Shared Instance เป็นมาตรฐานเดียวกัน

- **Frontend Modularization (HomePage Decomposition):**
  - **God Component Refactoring:** แยกไฟล์ `HomePage.jsx` ที่มีขนาดกว่า 1,100 บรรทัด ออกเป็น Modular Components กว่า 10 ส่วน (เช่น Dashboard, QR, Approvals, Members, Records) ทำให้จัดการสถานะ (State) ได้อย่างแม่นยำและโหลดหน้าเว็บได้เร็วขึ้น
  - **Shared UI Logic:** แยกส่วน Modal, Toast และ UI Styles ออกมาเป็นไฟล์ `HomeModals.jsx` และ `HomeCommon.jsx` เพื่อการนำกลับมาใช้ซ้ำ (Reusability)

- **Client-Side Efficiency Improvements:**
  - **Smart Polling Logic:** เพิ่มระบบตรวจจับการทำงานของเบราว์เซอร์ (Visibility API) เพื่อหยุดการ Polling ข้อมูลอัตโนมัติเมื่อผู้ใช้ไม่ได้เปิดหน้าจอนั้นทิ้งไว้ ช่วยลดโหลดของ CPU และการใช้งาน Network
  - **UI/UX Polish:** ปรับปรุงการแสดงผลและแก้ไขข้อความในส่วนต่าง ๆ ให้มีความสม่ำเสมอ (Consistency)

- **Project Cleanup:**
  - กำจัดไฟล์ขยะและหน้าเพจ Admin ที่ซ้ำซ้อนใน `frontend/src/pages/admin/` ซึ่งไม่ได้ใช้งานแล้ว เพื่อให้โครงสร้างโปรเจกต์สะอาดและลดความสับสนในการพัฒนาต่อ

---
*หมายเหตุ: หลังการอัปเดตสถาปัตยกรรมครั้งนี้ โค้ดจะมีความเป็นระเบียบและพร้อมสำหรับการขยายระบบ (Scalability) ในอนาคตมากขึ้น*
มีวิธีแก้ให้รัน project ให้เร็วขึ้นไหมหรือclear floderกับfileขยะที่ไม่ได้ใช้ออกไหม ขอวิธีเป็นแบบแผน ห้ามลงมือแก้ก่อนเด็ดขาด
