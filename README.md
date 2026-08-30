# ระบบเช็คชื่อ — Full Stack Attendance System 17/03/2026 09:54AM

ระบบเช็คชื่อออนไลน์ที่ครบถ้วนด้วยเทคโนโลยี QR Code สำหรับโรงเรียน มหาวิทยาลัย และองค์กร

## 📚 เอกสารประกอบ

- **[คู่มือการใช้งาน (User Guide)](docs/USER_GUIDE.md)** - สำหรับผู้ใช้งานทั่วไป
- **[คู่มือการติดตั้ง (Deployment Guide)](docs/DEPLOYMENT.md)** - สำหรับการติดตั้งและ Deploy
- **[เอกสาร API (API Documentation)](docs/API.md)** - รายละเอียด API ทั้งหมด
- **[คู่มือนักพัฒนา (Developer Guide)](docs/DEVELOPER.md)** - สำหรับนักพัฒนา

## ✨ ฟีเจอร์หลัก

### สำหรับ Admin
- 📊 Dashboard แสดงสถิติการเช็คชื่อแบบ Real-time
- 👥 จัดการสมาชิก (เพิ่ม/แก้ไข/ลบ/อนุมัติ)
- 📱 สร้าง QR Code สำหรับการเช็คชื่อ
- 📋 ดูประวัติการเช็คชื่อรายวัน/รายสัปดาห์/รายเดือน
- 🏖️ จัดการวันหยุด
- 📝 อนุมัติการแจ้งขาดเรียน/งาน
- 📤 Export ข้อมูลเป็น Excel
- 🔔 ระบบแจ้งเตือนและ Push Notifications

### สำหรับ Member
- 📱 สแกน QR Code เพื่อเช็คชื่อ
- 📋 ดูประวัติการเช็คชื่อของตนเอง
- 📝 แจ้งขาดเรียน/งานพร้อมแนบหลักฐาน
- 👥 ดูรายชื่อเพื่อนร่วมห้อง
- 🔔 รับการแจ้งเตือน

## 🛠️ Tech Stack

**Frontend:**
- React 18 + Vite
- TailwindCSS
- React Router
- Axios
- Recharts (กราฟ)
- jsQR + qrcode (QR Code)

**Backend:**
- Node.js + Express
- Prisma ORM
- PostgreSQL / SQLite
- JWT Authentication
- Winston (Logging)
- Web Push (Notifications)
- ExcelJS (Export)

**Security:**
- JWT with Refresh Tokens
- bcryptjs (Password hashing)
- Helmet (Security headers)
- Rate Limiting
- CORS Protection

## 📦 การติดตั้ง

### ข้อกำหนดเบื้องต้น
- Node.js v18+
- npm v9+
- PostgreSQL v14+ (สำหรับ Production)

### การติดตั้งในเครื่อง (Local Development)

#### 1. Clone Repository
```bash
git clone <your-repository-url>
cd attendance-app
```

#### 2. ติดตั้ง Backend
```bash
cd backend
npm install
cp .env.example .env
# แก้ไข .env ตั้งค่า DATABASE_URL, JWT_SECRET, QR_SECRET
npx prisma migrate dev
npm run dev
```

#### 3. ติดตั้ง Frontend
```bash
cd frontend
npm install
cp .env.example .env
# แก้ไข .env ตั้งค่า VITE_API_URL
npm run dev
```

#### 4. เข้าใช้งาน
- Backend: http://localhost:4000
- Frontend: http://localhost:5173

**ดูรายละเอียดเพิ่มเติมใน [Deployment Guide](docs/DEPLOYMENT.md)**

## 🏗️ โครงสร้างโปรเจกต์

```
attendance-app/
├── backend/                      # Backend API
│   ├── src/
│   │   ├── index.js             # Entry point
│   │   ├── lib/
│   │   │   └── prisma.js        # Prisma client
│   │   ├── middleware/
│   │   │   ├── auth.js          # JWT verification
│   │   │   └── security.js      # Rate limiting
│   │   ├── routes/
│   │   │   ├── auth.js          # Authentication
│   │   │   ├── members.js       # Member management
│   │   │   ├── attendance.js    # Attendance operations
│   │   │   ├── qr.js            # QR code generation
│   │   │   ├── absence.js       # Absence reporting
│   │   │   ├── holidays.js      # Holiday management
│   │   │   ├── notifications.js # Notifications
│   │   │   ├── export.js        # Data export
│   │   │   └── push.js          # Push notifications
│   │   ├── utils/
│   │   │   ├── date.js          # Date utilities
│   │   │   ├── logger.js        # Winston logger
│   │   │   └── notifications.js # Notification helpers
│   │   └── prisma/
│   │       ├── schema.prisma    # Database schema
│   │       └── seed.js          # Database seeding
│   ├── uploads/                 # File uploads
│   └── package.json
│
├── frontend/                     # Frontend React App
│   ├── src/
│   │   ├── main.jsx             # React entry point
│   │   ├── App.jsx              # Main app component
│   │   ├── api/
│   │   │   └── client.js        # Axios instance
│   │   ├── context/
│   │   │   ├── AuthContext.jsx  # Authentication context
│   │   │   └── ThemeContext.jsx # Theme context
│   │   ├── pages/
│   │   │   ├── LandingPage.jsx  # Landing page
│   │   │   ├── LoginPage.jsx    # Login page
│   │   │   ├── RegisterPage.jsx # Registration page
│   │   │   ├── HomePage.jsx     # Main dashboard
│   │   │   └── superadmin/     # Super admin pages
│   │   ├── components/
│   │   │   ├── Layout.jsx      # Main layout
│   │   │   ├── home/           # Home page components
│   │   │   └── ...             # Other components
│   │   └── utils/
│   │       └── date.js         # Date utilities
│   └── package.json
│
└── docs/                        # Documentation
    ├── USER_GUIDE.md           # User guide
    ├── DEPLOYMENT.md           # Deployment guide
    ├── API.md                  # API documentation
    └── DEVELOPER.md            # Developer guide
```

