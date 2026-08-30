# Deployment Guide - คู่มือการติดตั้งระบบ

## สารบัญ
1. [ความต้องการของระบบ (Requirements)](#ความต้องการของระบบ-requirements)
2. [การติดตั้งในเครื่อง (Local Development)](#การติดตั้งในเครื่อง-local-development)
3. [การติดตั้ง Database](#การติดตั้ง-database)
4. [การติดตั้ง Backend](#การติดตั้ง-backend)
5. [การติดตั้ง Frontend](#การติดตั้ง-frontend)
6. [การ Deploy ไป Production](#การ-deploy-ไป-production)
7. [การตั้งค่า Environment Variables](#การตั้งค่า-environment-variables)
8. [การบำรุงรักษา](#การบำรุงรักษา)

---

## ความต้องการของระบบ (Requirements)

### Software Requirements
- **Node.js**: v18.0.0 หรือสูงกว่า
- **npm**: v9.0.0 หรือสูงกว่า
- **PostgreSQL**: v14.0 หรือสูงกว่า (สำหรับ Production)
- **Git**: เพื่อ clone repository

### Hardware Requirements (สำหรับ Production)
- **CPU**: 2 cores ขึ้นไป
- **RAM**: 2GB ขึ้นไป
- **Storage**: 20GB ขึ้นไป
- **OS**: Linux (Ubuntu 20.04+, Debian 11+) แนะนำ

---

## การติดตั้งในเครื่อง (Local Development)

### 1. Clone Repository
```bash
git clone <your-repository-url>
cd attendance-app
```

### 2. ติดตั้ง Dependencies
```bash
# ติดตั้ง Backend dependencies
cd backend
npm install

# ติดตั้ง Frontend dependencies
cd ../frontend
npm install
```

---

## การติดตั้ง Database

### สำหรับ Local Development (ใช้ SQLite)

แก้ไขไฟล์ `backend/.env`:
```env
DATABASE_URL="file:./dev.db"
```

### สำหรับ Production (ใช้ PostgreSQL)

#### ติดตั้ง PostgreSQL บน Ubuntu/Debian
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

#### สร้าง Database
```bash
# เข้าสู่ PostgreSQL
sudo -u postgres psql

# สร้าง database
CREATE DATABASE attendance_db;

# สร้าง user
CREATE USER attendance_user WITH PASSWORD 'your_secure_password';

# ให้สิทธิ์
GRANT ALL PRIVILEGES ON DATABASE attendance_db TO attendance_user;

# ออกจาก PostgreSQL
\q
```

#### ตั้งค่า Connection String
แก้ไขไฟล์ `backend/.env`:
```env
DATABASE_URL="postgresql://attendance_user:your_secure_password@localhost:5432/attendance_db"
```

---

## การติดตั้ง Backend

### 1. ตั้งค่า Environment Variables
สร้างไฟล์ `backend/.env`:
```env
# Database
DATABASE_URL="postgresql://attendance_user:your_secure_password@localhost:5432/attendance_db"

# JWT Secret (ใช้ string ยาวๆ สุ่ม)
JWT_SECRET="your_very_long_random_secret_key_here_min_32_chars"

# QR Secret (สำหรับ sign QR token)
QR_SECRET="your_qr_secret_key_here_min_32_chars"

# Server
PORT=4000
NODE_ENV=development

# Time Settings (นาทีจากเที่ยงคืน)
MORNING_START_MIN=480    # 08:00
MORNING_LATE_MIN=520     # 08:40
MORNING_END_MIN=540      # 09:00

AFTERNOON_START_MIN=780  # 13:00
AFTERNOON_LATE_MIN=820   # 13:40
AFTERNOON_END_MIN=840    # 14:00

# Frontend URL (สำหรับ CORS)
FRONTEND_URL="http://localhost:5173"
```

### 2. Run Database Migrations
```bash
cd backend
npx prisma migrate dev --name init
```

### 3. Seed Database (ถ้ามี)
```bash
npx prisma db seed
```

### 4. เริ่มต้น Backend Server
```bash
# Development mode
npm run dev

# Production mode
npm start
```

Backend จะทำงานที่ `http://localhost:4000`

---

## การติดตั้ง Frontend

### 1. ตั้งค่า Environment Variables
สร้างไฟล์ `frontend/.env`:
```env
VITE_API_URL="http://localhost:4000"
```

### 2. เริ่มต้น Frontend Server
```bash
cd frontend
npm run dev
```

Frontend จะทำงานที่ `http://localhost:5173`

### 3. Build สำหรับ Production
```bash
npm run build
```

ไฟล์ build จะอยู่ใน `frontend/dist/`

---

## การ Deploy ไป Production

### Option 1: Deploy บน VPS (Virtual Private Server)

#### 1. เตรียม Server
```bash
# อัปเดต server
sudo apt update && sudo apt upgrade -y

# ติดตั้ง Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# ติดตั้ง PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# ติดตั้ง Nginx
sudo apt install -y nginx

# ติดตั้ง PM2 (Process Manager)
sudo npm install -g pm2
```

#### 2. Setup Application
```bash
# Clone repository
cd /var/www
git clone <your-repository-url> attendance-app
cd attendance-app

# ติดตั้ง dependencies
cd backend
npm install --production
cd ../frontend
npm install
npm run build
```

#### 3. Setup Database
```bash
# สร้าง database
sudo -u postgres psql
CREATE DATABASE attendance_db;
CREATE USER attendance_user WITH PASSWORD 'secure_password';
GRANT ALL PRIVILEGES ON DATABASE attendance_db TO attendance_user;
\q

# Run migrations
cd /var/www/attendance-app/backend
npx prisma migrate deploy
```

#### 4. Setup Environment Variables
สร้างไฟล์ `/var/www/attendance-app/backend/.env`:
```env
DATABASE_URL="postgresql://attendance_user:secure_password@localhost:5432/attendance_db"
JWT_SECRET="your_production_jwt_secret_very_long_random_string"
QR_SECRET="your_production_qr_secret_very_long_random_string"
PORT=4000
NODE_ENV=production
FRONTEND_URL="https://your-domain.com"
```

#### 5. Setup PM2
```bash
cd /var/www/attendance-app/backend

# Start backend with PM2
pm2 start src/index.js --name attendance-backend

# Setup PM2 to start on boot
pm2 startup
pm2 save
```

#### 6. Setup Nginx
สร้างไฟล์ `/etc/nginx/sites-available/attendance`:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend
    location / {
        root /var/www/attendance-app/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

เปิดใช้งาน site:
```bash
sudo ln -s /etc/nginx/sites-available/attendance /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### 7. Setup SSL (Let's Encrypt)
```bash
# ติดตั้ง Certbot
sudo apt install -y certbot python3-certbot-nginx

# ขอ SSL certificate
sudo certbot --nginx -d your-domain.com
```

---

### Option 2: Deploy บน Cloud Platforms

#### Deploy Backend บน Railway
1. เข้าไปที่ [railway.app](https://railway.app)
2. สร้าง project ใหม่
3. Deploy จาก GitHub repository
4. Add PostgreSQL database
5. ตั้งค่า environment variables:
   - `DATABASE_URL` (Railway จะ generate ให้)
   - `JWT_SECRET`
   - `QR_SECRET`
   - `FRONTEND_URL`

#### Deploy Frontend บน Vercel
1. เข้าไปที่ [vercel.com](https://vercel.com)
2. สร้าง project ใหม่
3. Import repository
4. ตั้งค่า environment variables:
   - `VITE_API_URL` (URL ของ Railway backend)
5. Deploy

---

### Option 3: Deploy บน Docker

#### 1. สร้าง Dockerfile สำหรับ Backend
สร้างไฟล์ `backend/Dockerfile`:
```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npx prisma generate

EXPOSE 4000

CMD ["node", "src/index.js"]
```

#### 2. สร้าง Dockerfile สำหรับ Frontend
สร้างไฟล์ `frontend/Dockerfile`:
```dockerfile
FROM node:18-alpine as build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

#### 3. สร้าง docker-compose.yml
สร้างไฟล์ `docker-compose.yml`:
```yaml
version: '3.8'

services:
  db:
    image: postgres:14-alpine
    environment:
      POSTGRES_DB: attendance_db
      POSTGRES_USER: attendance_user
      POSTGRES_PASSWORD: attendance_password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  backend:
    build: ./backend
    ports:
      - "4000:4000"
    environment:
      DATABASE_URL: postgresql://attendance_user:attendance_password@db:5432/attendance_db
      JWT_SECRET: your_jwt_secret
      QR_SECRET: your_qr_secret
      NODE_ENV: production
    depends_on:
      - db

  frontend:
    build: ./frontend
    ports:
      - "80:80"
    depends_on:
      - backend

volumes:
  postgres_data:
```

#### 4. Run ด้วย Docker
```bash
docker-compose up -d
```

---

## การตั้งค่า Environment Variables

### Backend Environment Variables
```env
# Database
DATABASE_URL="postgresql://user:password@host:port/database"

# Security
JWT_SECRET="minimum_32_characters_random_string"
QR_SECRET="minimum_32_characters_random_string"

# Server
PORT=4000
NODE_ENV=production

# CORS
FRONTEND_URL="https://your-domain.com"

# Time Settings (นาทีจากเที่ยงคืน)
MORNING_START_MIN=480    # 08:00
MORNING_LATE_MIN=520     # 08:40
MORNING_END_MIN=540      # 09:00

AFTERNOON_START_MIN=780  # 13:00
AFTERNOON_LATE_MIN=820   # 13:40
AFTERNOON_END_MIN=840    # 14:00
```

### Frontend Environment Variables
```env
VITE_API_URL="https://your-backend-api.com"
```

---

## การบำรุงรักษา

### ตรวจสอบ Logs
```bash
# PM2 logs
pm2 logs attendance-backend

# Nginx logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Database Backup
```bash
# Backup
pg_dump -U attendance_user attendance_db > backup_$(date +%Y%m%d).sql

# Restore
psql -U attendance_user attendance_db < backup_20240804.sql
```

### Update Application
```bash
cd /var/www/attendance-app
git pull origin main

# Update backend
cd backend
npm install --production
npx prisma migrate deploy
pm2 restart attendance-backend

# Update frontend
cd ../frontend
npm install
npm run build
```

### Monitor Server Resources
```bash
# CPU/Memory
htop

# Disk usage
df -h

# PM2 monitor
pm2 monit
```

---

## การแก้ไขปัญหา (Troubleshooting)

### ปัญหา Database Connection
```bash
# ตรวจสอบ PostgreSQL status
sudo systemctl status postgresql

# ตรวจสอบ connection
sudo -u postgres psql -U attendance_user -d attendance_db
```

### ปัญหา Port ใช้งานไม่ได้
```bash
# ตรวจสอบ port ที่ใช้งานอยู่
sudo lsof -i :4000
sudo lsof -i :80

# Kill process
sudo kill -9 <PID>
```

### ปัญหา PM2
```bash
# List processes
pm2 list

# Restart
pm2 restart attendance-backend

# Stop
pm2 stop attendance-backend

# Delete
pm2 delete attendance-backend
```

---

## Security Recommendations

### 1. ปกป้อง Environment Variables
- ไม่เคมมิต .env files ไปยัง Git
- ใช้ค่าสุ่มที่ยาวๆ สำหรับ JWT_SECRET และ QR_SECRET
- เปลี่ยนรหัสผ่าน database สม่ำเสมอ

### 2. Firewall Setup
```bash
# ติดตั้ง UFW
sudo apt install ufw

# Allow SSH
sudo ufw allow ssh

# Allow HTTP/HTTPS
sudo ufw allow 80
sudo ufw allow 443

# Enable firewall
sudo ufw enable
```

### 3. Rate Limiting
ระบบมี rate limiting ในตัวแล้ว แต่สามารถปรับแต่งได้ใน `backend/src/middleware/security.js`

### 4. Regular Updates
```bash
# อัปเดต system
sudo apt update && sudo apt upgrade -y

# อัปเดต npm packages
npm audit fix
```

---

## Performance Optimization

### 1. Enable Compression (Nginx)
```nginx
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types text/plain text/css text/xml text/javascript application/x-javascript application/xml+rss application/json;
```

### 2. Enable Caching
```nginx
location /static {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

### 3. Database Indexing
ระบบมี index ใน Prisma schema แล้ว ตรวจสอบใน `backend/prisma/schema.prisma`

---

## Monitoring

### 1. Setup PM2 Monitoring
```bash
pm2 install pm2-logrotate
```

### 2. Setup Uptime Monitoring
ใช้บริการเช่น:
- UptimeRobot
- Pingdom
- StatusCake

### 3. Error Tracking
พิจารณาใช้:
- Sentry
- LogRocket
- Bugsnag

---

**เวอร์ชัน**: 1.0.0  
**อัปเดตล่าสุด**: สิงหาคม 2026