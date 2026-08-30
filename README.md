# ລະບົບກວດຊື່ — Full Stack Attendance System 17/03/2026 09:54AM

ລະບົບກວດຊື່ອອນລາຍທີ່ຄົບຖ້ວນດ້ວຍເຕັກໂນໂລຊີ QR Code ສຳລັບໂຮງຮຽນ, ມະຫາວິທະຍາໄລ ແລະ ອົງກອນ

## 📚 ເອກະສານປະກອບ

- **[ຄູ່ມືການນຳໃຊ້ (User Guide)](docs/USER_GUIDE.md)** - ສຳລັບຜູ້ໃຊ້ງານທົ່ວໄປ
- **[ຄູ່ມືການຕິດຕັ້ງ (Deployment Guide)](docs/DEPLOYMENT.md)** - ສຳລັບການຕິດຕັ້ງ ແລະ Deploy
- **[ເອກະສານ API (API Documentation)](docs/API.md)** - ລາຍລະອຽດ API ທັງໝົດ
- **[ຄູ່ມືນັກພັດທະນາ (Developer Guide)](docs/DEVELOPER.md)** - ສຳລັບນັກພັດທະນາ

## ✨ ຟີເຈີຫຼັກ

### ສຳລັບ Admin
- 📊 Dashboard ສະແດງສະຖິຕິການກວດຊື່ແບບ Real-time
- 👥 ຈັດການສະມາຊິກ (ເພີ່ມ/ແກ້ໄຂ/ລຶບ/ອະນຸມັດ)
- 📱 ສ້າງ QR Code ສຳລັບການກວດຊື່
- 📋 ເບິ່ງປະຫວັດການກວດຊື່ລາຍວັນ/ລາຍອາທິດ/ລາຍເດືອນ
- 🏖️ ຈັດການວັນພັກ
- 📝 ອະນຸມັດການແຈ້ງຂາດຮຽນ/ວຽກ
- 📤 Export ຂໍ້ມູນເປັນ Excel
- 🔔 ລະບົບແຈ້ງເຕືອນ ແລະ Push Notifications

### ສຳລັບ Member
- 📱 ສະແກນ QR Code ເພື່ອກວດຊື່
- 📋 ເບິ່ງປະຫວັດການກວດຊື່ຂອງຕົນເອງ
- 📝 ແຈ້ງຂາດຮຽນ/ວຽກພ້ອມແນບຫຼັກຖານ
- 👥 ເບິ່ງລາຍຊື່ເພື່ອນຮ່ວມຫ້ອງ
- 🔔 ຮັບການແຈ້ງເຕືອນ

## 🛠️ Tech Stack

**Frontend:**
- React 18 + Vite
- TailwindCSS
- React Router
- Axios
- Recharts (ກຣາຟ)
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

## 📦 ການຕິດຕັ້ງ

### ຂໍ້ກຳນົດເບື້ອງຕົ້ນ
- Node.js v18+
- npm v9+
- PostgreSQL v14+ (ສຳລັບ Production)

### ການຕິດຕັ້ງໃນເຄື່ອງ (Local Development)

#### 1. Clone Repository
```bash
git clone <your-repository-url>
cd attendance-app
```

#### 2. ຕິດຕັ້ງ Backend
```bash
cd backend
npm install
cp .env.example .env
# ແກ້ໄຂ .env ເພື່ອຕັ້ງຄ່າ DATABASE_URL, JWT_SECRET, QR_SECRET
npx prisma migrate dev
npm run dev
```

#### 3. ຕິດຕັ້ງ Frontend
```bash
cd frontend
npm install
cp .env.example .env
# ແກ້ໄຂ .env ເພື່ອຕັ້ງຄ່າ VITE_API_URL
npm run dev
```

#### 4. ເຂົ້າໃຊ້ງານ
- Backend: http://localhost:4000
- Frontend: http://localhost:5173

**ເບິ່ງລາຍລະອຽດເພີ່ມເຕີມໃນ [Deployment Guide](docs/DEPLOYMENT.md)**

