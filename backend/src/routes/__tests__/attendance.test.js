import request from 'supertest'
import express from 'express'
import attendanceRouter from '../attendance.js'
import authRouter from '../auth.js'
import membersRouter from '../members.js'
import { prisma } from '../../test/setup.js'

const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)
app.use('/api/members', membersRouter)
app.use('/api/attendance', attendanceRouter)

describe('Attendance Routes', () => {
  let adminToken
  let memberToken
  let testRoom
  let testMember

  beforeEach(async () => {
    const bcrypt = await import('bcryptjs')
    
    // Create test room
    testRoom = await prisma.room.create({
      data: {
        code: 'TEST123',
        name: 'Test Room',
        adminName: 'Test Admin',
        adminPass: await bcrypt.hash('admin123', 10),
      },
    })

    // Create admin member
    await prisma.member.create({
      data: {
        studentId: 'ADMIN001',
        name: 'Admin User',
        password: await bcrypt.hash('admin123', 10),
        roomId: testRoom.id,
        status: 'approved',
        isAdmin: true,
        color: '#3b82f6',
      },
    })

    // Create test member
    testMember = await prisma.member.create({
      data: {
        studentId: 'STU001',
        name: 'Test Member',
        password: await bcrypt.hash('member123', 10),
        roomId: testRoom.id,
        status: 'approved',
        color: '#10b981',
      },
    })

    // Login as admin
    const adminLogin = await request(app)
      .post('/api/auth/admin-login')
      .send({
        roomCode: 'TEST123',
        password: 'admin123',
      })
    adminToken = adminLogin.body.token

    // Login as member
    const memberLogin = await request(app)
      .post('/api/auth/member-login')
      .send({
        roomCode: 'TEST123',
        studentId: 'STU001',
        password: 'member123',
      })
    memberToken = memberLogin.body.token
  })

  describe('GET /api/attendance/dashboard', () => {
    it('should return dashboard statistics for admin', async () => {
      const response = await request(app)
        .get('/api/attendance/dashboard')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('totalMembers')
      expect(response.body).toHaveProperty('todayChecked')
      expect(response.body).toHaveProperty('todayPresent')
      expect(response.body).toHaveProperty('todayLate')
      expect(response.body).toHaveProperty('todayAbsent')
    })

    it('should reject request from non-admin', async () => {
      const response = await request(app)
        .get('/api/attendance/dashboard')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(response.status).toBe(403)
    })
  })

  describe('GET /api/attendance/today', () => {
    it('should return today attendance records for admin', async () => {
      const response = await request(app)
        .get('/api/attendance/today')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(200)
      expect(Array.isArray(response.body)).toBe(true)
    })

    it('should reject request from non-admin', async () => {
      const response = await request(app)
        .get('/api/attendance/today')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(response.status).toBe(403)
    })
  })

  describe('GET /api/attendance', () => {
    it('should return member own attendance records', async () => {
      const response = await request(app)
        .get('/api/attendance')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(response.status).toBe(200)
      expect(Array.isArray(response.body)).toBe(true)
    })

    it('should return all attendance records for admin', async () => {
      const response = await request(app)
        .get('/api/attendance')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(200)
      expect(Array.isArray(response.body)).toBe(true)
    })

    it('should filter by month when provided', async () => {
      const response = await request(app)
        .get('/api/attendance?month=2024-01')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(200)
      expect(Array.isArray(response.body)).toBe(true)
    })
  })

  describe('POST /api/attendance/head-sign-in', () => {
    it('should create head attendance record', async () => {
      const response = await request(app)
        .post('/api/attendance/head-sign-in')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          session: 'morning',
        })

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('id')
      expect(response.body).toHaveProperty('roomId', testRoom.id)
      expect(response.body).toHaveProperty('session', 'morning')
    })

    it('should reject request without session', async () => {
      const response = await request(app)
        .post('/api/attendance/head-sign-in')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(400)
    })
  })

  describe('POST /api/attendance/manual', () => {
    it('should create manual attendance record', async () => {
      const response = await request(app)
        .post('/api/attendance/manual')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: testMember.id,
          date: new Date().toISOString().split('T')[0],
          session: 'morning',
          status: 'present',
        })

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('id')
      expect(response.body.status).toBe('present')
      expect(response.body.markedBy).toBe('Manual')
    })

    it('should reject request from non-admin', async () => {
      const response = await request(app)
        .post('/api/attendance/manual')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          memberId: testMember.id,
          date: new Date().toISOString().split('T')[0],
          session: 'morning',
          status: 'present',
        })

      expect(response.status).toBe(403)
    })
  })
})
