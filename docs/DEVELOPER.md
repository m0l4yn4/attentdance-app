# Developer Guide - คู่มือสำหรับนักพัฒนา

## สารบัญ
1. [ภาพรวมโครงสร้างโปรเจกต์](#ภาพรวมโครงสร้างโปรเจกต์)
2. [การตั้งค่า Development Environment](#การตั้งค่า-development-environment)
3. [สถาปัตยกรรมระบบ](#สถาปัตยกรรมระบบ)
4. [Database Schema](#database-schema)
5. [การเพิ่มฟีเจอร์ใหม่](#การเพิ่มฟีเจอร์ใหม่)
6. [Code Conventions](#code-conventions)
7. [การทดสอบ](#การทดสอบ)
8. [Best Practices](#best-practices)
9. [Troubleshooting](#troubleshooting)

---

## ภาพรวมโครงสร้างโปรเจกต์

```
attendance-app/
├── backend/                      # Backend API
│   ├── src/
│   │   ├── index.js             # Entry point
│   │   ├── lib/
│   │   │   └── prisma.js        # Prisma client
│   │   ├── middleware/
│   │   │   ├── auth.js          # JWT verification
│   │   │   └── security.js      # Rate limiting, security
│   │   ├── routes/
│   │   │   ├── auth.js          # Authentication routes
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
│   │   │   ├── notifications.js # Notification helpers
│   │   │   ├── attendanceDay.js # Attendance day logic
│   │   │   └── autoAbsence.js   # Auto-absence scheduler
│   │   └── prisma/
│   │       ├── schema.prisma    # Database schema
│   │       └── seed.js          # Database seeding
│   ├── uploads/                 # File uploads
│   │   ├── avatars/
│   │   └── absence/
│   ├── .env                     # Environment variables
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
│   ├── .env                     # Environment variables
│   └── package.json
│
└── docs/                        # Documentation
    ├── USER_GUIDE.md           # User guide
    ├── DEPLOYMENT.md           # Deployment guide
    ├── API.md                  # API documentation
    └── DEVELOPER.md            # This file
```

---

## การตั้งค่า Development Environment

### 1. Prerequisites
- Node.js v18+
- npm v9+
- PostgreSQL v14+ (หรือ SQLite สำหรับ development)

### 2. Clone Repository
```bash
git clone <your-repository-url>
cd attendance-app
```

### 3. Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 4. Setup Database
```bash
cd backend

# สร้าง .env file
cp .env.example .env

# แก้ไข .env
DATABASE_URL="postgresql://user:password@localhost:5432/attendance_db"
JWT_SECRET="your_jwt_secret_min_32_chars"
QR_SECRET="your_qr_secret_min_32_chars"

# Run migrations
npx prisma migrate dev --name init

# Seed database (optional)
npx prisma db seed
```

### 5. Start Development Servers
```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend
cd frontend
npm run dev
```

Backend: http://localhost:4000  
Frontend: http://localhost:5173

---

## สถาปัตยกรรมระบบ

### Backend Architecture

**Layered Architecture:**
```
┌─────────────────────────────────────┐
│         Routes Layer                │
│  (Express.js route handlers)         │
└─────────────────────────────────────┘
              ↓
┌─────────────────────────────────────┐
│      Middleware Layer               │
│  (Auth, Security, Validation)       │
└─────────────────────────────────────┘
              ↓
┌─────────────────────────────────────┐
│       Business Logic Layer          │
│  (Utils, Helpers, Services)         │
└─────────────────────────────────────┘
              ↓
┌─────────────────────────────────────┐
│         Data Access Layer           │
│  (Prisma ORM)                       │
└─────────────────────────────────────┘
              ↓
┌─────────────────────────────────────┐
│         Database Layer              │
│  (PostgreSQL)                       │
└─────────────────────────────────────┘
```

### Frontend Architecture

**Component Structure:**
```
App.jsx
├── AuthContext
├── ThemeContext
└── Layout.jsx
    ├── Navigation
    ├── NotificationBell
    └── Page Content
        ├── HomePage
        │   ├── DashboardSection
        │   ├── MembersSection
        │   ├── QRSection
        │   ├── RecordsSection
        │   └── ...
        └── Other Pages
```

---

## Database Schema

### Core Models

#### Room
```prisma
model Room {
  id             String    @id @default(cuid())
  code           String    @unique
  name           String
  adminName      String?
  adminPass      String
  failedAttempts Int       @default(0)
  lockoutUntil   DateTime?
  createdAt      DateTime  @default(now())
  
  // Relations
  members        Member[]
  holidays       Holiday[]
  // ... other relations
}
```

#### Member
```prisma
model Member {
  id             String    @id @default(cuid())
  studentId      String
  name           String
  password       String
  color          String    @default("#4f8ef7")
  phone          String?
  note           String?
  avatar         String?
  status         String    @default("pending")
  isAdmin        Boolean   @default(false)
  roomId         String
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  
  // Relations
  room           Room      @relation(fields: [roomId], references: [id])
  attendance     AttendanceRecord[]
  absenceReports AbsenceReport[]
  
  @@unique([studentId, roomId])
}
```

#### AttendanceRecord
```prisma
model AttendanceRecord {
  id        String   @id @default(cuid())
  memberId  String
  date      String
  session   String
  status    String
  scanTime  String?
  markedBy  String?
  
  // Relations
  member    Member   @relation(fields: [memberId], references: [id])
  
  @@unique([memberId, date, session])
}
```

### การเพิ่ม Model ใหม่

1. แก้ไข `backend/prisma/schema.prisma`
2. Run migration:
```bash
npx prisma migrate dev --name add_new_model
```

3. Generate Prisma Client:
```bash
npx prisma generate
```

---

## การเพิ่มฟีเจอร์ใหม่

### 1. เพิ่ม API Endpoint ใหม่

#### Step 1: สร้าง Route File
สร้างไฟล์ใหม่ใน `backend/src/routes/`:

```javascript
// backend/src/routes/newfeature.js
import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken } from '../middleware/auth.js'

const router = Router()

// GET /api/newfeature
router.get('/', verifyToken, async (req, res) => {
  try {
    const data = await prisma.someModel.findMany({
      where: { roomId: req.user.roomId }
    })
    res.json(data)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// POST /api/newfeature
router.post('/', verifyToken, async (req, res) => {
  try {
    const { name, value } = req.body
    const newItem = await prisma.someModel.create({
      data: {
        name,
        value,
        roomId: req.user.roomId
      }
    })
    res.status(201).json(newItem)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

export default router
```

#### Step 2: Register Route
แก้ไข `backend/src/index.js`:

```javascript
import newFeatureRouter from './routes/newfeature.js'

app.use('/api/newfeature', newFeatureRouter)
```

#### Step 3: เพิ่ม API Documentation
อัปเดต `docs/API.md` ด้วย endpoint ใหม่

### 2. เพิ่ม Frontend Component

#### Step 1: สร้าง Component
สร้างไฟล์ใหม่ใน `frontend/src/components/`:

```jsx
// frontend/src/components/NewFeature.jsx
import { useState, useEffect } from 'react'
import axios from '../api/client'

export default function NewFeature() {
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const response = await axios.get('/newfeature')
      setData(response.data)
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div>Loading...</div>

  return (
    <div className="p-4">
      <h2 className="text-xl font-bold mb-4">New Feature</h2>
      {/* Component content */}
    </div>
  )
}
```

#### Step 2: Integrate Component
นำ component ไปใช้ใน page ที่ต้องการ

### 3. เพิ่ม Database Model

ดูตัวอย่างในส่วน [Database Schema](#database-schema)

---

## Code Conventions

### Backend Conventions

#### File Naming
- Route files: `kebab-case.js` (e.g., `new-feature.js`)
- Utility files: `camelCase.js` (e.g., `dateHelper.js`)
- Component files: `PascalCase.jsx` (frontend)

#### Code Style
```javascript
// Use async/await
router.get('/', async (req, res) => {
  try {
    const data = await prisma.model.findMany()
    res.json(data)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Use destructuring
const { id, name } = req.body

// Use template literals
const message = `Hello ${name}`

// Use const/let appropriately
const API_URL = process.env.API_URL
let counter = 0
```

#### Error Handling
```javascript
try {
  // Operation
} catch (error) {
  logger.error(`Operation failed: ${error.message}`, { stack: error.stack })
  res.status(500).json({ error: 'Internal server error' })
}
```

### Frontend Conventions

#### Component Structure
```jsx
import { useState, useEffect } from 'react'
import axios from '../api/client'

export default function ComponentName({ prop1, prop2 }) {
  // 1. State
  const [state, setState] = useState(null)
  
  // 2. Effects
  useEffect(() => {
    // Effect logic
  }, [])
  
  // 3. Handlers
  const handleClick = () => {
    // Handler logic
  }
  
  // 4. Render
  return (
    <div>
      {/* JSX */}
    </div>
  )
}
```

#### Naming Conventions
- Components: `PascalCase`
- Functions: `camelCase`
- Constants: `UPPER_SNAKE_CASE`
- Files: `PascalCase.jsx` (components), `camelCase.js` (utils)

---

## การทดสอบ

### Testing Framework

ระบบใช้:
- **Backend**: Jest + Supertest
- **Frontend**: Vitest + Testing Library

### Backend Testing

#### Run Backend Tests
```bash
cd backend
npm test              # Run all tests
npm run test:watch     # Run tests in watch mode
npm run test:coverage  # Run tests with coverage report
```

#### Test Structure
```
backend/src/
├── routes/
│   ├── __tests__/
│   │   ├── auth.test.js
│   │   ├── members.test.js
│   │   └── attendance.test.js
└── test/
    └── setup.js
```

#### Test Coverage Target
- Branches: 70%
- Functions: 70%
- Lines: 70%
- Statements: 70%

#### Example Test
```javascript
// backend/src/routes/__tests__/auth.test.js
import request from 'supertest'
import express from 'express'
import authRouter from '../auth.js'

const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)

describe('Auth Routes', () => {
  it('should login admin with valid credentials', async () => {
    const response = await request(app)
      .post('/api/auth/admin-login')
      .send({
        roomCode: 'TEST123',
        password: 'admin123',
      })

    expect(response.status).toBe(200)
    expect(response.body).toHaveProperty('token')
  })
})
```

### Frontend Testing

#### Run Frontend Tests
```bash
cd frontend
npm test              # Run all tests
npm run test:ui        # Run tests with UI
npm run test:coverage  # Run tests with coverage report
```

#### Test Structure
```
frontend/src/
├── components/
│   └── __tests__/
│       └── Layout.test.jsx
├── utils/
│   └── __tests__/
│       └── date.test.js
└── test/
    └── setup.js
```

#### Example Test
```javascript
// frontend/src/utils/__tests__/date.test.js
import { describe, it, expect } from 'vitest'
import { toLocalDateString } from '../date.js'

describe('Date Utilities', () => {
  it('should format date to YYYY-MM-DD format', () => {
    const date = new Date('2024-01-15')
    const result = toLocalDateString(date)
    expect(result).toBe('2024-01-15')
  })
})
```

### Manual Testing

#### Test Authentication
```bash
# Test admin login
curl -X POST http://localhost:4000/api/auth/admin-login \
  -H "Content-Type: application/json" \
  -d '{"roomCode":"ROOM123","password":"password"}'

# Test member login
curl -X POST http://localhost:4000/api/auth/member-login \
  -H "Content-Type: application/json" \
  -d '{"roomCode":"ROOM123","studentId":"STU001","password":"password"}'
```

#### Test Protected Routes
```bash
# Get token from login response first
TOKEN="your_jwt_token"

# Test protected route
curl -X GET http://localhost:4000/api/members \
  -H "Authorization: Bearer $TOKEN"
```

---

## CI/CD Pipeline

### GitHub Actions

ระบบมี CI/CD pipeline ที่ทำงานอัตโนมัติเมื่อ push หรือ pull request:

#### Pipeline Jobs

1. **Backend Tests**
   - ติดตั้ง dependencies
   - Setup PostgreSQL service
   - Run database migrations
   - Run Jest tests
   - Generate coverage report

2. **Frontend Tests**
   - ติดตั้ง dependencies
   - Run Vitest tests
   - Generate coverage report

3. **Build Frontend**
   - Build React app ด้วย Vite
   - Upload build artifacts

4. **Security Audit**
   - Run npm audit สำหรับทั้ง backend และ frontend
   - ตรวจสอบ vulnerabilities

#### Workflow Triggers
- Push ไปยัง `main` หรือ `develop` branch
- Pull request ไปยัง `main` หรือ `develop` branch

#### Setup Secrets

สำหรับ deployment ต้องตั้งค่า secrets ใน GitHub:

```
SSH_PRIVATE_KEY      # SSH key สำหรับเชื่อมต่อ server
REMOTE_HOST          # Server hostname/IP
REMOTE_USER          # SSH username
REMOTE_TARGET        # Target directory on server
SNYK_TOKEN           # Snyk API token (optional)
```

#### Workflow File

Workflow อยู่ที่ `.github/workflows/ci-cd.yml`

#### Local Testing

Test workflow ในเครื่อง:

```bash
# Install act (GitHub Actions local runner)
brew install act  # macOS
# หรือ
choco install act  # Windows

# Run workflow
act push
```

### Testing Best Practices

1. **Write tests for new features**
   - เขียน test ทุกครั้งที่เพิ่มฟีเจอร์ใหม่
   - เขียน test ก่อนหรือหลัง implementation ก็ได้ (TDD หรือ TAD)

2. **Maintain test coverage**
   - พยายามรักษา coverage ไม่ต่ำกว่า 70%
   - เขียน test สำหรับ critical paths ก่อน

3. **Test naming conventions**
   - ใช้ชื่อที่อธิบายสิ่งที่ test ทำ
   - เช่น: `should login admin with valid credentials`

4. **Test isolation**
   - แต่ละ test ควร independent
   - Clean up database ก่อนแต่ละ test

5. **Mock external dependencies**
   - Mock API calls, database, external services
   - ใช้ real dependencies เฉพาะเมื่อจำเป็น

---

## Best Practices

### Security

1. **Never commit sensitive data**
```bash
# Add to .gitignore
.env
*.key
*.pem
node_modules/
uploads/
```

2. **Use environment variables**
```javascript
const secret = process.env.JWT_SECRET
if (!secret) throw new Error('JWT_SECRET is required')
```

3. **Validate input**
```javascript
if (!name || !password) {
  return res.status(400).json({ error: 'Missing required fields' })
}
```

4. **Use parameterized queries** (Prisma handles this automatically)

### Performance

1. **Use database indexes**
```prisma
@@index([roomId])
@@index([date])
```

2. **Select only needed fields**
```javascript
const members = await prisma.member.findMany({
  select: { id: true, name: true }
})
```

3. **Use pagination for large datasets**
```javascript
const members = await prisma.member.findMany({
  skip: 0,
  take: 10
})
```

### Code Quality

1. **Use meaningful variable names**
```javascript
// Good
const totalPresentMembers = members.filter(m => m.status === 'present').length

// Bad
const x = members.filter(m => m.status === 'present').length
```

2. **Keep functions small and focused**
```javascript
// Good
function calculateAttendanceStatus(records) {
  // Single responsibility
}

function formatAttendanceDate(date) {
  // Single responsibility
}

// Bad
function processAttendanceData(records, date, format) {
  // Multiple responsibilities
}
```

3. **Add comments for complex logic**
```javascript
// Calculate attendance status based on time window
// Morning: 08:00-09:00, Afternoon: 13:00-14:00
function getAttendanceStatus(time, session) {
  // Complex logic explanation
}
```

---

## Troubleshooting

### Common Issues

#### 1. Database Connection Error
```bash
Error: Can't reach database server
```
**Solution:**
- Check PostgreSQL is running: `sudo systemctl status postgresql`
- Verify DATABASE_URL in .env
- Check database exists: `psql -U postgres -l`

#### 2. Prisma Migration Issues
```bash
Error: P3006
```
**Solution:**
```bash
# Reset database (WARNING: deletes all data)
npx prisma migrate reset

# Or resolve migration conflict manually
npx prisma migrate resolve --applied "migration_name"
```

#### 3. CORS Error
```bash
Error: CORS policy blocked
```
**Solution:**
Check `FRONTEND_URL` in backend .env matches frontend URL

#### 4. JWT Token Issues
```bash
Error: jwt malformed
```
**Solution:**
- Check JWT_SECRET is same in both backend .env
- Ensure token is sent correctly: `Authorization: Bearer <token>`

#### 5. Port Already in Use
```bash
Error: Port 4000 is already in use
```
**Solution:**
```bash
# Find process using port
lsof -i :4000

# Kill process
kill -9 <PID>

# Or change PORT in .env
PORT=4001
```

### Debug Mode

Enable debug logging:
```javascript
// backend/src/utils/logger.js
logger.level = 'debug'
```

View Prisma queries:
```bash
npx prisma studio
```

---

## การเพิ่ม Environment Variables

### Backend (.env)
```env
# Add new variables
NEW_FEATURE_ENABLED=true
NEW_FEATURE_API_KEY=your_api_key
```

### Frontend (.env)
```env
# Add new variables (must start with VITE_)
VITE_NEW_FEATURE_ENABLED=true
```

Access in code:
```javascript
// Backend
const enabled = process.env.NEW_FEATURE_ENABLED === 'true'

// Frontend
const enabled = import.meta.env.VITE_NEW_FEATURE_ENABLED === 'true'
```

---

## การ Deploy ไป Staging/Production

ดูรายละเอียดใน [Deployment Guide](DEPLOYMENT.md)

---

## Resources

### Documentation
- [Prisma Documentation](https://www.prisma.io/docs)
- [Express.js Documentation](https://expressjs.com/)
- [React Documentation](https://react.dev/)
- [TailwindCSS Documentation](https://tailwindcss.com/docs)

### Tools
- [Prisma Studio](https://www.prisma.io/prisma-studio) - Database GUI
- [Postman](https://www.postman.com/) - API testing
- [JWT.io](https://jwt.io/) - JWT debugger

---

## Contributing

### Git Workflow
```bash
# Create feature branch
git checkout -b feature/new-feature

# Make changes
git add .
git commit -m "Add new feature"

# Push and create PR
git push origin feature/new-feature
```

### Commit Message Format
```
feat: add new feature
fix: fix bug in authentication
docs: update API documentation
refactor: optimize database queries
test: add unit tests for auth
```

---

**เวอร์ชัน**: 1.0.0  
**อัปเดตล่าสุด**: สิงหาคม 2026