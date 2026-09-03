import request from 'supertest'
import express from 'express'
import authRouter from '../auth.js'
import { prisma } from '../../test/setup.js'

// Mock app for testing
const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)

describe('Auth Routes', () => {
  let testRoom
  let testMember

  beforeEach(async () => {
    // Create test room
    const bcrypt = await import('bcryptjs')
    testRoom = await prisma.room.create({
      data: {
        code: 'TEST123',
        name: 'Test Room',
        adminName: 'Test Admin',
        adminPass: await bcrypt.hash('admin123', 10),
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
        color: '#3b82f6',
      },
    })
  })

  describe('POST /api/auth/admin-login', () => {
    it('should login admin with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/admin-login')
        .send({
          roomCode: 'TEST123',
          password: 'admin123',
        })

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('token')
      expect(response.body).toHaveProperty('role', 'admin')
      expect(response.body).toHaveProperty('roomName', 'Test Room')
    })

    it('should reject login with invalid room code', async () => {
      const response = await request(app)
        .post('/api/auth/admin-login')
        .send({
          roomCode: 'INVALID',
          password: 'admin123',
        })

      expect(response.status).toBe(401)
      expect(response.body).toHaveProperty('error')
    })

    it('should reject login with invalid password', async () => {
      const response = await request(app)
        .post('/api/auth/admin-login')
        .send({
          roomCode: 'TEST123',
          password: 'wrongpass',
        })

      expect(response.status).toBe(401)
      expect(response.body).toHaveProperty('error')
    })

    it('should reject login with missing credentials', async () => {
      const response = await request(app)
        .post('/api/auth/admin-login')
        .send({
          roomCode: 'TEST123',
        })

      expect(response.status).toBe(400)
      expect(response.body).toHaveProperty('error')
    })

    it('should lock account after 5 failed attempts', async () => {
      // Attempt 5 failed logins
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/auth/admin-login')
          .send({
            roomCode: 'TEST123',
            password: 'wrongpass',
          })
      }

      // 6th attempt should be locked
      const response = await request(app)
        .post('/api/auth/admin-login')
        .send({
          roomCode: 'TEST123',
          password: 'admin123',
        })

      expect(response.status).toBe(403)
      expect(response.body.error).toContain('ລັອກ')
    })
  })

  describe('POST /api/auth/member-login', () => {
    it('should login member with valid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/member-login')
        .send({
          roomCode: 'TEST123',
          studentId: 'STU001',
          password: 'member123',
        })

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('token')
      expect(response.body).toHaveProperty('role', 'member')
      expect(response.body).toHaveProperty('name', 'Test Member')
    })

    it('should reject login with invalid student ID', async () => {
      const response = await request(app)
        .post('/api/auth/member-login')
        .send({
          roomCode: 'TEST123',
          studentId: 'INVALID',
          password: 'member123',
        })

      expect(response.status).toBe(401)
      expect(response.body).toHaveProperty('error')
    })

    it('should reject login for pending member', async () => {
      const pendingMember = await prisma.member.create({
        data: {
          studentId: 'STU002',
          name: 'Pending Member',
          password: testMember.password,
          roomId: testRoom.id,
          status: 'pending',
          color: '#10b981',
        },
      })

      const response = await request(app)
        .post('/api/auth/member-login')
        .send({
          roomCode: 'TEST123',
          studentId: 'STU002',
          password: 'member123',
        })

      expect(response.status).toBe(403)
      expect(response.body).toHaveProperty('code', 'MEMBER_PENDING')
    })

    it('should reject login for rejected member', async () => {
      const rejectedMember = await prisma.member.create({
        data: {
          studentId: 'STU003',
          name: 'Rejected Member',
          password: testMember.password,
          roomId: testRoom.id,
          status: 'rejected',
          note: 'Invalid information',
          color: '#ef4444',
        },
      })

      const response = await request(app)
        .post('/api/auth/member-login')
        .send({
          roomCode: 'TEST123',
          studentId: 'STU003',
          password: 'member123',
        })

      expect(response.status).toBe(403)
      expect(response.body).toHaveProperty('code', 'MEMBER_REJECTED')
    })
  })

  describe('POST /api/auth/register', () => {
    it('should register new member successfully', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          roomCode: 'TEST123',
          studentId: 'STU004',
          name: 'New Member',
          password: 'newpass123',
          phone: '0812345678',
        })

      expect(response.status).toBe(201)
      expect(response.body).toHaveProperty('message')
      expect(response.body.member).toHaveProperty('studentId', 'STU004')
    })

    it('should reject registration with duplicate student ID', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          roomCode: 'TEST123',
          studentId: 'STU001',
          name: 'Duplicate Member',
          password: 'pass123',
        })

      expect(response.status).toBe(409)
      expect(response.body).toHaveProperty('error')
    })

    it('should reject registration with missing required fields', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          roomCode: 'TEST123',
          studentId: 'STU005',
          // Missing name and password
        })

      expect(response.status).toBe(400)
      expect(response.body).toHaveProperty('error')
    })
  })

  describe('POST /api/auth/demo & /api/auth/demo/reset', () => {
    beforeEach(() => {
      process.env.DEMO_MODE = 'true'
      process.env.NODE_ENV = 'test'
    })

    it('should login as Demo Admin successfully', async () => {
      const response = await request(app)
        .post('/api/auth/demo')
        .send({ role: 'admin' })

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('token')
      expect(response.body).toHaveProperty('role', 'admin')
      expect(response.body).toHaveProperty('roomCode', 'DEMO01')
    })

    it('should handle Demo User login in pending state first', async () => {
      const response = await request(app)
        .post('/api/auth/demo')
        .send({ role: 'member' })

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('accountStatus', 'pending')
      expect(response.body).toHaveProperty('studentId', 'DEMO-USER')
    })

    it('should reject invalid role in Demo Mode', async () => {
      const response = await request(app)
        .post('/api/auth/demo')
        .send({ role: 'superadmin' })

      expect(response.status).toBe(400)
      expect(response.body).toHaveProperty('error')
    })

    it('should return 403 when DEMO_MODE is disabled', async () => {
      process.env.DEMO_MODE = 'false'
      const response = await request(app)
        .post('/api/auth/demo')
        .send({ role: 'admin' })

      expect(response.status).toBe(403)
      expect(response.body).toHaveProperty('error')
    })

    it('should reject Demo Mode when NODE_ENV is production even if enabled', async () => {
      process.env.NODE_ENV = 'production'
      const response = await request(app)
        .post('/api/auth/demo')
        .send({ role: 'admin' })

      expect(response.status).toBe(403)
      expect(response.body).toHaveProperty('error')
    })

    it('should not reuse a non-demo room with the reserved Demo code', async () => {
      const bcrypt = await import('bcryptjs')
      await prisma.room.create({
        data: {
          code: 'DEMO01',
          name: 'Real Room',
          adminPass: await bcrypt.hash('not-demo', 10),
        },
      })

      const response = await request(app)
        .post('/api/auth/demo')
        .send({ role: 'admin' })

      expect(response.status).toBe(409)
      expect(response.body.error).toMatch(/non-demo room/)
    })

    it('should require Demo Admin authentication before resetting demo data', async () => {
      const unauthenticated = await request(app).post('/api/auth/demo/reset')
      expect(unauthenticated.status).toBe(401)

      const login = await request(app)
        .post('/api/auth/demo')
        .send({ role: 'admin' })

      const response = await request(app)
        .post('/api/auth/demo/reset')
        .set('Authorization', `Bearer ${login.body.token}`)

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('ok', true)
    })
  })
})
