# API Documentation - เอกสาร API ระบบเช็คชื่อ

## สารบัญ
1. [ภาพรวม](#ภาพรวม)
2. [Authentication](#authentication)
3. [Members](#members)
4. [Attendance](#attendance)
5. [QR Code](#qr-code)
6. [Absence](#absence)
7. [Holidays](#holidays)
8. [Notifications](#notifications)
9. [Export](#export)
10. [Push Notifications](#push-notifications)

---

## ภาพรวม

### Base URL
```
Production: https://your-api-domain.com/api
Development: http://localhost:4000/api
```

### Authentication
ระบบใช้ JWT (JSON Web Token) สำหรับ authentication:

**Access Token**: หมดอายุใน 15 นาที  
**Refresh Token**: หมดอายุใน 7 วัน (เก็บใน httpOnly cookie)

### Headers
```http
Content-Type: application/json
Authorization: Bearer <access_token>
```

### Response Format
```json
{
  "data": { ... },
  "error": "error message (if any)"
}
```

### Status Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict
- `500` - Internal Server Error

---

## Authentication

### POST /auth/admin-login
เข้าสู่ระบบสำหรับ Admin

**Request Body:**
```json
{
  "roomCode": "ROOM123",
  "password": "admin_password"
}
```

**Response (200):**
```json
{
  "token": "jwt_access_token",
  "role": "admin",
  "roomName": "ห้องเรียน A",
  "adminName": "ผู้ดูแลระบบ"
}
```

**Error Responses:**
- `401` - รหัสห้องหรือรหัสผ่านไม่ถูกต้อง
- `403` - บัญชีถูกล็อกชั่วคราว (กรอกผิด 5 ครั้ง)

---

### POST /auth/member-login
เข้าสู่ระบบสำหรับ Member

**Request Body:**
```json
{
  "roomCode": "ROOM123",
  "studentId": "STU001",
  "password": "member_password"
}
```

**Response (200):**
```json
{
  "token": "jwt_access_token",
  "role": "member",
  "name": "สมชาย ใจดี",
  "color": "#3b82f6",
  "avatar": "/uploads/avatars/file.jpg",
  "studentId": "STU001"
}
```

**Error Responses:**
- `401` - รหัสห้อง, รหัสนักเรียน หรือรหัสผ่านไม่ถูกต้อง
- `403` - บัญชีถูกล็อก หรือบัญชียังไม่ได้อนุมัติ/ถูกปฏิเสธ

---

### POST /auth/refresh
ต่ออายุ Access Token ด้วย Refresh Token

**Request:** (Refresh token อยู่ใน cookie)

**Response (200):**
```json
{
  "token": "new_jwt_access_token",
  "role": "admin"
}
```

**Error Responses:**
- `401` - ไม่พบ refresh token
- `403` - Refresh token ไม่ถูกต้องหรือหมดอายุ

---

### POST /auth/logout
ออกจากระบบ

**Request:** (Refresh token อยู่ใน cookie)

**Response (200):**
```json
{
  "message": "Logged out successfully"
}
```

---

### POST /auth/register
ลงทะเบียนสมาชิกใหม่

**Request Body:**
```json
{
  "roomCode": "ROOM123",
  "studentId": "STU002",
  "name": "วิภาดา รักเรียน",
  "password": "secure_password",
  "phone": "0812345678"
}
```

**Response (201):**
```json
{
  "message": "Registration successful. Please wait for admin approval.",
  "member": {
    "id": "member_id",
    "studentId": "STU002",
    "name": "วิภาดา รักเรียน",
    "color": "#10b981"
  }
}
```

**Error Responses:**
- `400` - ข้อมูลไม่ครบถ้วน
- `409` - รหัสนักเรียนซ้ำในห้องเดียวกัน

---

## Members

### GET /members
ดูรายชื่อสมาชิกทั้งหมด (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Response (200):**
```json
[
  {
    "id": "member_id",
    "studentId": "STU001",
    "name": "สมชาย ใจดี",
    "color": "#3b82f6",
    "phone": "0812345678",
    "note": "หมายเหตุ",
    "avatar": "/uploads/avatars/file.jpg",
    "status": "approved",
    "isAdmin": false,
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
]
```

---

### GET /members/pending
ดูรายชื่อสมาชิกที่รออนุมัติ (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Response (200):**
```json
[
  {
    "id": "member_id",
    "studentId": "STU002",
    "name": "วิภาดา รักเรียน",
    "color": "#10b981",
    "phone": "0812345678",
    "avatar": null,
    "status": "pending",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
]
```

---

### GET /members/stats
ดูสถิติการเช็คชื่อของสมาชิกทั้งหมด (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Response (200):**
```json
[
  {
    "id": "member_id",
    "studentId": "STU001",
    "name": "สมชาย ใจดี",
    "color": "#3b82f6",
    "phone": "0812345678",
    "avatar": "/uploads/avatars/file.jpg",
    "status": "approved",
    "present": 15,
    "late": 2,
    "absent": 1,
    "excused": 0,
    "total": 18
  }
]
```

---

### GET /members/classmates
ดูรายชื่อเพื่อนร่วมห้อง (ทุกบทบาท)

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
[
  {
    "id": "member_id",
    "studentId": "STU001",
    "name": "สมชาย ใจดี",
    "color": "#3b82f6",
    "avatar": "/uploads/avatars/file.jpg"
  }
]
```

---

### POST /members
เพิ่มสมาชิกใหม่ (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "name": "สมหญิง มีสุข",
  "password": "secure_password",
  "phone": "0898765432",
  "note": "หมายเหตุ"
}
```

**Response (201):**
```json
{
  "id": "new_member_id",
  "studentId": "STU003",
  "name": "สมหญิง มีสุข",
  "color": "#8b5cf6"
}
```

**Note:** studentId จะถูก generate อัตโนมัติ (STU001, STU002, ...)

---

### PATCH /members/:id/approve
อนุมัติสมาชิก (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Response (200):**
```json
{
  "id": "member_id",
  "roomId": "room_id",
  "studentId": "STU002",
  "name": "วิภาดา รักเรียน",
  "status": "approved"
}
```

---

### PATCH /members/:id/reject
ปฏิเสธสมาชิก (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "reason": "ข้อมูลไม่ถูกต้อง"
}
```

**Response (200):**
```json
{
  "id": "member_id",
  "roomId": "room_id",
  "studentId": "STU002",
  "name": "วิภาดา รักเรียน",
  "status": "rejected",
  "note": "ข้อมูลไม่ถูกต้อง"
}
```

---

### PATCH /members/:id
แก้ไขข้อมูลสมาชิก (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "name": "ชื่อใหม่",
  "password": "new_password",
  "phone": "0812345678",
  "note": "หมายเหตุใหม่",
  "status": "approved",
  "avatarBase64": "data:image/jpeg;base64,..."
}
```

**Response (200):**
```json
{
  "id": "member_id",
  "studentId": "STU001",
  "name": "ชื่อใหม่",
  "color": "#3b82f6",
  "phone": "0812345678",
  "avatar": "/uploads/avatars/new_file.jpg",
  "status": "approved"
}
```

**Note:** ไม่สามารถแก้ไข Admin หลักได้

---

### DELETE /members/:id
ลบสมาชิก (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Response (200):**
```json
{
  "ok": true
}
```

**Note:** ไม่สามารถลบ Admin หลักได้

---

## Attendance

### POST /attendance/scan
สแกน QR Code เพื่อเช็คชื่อ

**Headers:** `Authorization: Bearer <member_token>`

**Request Body:**
```json
{
  "qrToken": "jwt_qr_token"
}
```

**Response (200):**
```json
{
  "id": "attendance_id",
  "memberId": "member_id",
  "date": "2024-01-01",
  "session": "morning",
  "status": "present",
  "scanTime": "08:15",
  "markedBy": "QR Scan"
}
```

**Error Responses:**
- `401` - QR token หมดอายุหรือไม่ถูกต้อง
- `403` - QR ไม่ใช่ของห้องนี้ / อยู่นอกเวลาเช็คชื่อ / วันหยุด
- `409` - เช็คชื่อซ้ำใน session เดียวกัน

---

### GET /attendance
ดูประวัติการเช็คชื่อ

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `month` (optional): "2024-01" - กรองตามเดือน
- `memberId` (optional): "member_id" - กรองตามสมาชิก (Admin เท่านั้น)

**Response (200):**
```json
[
  {
    "id": "attendance_id",
    "memberId": "member_id",
    "date": "2024-01-01",
    "session": "morning",
    "status": "present",
    "scanTime": "08:15",
    "markedBy": "QR Scan",
    "member": {
      "studentId": "STU001",
      "name": "สมชาย ใจดี",
      "color": "#3b82f6",
      "avatar": "/uploads/avatars/file.jpg"
    }
  }
]
```

**Note:** Member จะเห็นเฉพาะประวัติของตนเอง, Admin จะเห็นประวัติทุกคนในห้อง

---

### GET /attendance/today
ดูการเช็คชื่อวันนี้ (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Response (200):**
```json
[
  {
    "id": "attendance_id",
    "memberId": "member_id",
    "date": "2024-01-01",
    "session": "morning",
    "status": "present",
    "scanTime": "08:15",
    "markedBy": "QR Scan",
    "member": {
      "studentId": "STU001",
      "name": "สมชาย ใจดี",
      "color": "#3b82f6",
      "avatar": "/uploads/avatars/file.jpg"
    }
  }
]
```

---

### GET /attendance/dashboard
ดูสถิติ Dashboard (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Response (200):**
```json
{
  "totalMembers": 30,
  "todayChecked": 25,
  "todayPresent": 22,
  "todayLate": 3,
  "todayAbsent": 5,
  "monthPresent": 450,
  "monthLate": 45,
  "monthAbsent": 30
}
```

---

### POST /attendance/head-sign-in
เช็คชื่อแทนหัวหน้าห้อง (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "session": "morning"
}
```

**Response (200):**
```json
{
  "id": "attendance_id",
  "roomId": "room_id",
  "name": "ผู้ดูแลระบบ",
  "date": "2024-01-01",
  "session": "morning",
  "createdAt": "2024-01-01T08:00:00.000Z"
}
```

---

### POST /attendance/manual
เช็คชื่อแบบ manual (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "memberId": "member_id",
  "date": "2024-01-01",
  "session": "morning",
  "status": "present"
}
```

**Response (200):**
```json
{
  "id": "attendance_id",
  "memberId": "member_id",
  "date": "2024-01-01",
  "session": "morning",
  "status": "present",
  "scanTime": "08:00",
  "markedBy": "Manual"
}
```

---

## QR Code

### POST /qr/generate
สร้าง QR Code สำหรับเช็คชื่อ (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "session": "morning",
  "dynamic": false
}
```

**Response (200):**
```json
{
  "token": "jwt_qr_token",
  "session": "morning",
  "date": "2024-01-01",
  "expiresAt": "2024-01-01T08:30:00.000Z",
  "dbSaved": true
}
```

**Error Responses:**
- `403` - อยู่นอกเวลา / วันหยุด / สุดสัปดาห์

**Note:** 
- `dynamic: true` - QR หมดอายุใน 30 วินาที
- `dynamic: false` - QR หมดอายุใน 90 นาที (default)

---

### GET /qr/verify/:token
ตรวจสอบ QR Token

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "valid": true,
  "roomId": "room_id",
  "session": "morning",
  "date": "2024-01-01",
  "type": "qr"
}
```

**Error Response (401):**
```json
{
  "valid": false,
  "error": "Invalid or expired QR"
}
```

---

## Absence

### POST /absence/report
แจ้งขาดเรียน/งาน

**Headers:** `Authorization: Bearer <member_token>`

**Request Body:**
```json
{
  "date": "2024-01-02",
  "session": "morning",
  "reason": "ป่วย",
  "imageBase64": "data:image/jpeg;base64,..."
}
```

**Response (201):**
```json
{
  "id": "absence_id",
  "memberId": "member_id",
  "date": "2024-01-02",
  "session": "morning",
  "reason": "ป่วย",
  "imagePath": "/uploads/absence/file.jpg",
  "status": "pending",
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

---

### GET /absence
ดูรายการแจ้งขาด (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Query Parameters:**
- `status` (optional): "pending" | "approved" | "rejected"

**Response (200):**
```json
[
  {
    "id": "absence_id",
    "memberId": "member_id",
    "date": "2024-01-02",
    "session": "morning",
    "reason": "ป่วย",
    "imagePath": "/uploads/absence/file.jpg",
    "status": "pending",
    "adminNote": null,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "member": {
      "studentId": "STU001",
      "name": "สมชาย ใจดี",
      "color": "#3b82f6"
    }
  }
]
```

---

### GET /absence/my-reports
ดูรายการแจ้งขาดของตนเอง

**Headers:** `Authorization: Bearer <member_token>`

**Response (200):**
```json
[
  {
    "id": "absence_id",
    "date": "2024-01-02",
    "session": "morning",
    "reason": "ป่วย",
    "imagePath": "/uploads/absence/file.jpg",
    "status": "pending",
    "adminNote": null,
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
]
```

---

### PATCH /absence/:id/approve
อนุมัติการแจ้งขาด (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "adminNote": "อนุมัติตามเอกสารแนบ"
}
```

**Response (200):**
```json
{
  "id": "absence_id",
  "status": "approved",
  "adminNote": "อนุมัติตามเอกสารแนบ"
}
```

---

### PATCH /absence/:id/reject
ปฏิเสธการแจ้งขาด (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "adminNote": "เอกสารไม่ครบถ้วน"
}
```

**Response (200):**
```json
{
  "id": "absence_id",
  "status": "rejected",
  "adminNote": "เอกสารไม่ครบถ้วน"
}
```

---

## Holidays

### GET /holidays
ดูรายการวันหยุด

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
[
  {
    "id": "holiday_id",
    "roomId": "room_id",
    "date": "2024-01-01",
    "name": "วันขึ้นปีใหม่",
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
]
```

---

### POST /holidays
เพิ่มวันหยุด (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "date": "2024-01-01",
  "name": "วันขึ้นปีใหม่"
}
```

**Response (201):**
```json
{
  "id": "holiday_id",
  "roomId": "room_id",
  "date": "2024-01-01",
  "name": "วันขึ้นปีใหม่",
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

**Error Response (409):** วันหยุดซ้ำ

---

### DELETE /holidays/:id
ลบวันหยุด (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Response (200):**
```json
{
  "ok": true
}
```

---

## Notifications

### GET /notifications
ดูการแจ้งเตือน

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `unreadOnly` (optional): true - ดูเฉพาะที่ยังไม่อ่าน

**Response (200):**
```json
[
  {
    "id": "notification_id",
    "roomId": "room_id",
    "memberId": "member_id",
    "recipientRole": "member",
    "type": "member_approved",
    "title": "Registration approved",
    "message": "Your account has been approved. You can now sign in.",
    "link": "/scan",
    "readAt": null,
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
]
```

---

### PATCH /notifications/:id/read
ทำเครื่องหมายว่าอ่านแล้ว

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "id": "notification_id",
  "readAt": "2024-01-01T01:00:00.000Z"
}
```

---

### PATCH /notifications/read-all
ทำเครื่องหมายว่าอ่านหมดแล้ว

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "count": 5
}
```

---

### DELETE /notifications/:id
ลบการแจ้งเตือน

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "ok": true
}
```

---

## Export

### POST /export/attendance
ส่งออกข้อมูลการเช็คชื่อเป็น Excel (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Request Body:**
```json
{
  "month": "2024-01",
  "memberId": "member_id"
}
```

**Response (200):**
```json
{
  "downloadUrl": "/exports/attendance_2024-01.xlsx"
}
```

---

### POST /export/members
ส่งออกข้อมูลสมาชิกเป็น Excel (Admin เท่านั้น)

**Headers:** `Authorization: Bearer <admin_token>`

**Response (200):**
```json
{
  "downloadUrl": "/exports/members.xlsx"
}
```

---

## Push Notifications

### POST /push/subscribe
สมัครรับ Push Notifications

**Headers:** `Authorization: Bearer <token>`

**Request Body:**
```json
{
  "endpoint": "https://fcm.googleapis.com/...",
  "keys": {
    "p256dh": "base64_key",
    "auth": "base64_auth"
  }
}
```

**Response (201):**
```json
{
  "id": "subscription_id",
  "endpoint": "https://fcm.googleapis.com/...",
  "recipientRole": "member"
}
```

---

### DELETE /push/unsubscribe
ยกเลิก Push Notifications

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "ok": true
}
```

---

## Error Handling

### Standard Error Response
```json
{
  "error": "Error message description"
}
```

### Common Errors
- `400 Bad Request` - ข้อมูลไม่ถูกต้องหรือไม่ครบถ้วน
- `401 Unauthorized` - Token ไม่ถูกต้องหรือหมดอายุ
- `403 Forbidden` - ไม่มีสิทธิ์เข้าถึง
- `404 Not Found` - ไม่พบข้อมูล
- `409 Conflict` - ข้อมูลซ้ำหรือขัดแย้ง
- `500 Internal Server Error` - เกิดข้อผิดพลาดในระบบ

---

## Rate Limiting

ระบบมี Rate Limiting เพื่อป้องกันการโจมตี:

- **Authentication routes**: 10 requests per 15 minutes per IP
- **General routes**: 100 requests per minute per IP

หากเกิน limit จะได้รับ response:
```json
{
  "error": "Too many requests, please try again later"
}
```

---

## WebSocket (ถ้ามี)

ระบบอาจรองรับ WebSocket สำหรับ real-time updates:

**Connection:**
```javascript
const ws = new WebSocket('wss://your-api-domain.com/ws')
```

**Events:**
- `attendance_update` - เมื่อมีการเช็คชื่อใหม่
- `notification` - เมื่อมีการแจ้งเตือนใหม่
- `member_update` - เมื่อมีการอัปเดตสมาชิก

---

**เวอร์ชัน API**: 1.0.0  
**อัปเดตล่าสุด**: สิงหาคม 2026