## 🔐 Security Features

- **JWT Authentication**: Access token (15 min) + Refresh token (7 days)
- **Password Hashing**: bcryptjs สำหรับเข้ารหัสรหัสผ่าน
- **Rate Limiting**: ป้องกันการโจมตีด้วยการจำกัด request
- **Account Lockout**: ล็อกบัญชีชั่วคราวเมื่อกรอกรหัสผ่านผิด 5 ครั้ง
- **CORS Protection**: ควบคุม cross-origin requests
- **Security Headers**: Helmet สำหรับ security headers
- **Input Validation**: ตรวจสอบข้อมูล input ทุกครั้ง

## 🚀 Deployment

### VPS (Ubuntu/Debian)
ดูรายละเอียดใน [Deployment Guide - VPS Section](docs/DEPLOYMENT.md#option-1-deploy-บน-vps-virtual-private-server)

### Cloud Platforms
- **Backend**: Railway, Render, Heroku
- **Frontend**: Vercel, Netlify

ดูรายละเอียดใน [Deployment Guide - Cloud Section](docs/DEPLOYMENT.md#option-2-deploy-บน-cloud-platforms)

### Docker
ดูรายละเอียดใน [Deployment Guide - Docker Section](docs/DEPLOYMENT.md#option-3-deploy-บน-docker)

## 📊 Database Schema

ระบบใช้ Prisma ORM กับ PostgreSQL:

**Core Models:**
- `Room` - ข้อมูลห้อง/หน่วยงาน
- `Member` - ข้อมูลสมาชิก
- `AttendanceRecord` - บันทึกการเช็คชื่อ
- `AbsenceReport` - รายงานการขาด
- `Holiday` - วันหยุด
- `Notification` - การแจ้งเตือน
- `QRToken` - Token สำหรับ QR Code

ดูรายละเอียดใน [Developer Guide - Database Schema](docs/DEVELOPER.md#database-schema)

## 🔧 API Documentation

API ทั้งหมดใช้ JWT Authentication และมีรูปแบบ response มาตรฐาน

**Base URL:**
- Development: `http://localhost:4000/api`
- Production: `https://your-api-domain.com/api`

**Main Endpoints:**
- `POST /auth/admin-login` - เข้าสู่ระบบ Admin
- `POST /auth/member-login` - เข้าสู่ระบบ Member
- `GET /members` - ดูรายชื่อสมาชิก
- `POST /attendance/scan` - สแกน QR Code
- `POST /qr/generate` - สร้าง QR Code
- `POST /absence/report` - แจ้งขาดเรียน

ดูรายละเอียดทั้งหมดใน [API Documentation](docs/API.md)

## 🧪 การทดสอบ

### Automated Testing

#### Backend Tests (Jest + Supertest)
```bash
cd backend
npm test              # Run all tests
npm run test:watch     # Run tests in watch mode
npm run test:coverage  # Run tests with coverage report
```

#### Frontend Tests (Vitest + Testing Library)
```bash
cd frontend
npm test              # Run all tests
npm run test:ui        # Run tests with UI
npm run test:coverage  # Run tests with coverage report
```

### Manual Testing
```bash
# Test admin login
curl -X POST http://localhost:4000/api/auth/admin-login \
  -H "Content-Type: application/json" \
  -d '{"roomCode":"ROOM123","password":"password"}'

# Test protected route
curl -X GET http://localhost:4000/api/members \
  -H "Authorization: Bearer <token>"
```

### Database Management
```bash
# View database
npx prisma studio

# Reset database
npx prisma migrate reset

# Create new migration
npx prisma migrate dev --name migration_name
```

### CI/CD Pipeline

ระบบมี GitHub Actions CI/CD pipeline ที่:
- ✅ Run automated tests เมื่อ push หรือ pull request
- ✅ Build frontend application
- ✅ Run security audit
- ✅ Deploy ไป production (เมื่อ push ไป main branch)

ดูรายละเอียดใน [Developer Guide - CI/CD Section](docs/DEVELOPER.md#cicd-pipeline)

## 🤝 การมีส่วนร่วม (Contributing)

1. Fork repository
2. สร้าง branch ใหม่ (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push ไปยัง branch (`git push origin feature/amazing-feature`)
5. เปิด Pull Request

ดูรายละเอียดใน [Developer Guide - Contributing](docs/DEVELOPER.md#contributing)

## 📝 License

โปรเจกต์นี้เป็น open-source สามารถใช้งานได้ฟรี

## 📞 การติดต่อ

หากมีข้อสงสัยหรือต้องการสนับสนุน:
- เปิด Issue บน GitHub
- ติดต่อทีมพัฒนา

## 🙏 Acknowledgments

- React team
- Prisma team
- Express.js community
- TailwindCSS team

---

**เวอร์ชัน**: 1.0.0  
**อัปเดตล่าสุด**: สิงหาคม 2026