## 🏗️ ໂຄງສ້າງໂຄງການ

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
- **Password Hashing**: bcryptjs ສຳລັບເຂົ້າລະຫັດລະຫັດຜ່ານ
- **Rate Limiting**: ປ້ອງກັນການໂຈມຕີດ້ວຍການຈຳກັດ request
- **Account Lockout**: ລັອກບັນຊີຊົ່ວຄາວເມື່ອກອກລະຫັດຜ່ານຜິດ 5 ຄັ້ງ
- **CORS Protection**: ຄວບຄຸມ cross-origin requests
- **Security Headers**: Helmet ສຳລັບ security headers
- **Input Validation**: ກວດສອບຂໍ້ມູນ input ທຸກຄັ້ງ

## 🚀 Deployment

### VPS (Ubuntu/Debian)
ເບິ່ງລາຍລະອຽດໃນ [Deployment Guide - VPS Section](docs/DEPLOYMENT.md#option-1-deploy-บน-vps-virtual-private-server)

### Cloud Platforms
- **Backend**: Railway, Render, Heroku
- **Frontend**: Vercel, Netlify

ເບິ່ງລາຍລະອຽດໃນ [Deployment Guide - Cloud Section](docs/DEPLOYMENT.md#option-2-deploy-บน-cloud-platforms)

### Docker
ເບິ່ງລາຍລະອຽດໃນ [Deployment Guide - Docker Section](docs/DEPLOYMENT.md#option-3-deploy-บน-docker)

## 📊 Database Schema

ລະບົບໃຊ້ Prisma ORM ກັບ PostgreSQL:

**Core Models:**
- `Room` - ຂໍ້ມູນຫ້ອງ/ໜ່ວຍງານ
- `Member` - ຂໍ້ມູນສະມາຊິກ
- `AttendanceRecord` - ບັນທຶກການກວດຊື່
- `AbsenceReport` - ລາຍງານການຂາດ
- `Holiday` - ວັນພັກ
- `Notification` - ການແຈ້ງເຕືອນ
- `QRToken` - Token ສຳລັບ QR Code

ເບິ່ງລາຍລະອຽດໃນ [Developer Guide - Database Schema](docs/DEVELOPER.md#database-schema)

## 🔧 API Documentation

API ທັງໝົດໃຊ້ JWT Authentication ແລະມີຮູບແບບ response ມາດຕະຖານ

**Base URL:**
- Development: `http://localhost:4000/api`
- Production: `https://your-api-domain.com/api`

**Main Endpoints:**
- `POST /auth/admin-login` - ເຂົ້າສູ່ລະບົບ Admin
- `POST /auth/member-login` - ເຂົ້າສູ່ລະບົບ Member
- `GET /members` - ເບິ່ງລາຍຊື່ສະມາຊິກ
- `POST /attendance/scan` - ສະແກນ QR Code
- `POST /qr/generate` - ສ້າງ QR Code
- `POST /absence/report` - ແຈ້ງຂາດຮຽນ

ເບິ່ງລາຍລະອຽດທັງໝົດໃນ [API Documentation](docs/API.md)

## 🧪 ການທົດສອບ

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

ລະບົບມີ GitHub Actions CI/CD pipeline ທີ່:
- ✅ Run automated tests ເມື່ອ push ຫຼື pull request
- ✅ Build frontend application
- ✅ Run security audit
- ✅ Deploy ໄປ production (ເມື່ອ push ໄປ main branch)

ເບິ່ງລາຍລະອຽດໃນ [Developer Guide - CI/CD Section](docs/DEVELOPER.md#cicd-pipeline)

## 🤝 ການມີສ່ວນຮ່ວມ (Contributing)

1. Fork repository
2. ສ້າງ branch ໃໝ່ (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push ໄປຍັງ branch (`git push origin feature/amazing-feature`)
5. ເປີດ Pull Request

ເບິ່ງລາຍລະອຽດໃນ [Developer Guide - Contributing](docs/DEVELOPER.md#contributing)

## 📝 License

ໂຄງການນີ້ເປັນ open-source ສາມາດໃຊ້ງານໄດ້ຟຣີ

## 📞 ການຕິດຕໍ່

ຫາກມີຂໍ້ສົງໄສ ຫຼື ຕ້ອງການການສະໜັບສະໜູນ:
- ເປີດ Issue ໃນ GitHub
- ຕິດຕໍ່ທີມພັດທະນາ

## 🙏 Acknowledgments

- React team
- Prisma team
- Express.js community
- TailwindCSS team

---

**ເວີຊັນ**: 1.0.0  
**ອັບເດດຫຼ້າສຸດ**: ສິງຫາ 2026
